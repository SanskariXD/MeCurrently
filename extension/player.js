(() => {
  let lastKey = '';
  let lastSent = 0;
  function publish(force = false) {
    const media = document.querySelector('video.html5-main-video') ?? document.querySelector('video');
    const music = location.hostname === 'music.youtube.com';
    const bar = document.querySelector('ytmusic-player-bar');
    const watch = !music && location.pathname === '/watch';
    const metadata = navigator.mediaSession?.metadata;
    const trackId = new URL(location.href).searchParams.get('v');
    const title = music ? metadata?.title || bar?.querySelector('.title')?.textContent?.trim()
      : watch ? document.querySelector('ytd-watch-metadata h1')?.textContent?.trim() || metadata?.title : '';
    const artist = music ? metadata?.artist || bar?.querySelector('.byline a')?.textContent?.trim()
      : document.querySelector('ytd-video-owner-renderer #channel-name a')?.textContent?.trim() || metadata?.artist;
    const ad = document.querySelector('.html5-video-player.ad-showing');
    const track = media && title && !media.paused && !media.ended && !ad ? {
      source: music ? 'music' : 'video', title, artist: artist || '', album: metadata?.album || '',
      art: metadata?.artwork?.at(-1)?.src || (!music && /^[A-Za-z0-9_-]{11}$/.test(trackId || '') ? 'https://i.ytimg.com/vi/' + trackId + '/hqdefault.jpg' : ''),
      url: trackId ? location.origin + '/watch?v=' + encodeURIComponent(trackId) : '',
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
