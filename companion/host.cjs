'use strict';
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');

function encode(payload, opcode) {
  const data = Buffer.from(JSON.stringify(payload));
  const header = Buffer.alloc(opcode === undefined ? 4 : 8);
  if (opcode !== undefined) header.writeUInt32LE(opcode);
  header.writeUInt32LE(data.length, header.length - 4);
  return Buffer.concat([header, data]);
}

const MAX_FRAME = 1024 * 1024;
async function* frames(stream, discord = false) {
  let buffer = Buffer.alloc(0);
  const header = discord ? 8 : 4;
  for await (const chunk of stream) {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= header) {
      const size = buffer.readUInt32LE(header - 4);
      if (size > MAX_FRAME) throw new Error('Message exceeds the size limit');
      if (buffer.length < header + size) break;
      yield {
        opcode: discord ? buffer.readUInt32LE() : undefined,
        value: JSON.parse(buffer.subarray(header, header + size))
      };
      buffer = buffer.subarray(header + size);
    }
  }
  if (buffer.length) throw new Error('Incomplete message');
}

function urlFor(value, allowed) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && allowed(url) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function label(value) {
  return typeof value === 'string' ? value.trim().slice(0, 120) : '';
}

const iconFiles = {
  unavailable:'unavailable.jpg',
  "canva": "canva.png",
  "cat00": "cat00.jpg",
  "cat02": "cat02.jpg",
  "cat05": "cat05.jpg",
  "cat08": "cat08.jpg",
  "cat09": "cat09.jpg",
  "cat10": "cat10.jpg",
  "cat11": "cat11.jpg",
  "cat12": "cat12.jpg",
  "claude": "claude.png",
  "code": "code.png",
  "cursor": "cursor.png",
  "docs": "docs.png",
  "figma": "figma.png",
  "gemini": "gemini.png",
  "github": "github.png",
  "gpt": "gpt.png",
  "leetcode": "leetcode.png",
  "luma": "luma.png",
  "meet": "meet.png",
  "music": "music.png",
  "photoshop": "photoshop.png",
  "slack": "slack.png",
  "vercel": "vercel.png"
};
function iconUrl(key) {
  if (key === 'unavailable') return 'https://raw.githubusercontent.com/SanskariXD/MeCurrently/536aa38edb55c9805ba5b221f20569155740c644/extension/icons/unavailable.jpg';
  if (['premiere','illustrator','blender'].includes(key))
    return 'https://raw.githubusercontent.com/SanskariXD/MeCurrently/fd33dc52f5db53a1c3dd5d5e4a6f8fa79e02ab0f/extension/icons/' + key + '.png';
  if (!Object.hasOwn(iconFiles, key)) return undefined;
  return 'https://raw.githubusercontent.com/SanskariXD/MeCurrently/3956ca54838f75d4a6d1de15a3e7fcfd21a2d16c/extension/icons/' + iconFiles[key];
}

