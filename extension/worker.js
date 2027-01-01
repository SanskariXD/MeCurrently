importScripts('modes.js', 'auto.js');
const HOST = 'io.github.sanskarixd.mecurrently';
const SOURCES = {'https://music.youtube.com': 'music', 'https://www.youtube.com': 'video'};
const PRESETS = ['Building something', 'Deep in thought', 'Exploring ideas', 'In focus mode'];
const label = value => typeof value === 'string' ? value.trim().slice(0, 120) : '';
let idleTitle = '';
const modeNames = MODES.map(mode => mode[0]);
async function settings() {
  const {config = {}} = await chrome.storage.local.get('config');
  const {fallback = 'random'} = await chrome.storage.local.get('fallback');
  const options = {value:fallback, priority:'idle', auto:true, desktop:true, workFirst:false, disabled:[], lines:{}, ...config};
  if (!['mine','random','off',...modeNames,...PRESETS].includes(options.value)) {
    options.priority = 'idle';
    options.value = 'off';
  }
  return options;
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
let foreground = '', desktopError = '', pendingTimer, away = false, work = null;
const stable = workState();

async function detect(config, enabled) {
  clearTimeout(pendingTimer);
  away = true;
  try { away = (await chrome.idle.queryState(300)) !== 'active'; } catch {}
  if (!enabled || away || !config.auto) {
    stable.reset();
    work = null;
    return;
  }
  let id = '';
  try {
    const win = await chrome.windows.getLastFocused();
    if (win.focused) {
      const [tab] = await chrome.tabs.query({active:true, windowId:win.id});
      if (tab && !tab.incognito) id = website(tab.url);
    } else if (config.desktop) id = foreground;
  } catch { id = ''; }
  const sample = stable.sample(id, Date.now(), config);
  work = sample.activity;
  if (sample.pending) pendingTimer = setTimeout(() => enqueue(() => reconcile()), sample.pending);
}
function rescan() { enqueue(() => reconcile()); }
chrome.tabs.onActivated.addListener(rescan);
chrome.windows.onFocusChanged.addListener(rescan);
chrome.idle.setDetectionInterval(300);
chrome.idle.onStateChanged.addListener(rescan);

function enqueue(action) {
  sequence = sequence.then(action).catch(error => console.error(error));
}

function connect() {
  if (port) return port;
  const connection = chrome.runtime.connectNative(HOST);
  port = connection;
  connection.onMessage.addListener(response => {
    if (port !== connection) return;
    if (response.event === 'focus') {
      foreground = desktopIds.includes(response.app) ? response.app : '';
      desktopError = response.unavailable ? 'Desktop detection unavailable' : '';
      rescan();
      return;
    }
    status = response.error || 'Discord connected';
    if (response.error) publishedKey = undefined;
  });
  connection.onDisconnect.addListener(() => {
    if (port !== connection) return;
    status = chrome.runtime.lastError?.message || 'Windows companion disconnected';
    foreground = '';
    stable.reset();
    work = null;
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
  const config = await settings();
  await detect(config,enabled);
  const {value, priority, custom, workFirst} = config;
  const monitor = enabled && !away && config.auto && config.desktop && desktopIds.some(id=>!config.disabled.includes(id));
  if (!monitor) { foreground = ''; desktopError = ''; }
  const music = player && !player.track.paused ? player.track : null;
  if (music || work || value !== 'random' || !enabled || away) idleTitle = '';
  else if (!idleTitle) idleTitle = modeNames[Math.floor(Math.random() * modeNames.length)];
  const name = value === 'random' ? idleTitle : value;
  const mode = name === 'mine' ? custom : MODES.find(m => m[0] === name);
  const title = mode?.[0] || (PRESETS.includes(name) ? name : '');
  const fallback = title ? {source:'custom', title, artist:mode?.[1] || 'Custom activity'} : null;
  const track = decide({enabled,away,pin:priority === 'pin' ? fallback : null,workFirst,work,music,fallback});
  if (track?.source === 'custom') {
    // A real app always wins over a similarly named personal mode.
    track.icon = track.app || (value !== 'mine' && Object.hasOwn(MODE_ICONS,title) ? MODE_ICONS[title] : '');
  }
  await chrome.storage.session.set({preview: track});
  let adjusted = track;
  if (track && track === music) {
    const position = track.position + (now - player.received) / 1000 * track.rate;
    adjusted = {...track, position};
  }
  const key = JSON.stringify([track,monitor]);
  if (key !== publishedKey || probe) {
    connect().postMessage({track: adjusted,monitor});
    publishedKey = key;
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.type === 'playback' && sender.tab?.id != null && !sender.tab.incognito && Object.hasOwn(SOURCES, sender.origin) && sender.frameId === 0) {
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
      reply({enabled, preview, status, config, player, work, away, desktopError});
    });
    return true;
  } else if (!sender.tab && message.type === 'control') {
    enqueue(async () => {
      const item = await current();
      if (!item || message.id !== item.id || message.url !== item.track.url ||
          !['toggle','seek'].includes(message.action)) return reply({ok:false});
      try {
        // play() may wait indefinitely for a tab to become visible. Never hold
        // the presence queue while waiting for a media response.
        const response = chrome.tabs.sendMessage(item.id, {
          type:'control', action:message.action, url:item.track.url, fraction:message.fraction
        }, {frameId:0});
        let finished = false;
        const finish = ok => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          reply({ok});
        };
        const timer = setTimeout(() => finish(false), 5000);
        response.then(result => finish(result?.ok === true), () => finish(false));
      } catch { reply({ok:false}); }
    });
    return true;
  } else if (!sender.tab && message.type === 'configure') {
    enqueue(async () => {
      const config = await settings();
      if (message.preferences) {
        const prefs = message.preferences;
        for (const key of ['auto','desktop','workFirst']) {
          if (typeof prefs[key] === 'boolean') config[key] = prefs[key];
        }
        if (Array.isArray(prefs.disabled)) config.disabled = APPS.filter(a=>prefs.disabled.includes(a.id)).map(a=>a.id);
        if (prefs.lines) config.lines = Object.fromEntries(APPS.map(a=>[a.id,label(prefs.lines[a.id]).slice(0,60)]).filter(([,v])=>v));
        if (!config.desktop && desktopIds.includes(work?.app)) stable.reset();
      }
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
  if (change.url || change.status) rescan();
});
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === 'presence') enqueue(() => reconcile(true));
});
chrome.alarms.create('presence', {periodInMinutes: 0.5});
enqueue(() => reconcile(true));
