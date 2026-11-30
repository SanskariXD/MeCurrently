(() => {
  let lastKey = '';
  let lastSent = 0;
  function publish(force = false) {
    const media = document.querySelector('video.html5-main-video') ?? document.querySelector('video');
    const bar = document.querySelector('ytmusic-player-bar');
    const metadata = navigator.mediaSession?.metadata;
    const trackId = new URL(location.href).searchParams.get('v');
    const title = metadata?.title || bar?.querySelector('.title')?.textContent?.trim();
    const artist = metadata?.artist || bar?.querySelector('.byline a')?.textContent?.trim();
    const ad = document.querySelector('.html5-video-player.ad-showing');
    const track = media && title && !media.paused && !media.ended && !ad ? {
      title, artist: artist || '', album: metadata?.album || '',
      art: metadata?.artwork?.at(-1)?.src || '',
      url: trackId ? 'https://music.youtube.com/watch?v=' + encodeURIComponent(trackId) : '',
      position: media.currentTime, duration: media.duration, rate: media.playbackRate
    } : null;
    const key = JSON.stringify(track && [track.title, track.artist, track.url, track.art, track.rate]);
    if (!force && key === lastKey && (!track || Date.now() - lastSent < 10000)) return;
    lastKey = key;
    lastSent = Date.now();
    chrome.runtime.sendMessage({type: 'playback', track}).catch(() => {});
  }

  for (const event of ['playing', 'pause', 'ended', 'seeked', 'ratechange', 'loadedmetadata', 'emptied']) {
    document.addEventListener(event, eventObject => {
      if (eventObject.target instanceof HTMLMediaElement) publish(true);
    }, true);
  }
  setInterval(publish, 2000);
  publish();
})();
