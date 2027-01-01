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
  const options = {value:fallback, priority:'idle', auto:true, desktop:true, workFirst:true,games:true, disabled:[], lines:{}, ...config};
  if (options.value === 'Figma at 2 AM') options.value = 'Figma';
  // Migrate the old music-first default once. Explicit choices in this version persist.
  if (!options.pickerVersion) options.workFirst = true;
  options.pickerVersion = 1;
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
let desktopApps = [], game = false, desktopReady = false, desktopError = '';
let away = false, work = null, available = [], choice = '', pausedForGame = false, noWindows = false;
let lineId = '', line = '';
async function detect(config, enabled, music) {
  away = true;
  try { away = (await chrome.idle.queryState(300)) === 'locked'; } catch {}
  noWindows = false;
  if (chrome.windows.getAll) {
    try {
      const windows = await chrome.windows.getAll({windowTypes:['normal','popup']});
      noWindows = !windows.some(w=>!w.incognito);
    } catch { noWindows = true; }
  }
  const active = enabled && !away && !noWindows;
  const monitor = active && config.desktop && (config.games || config.auto);
  if (!monitor) { desktopApps=[]; game=false; desktopReady=false; desktopError=''; }
  pausedForGame = monitor && config.games && game;
  const web = new Set();
  if (active && config.auto) {
    const tabs = await chrome.tabs.query({}).catch(()=>[]);
    for (const tab of tabs) if (!tab.incognito && !tab.discarded) {
      const id = website(tab.url);
      if (id) web.add(id);
    }
  }
  available = active && config.auto ? APPS.filter(a=>!config.disabled.includes(a.id) &&
    (web.has(a.id) || desktopApps.includes(a.id))).map(a=>({
      id:a.id, name:a.name, web:web.has(a.id), desktop:desktopApps.includes(a.id)
    })) : [];
  if (active && music) available.push({id:'music',name:'YouTube Music',web:true});
  const waiting = monitor && !desktopReady;
  if (active && !waiting && choice && !available.some(a=>a.id===choice)) choice='';
  const id = choice || (config.workFirst ? available[0]?.id : music ? 'music' : available[0]?.id);
  const app = appById.get(id);
  if (app && lineId !== id) {
    lineId=id;
    line=app.lines[Math.floor(Math.random()*app.lines.length)];
  }
  if (!app && active && !waiting) lineId='';
  work = app ? {source:'custom',app:id,title:app.title,artist:config.lines[id] || line} : null;
  return {monitor,waiting};
}
function rescan() { enqueue(() => reconcile()); }
chrome.tabs.onActivated.addListener(rescan);
chrome.windows.onFocusChanged.addListener(rescan);
chrome.windows.onRemoved?.addListener(rescan);
chrome.windows.onCreated?.addListener(rescan);
chrome.tabs.onCreated?.addListener(rescan);
chrome.tabs.onReplaced?.addListener(rescan);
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
      desktopApps = desktopIds.filter(id=>(response.apps || [response.app]).includes(id));
      game = response.game === true;
      desktopReady = true;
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
    desktopApps = []; desktopReady = false; game = false;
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
  const {value, priority, custom} = config;
  const music = player && !player.track.paused ? player.track : null;
  const {monitor,waiting} = await detect(config,enabled,music);
  if (music || work || value !== 'random' || !enabled || away) idleTitle = '';
  else if (!idleTitle) idleTitle = modeNames[Math.floor(Math.random() * modeNames.length)];
  const name = value === 'random' ? idleTitle : value;
  const mode = name === 'mine' ? custom : MODES.find(m => m[0] === name);
  const title = mode?.[0] || (PRESETS.includes(name) ? name : '');
  const fallback = title ? {source:'custom', title, artist:mode?.[1] || 'Custom activity'} : null;
  const track = decide({enabled,away:away || pausedForGame || noWindows || (waiting && config.games),pin:priority === 'pin' ? fallback : null,workFirst:true,work,music,fallback});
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
      reply({enabled, preview, status, config, player, work, away, desktopError, available, choice, pausedForGame});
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
      if (message.choice !== undefined) {
        if (message.choice !== '' && !available.some(a=>a.id===message.choice)) return reply({ok:false});
        choice=message.choice;
        if (config.priority==='pin') { config.priority='idle'; config.value='off'; }
      }
      if (message.preferences) {
        const prefs = message.preferences;
        for (const key of ['auto','desktop','workFirst','games']) {
          if (typeof prefs[key] === 'boolean') config[key] = prefs[key];
        }
        if (Array.isArray(prefs.disabled)) config.disabled = APPS.filter(a=>prefs.disabled.includes(a.id)).map(a=>a.id);
        if (prefs.lines) config.lines = Object.fromEntries(APPS.map(a=>[a.id,label(prefs.lines[a.id]).slice(0,60)]).filter(([,v])=>v));

      }
      if (message.custom) {
        const [name, line, art] = Array.isArray(message.custom) ? message.custom : [];
        if (!label(name) || !Number.isInteger(art) || art < 0 || art > 8) return reply({ok:false});
        config.custom = [label(name).slice(0,32), label(line).slice(0,60), art];
      }
      if (message.value !== undefined) {
        if (!['off','random',...modeNames,'mine'].includes(message.value) ||
            (message.value === 'mine' && !config.custom)) return reply({ok:false});
        if (message.priority === 'pin') choice='';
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
    if (!tracks[id]) return reconcile();
    delete tracks[id];
    await chrome.storage.session.set({tracks});
    await reconcile();
  });
}
chrome.tabs.onRemoved.addListener(removeTab);
chrome.tabs.onUpdated.addListener((id, change) => {
  if (change.status === 'loading') removeTab(id);
  if (change.url || change.status || change.discarded !== undefined) rescan();
});
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === 'presence') enqueue(() => reconcile(true));
});
chrome.alarms.create('presence', {periodInMinutes: 0.5});
enqueue(() => reconcile(true));
