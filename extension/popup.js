const $ = id => document.getElementById(id);
const sharing = $('sharing'), fallback = $('fallback'), art = $('art');
let saving = false;
const formatTime = value => { const seconds = Math.max(0, Math.floor(value || 0)); return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'); };
async function render() {
  try {
    const state = await chrome.runtime.sendMessage({type:'state'});
    if (!saving) { sharing.checked = state.enabled; sharing.disabled = false; fallback.value = state.fallback || 'off'; }
    const track = state.preview;
    const custom = track?.source === 'custom';
    $('source').textContent = custom ? 'CUSTOM ACTIVITY' : track?.source === 'video' ? 'WATCHING · YOUTUBE' : track ? 'LISTENING · YOUTUBE MUSIC' : 'ACTIVITY';
    $('title').textContent = track?.title || (state.enabled ? 'Waiting for activity' : 'Sharing is paused');
    $('artist').textContent = track ? custom ? 'Shown when nothing is playing' : [track.artist, track.album].filter(Boolean).join(' · ') : 'YouTube or YouTube Music';
    $('art-placeholder').textContent = custom ? '✳' : track?.source === 'video' ? '▶' : '♪';
    let showArt = false;
    try {const url = new URL(track?.art);showArt = url.protocol === 'https:' && /(^|\.)(googleusercontent\.com|ytimg\.com)$/.test(url.hostname);} catch {}
    if (showArt) { if (art.getAttribute('src') !== track.art) art.src = track.art; art.hidden = false; }
    else { art.hidden = true; art.removeAttribute('src'); }
    $('art-placeholder').hidden = showArt;
    const progress = track && !custom && Number.isFinite(track.duration) && track.duration > 0;
    $('timeline').hidden = !progress;
    if (progress) { $('progress').style.width = Math.max(0, Math.min(100, track.position / track.duration * 100)) + '%'; $('elapsed').textContent = formatTime(track.position); $('duration').textContent = formatTime(track.duration); }
    $('status').textContent = state.status;
    $('connection-dot').classList.toggle('online', state.status === 'Discord connected');
  } catch { $('status').textContent = 'Could not reach the extension.'; }
}
art.addEventListener('error', () => { art.hidden = true; $('art-placeholder').hidden = false; });
async function change(message) { saving = true; sharing.disabled = true; fallback.disabled = true; try { await chrome.runtime.sendMessage(message); } finally { saving = false; fallback.disabled = false; await render(); } }
sharing.addEventListener('change', () => change({type:'sharing', enabled:sharing.checked}));
fallback.addEventListener('change', () => change({type:'fallback', value:fallback.value}));
$('reconnect').addEventListener('click', () => chrome.runtime.sendMessage({type:'reconnect'}).catch(()=>{}));
setInterval(render, 800); render();
