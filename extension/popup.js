const sharing = document.querySelector('#sharing');
const status = document.querySelector('#status');
const title = document.querySelector('#title');
const artist = document.querySelector('#artist');
const art = document.querySelector('#art');
let saving = false;

async function render() {
  try {
    const state = await chrome.runtime.sendMessage({type: 'state'});
    if (!saving) {
      sharing.checked = state.enabled;
      sharing.disabled = false;
    }
    const track = state.preview;
    title.textContent = track?.title || (state.enabled ? 'Waiting for music' : 'Sharing is paused');
    artist.textContent = track ? [track.artist, track.album].filter(Boolean).join(' · ') : 'YouTube Music';
    const url = track?.art || '';
    const showArt = /^https:\/\/[a-z\d.-]+\.(googleusercontent\.com|ytimg\.com)\//i.test(url);
    if (showArt && art.getAttribute('src') !== url) {
      art.src = url;
      art.hidden = false;
    } else if (!showArt) {
      art.hidden = true;
      art.removeAttribute('src');
    }
    status.textContent = state.status;
  } catch {
    status.textContent = 'Could not reach the extension. Reload it and try again.';
  }
}

art.addEventListener('error', () => { art.hidden = true; });
sharing.addEventListener('change', async () => {
  saving = true;
  sharing.disabled = true;
  try {
    await chrome.runtime.sendMessage({type: 'sharing', enabled: sharing.checked});
  } finally {
    saving = false;
    await render();
  }
});
document.querySelector('#reconnect').addEventListener('click', () => {
  chrome.runtime.sendMessage({type: 'reconnect'}).catch(() => {});
});
setInterval(render, 800);
render();
