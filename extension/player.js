(() => {
  let lastKey = '';
  let lastSent = 0;
  let currentUrl;
  let playedMedia, playedKey;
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
    // Retain the controls after a seek to zero, without picking up untouched previews.
    const identity = JSON.stringify([trackId, title]);
    if (!media || media.ended || media !== playedMedia || identity !== playedKey) {
      playedMedia = playedKey = undefined;
    }
    if (media && title && !ad && !media.ended && (!media.paused || media.currentTime > 0)) {
      playedMedia = media;
      playedKey = identity;
    }
    const track = media && title && media === playedMedia && !media.ended && !ad ? {
      paused: media.paused, source: music ? 'music' : 'video', title, artist: artist || '', album: metadata?.album || '',
      art: metadata?.artwork?.at(-1)?.src || (!music && /^[A-Za-z0-9_-]{11}$/.test(trackId || '') ? 'https://i.ytimg.com/vi/' + trackId + '/hqdefault.jpg' : ''),
      url: trackId ? location.origin + '/watch?v=' + encodeURIComponent(trackId) : '',
      position: media.currentTime, duration: media.duration, rate: media.playbackRate
    } : null;
    currentUrl = track?.url;
    const key = JSON.stringify(track && [track.paused, track.title, track.artist, track.url, track.art, track.rate]);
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
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type !== 'control' || sender.tab) return;
    const media = document.querySelector('video.html5-main-video') ?? document.querySelector('video');
    publish();
    if (!media || message.url !== currentUrl || currentUrl === undefined) return reply({ok:false});
    if (message.action === 'toggle') {
      if (media.paused) {
        media.play().then(() => reply({ok:true}), () => reply({ok:false}));
        return true;
      }
      media.pause();
    } else if (message.action === 'seek' && Number.isFinite(media.duration) &&
               Number.isFinite(message.fraction) && message.fraction >= 0 && message.fraction <= 1) {
      media.currentTime = media.duration * message.fraction;
    } else return reply({ok:false});
    publish(true);
    reply({ok:true});
  });
  setInterval(publish, 2000);
  publish();
})();
