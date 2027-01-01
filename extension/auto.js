const appById = new Map(APPS.map(a => [a.id,a]));
const desktopIds = ['figma','code','cursor','slack','canva','gpt','photoshop'];
function website(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.port) return '';
    const app = APPS.find(a => a.hosts.includes(u.hostname));
    if (app?.id === 'docs' && !u.pathname.startsWith('/document/')) return '';
    return app?.id || '';
  } catch { return ''; }
}

function workState() {
  let candidate = '', since = 0, stable = '', line = '';
  return {
    sample(id, now, config) {
      if (!config.auto || !appById.has(id) || config.disabled.includes(id)) id = '';
      if (!config.auto || config.disabled.includes(stable)) stable = '';
      if (candidate !== id) {
        candidate = id;
        since = now;
      }
      if (stable !== candidate && now - since >= 15000) {
        stable = candidate;
        const lines = appById.get(stable)?.lines;
        line = lines ? lines[Math.floor(Math.random()*lines.length)] : '';
      }
      const app = appById.get(stable);
      return {
        pending: stable !== candidate ? Math.max(1,15000 - (now - since)) : 0,
        activity: app ? {source:'custom',app:stable,title:app.title,artist:config.lines[stable] || line} : null
      };
    },
    reset() { candidate = stable = line = ''; since = 0; }
  };
}

function decide({enabled, away, pin, workFirst, work, music, fallback}) {
  if (!enabled || away) return null;
  return pin || (workFirst ? work || music : music || work) || fallback || null;
}