// Public landing pages only. Never forward an active tab or document URL.
const appLinks = new Map([
  ['figma',['Figma','www.figma.com']], ['gpt',['ChatGPT','chatgpt.com']],
  ['slack',['Slack','slack.com']], ['photoshop',['Photoshop','photoshop.adobe.com']],
  ['code',['VS Code','code.visualstudio.com']], ['cursor',['Cursor','cursor.com']],
  ['canva',['Canva','www.canva.com']], ['claude',['Claude','claude.ai']],
  ['gemini',['Gemini','gemini.google.com']], ['github',['GitHub','github.com']],
  ['vercel',['Vercel','vercel.com']], ['leetcode',['LeetCode','leetcode.com']],
  ['meet',['Google Meet','meet.google.com']], ['docs',['Google Docs','docs.google.com']],
  ['premiere',['Premiere Pro','www.adobe.com/products/premiere.html']],
  ['illustrator',['Illustrator','www.adobe.com/products/illustrator.html']],
  ['blender',['Blender','www.blender.org']],
  ['luma',['Luma','luma.com']]
]);
// Only detected IDs choose an app name. A preset with the same icon keeps its title.
const displayNames = new Map([
  ['code','Visual Studio Code'], ['photoshop','Adobe Photoshop'],
]);
function activity(track, now = Date.now()) {
  const title = label(track?.title);
  if (!title) return null;
  if (track.source === 'custom') {
    const result = {type:0,details:title,state:label(track.artist) || 'Custom activity'};
    const extra = typeof track.app === 'string' && /^[a-z]{2,24}$/.test(track.app) && label(track.appName);
    const icon = iconUrl(track.app || track.icon) || (extra &&
      'https://raw.githubusercontent.com/SanskariXD/MeCurrently/3956ca54838f75d4a6d1de15a3e7fcfd21a2d16c/extension/icons/' + track.app + '.png');
    const link = appLinks.get(track.app);
    result.name = displayNames.get(track.app) || link?.[0] || extra || title;
    const url = link ? 'https://' + link[1] + (link[1].endsWith('.html') ? '' : '/') : 'https://github.com/SanskariXD/MeCurrently';
    result.buttons = [{label:link ? 'Open ' + link[0] : 'About MeCurrently', url}];
    result.details_url = url;
    if (icon) result.assets = {large_image:icon,large_text:link?.[0] || title,large_url:url};
    return result;
  }
  const video = track.source === 'video';
  const artist = label(track.artist);
  const result = {name:'YouTube Music', type: 2, details: title, state: artist || 'YouTube Music'};
  const art = urlFor(track.art, url => /(^|\.)(googleusercontent\.com|ytimg\.com)$/.test(url.hostname));
  const badge = iconUrl('music');
  result.assets = art
    ? {large_image:art,large_text:label(track.album) || title,small_image:badge,small_text:'YouTube Music'}
    : {large_image:badge,large_text:'YouTube Music'};
  const link = urlFor(track.url, url => url.hostname === (video ? 'www.youtube.com' : 'music.youtube.com') && url.pathname === '/watch');
  if (link) result.buttons = [{label: video ? 'Open on YouTube' : 'Open in YouTube Music', url: link}];
  const {position, duration, rate} = track;
  if (Number.isFinite(position) && Number.isFinite(duration) && position >= 0 && position < duration && rate > 0 && rate <= 4) {
    const start = now - position / rate * 1000;
    result.timestamps = {start: Math.floor(start / 1000), end: Math.ceil((start + duration / rate * 1000) / 1000)};
  }
  return result;
}

function connectDiscord(endpoint, appId, dial) {
  const socket = dial(endpoint);
  let pending;
  let closed = false;

  function finish(error, value) {
    if (!pending) return;
    const {resolve, reject, timer} = pending;
    pending = undefined;
    clearTimeout(timer);
    if (error) reject(error);
    else resolve(value);
  }

  function call(opcode, body, matches) {
    if (closed) return Promise.reject(new Error('Discord disconnected'));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        finish(new Error('Discord did not respond'));
        socket.destroy();
      }, 2000);
      pending = {resolve, reject, timer, matches};
      socket.write(encode(body, opcode));
    });
  }

  void (async () => {
    try {
      for await (const {opcode, value} of frames(socket, true)) {
        if (opcode === 3) socket.write(encode(value, 4));
        if (opcode === 2) throw new Error(value.message || 'Discord closed the connection');
        if (opcode === 1 && pending?.matches(value)) {
          finish(value.evt === 'ERROR' ? new Error(value.data?.message || 'Discord rejected the activity') : null, value);
        }
      }
    } catch (error) {
      finish(error);
    } finally {
      closed = true;
      finish(new Error('Discord disconnected'));
      socket.destroy();
    }
  })();

  return {
    ready: call(0, {v: 1, client_id: appId}, value => value.evt === 'READY' || value.evt === 'ERROR'),
    set(track) {
      const nonce = randomUUID();
      return call(1, {cmd: 'SET_ACTIVITY', nonce, args: {pid: process.pid, activity: track}}, value => value.nonce === nonce);
    },
    get closed() { return closed; },
    close() { socket.destroy(); }
  };
}

