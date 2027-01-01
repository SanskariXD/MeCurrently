importScripts('modes.js');
const HOST = 'io.github.sanskarixd.mecurrently';
const SOURCES = {'https://music.youtube.com': 'music', 'https://www.youtube.com': 'video'};
const PRESETS = ['Building something', 'Deep in thought', 'Exploring ideas', 'In focus mode'];
const label = value => typeof value === 'string' ? value.trim().slice(0, 120) : '';
let idleTitle = '';
const modeNames = MODES.map(mode => mode[0]);
async function settings() {
  const {config = {}} = await chrome.storage.local.get('config');
  const {fallback = 'off'} = await chrome.storage.local.get('fallback');
  return {value: fallback, priority: 'idle', ...config};
}
async function current() {
  const {tracks = {}} = await chrome.storage.session.get('tracks');
  return Object.values(tracks).filter(item => Date.now() - item.received <= STALE_MS)
    .sort((a,b) => Number(a.track.paused) - Number(b.track.paused) || b.changed - a.changed)[0];
}
function cleanTrack(track, source) {
  if (!track || !label(track.title)) return null;
  const result = {source, paused: track.paused === true, title: label(track.title), artist: label(track.artist), album: label(track.album), art: typeof track.art === 'string' ? track.art.slice(0, 2048) : '', url: typeof track.url === 'string' ? track.url.slice(0, 2048) : ''};
  for (const key of ['position', 'duration', 'rate']) result[key] = Number.isFinite(track[key]) ? track[key] : 0;
  return result;
}
const STALE_MS = 45000;
let port;
let publishedKey;
let status = 'Connecting to Windows companion';
let sequence = Promise.resolve();

function enqueue(action) {
  sequence = sequence.then(action).catch(error => console.error(error));
}

function connect() {
  if (port) return port;
  const connection = chrome.runtime.connectNative(HOST);
  port = connection;
  connection.onMessage.addListener(response => {
    if (port !== connection) return;
    status = response.error || 'Discord connected';
    if (response.error) publishedKey = undefined;
  });
  connection.onDisconnect.addListener(() => {
    if (port !== connection) return;
    status = chrome.runtime.lastError?.message || 'Windows companion disconnected';
    port = undefined;
    publishedKey = undefined;
  });
  return connection;
}

async function reconcile(probe = false) {
  const {enabled = true} = await chrome.storage.local.get('enabled');
  const {tracks = {}} = await chrome.storage.session.get('tracks');
  const now = Date.now();
  for (const [id, item] of Object.entries(tracks)) {
    if (now - item.received > STALE_MS) delete tracks[id];
  }
  await chrome.storage.session.set({tracks});
  const player = await current();
  const {value, priority, custom} = await settings();
  const active = enabled && player && !player.track.paused && priority !== 'pin' ? player : null;
  if (active || value !== 'random' || !enabled) idleTitle = '';
  if (enabled && !active && value === 'random' && !idleTitle) {
    idleTitle = modeNames[Math.floor(Math.random() * modeNames.length)];
  }
  const name = value === 'random' ? idleTitle : value;
  const mode = name === 'mine' ? custom : MODES.find(m => m[0] === name);
  const title = mode?.[0] || (PRESETS.includes(name) ? name : '');
  const track = active?.track ?? (enabled && title ? {source:'custom', title, artist:mode?.[1] || 'Custom activity'} : null);
  await chrome.storage.session.set({preview: track});
  let adjusted = track;
  if (track && active) {
    const position = track.position + (now - active.received) / 1000 * track.rate;
    adjusted = {...track, position};
  }
  const key = JSON.stringify(track);
  if (key !== publishedKey || probe) {
    connect().postMessage({track: adjusted});
    publishedKey = key;
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.type === 'playback' && sender.tab?.id != null && Object.hasOwn(SOURCES, sender.origin) && sender.frameId === 0) {
    enqueue(async () => {
      const {tracks = {}} = await chrome.storage.session.get('tracks');
      const previous = tracks[sender.tab.id];
      const track = cleanTrack(message.track, SOURCES[sender.origin]);
      if (track) {
        const now = Date.now();
        const same = previous && previous.track.paused === track.paused && previous.track.title === track.title && previous.track.url === track.url;
        tracks[sender.tab.id] = {id:sender.tab.id, track, received: now, changed: same ? previous.changed : now};
      } else {
        delete tracks[sender.tab.id];
      }
      await chrome.storage.session.set({tracks});
      await reconcile();
    });
  } else if (!sender.tab && message.type === 'state') {
    enqueue(async () => {
      const {enabled = true} = await chrome.storage.local.get('enabled');
      const {preview = null} = await chrome.storage.session.get('preview');
      const player = await current();
      const config = await settings();
      reply({enabled, preview, status, config, player});
    });
    return true;
  } else if (!sender.tab && message.type === 'control') {
    enqueue(async () => {
      const item = await current();
      if (!item || message.id !== item.id || message.url !== item.track.url ||
          !['toggle','seek'].includes(message.action)) return reply({ok:false});
      try {
        const result = await chrome.tabs.sendMessage(item.id, {
          type:'control', action:message.action, url:item.track.url, fraction:message.fraction
        }, {frameId:0});
        reply({ok:result?.ok === true});
      } catch { reply({ok:false}); }
    });
    return true;
  } else if (!sender.tab && message.type === 'configure') {
    enqueue(async () => {
      const config = await settings();
      if (message.custom) {
        const [name, line, art] = Array.isArray(message.custom) ? message.custom : [];
        if (!label(name) || !Number.isInteger(art) || art < 0 || art > 8) return reply({ok:false});
        config.custom = [label(name).slice(0,32), label(line).slice(0,60), art];
      }
      if (message.value !== undefined) {
        if (!['off','random',...modeNames,'mine'].includes(message.value) ||
            (message.value === 'mine' && !config.custom)) return reply({ok:false});
        config.value = message.value;
        config.priority = message.priority === 'pin' && !['off','random'].includes(message.value) ? 'pin' : 'idle';
        idleTitle = '';
      }
      await chrome.storage.local.set({config});
      await reconcile(true);
      reply({ok:true});
    });
    return true;
  } else if (!sender.tab && message.type === 'sharing' && typeof message.enabled === 'boolean') {
    enqueue(async () => {
      await chrome.storage.local.set({enabled: message.enabled});
      await reconcile(true);
      reply({ok: true});
    });
    return true;
  } else if (!sender.tab && message.type === 'fallback' && ['off', 'random', ...PRESETS].includes(message.value)) {
    enqueue(async () => {
      idleTitle = '';
      await chrome.storage.local.set({fallback: message.value});
      await reconcile(true);
      reply({ok: true});
    });
    return true;
  } else if (!sender.tab && message.type === 'reconnect') {
    enqueue(async () => {await reconcile(true); reply({ok:true});});
    return true;
  }
});

function removeTab(id) {
  enqueue(async () => {
    const {tracks = {}} = await chrome.storage.session.get('tracks');
    if (!tracks[id]) return;
    delete tracks[id];
    await chrome.storage.session.set({tracks});
    await reconcile();
  });
}
chrome.tabs.onRemoved.addListener(removeTab);
chrome.tabs.onUpdated.addListener((id, change) => {
  if (change.status === 'loading') removeTab(id);
});
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === 'presence') enqueue(() => reconcile(true));
});
chrome.alarms.create('presence', {periodInMinutes: 0.5});
enqueue(() => reconcile(true));
