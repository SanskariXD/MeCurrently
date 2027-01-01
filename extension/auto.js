const appById = new Map(APPS.map(a => [a.id,a]));
const desktopIds = ['figma','code','cursor','slack','canva','gpt','photoshop','premiere','illustrator','blender'];
function website(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.port) return '';
    const app = APPS.find(a => a.hosts.includes(u.hostname));
    if (app?.id === 'docs' && !u.pathname.startsWith('/document/')) return '';
    return app?.id || '';
  } catch { return ''; }
}

function decide({enabled, away, pin, workFirst, work, music, fallback}) {
  if (!enabled || away) return null;
  return pin || (workFirst ? work || music : music || work) || fallback || null;
}
