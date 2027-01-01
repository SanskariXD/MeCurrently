const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

function setup() {
  function event() {
    return {addListener(callback) { this.fire = callback; }};
  }
  function storage() {
    const data = {};
    return {
      async get(key) { return {[key]: data[key]}; },
      async set(value) { Object.assign(data, value); }
    };
  }
  const sent = [];
  const chrome = {
    runtime: {
      onMessage: event(),
      connectNative: () => ({
        onMessage: event(), onDisconnect: event(),
        postMessage({track}) { sent.push(track?.title ?? null); }
      })
    },
    storage: {local: storage(), session: storage()},
    tabs: {onRemoved: event(), onUpdated: event()},
    alarms: {onAlarm: event(), create() {}}
  };
  let now = 1000;
  const context = {importScripts() {}, chrome, console, Date: {now: () => ++now}};
  runInNewContext(readFileSync(`${__dirname}/modes.js`, 'utf8'), context);
  runInNewContext(readFileSync(`${__dirname}/worker.js`, 'utf8'), context);
  const state = () => new Promise(resolve => chrome.runtime.onMessage.fire({type: 'state'}, {}, resolve));
  const play = (id, title, origin = 'https://music.youtube.com') =>
    chrome.runtime.onMessage.fire({type: 'playback', track: {title, position: 0, rate: 1}}, {tab: {id}, origin, frameId: 0});
  const set = message => new Promise(resolve => chrome.runtime.onMessage.fire(message, {}, resolve));
  return {state, set, chrome, play, sent, context};
}

test('shares YouTube Music, falls back after closing a tab, and clears when disabled', async () => {
  const {state, chrome, play, sent, context} = setup();
  await state();
  play(1, 'First');
  assert.equal((await state()).preview.title, 'First');
  play(2, 'Second');
  assert.equal((await state()).preview.title, 'Second');
  play(3, 'Other site', 'https://example.com');
  chrome.tabs.onRemoved.fire(2);
  assert.equal((await state()).preview.title, 'First');
  await new Promise(resolve => chrome.runtime.onMessage.fire({type: 'sharing', enabled: false}, {}, resolve));
  assert.equal((await state()).preview, null);
  assert.deepEqual(sent, [null, 'First', 'Second', 'First', null]);
  const set = message => new Promise(resolve => chrome.runtime.onMessage.fire(message, {}, resolve));
  await set({type: 'sharing', enabled: true});
  await set({type: 'fallback', value: 'Building something'});
  assert.equal((await state()).preview.title, 'First');
  play(4, 'Normal video', 'https://www.youtube.com');
  assert.equal((await state()).preview.source, 'video');
  chrome.tabs.onRemoved.fire(4);
  assert.equal((await state()).preview.source, 'music');
  chrome.tabs.onRemoved.fire(1);
  assert.equal((await state()).preview.source, 'custom');
  assert.equal((await state()).preview.title, 'Building something');
  await set({type: 'fallback', value: 'random'});
  const random = (await state()).preview.title;
  assert.ok(context.MODES.some(m => m[0] === random));
  assert.equal((await state()).preview.title, random);
  await set({type: 'sharing', enabled: false});
  assert.equal((await state()).preview, null);
  await set({type: 'fallback', value: 'off'});
  await set({type: 'sharing', enabled: true});
  assert.equal((await state()).preview, null);
});

test('pinning changes Discord while the track remains controllable, and sharing off overrides pins', async () => {
  const {state, set, play, chrome} = setup();
  play(12,'Track');
  await set({type:'configure',value:'Sponsor chase',priority:'pin'});
  const pinned = await state();
  assert.equal(pinned.preview.artist,'Following up on my follow-up.');
  assert.equal(pinned.player.track.title,'Track');
  assert.equal((await set({type:'control',id:8,url:'',action:'toggle'})).ok,false);
  chrome.tabs.sendMessage = async (id,m) => ({ok: id === 12 && m.action === 'toggle'});
  assert.equal((await set({type:'control',id:12,url:'',action:'toggle'})).ok,true);
  await set({type:'sharing',enabled:false});
  assert.equal((await state()).preview,null);
  assert.equal((await state()).player.id,12);
  await set({type:'sharing',enabled:true});
  await set({type:'configure',value:'off'});
  assert.equal((await state()).preview.title,'Track');
});

test('paused player remains available while idle mode is shown, resuming restores playback', async () => {
  const {state, set, play, chrome} = setup();
  await set({type:'configure',value:'mine',custom:['  Lab  ',' Servo says no ',2]});
  play(9,'Song');
  assert.equal((await state()).preview.title,'Song');
  chrome.runtime.onMessage.fire({type:'playback',track:{title:'Song',paused:true}}, {tab:{id:9},origin:'https://music.youtube.com',frameId:0});
  const idle = await state();
  assert.equal(idle.preview.title,'Lab');
  assert.equal(idle.preview.artist,'Servo says no');
  assert.equal(idle.player.track.paused,true);
  play(9,'Song');
  assert.equal((await state()).preview.title,'Song');
  chrome.tabs.onRemoved.fire(9);
  assert.equal((await state()).preview.title,'Lab');
  assert.equal((await set({type:'configure',custom:['','',0]})).ok,false);
  assert.equal((await set({type:'configure',value:'unknown'})).ok,false);
});