function endpoints() {
  if (process.platform === 'win32') {
    return Array.from({length: 10}, (_, i) => '\\\\.\\pipe\\discord-ipc-' + i);
  }
  const root = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || '/tmp';
  return Array.from({length: 10}, (_, i) => path.join(root, 'discord-ipc-' + i));
}

// A single local observer while desktop detection is enabled. Its stdout is a
// small allowlist of IDs, never window titles, document paths or raw names.
function observe(output, spawn = require('node:child_process').spawn) {
  const directory = require('node:sea').isSea() ? path.dirname(process.execPath) : path.resolve(__dirname,'../windows');
  const child = spawn(path.join(directory,'MeCurrentlyDetector.exe'),[String(process.pid)],
    {windowsHide:true,stdio:['ignore','pipe','ignore']});
  let stopped = false;
  function unavailable() {
    if (stopped) return;
    stopped = true;
    output.write(encode({event:'focus',app:'',unavailable:true}));
  }
  child.once('error',unavailable);
  child.once('exit',unavailable);
  const lines = require('node:readline').createInterface({input:child.stdout});
  lines.on('line',id=>{
    if (stopped) return;
    if (id.startsWith('open:')) {
      const ids = new Set(id.slice(5).split(','));
      const apps = ['figma','code','cursor','slack','canva','gpt','photoshop','premiere','illustrator','blender'].filter(key=>ids.has(key));
      output.write(encode({event:'focus',app:apps[0] || '',apps,game:ids.has('game')}));
      return;
    }
    output.write(encode({event:'focus',app:['figma','code','cursor','slack','canva','gpt','photoshop','premiere','illustrator','blender'].includes(id) ? id : ''}));
  });
  return () => { stopped = true; lines.close(); child.kill(); };
}

async function run(input, output, appId, candidates = endpoints(), dial = net.createConnection) {
  let discord, stop;
  try {
    for await (const {value} of frames(input)) {
      try {
        if (!/^\d{17,22}$/.test(appId)) throw new Error('Run Install.ps1 with your Discord Application ID.');
        if (process.platform === 'win32' && value?.monitor === true) {
          if (!stop) stop = observe(output);
        } else if (stop) {
          stop();
          stop = undefined;
        }
        if (!discord || discord.closed) {
          discord = undefined;
          let lastError;
          for (const endpoint of candidates) {
            const candidate = connectDiscord(endpoint, appId, dial);
            try {
              await candidate.ready;
              discord = candidate;
              break;
            } catch (error) {
              lastError = error;
              candidate.close();
            }
          }
          if (!discord) {
            const unavailable = ['ENOENT', 'ECONNREFUSED'].includes(lastError?.code);
            throw new Error(unavailable ? 'Open Discord Desktop, then retry.' : (lastError?.message || 'Could not connect to Discord Desktop.'));
          }
        }
        await discord.set(activity(value?.track));
        output.write(encode({ok: true}));
      } catch (error) {
        discord?.close();
        discord = undefined;
        output.write(encode({error: error.message}));
      }
    }
  } finally {
    stop?.();
    if (discord && !discord.closed) {
      try { await discord.set(null); } catch {}
    }
    discord?.close();
  }
}

if (require.main === module || require('node:sea').isSea()) {
  const root = process.env.LOCALAPPDATA;
  let appId = '';
  if (root) {
    try {
      appId = JSON.parse(fs.readFileSync(path.join(root, 'MeCurrently', 'config.json'), 'utf8')).applicationId;
    } catch {}
  }
  run(process.stdin, process.stdout, appId).catch(error => {
    process.stderr.write(error.message + '\n');
    process.exitCode = 1;
  });
} else {
  module.exports = {activity, encode, frames, run, observe};
}
