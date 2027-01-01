const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

function setup(desktop=false) {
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
    idle: {queryState:async()=> 'active', setDetectionInterval(){}, onStateChanged:event()},
    windows: {getLastFocused:async()=>({focused:true,id:1}), onFocusChanged:event()},
    tabs: {query:async()=>[],onActivated:event(), onRemoved: event(), onUpdated: event()},
    alarms: {onAlarm: event(), create() {}}
  };
  let now = 1000;
  chrome.storage.local.set({fallback:'off',config:{desktop}});
  const context = {URL, clearTimeout, setTimeout:()=>1, advance(ms){now+=ms;}, importScripts() {}, chrome, console, Date: {now: () => ++now}};
  runInNewContext(readFileSync(`${__dirname}/modes.js`, 'utf8'), context);
  runInNewContext(readFileSync(`${__dirname}/auto.js`, 'utf8'), context);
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
  await set({type:'configure',value:'One last commit',priority:'pin'});
  const pinned = await state();
  assert.equal(pinned.preview.artist,'Famous last words.');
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

test('only approved domains map to apps and no document or chat titles leave detection', async () => {
  const {context,chrome,state} = setup();
  const manifest = require('./manifest.json');
  for (const a of context.APPS) for (const host of a.hosts) {
    assert.ok(manifest.host_permissions.includes('https://' + host + '/*'));
    assert.equal(context.website('https://'+host+'/document/d/private'),a.id);
  }
  for (const url of ['https://github.com.evil.example/','https://docs.google.com/spreadsheets/d/key','http://figma.com/','about:blank']) assert.equal(context.website(url),'');
  chrome.tabs.query = async () => [{url:'https://chatgpt.com/c/private',title:'confidential'}];
  chrome.tabs.onActivated.fire();
  await state();
  context.advance(15100);
  chrome.tabs.onActivated.fire();
  const data = await state();
  assert.equal(data.preview.app,'gpt');
  assert.doesNotMatch(JSON.stringify(data),/confidential|private/);
});

test('background tools outrank music, selection sticks until closed and exclusions apply',async()=>{
  const {state,set,chrome,play}=setup();
  let tabs=['chatgpt.com','www.figma.com','photoshop.adobe.com'];
  chrome.tabs.query=async()=>tabs.map(host=>({url:'https://'+host+'/',active:false}));
  play(9,'Example','https://www.youtube.com');
  const first=await state();
  assert.equal(first.preview.app,'figma');
  chrome.tabs.onActivated.fire();
  assert.equal((await state()).preview.artist,first.preview.artist);
  await set({type:'configure',choice:'gpt'});
  assert.equal((await state()).preview.app,'gpt');
  await set({type:'configure',choice:'music'});
  assert.equal((await state()).preview.title,'Example');
  await set({type:'configure',choice:''});
  assert.equal((await state()).preview.app,'figma');
  await set({type:'configure',preferences:{workFirst:false}});
  assert.equal((await state()).preview.title,'Example');
  await set({type:'configure',preferences:{workFirst:true,lines:{figma:'One final pixel'}}});
  assert.equal((await state()).preview.artist,'One final pixel');
  await set({type:'configure',preferences:{disabled:['figma']}});
  assert.equal((await state()).preview.app,'gpt');
  await set({type:'configure',choice:'photoshop'});
  tabs.pop();
  chrome.tabs.onRemoved.fire(123);
  assert.equal((await state()).preview.app,'gpt');
  assert.equal((await state()).choice,'');
});
test('Windows and web merge, game overrides pin, inactivity retains it, lock clears',async()=>{
  const {state,set,chrome,context}=setup(true);
  const snapshot=async game=>{
    runInNewContext("port.onMessage.fire({event:'focus',apps:['figma','gpt','cursor'],game:"+game+"})",context);
    return state();
  };
  await state();
  chrome.tabs.query=async()=>[{url:'https://chatgpt.com/'}];
  const data=await snapshot(false);
  assert.equal(data.preview.app,'figma');
  assert.equal(data.available.filter(a=>a.id==='gpt').length,1);
  assert.ok(data.available[1].desktop && data.available[1].web);
  await set({type:'configure',value:'Locked in',priority:'pin'});
  assert.equal((await snapshot(true)).preview,null);
  assert.equal((await snapshot(false)).preview.title,'Locked in');
  chrome.idle.queryState=async()=> 'idle';
  chrome.idle.onStateChanged.fire();
  assert.equal((await state()).preview.title,'Locked in');
  chrome.idle.queryState=async()=> 'locked';
  chrome.idle.onStateChanged.fire();
  assert.equal((await state()).preview,null);
  chrome.idle.queryState=async()=> 'active';
  chrome.idle.onStateChanged.fire();
  await state();
  assert.equal((await snapshot(false)).preview.title,'Locked in');
  await set({type:'configure',value:'off',preferences:{desktop:false}});
  assert.equal((await state()).preview.app,'gpt');
});
test('incognito and discarded tabs ignored, no browser windows clears fallback',async()=>{
  const {state,set,chrome}=setup();
  chrome.tabs.query=async()=>[{url:'https://github.com/',incognito:true},{url:'https://figma.com/',discarded:true}];
  await set({type:'configure',value:'Unavailable'});
  assert.equal((await state()).preview.icon,'unavailable');
  chrome.windows.getAll=async()=>[];
  chrome.windows.onFocusChanged.fire();
  assert.equal((await state()).preview,null);
});

