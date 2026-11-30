const HOST = 'io.github.sanskarixd.mecurrently';
const SOURCE = 'https://music.youtube.com';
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
  const active = enabled ? Object.values(tracks).sort((a, b) => b.changed - a.changed)[0] : null;
  const track = active?.track ?? null;
  await chrome.storage.session.set({preview: track});
  let adjusted = track;
  if (track) {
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
  if (message.type === 'playback' && sender.tab?.id != null && sender.origin === SOURCE && sender.frameId === 0) {
    enqueue(async () => {
      const {tracks = {}} = await chrome.storage.session.get('tracks');
      const previous = tracks[sender.tab.id];
      const track = message.track;
      if (track) {
        const now = Date.now();
        const same = previous && previous.track.title === track.title && previous.track.url === track.url;
        tracks[sender.tab.id] = {track, received: now, changed: same ? previous.changed : now};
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
      reply({enabled, preview, status});
    });
    return true;
  } else if (!sender.tab && message.type === 'sharing' && typeof message.enabled === 'boolean') {
    enqueue(async () => {
      await chrome.storage.local.set({enabled: message.enabled});
      await reconcile(true);
      reply({ok: true});
    });
    return true;
  } else if (!sender.tab && message.type === 'reconnect') {
    enqueue(() => reconcile(true));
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
  if (change.status === 'loading' && change.url && !change.url.startsWith(SOURCE + '/')) removeTab(id);
});
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === 'presence') enqueue(() => reconcile(true));
});
chrome.alarms.create('presence', {periodInMinutes: 0.5});
enqueue(() => reconcile(true));
