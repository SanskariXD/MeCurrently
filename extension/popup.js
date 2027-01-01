const $ = id => document.getElementById(id);
function iconPath(key) {
  return 'icons/' + key + (key.startsWith('cat') || key === 'unavailable' ? '.jpg' : '.png');
}
function setIcon(element,key) {
  element.style.backgroundImage = 'url("' + iconPath(key) + '")';
  element.style.backgroundPosition = 'center';
  element.style.backgroundSize = 'cover';
}
const deck = document.querySelector('.deck');
const send = message => chrome.runtime.sendMessage(message);
let items = MODES.slice(), index = 0, selected, config, player, dragging = false, timer, loading = 0;
function note(text) {
  clearTimeout(timer);
  $('notice').textContent = text;
  $('notice').hidden = false;
  timer = setTimeout(() => $('notice').hidden = true, 2300);
}
function choose(i) {
  index = (i + items.length) % items.length;
  selected = index === MODES.length ? 'mine' : items[index][0];
  $('mode').textContent = $('mode').title = items[index][0];
  $('line').textContent = $('line').title = items[index][1] || 'Custom activity';
  [...deck.children].forEach((tile,n) => {
    let d = (n - index + items.length) % items.length;
    if (d > items.length / 2) d -= items.length;
    const a = Math.abs(d), visible = a <= 2, style = tile.style;
    style.setProperty('--x', Math.sign(d) * [0,72,129][Math.min(a,2)] + 'px');
    style.setProperty('--y', [0,7,14][Math.min(a,2)] + 'px');
    style.setProperty('--angle', d * 10 + 'deg');
    style.setProperty('--scale', [1,.88,.72][Math.min(a,2)]);
    style.zIndex = 4-a;
    style.opacity = visible ? 1 : 0;
    style.filter = 'brightness(' + [1,.85,.44][Math.min(a,2)] + ')';
    style.pointerEvents = visible ? 'auto' : 'none';
    tile.tabIndex = visible ? 0 : -1;
    tile.setAttribute('aria-hidden', String(!visible));
    tile.setAttribute('aria-pressed', String(!a));
  });
  updateActions();
}
function updateActions() {
  const set = config?.value === selected && config?.priority === $('priority').value;
  $('apply').textContent = set ? 'Mode set ✓' : 'Set mode';
  $('shuffle').classList.toggle('active',config?.value === 'random');
  $('shuffle').setAttribute('aria-pressed',String(config?.value === 'random'));
  $('clear').hidden = !config || config.value === 'off';
}
function build() {
  items = config.custom ? [...MODES,config.custom] : MODES.slice();
  deck.replaceChildren();
  items.forEach(([name,,art],i) => {
    const tile = document.createElement('button');
    tile.className = 'tile';
    tile.style.backgroundPosition = (art % 3) * 50 + '% ' + Math.floor(art / 3) * 50 + '%';
    if (i < MODES.length && Object.hasOwn(MODE_ICONS,name)) setIcon(tile,MODE_ICONS[name]);
    tile.setAttribute('aria-label',name);
    tile.title = name;
    tile.onclick = () => { if (!swiped) choose(i); };
    deck.append(tile);
  });
  choose(index);
}
let start, swiped = false;
deck.onpointerdown = e => {start = e.clientX;swiped = false;};
document.addEventListener('pointerup', e => {
  if (start != null && Math.abs(e.clientX - start) > 25) {
    swiped = true;
    choose(index + (start > e.clientX ? 1 : -1));
    setTimeout(() => swiped = false, 250);
  }
  start = null;
});
document.addEventListener('pointercancel', () => start = null);
deck.onkeydown = e => {
  if (['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();
    choose(index + (e.key === 'ArrowLeft' ? -1 : 1));
    deck.focus();
  }
};
$('prev').onclick = () => choose(index-1);
$('next').onclick = () => choose(index+1);
$('priority').onchange = updateActions;
const stamp = n => Math.floor(n/60) + ':' + String(Math.floor(n%60)).padStart(2,'0');
function clock() {
  const t = player?.track;
  if (!t || !t.duration || dragging) return;
  const position = Math.max(0,Math.min(t.duration,t.position + (t.paused ? 0 : (Date.now()-player.received)/1000*t.rate)));
  $('elapsed').textContent = stamp(position);
  $('duration').textContent = stamp(t.duration);
  $('seek').value = 1000*position/t.duration;
  $('seek').style.setProperty('--pos',position/t.duration*100+'%');
}
function media() {
  const t = player?.track;
  $('title').textContent = $('title').title = t?.title || 'Nothing playing';
  $('artist').textContent = t?.artist || (t ? '' : 'Start a song or video');
  $('service').textContent = !t ? 'Now playing' : 'YouTube Music';
  $('toggle').hidden = !t;
  $('toggle').setAttribute('aria-label', t?.paused ? 'Play' : 'Pause');
  $('glyph').setAttribute('d',t?.paused ? 'M6 3L21 12L6 21Z' : 'M6 4h4v16H6zM14 4h4v16h-4z');
  $('launch').hidden = !!t;
  $('transport').hidden = !(t?.duration > 0);
  $('open').hidden = true;
  if (/^https:\/\/(music|www)\.youtube\.com\/watch\?v=/.test(t?.url)) {
    $('open').href = t.url;
    $('open').hidden = false;
  }
  const art = $('art');
  const src = /^https:\/\/([a-z0-9-]+\.)*(googleusercontent\.com|ytimg\.com)\//i.test(t?.art) ? t.art : '';
  if ((art.getAttribute('src') || '') !== src) {
    art.hidden = true;
    if (src) art.src = src;
    else art.removeAttribute('src');
  }
  clock();
}
$('art').onload = () => $('art').hidden = false;
$('art').onerror = () => $('art').hidden = true;
async function refresh() {
  const s = await send({type:'state'});
  const first = !config;
  const changed = JSON.stringify(config?.custom) !== JSON.stringify(s.config.custom);
  config = s.config;
  now(s);
  if (first) {
    $('priority').value = config.priority;
    index = config.value === 'mine' && config.custom ? MODES.length : Math.max(0, MODES.findIndex(m => m[0] === config.value));
  }
  if (first || changed) build();
  if (!dragging) {player = s.player;media();}
  $('share').checked = s.enabled;
  $('share').disabled = false;
  const connected = s.status === 'Discord connected';
  const summary = config.value === 'mine' ? config.custom?.[0] : config.value === 'random' ? 'Shuffle' : config.value;
  $('connection').textContent = !s.enabled ? 'Sharing off' : !connected ? 'Retry · ' + s.status :
    s.desktopError || 'Discord connected' + (config.value !== 'off' && config.priority !== 'pin' ? '  /  Fallback · ' + summary : '');
  $('connection').title = $('connection').textContent + ' — Click to retry';
  updateActions();
}
async function act(message, feedback) {
  const control = message.type === 'control';
  if (loading && !control && message.type !== 'sharing') return;
  if (!control) loading++;
  try {
    const result = await send(message);
    if (!result?.ok) throw Error();
    await refresh();
    if (feedback) note(feedback);
  } catch {note('Could not update. Reopen the tab and try again.');}
  finally {if (!control) loading--;}
}
$('apply').onclick = () => act({type:'configure',value:selected,priority:$('priority').value},
  !$('share').checked ? 'Mode saved · Sharing is off' : $('priority').value === 'pin' ? 'Mode pinned' : 'Shown when no app or music is active');
$('clear').onclick = () => act({type:'configure',value:'off'},'Mode cleared');
$('shuffle').onclick = () => {
  $('priority').value = 'idle';
  act({type:'configure',value:'random'},'Shuffle when no app or music is active');
};
$('share').onchange = () => act({type:'sharing',enabled:$('share').checked});
$('connection').onclick = () => act({type:'reconnect'},'Retrying connection');
function control(action) {
  if (!player) return;
  act({type:'control',action,id:player.id,url:player.track.url,fraction:Number($('seek').value)/1000});
}
$('toggle').onclick = () => control('toggle');
$('seek').oninput = () => {
  dragging = true;
  $('seek').style.setProperty('--pos',$('seek').value/10+'%');
  $('elapsed').textContent = stamp($('seek').value*player.track.duration/1000);
};
$('seek').onchange = () => {dragging = false;control('seek');};
$('seek').onblur = () => dragging = false;
$('edit').onclick = () => {
  $('customTitle').value = config?.custom?.[0] || '';
  $('customLine').value = config?.custom?.[1] || '';
  $('editor').showModal();
};
$('cancel').onclick = () => $('editor').close();
$('form').onsubmit = async e => {
  e.preventDefault();
  const name = $('customTitle').value.trim();
  if (!name) return $('customTitle').focus();
  await act({type:'configure',custom:[name,$('customLine').value.trim(),items[index][2]]});
  if (config?.custom?.[0] === name) {
    $('editor').close();
    choose(MODES.length);
    $('edit').textContent = 'Edit mine';
  }
};
function showSettings() {
  if (!config) return;
  $('auto').checked = config.auto;
  $('desktop').checked = config.desktop;
  $('games').checked = config.games;
  $('games').disabled = !config.desktop;
  $('order').value = config.workFirst ? 'work' : 'music';
  $('apps').replaceChildren();
  for (const app of APPS) {
    const row = document.createElement('label');
    row.className = 'check';
    const logo = document.createElement('img');
    logo.alt = '';
    logo.src = iconPath(app.id);
    row.append(logo, app.name);
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.id = 'allow-' + app.id;
    box.checked = !config.disabled.includes(app.id);
    row.append(box);
    const line = document.createElement('input');
    line.type = 'text';
    line.maxLength = 60;
    line.id = 'line-' + app.id;
    line.setAttribute('aria-label',app.name + ' second line');
    line.placeholder = app.lines[0];
    line.value = config.lines[app.id] || '';
    $('apps').append(row,line);
  }
  $('settings').showModal();
  $('settings').scrollTop = 0;
}
$('rules').onclick = showSettings;
function showPicker(s) {
  const picker = $('autoLink');
  const rows = [['', 'Auto']];
  if (s.config.priority === 'pin') rows.push(['pinned','Pinned']);
  for (const item of s.available || []) {
    const origin = item.web && item.desktop ? 'Browser + Windows' : item.web ? 'Browser' : 'Windows';
    rows.push([item.id,item.name + ' · ' + origin]);
  }
  if (s.player?.track.paused) rows.push(['paused','YouTube Music · Paused']);
  const key = JSON.stringify(rows);
  if (picker.dataset.rows !== key) {
    picker.replaceChildren();
    for (const [id,text] of rows) {
      const option = document.createElement('option');
      option.value=id;
      option.textContent=text;
      option.disabled=id==='paused' || id==='pinned';
      picker.append(option);
    }
    picker.dataset.rows=key;
  }
  picker.value=s.config.priority==='pin' ? 'pinned' : s.choice || '';
  $('choiceLabel').textContent = picker.value === 'pinned' ? 'Pinned' : picker.value ? 'Selected' : 'Auto';
  picker.disabled=!s.enabled || s.away || s.pausedForGame;
  picker.title=picker.selectedOptions[0]?.textContent || 'Choose what to share on Discord';
}
$('autoLink').onchange = () => {
  const choice=$('autoLink').value;
  $('priority').value='idle';
  act({type:'configure',choice}, choice ? 'Selected until closed or paused' : 'Automatic selection restored');
};
$('desktop').onchange=()=>{ $('games').disabled=!$('desktop').checked; };
$('dismiss').onclick = () => $('settings').close();
$('options').onsubmit = async event => {
  event.preventDefault();
  const preferences = {
    games:$('games').checked, auto:$('auto').checked, desktop:$('desktop').checked, workFirst:$('order').value === 'work',
    disabled:APPS.filter(a => !$('allow-'+a.id).checked).map(a => a.id),
    lines:Object.fromEntries(APPS.map(a => [a.id,$('line-'+a.id).value.trim()]))
  };
  $('settings').close();
  await act({type:'configure',preferences},'Settings saved');
};
function now(s) {
  const a = s.preview;
  const app = APPS.find(x => x.id === a?.app);
  const text = !s.enabled ? 'Sharing off' : s.away ? 'Screen locked' : s.pausedForGame ? 'Paused for game' :
    a?.source === 'custom' ? a.title : a ? 'Listening to YouTube Music' : 'No activity';
  $('nowTitle').textContent = text;
  const info = !s.enabled ? 'Playback controls still work' : s.away ? 'Resumes when you return' : s.pausedForGame ? 'Discord handles game activity' :
    !a ? 'Play music or open a supported app' : a.source === 'custom' ? a.artist : 'Track details and playback progress';
  $('nowLine').textContent = $('nowLine').title = info;
  showPicker(s);
  const badge = $('badge');
  badge.hidden = !a || !s.enabled || s.away;
  if (badge.hidden) return;
  const music = a.source !== 'custom';
  const manual = s.config.value === 'mine' ? s.config.custom : MODES.find(m=>m[0]===a.title);
  const key = music ? 'music' : app?.id || a.icon ||
    (s.config.value !== 'mine' && Object.hasOwn(MODE_ICONS,a.title) ? MODE_ICONS[a.title] : '');
  badge.title = music ? 'YouTube Music' : app?.name || a.title;
  if (key) setIcon(badge,key);
  else {
    const art = manual?.[2] || 0;
    badge.style.backgroundImage = '';
    badge.style.backgroundSize = '';
    badge.style.backgroundPosition = (art%3)*50+'% '+Math.floor(art/3)*50+'%';
  }
}

async function poll() {
  if (!loading) {
    try {await refresh();$('edit').textContent = config.custom ? 'Edit mine' : '＋ Create';}
    catch { $('connection').textContent = 'Extension unavailable · Retry'; }
  }
  setTimeout(poll,1000);
}
poll();
setInterval(clock,300);