test('a detected editor and a manual mode with identical text use different icons',async()=>{
  const {chrome,state,context,set} = setup(true);
  chrome.windows.getLastFocused=async()=>({focused:false});
  await state();
  for (const app of ['photoshop','code','premiere','illustrator','blender','canva']) {
    runInNewContext("port.onMessage.fire({event:'focus',app:'"+app+"'})",context);
    await state();
    context.advance(15100);
    chrome.windows.onFocusChanged.fire();
    assert.equal((await state()).preview.icon,app);
  }
  await set({type:'configure',value:'One last commit',priority:'pin'});
  assert.equal((await state()).preview.icon,'cat09');
});

test('pending media controls never delay the sharing-off command', {timeout:2000}, async()=>{
  const {state,play,chrome,set,sent}=setup();
  play(7,'Track');
  await state();
  let release;
  chrome.tabs.sendMessage=()=>new Promise(resolve=>{release=resolve;});
  const waiting=set({type:'control',action:'toggle',id:7,url:''});
  await set({type:'sharing',enabled:false});
  assert.equal(sent.at(-1),null);
  assert.equal((await state()).preview,null);
  release({ok:true});
  assert.equal((await waiting).ok,true);
  assert.equal((await state()).preview,null);
});

test('paused media at zero remains controllable without capturing unplayed videos',()=>{
  const entries=[];
  class Media {}
  const video=Object.assign(new Media(),{currentTime:0,duration:200,paused:true,ended:false,playbackRate:1});
  const location=new URL('https://www.youtube.com/watch?v=12345678901');
  let tick;
  const context={URL,location,HTMLMediaElement:Media,navigator:{mediaSession:{metadata:{title:'Demo'}}},
    document:{querySelector:q=>q.startsWith('video')?video:null,addEventListener(){}},
    chrome:{runtime:{onMessage:{addListener(){}},sendMessage:async m=>entries.push(m.track)}},
    setInterval:fn=>{tick=fn;}};
  runInNewContext(readFileSync(`${__dirname}/player.js`,'utf8'),context);
  assert.equal(entries.at(-1),null);
  video.paused=false;
  tick();
  assert.equal(entries.at(-1).paused,false);
  video.paused=true;
  tick();
  assert.equal(entries.at(-1).paused,true);
  location.search='?v=98765432109';
  tick();
  assert.equal(entries.at(-1),null);
});

test('Figma preset keeps its name and uses the Figma logo without claiming detection', async()=>{
  const {state,set}=setup();
  await state();
  await set({type:'configure',value:'Figma',priority:'pin'});
  const {preview}=await state();
  assert.equal(preview.title,'Figma');
  assert.equal(preview.icon,'figma');
  assert.equal(preview.app,undefined);
});
