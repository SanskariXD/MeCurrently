const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

test('shares YouTube Music, falls back after closing a tab, and clears when disabled', async () => {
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
  runInNewContext(readFileSync(`${__dirname}/worker.js`, 'utf8'), {chrome, console, Date: {now: () => ++now}});
  const state = () => new Promise(resolve => chrome.runtime.onMessage.fire({type: 'state'}, {}, resolve));
  const play = (id, title, origin = 'https://music.youtube.com') =>
    chrome.runtime.onMessage.fire({type: 'playback', track: {title, position: 0, rate: 1}}, {tab: {id}, origin, frameId: 0});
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
  assert.ok(['Building something', 'Deep in thought', 'Exploring ideas', 'In focus mode'].includes(random));
  assert.equal((await state()).preview.title, random);
  await set({type: 'sharing', enabled: false});
  assert.equal((await state()).preview, null);
  await set({type: 'fallback', value: 'off'});
  await set({type: 'sharing', enabled: true});
  assert.equal((await state()).preview, null);
});
