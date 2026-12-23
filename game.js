{
// ---------- LANGUAGE ----------
let lang = 'en', sayNow = '', hudKey = '';
const tr = s => WORDS[s]?.[lang] ?? s;
const label = (el, key) => { el.dataset.t = key; el.textContent = tr(key); };
function setLang(l, keep) {
  lang = LANGS[l] ? l : 'en'; document.documentElement.lang = lang; document.title = tr('Lantern Keeper');
  document.querySelector('#title h1').innerHTML = tr('Lantern<br>Keeper');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = tr(e.dataset.t);
  for (const e of document.querySelectorAll('[data-a]')) e.setAttribute('aria-label', tr(e.dataset.a));
  for (const b of document.querySelectorAll('.langs button')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
  if (sayNow) document.getElementById('say').textContent = tr(sayNow);
  hudKey = '';
  if (keep) try { localStorage.setItem('lantern-keeper-lang', lang); } catch {}
}
function firstLang() {
  try { const l = localStorage.getItem('lantern-keeper-lang'); if (LANGS[l]) return l; } catch {}
  return (navigator.languages || []).map(l => l.slice(0, 2)).find(l => LANGS[l]) || 'en';
}
for (const e of document.querySelectorAll('button,p,h2')) if (WORDS[e.textContent]) e.dataset.t = e.textContent;
for (const e of document.querySelectorAll('[aria-label]')) if (WORDS[e.ariaLabel]) e.dataset.a = e.ariaLabel;
for (const box of document.querySelectorAll('.langs')) for (const l in LANGS) {
  const b = document.createElement('button'); b.textContent = LANGS[l]; b.lang = l; b.dataset.lang = l; b.onclick = () => setLang(l, true); box.append(b);
}

// ---------- STATE ----------
const $ = id => document.getElementById(id);
const KEY = 'lantern-keeper-1';
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const hash = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchy = matchMedia('(hover: none)').matches;
const C = { plum: '#3a2747', paper: '#fff6e3', sun: '#ffce4a', coral: '#ee5f4e', wood: '#c98549', wood2: '#e3a763', grass: '#7fbf5a', grass2: '#5fa04a', sand: '#f6d999' };
const fresh = () => ({ x: spot.P.x, y: spot.P.y, last: { ...spot.P }, hand: 1, placed: [], snailLit: false, second: false, awake: {} });
let S = fresh();                       // everything worth saving
let mode = 'title';                    // title, play, scene, pan, finale, party
let time = 0, face = 1, walk = 0, fall = 0, pop = 0, sound = true;
const snail = { i: 0, dir: 1, wait: 2, x: trail[0].x, y: trail[0].y };
const grow = { 1: 0, 2: 0, 3: 0, all: 0 };       // how far color has spread, in tiles
const cam = { x: S.x, y: S.y, z: 1 };
const seen = {};                                  // 0..1 pop-in for each forgotten thing
const bits = [];                                  // sparkles, splashes, confetti
const forgotten = [], land = [], trees = [];
cell.forEach((r, y) => r.forEach((c, x) => {
  if (c === 'o' || c === 'H') forgotten.push({ x, y, c, k: x + ',' + y });
  if (/[.HKTR]/.test(c)) land.push({ x, y });
  if (c === 'T' || c === 'R') trees.push({ x, y, c });
}));
const zoneCells = z => { const out = []; cell.forEach((r, y) => r.forEach((c, x) => { if (c !== '~' && (z === 'all' || zoneOf[y][x] === z)) out.push({ x, y }); })); return out; };
const areas = { 1: zoneCells(1), 2: zoneCells(2), 3: zoneCells(3), all: zoneCells('all') };
areas[1].push({ x: 27, y: 18 }, { x: 28, y: 18 }); areas[2].push({ x: 21, y: 11 }, { x: 21, y: 12 });   // the boat and the loaf wake with their owners
const lights = () => S.snailLit ? [...S.placed, { x: snail.x, y: snail.y, snail: true }] : S.placed;
const awakeCount = () => [1, 2, 3].filter(z => S.awake[z]).length;
const owned = () => S.hand + S.placed.length + (S.snailLit ? 1 : 0);
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }

// ---------- SOUND ----------
let ac, bus, step = 0, nextAt = 0;
const SCALE = [0, 2, 4, 7, 9], note = n => 261.63 * 2 ** ((Math.floor(n / 5) * 12 + SCALE[((n % 5) + 5) % 5]) / 12);
const TUNE = [4, , 5, 6, , 5, 4, , 2, , 4, 5, , , , , 4, , 5, 7, , 6, 5, , 6, , 4, 5, , , , ,];
const BASS = [-5, , , , -5, , -3, , -2, , , , -3, , , ,];
function startSound() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    bus = ac.createGain(); bus.gain.value = sound ? .5 : 0;
    const echo = ac.createDelay(1), back = ac.createGain(); echo.delayTime.value = .36; back.gain.value = .28;
    bus.connect(ac.destination); bus.connect(echo); echo.connect(back); back.connect(echo); back.connect(ac.destination);
    nextAt = ac.currentTime + .1;
  } catch { ac = null; }
}
function pluck(f, t, len, vol, type = 'triangle') {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0004, t + len);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + .02);
}
function music() {                      // each villager brings one part of the tune back
  if (!ac || ac.state !== 'running') return;
  if (nextAt < ac.currentTime - 1) nextAt = ac.currentTime + .05;
  while (nextAt < ac.currentTime + .2) {
    const s = step % 32, a = S.awake, quiet = mode === 'finale';
    if (!quiet) {
      if (s % 16 === 0) pluck(note(2), nextAt, 2.4, .1, 'sine');
      if (s % 16 === 10) pluck(note(4), nextAt, 2, .07, 'sine');
      if (a[1] && BASS[s % 16] !== undefined) pluck(note(BASS[s % 16]) / 1, nextAt, .8, .16);
      if (a[2] && TUNE[s] !== undefined) pluck(note(TUNE[s]), nextAt, .7, .12);
      if (a[3] && s % 4 === 2) pluck(note(7 + (s / 4 | 0) % 3), nextAt, 1.4, .05, 'sine');
      if (mode === 'party' && s % 2 === 0) pluck(note(TUNE[s] ?? 2) * 2, nextAt, .25, .05);
    }
    step++; nextAt += mode === 'party' ? .19 : .27;
  }
}
const sfx = (list, gap = .08, vol = .16, type) => ac && list.forEach((n, i) => pluck(note(n), ac.currentTime + i * gap, .6, vol, type));

// ---------- WORDS ----------
let sayUntil = 0;
function show(t) { if (t === sayNow) return; sayNow = t; if (t) $('say').textContent = tr(t); $('say').classList.toggle('off', !t); }
function toast(t, s = 4) { sayUntil = time + s; show(t); }
const once = {};
function guide() {                      // gentle hints that depend on where you are
  if (time < sayUntil) return;
  const n = awakeCount();
  if (mode !== 'play') return show('');
  if (!S.second) {
    if (S.y < 19.4) return show('A second light is asleep in the square.');
    if (S.placed.length) return show(S.y > 21.500 && !near(21, 21, S.placed[0]) ? 'Closer to the water. Your light must reach the bridge.' : 'The bridge remembers. Cross it.');
    if (S.y < 22.8) return show('Your glow shows an old bridge. Leave your light here to make it real.');
    return show(touchy ? 'Drag anywhere to walk. Something is up by the water.' : 'Walk with the arrow keys. Something is up by the water.');
  }
  if (n === 0 && S.placed.some(l => l.y > 19) && S.hand === 1) return show('Let one light hold the bridge while you fetch the other.');
  if (n === 0 && S.hand === 2 && S.x > 15 && S.y < 19.500) return show('Two lights. Someone used to fish in the west.');
  if (n === 2 && !S.snailLit && S.y < 9 && S.x < 25 && S.x > 20) return show('That snail looks strong enough to carry a light.');
  if (n === 3 && mode === 'play' && S.x > 15.500 && S.x < 26.500 && S.y > 12.500) return show('The great lantern is waiting for your last light.');
  show('');
}
function bigHint() {
  const z = zoneOf[Math.round(S.y)]?.[Math.round(S.x)], n = awakeCount();
  if (!S.second) return 'Stand at the edge of the water, right by the dotted planks, and leave your light. Then walk across.';
  if (n === 3) return 'Go back to the square and give your last light to the great lantern.';
  if (n === 0 && z !== 1) return S.placed.length ? 'Leave the light you carry on a bridge plank or on the far side. The bridge will stay while you go back for the other one.' : 'Leave the square by the west side. Tobb lives there.';
  if (z === 1) return 'Move your lights in turns: leave one ahead, go back for the one behind. You can leave a light on a plank too.';
  if (n === 1 && z !== 2) return 'Tobb’s boat is moored on the east side of the square. Walk across it.';
  if (n === 2 && z !== 3) return 'Pim’s giant loaf floats north of the square. Walk across it.';
  if (z === 2) return S.x > 41 ? 'One step from the plank is too close, because your light wakes the hedge as well. Leave it one step further back.' : 'A hedge only blocks you while a light is near it. Take the light away and it forgets to be there.';
  if (z === 3) return S.x > 31 ? 'Leave one light at the foot of the bridge, then look right. A light left in that little side corner reaches the plank but not the hedge.' : 'Stand next to the snail and give it a light. Then walk beside it, and take the light back at the far end.';
  return 'Follow the paper moth. It knows where you are needed.';
}

// ---------- WHAT THE BUTTON DOES ----------
const tile = () => ({ x: Math.round(S.x), y: Math.round(S.y) });
const nextTo = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1;
function choice() {
  const t = tile(), z = [1, 2, 3].find(z => !S.awake[z] && nextTo(t, spot[z]));
  if (z && S.hand) return { do: 'wake', z, label: 'Light the lamp', cls: 'lampy' };
  if (nextTo(t, spot.G) && awakeCount() === 3 && !S.awake.all && owned()) return { do: 'finale', label: 'Give your light', cls: 'lampy' };
  const j = S.placed.findIndex(l => nextTo(t, l));
  if (j >= 0) return { do: 'take', j, label: 'Take light', cls: 'take' };
  const close = Math.hypot(snail.x - S.x, snail.y - S.y) <= 1.6;
  if (close && S.snailLit) return { do: 'unsnail', label: 'Take light', cls: 'take' };
  if (close && S.hand) return { do: 'snail', label: 'Give to snail', cls: '' };
  if (S.hand) return { do: 'leave', label: 'Leave light', cls: '' };
  return { do: 'none', label: 'No light', cls: 'no' };
}
function act() {
  if (mode !== 'play' || fall > 0) return;
  const c = choice(), t = tile();
  const drops = rest => at(t.x, t.y) === 'o' && !walkable(t.x, t.y, rest, S.awake);
  const refuse = () => { toast('Not that one. You are standing on its memory.', 3); sfx([0, -1], .1, .12); };
  if (c.do === 'wake') return wake(c.z);
  if (c.do === 'finale') return finale();
  if (c.do === 'take') {
    if (drops(lights().filter(l => l !== S.placed[c.j]))) return refuse();
    const l = S.placed.splice(c.j, 1)[0]; S.hand++; sfx([5, 3]); sparkle(l.x, l.y - .4, 6, C.sun);
  } else if (c.do === 'unsnail') {
    if (drops(S.placed)) return refuse();
    S.snailLit = false; S.hand++; sfx([5, 3]);
  } else if (c.do === 'snail') { S.snailLit = true; S.hand--; sfx([3, 5, 6]); toast('The snail is honored. Walk with it.', 3.500); }
  else if (c.do === 'leave') {
    S.placed.push(t); S.hand--; sfx([2, 4, 6]); sparkle(t.x, t.y - .3, 10, C.sun); pop = 1;
    if (!once.h && forgotten.some(f => f.c === 'H' && !S.awake[zoneOf[f.y][f.x]] && near(f.x, f.y, t))) { once.h = 1; toast('Your light remembers hedges, too.', 4.500); }
  } else return;
  save();
}
function wake(z) {
  S.awake[z] = true; S.placed = []; S.snailLit = false; S.hand = z === 3 ? 1 : 2;   // each keeps one, two of them give one back
  save(); sfx([0, 2, 4, 5, 7], .1, .16); sparkle(spot[z].x, spot[z].y - 1, 30, C.sun);
  mode = 'watch'; show('');
  setTimeout(() => playScene(z), 1500);
}
const OPENS = { 1: { x: 27.500, y: 18, t: 'Tobb’s fish spat out a light. And Tobb lent you his boat, in the east.' }, 2: { x: 21, y: 11.500, t: 'There was a light baked inside. And the loaf floats, so now you can go north.' }, 3: { x: 21, y: 16, t: 'Everyone is back. One light left, and one great lantern.' } };
let pan = null;
function afterScene(z) {
  const o = OPENS[z]; mode = 'pan'; pan = { ...o, until: time + 4.2 }; toast(o.t, 7);
  setTimeout(() => sparkle(o.x, o.y, 24, C.sun), 1300);
}
function goHome() {
  S.hand = owned(); S.placed = []; S.snailLit = false;
  const p = S.second ? { x: 21, y: 18 } : spot.P; S.x = p.x; S.y = p.y; S.last = { x: p.x, y: p.y }; fall = 0; save();
}

// ---------- THE ENDING ----------
let fin = null;
function finale() {
  S.hand = 0; S.placed = []; S.snailLit = false; mode = 'finale'; fin = { t: 0, k: 0 };
  sfx([4, 2, 0], .3, .14, 'sine'); show(''); S.last = { x: 21, y: 18 };
}
const WALKIN = { 1: [[14, 18], [18.800, 17.600]], 2: [[29, 18], [23.200, 17.600]], 3: [[21, 9], [20, 14.600]] };
function runFinale(dt) {
  fin.t += dt; const t = fin.t;
  S.x = lerp(S.x, 21, dt * 1.500); S.y = lerp(S.y, 18.300, dt * 1.500);
  const cue = (k, at, f) => { if (fin.k === k && t > at) { fin.k++; f(); } };
  cue(0, 1.500, () => toast('You gave away every light you had.', 4));
  cue(1, 6.500, () => { toast('So they brought theirs.', 5); sfx([0, 2, 4, 5], .5, .12, 'sine'); });
  cue(2, 13, () => { S.awake.all = true; S.hand = 1; save(); sfx([0, 2, 4, 5, 7, 9], .1, .18); toast('The island had not only forgotten itself.', 4); burst(60); });
  cue(3, 17.500, () => { toast('It had forgotten you.', 4); burst(40); });
  cue(4, 22, () => { mode = 'party'; $('end').hidden = false; $('stay').focus(); $('hud').hidden = $('menuBtn').hidden = true; });
}
const guestAt = z => { const [a, b] = WALKIN[z], k = fin ? clamp((fin.t - 6 - z * .5) / 5, 0, 1) : 1, e = k * k * (3 - 2 * k); return { x: lerp(a[0], b[0], e), y: lerp(a[1], b[1], e), moving: k > 0 && k < 1 }; };

// ---------- PARTICLES ----------
function sparkle(x, y, n, color) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = .6 + Math.random() * 2; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, g: 2, life: .6 + Math.random() * .7, t: 0, color, r: .05 + Math.random() * .06 }); } }
function burst(n) { if (calm) n = n / 4 | 0; const p = [C.coral, C.sun, '#2fa7b3', '#7a62b8', C.paper]; for (let i = 0; i < n; i++) bits.push({ x: 21 + (Math.random() - .5) * 13, y: 10.500 + Math.random() * 3, vx: Math.random() - .5, vy: .3, g: .25, life: 5 + Math.random() * 3, t: 0, color: p[i % 5], r: .09, flip: Math.random() * 9 }); }

// ---------- INPUT ----------
const keys = {}, stick = { on: false, id: 0, ox: 0, oy: 0, x: 0, y: 0 };
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
addEventListener('keydown', e => {
  if (e.code === 'Escape' && !e.repeat) { if (!$('menu').hidden) closeMenu(); else openMenu(); return; }
  if (!$('menu').hidden || !['play', 'pan', 'party', 'watch'].includes(mode) || !$('end').hidden) return;
  if (KEYS[e.code]) { keys[KEYS[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Space' || (e.code === 'Enter' && document.activeElement !== $('menuBtn'))) { e.preventDefault(); if (!e.repeat) act(); }
});
addEventListener('keyup', e => { if (KEYS[e.code]) keys[KEYS[e.code]] = false; });
const letGo = () => { for (const k in keys) keys[k] = false; stick.on = false; };
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', () => { letGo(); if (document.hidden) { save2(); ac?.suspend(); } else if (mode !== 'title') ac?.resume(); });
const save2 = () => { if (mode !== 'title') save(); };
const view = $('view');
view.addEventListener('pointerdown', e => { if (stick.on || mode === 'title') return; Object.assign(stick, { on: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); try { view.setPointerCapture(e.pointerId); } catch {} });
view.addEventListener('pointermove', e => {
  if (!stick.on || e.pointerId !== stick.id) return;
  let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const d = Math.hypot(dx, dy), m = 52;
  if (d > m) { stick.ox += dx * (1 - m / d); stick.oy += dy * (1 - m / d); dx *= m / d; dy *= m / d; }
  stick.x = dx / m; stick.y = dy / m;
});
for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, e => { if (e.pointerId === stick.id) stick.on = false; });
view.addEventListener('contextmenu', e => e.preventDefault());
$('act').addEventListener('pointerdown', e => { e.preventDefault(); act(); });
$('act').addEventListener('click', e => { if (e.detail === 0) act(); });

// ---------- WALKING ----------
const SPEED = 3.7, HALF = .27;
function walkBy(dt) {
  let vx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), vy = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
  if (stick.on && Math.hypot(stick.x, stick.y) > .18) { vx = stick.x; vy = stick.y; }
  const m = Math.hypot(vx, vy);
  if (m < .01) { walk = 0; return; }
  const sp = SPEED * (stick.on ? clamp(m * 1.25, .45, 1) : 1); vx *= sp / m; vy *= sp / m;
  walk += dt * sp * 2.6; if (Math.abs(vx) > .4) face = Math.sign(vx);
  const ls = lights(), ok = (x, y) => walkable(x, y, ls, S.awake);
  // a corner may stay in the tile it is already in, but may only enter tiles that can be walked on
  const free = (ax, ay, bx, by) => { const x = Math.round(bx), y = Math.round(by); return (Math.round(ax) === x && Math.round(ay) === y) || ok(x, y); };
  const tryX = d => { const e = Math.sign(d) * HALF; if ([-HALF, HALF].every(o => free(S.x + e, S.y + o, S.x + d + e, S.y + o))) { S.x += d; return true; } return false; };
  const tryY = d => { const e = Math.sign(d) * HALF; if ([-HALF, HALF].every(o => free(S.x + o, S.y + e, S.x + o, S.y + d + e))) { S.y += d; return true; } return false; };
  const t = tile();
  if (vx && !tryX(vx * dt) && Math.abs(vx) >= Math.abs(vy) * .8) {         // slide into narrow bridges instead of catching on corners
    const n = [0, Math.sign(S.y - t.y)].find(o => ok(t.x + Math.sign(vx), t.y + o) && (o === 0 || Math.abs(S.y - t.y) > .2));
    if (n !== undefined) { const g = t.y + n - S.y; tryY(clamp(g, -SPEED * dt, SPEED * dt)); vy = 0; }
  }
  if (vy && !tryY(vy * dt) && Math.abs(vy) >= Math.abs(vx) * .8) {
    const n = [0, Math.sign(S.x - t.x)].find(o => ok(t.x + o, t.y + Math.sign(vy)) && (o === 0 || Math.abs(S.x - t.x) > .2));
    if (n !== undefined) { const g = t.x + n - S.x; tryX(clamp(g, -SPEED * dt, SPEED * dt)); }
  }
}

// ---------- EACH MOMENT ----------
let saveIn = 3;
function update(dt) {
  time += dt;
  if (!calm || mode !== 'title') {
    if (snail.wait > 0) snail.wait -= dt;
    else { snail.i += snail.dir * dt * 1.15; if (snail.i <= 0 || snail.i >= trail.length - 1) { snail.i = clamp(snail.i, 0, trail.length - 1); snail.dir *= -1; snail.wait = 2.600; } }
    snail.x = trail[0].x + snail.i;
  }
  const ls = lights();
  for (const f of forgotten) { const on = isReal(f.x, f.y, ls, S.awake); seen[f.k] = clamp((seen[f.k] || 0) + (on ? dt * 4 : -dt * 5), 0, 1); }
  for (const z of [1, 2, 3]) if (S.awake[z]) grow[z] = Math.min(40, grow[z] + dt * 6);
  if (S.awake.all) grow.all = Math.min(60, grow.all + dt * 7);
  pop = Math.max(0, pop - dt * 3);
  if (mode === 'play' || mode === 'party') {
    if (fall > 0) { fall -= dt; if (fall <= 0) { S.x = S.last.x; S.y = S.last.y; } }
    else {
      if ($('end').hidden) walkBy(dt);
      const t = tile();
      if (at(t.x, t.y) === '.') S.last = t;
      else if (at(t.x, t.y) === 'o' && !walkable(t.x, t.y, ls, S.awake)) { fall = .9; sparkle(S.x, S.y, 16, '#d8f5f2'); sfx([-2, -5], .09, .2); toast('Splash. The bridge forgot you were on it.', 3); }
      if (!S.second && Math.hypot(S.x - spot.L.x, S.y - spot.L.y) < .75) { S.second = true; S.hand++; save(); sfx([2, 4, 5, 7], .09); sparkle(spot.L.x, spot.L.y - .3, 20, C.sun); toast('Now you have two lights.', 2.500); }
    }
    if ((saveIn -= dt) < 0) { saveIn = 3; save(); }
  }
  if (mode === 'finale') runFinale(dt);
  if (mode === 'pan' && time > pan.until) { mode = 'play'; pan = null; }
  if (mode === 'party' && Math.random() < dt * 2) burst(3);
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > b.life) bits.splice(i, 1); }
  const goal = pan || S, k = 1 - Math.exp(-dt * (pan ? 2.2 : 5));
  cam.x = lerp(cam.x, goal.x, k); cam.y = lerp(cam.y, goal.y - (mode === 'title' ? .2 : .3), k);
  cam.z = lerp(cam.z, mode === 'title' ? 1.35 : mode === 'finale' || mode === 'party' ? .82 : 1, 1 - Math.exp(-dt * 1.600));
  guide(); hud(); music();
}
function hud() {
  const c = choice(), k = [owned(), S.hand, awakeCount(), c.label, c.cls, mode].join();
  if (k === hudKey) return; hudKey = k;
  $('lamps').innerHTML = Array.from({ length: Math.max(1, owned()) }, (_, i) => `<svg viewBox="0 0 28 28"><circle class="lamp ${i < S.hand ? 'in' : ''}" cx="14" cy="14" r="9"/></svg>`).join('');
  [...$('folk').children].forEach((e, i) => e.classList.toggle('on', !!S.awake[i + 1]));
  const b = $('act'); b.className = c.cls; b.hidden = mode !== 'play'; b.innerHTML = tr(c.label) + `<small>${tr('Space')}</small>`;
}

// ---------- DRAWING: helpers. One unit is one tile. ----------
const g = view.getContext('2d'), mask = document.createElement('canvas'), mg = mask.getContext('2d');
let vw = 0, vh = 0, dpr = 1, T = 60;
function resize() {
  vw = innerWidth; vh = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  view.width = vw * dpr; view.height = vh * dpr; mask.width = Math.ceil(vw / 2); mask.height = Math.ceil(vh / 2);
  T = clamp(Math.min(vw / 8, vh / 9.500), 38, 92);
}
addEventListener('resize', resize); resize();
function contour(set) {                 // turns tiles into one soft, hand-cut outline
  const has = new Set(set.map(c => c.x + ',' + c.y)), out = new Map(), path = new Path2D();
  const add = (a, b, c, d) => { const k = a + ',' + b; if (!out.has(k)) out.set(k, []); out.get(k).push([c, d]); };
  for (const { x, y } of set) {
    if (!has.has(x + ',' + (y - 1))) add(x, y, x + 1, y);
    if (!has.has((x + 1) + ',' + y)) add(x + 1, y, x + 1, y + 1);
    if (!has.has(x + ',' + (y + 1))) add(x + 1, y + 1, x, y + 1);
    if (!has.has((x - 1) + ',' + y)) add(x, y + 1, x, y);
  }
  while (out.size) {
    const first = out.keys().next().value; let cur = first, prev = null; const pts = [];
    do {
      const [cx, cy] = cur.split(',').map(Number), opts = out.get(cur);
      let i = 0;
      if (opts.length > 1 && prev) i = opts.findIndex(([nx, ny]) => (cx - prev[0]) * (ny - cy) - (cy - prev[1]) * (nx - cx) > 0);
      const n = opts.splice(Math.max(0, i), 1)[0]; if (!opts.length) out.delete(cur);
      pts.push([cx - .5 + (hash(cx, cy) - .5) * .24, cy - .5 + (hash(cy, cx) - .5) * .24]); prev = [cx, cy]; cur = n.join();
    } while (cur !== first);
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], N = pts.length;
    path.moveTo(...mid(pts[N - 1], pts[0]));
    pts.forEach((p, i) => path.quadraticCurveTo(...p, ...mid(p, pts[(i + 1) % N])));
    path.closePath();
  }
  return path;
}
const isBeach = c => c.y >= 22;
const landPath = contour(land), grassPath = contour(land.filter(c => !isBeach(c)));
function shape(c, color, pts) { c.fillStyle = color; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); }
function dot(c, color, x, y, rx, ry = rx, rot = 0) { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); }
function box(c, color, x, y, w, h, r = .08) { c.fillStyle = color; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); }
function arc(c, color, w, x, y, r, a, b) { c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); }
function line(c, color, w, ...p) { c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
function put(c, x, y, s, f, flip = 1) { c.save(); c.translate(x, y); c.scale(s * flip, s); f(c); c.restore(); }
const SHADE = 'rgba(40,20,60,.22)';
function eyes(c, y, open = true, dx = .03) { for (const s of [-1, 1]) open ? dot(c, C.plum, dx + s * .075, y, .024, .034) : arc(c, C.plum, .02, dx + s * .075, y - .01, .032, .2, Math.PI - .2); }

// ---------- DRAWING: who lives here ----------
function keeper(c, o = {}) {
  const b = o.walk ? Math.abs(Math.sin(o.walk)) * .06 : Math.sin(time * 2) * .012, sway = o.walk ? Math.sin(o.walk) * .06 : 0;
  dot(c, SHADE, .03, .02, .3, .1);
  c.translate(0, -b); c.rotate(sway);
  box(c, C.plum, -.13, -.13, .1, .14, .03); box(c, C.plum, .04, -.13, .1, .14, .03);
  shape(c, '#b93f3a', [-.3, -.08, -.17, -.6, .2, -.6, .31, -.08]);
  shape(c, C.coral, [-.25, -.11, -.15, -.62, .17, -.62, .25, -.09, .08, -.14, -.06, -.08]);
  c.fillStyle = '#d84c41'; c.beginPath(); c.moveTo(-.25, -.62); c.quadraticCurveTo(-.3, -1.08, .02, -1.06); c.quadraticCurveTo(.3, -1.04, .26, -.62); c.quadraticCurveTo(0, -.5, -.25, -.62); c.fill();
  shape(c, '#d84c41', [-.1, -1.02, -.32, -1.1, -.16, -.86]);
  dot(c, '#ffd9b5', .05, -.76, .17, .165); eyes(c, -.76, true, .07); dot(c, '#f59f8b', -.04, -.69, .03); dot(c, '#f59f8b', .19, -.69, .03);
  shape(c, C.sun, [-.18, -.58, .22, -.58, .2, -.5, -.16, -.5]);
  if (o.lantern !== undefined) { line(c, C.wood, .045, .22, -.3, .36, -.78, .46, -.74); lantern(c, .46, -.6, .9, o.lantern > 0); }
}
function lantern(c, x, y, s, lit) {
  put(c, x, y, s, c => { box(c, C.plum, -.07, -.17, .14, .05, .02); box(c, lit ? C.sun : '#cfc5c9', -.1, -.13, .2, .24, .06); if (lit) dot(c, '#fffbe0', 0, 0, .05, .075); box(c, C.plum, -.09, .1, .18, .04, .02); });
}
function fish(c, hat) { c.fillStyle = '#ff9a5c'; c.beginPath(); c.moveTo(-.26, 0); c.quadraticCurveTo(0, -.24, .2, 0); c.quadraticCurveTo(0, .24, -.26, 0); c.fill(); shape(c, C.coral, [.14, 0, .36, -.15, .3, 0, .36, .15]); dot(c, C.plum, -.13, -.03, .025); if (hat) { box(c, C.plum, -.14, -.17, .2, .03, .01); box(c, C.plum, -.1, -.3, .12, .14, .02); } }
function loaf(c, w, h) { box(c, SHADE, -w / 2 + .05, -h + .1, w, h, Math.min(w, h) * .45); box(c, '#b96a2c', -w / 2, -h, w, h, Math.min(w, h) * .45); box(c, '#dd9444', -w / 2 + w * .04, -h, w * .92, h * .86, Math.min(w, h) * .42); const n = 3; for (let i = 0; i < n; i++) { const x = (i - 1) * w * .26; line(c, '#fbe0a6', Math.min(w, h) * .09, x - w * .05, -h * .78, x + w * .05, -h * .38); } }
function tobb(c, t, o = {}) {           // sorry, fish
  const p = t % 6, bow = !o.party && p > 2.600 && p < 4 ? Math.sin((p - 2.600) / 1.400 * Math.PI) * .45 : 0, hop = o.party ? Math.abs(Math.sin(t * 5)) * .08 : 0;
  dot(c, SHADE, .03, .02, .34, .1); c.translate(0, -hop);
  box(c, '#27566b', -.17, -.2, .13, .21, .04); box(c, '#27566b', .05, -.2, .13, .21, .04);
  c.save(); c.translate(0, -.18); c.rotate(bow);
  box(c, '#22798a', -.27, -.5, .56, .54, .2); box(c, '#35a5b0', -.25, -.5, .5, .5, .2); box(c, C.sun, -.25, -.2, .5, .07, .02);
  dot(c, '#f7c79c', .03, -.62, .22, .2); dot(c, '#fff', .05, -.5, .2, .14); eyes(c, -.66, bow < .1, .05); dot(c, '#ec9276', .06, -.58, .05, .04);
  box(c, C.sun, -.26, -.8, .56, .07, .03); dot(c, C.sun, .02, -.82, .17, .13);
  if (!o.noRod) line(c, C.wood, .04, .2, -.25, .62, -.86);
  c.restore();
  if (o.noRod) return put(c, .42, -.75 + Math.sin(t * 5) * .06, .9, c => fish(c, true));
  if (p < 2.600) { line(c, '#fff', .014, .62, -1.030, .8, -.02); }
  else if (p < 4) { line(c, '#fff', .014, .62, -.95, .72, -.55); put(c, .74, -.42, .9, c => { c.rotate(1.3 + Math.sin(t * 9) * .1); fish(c); }); }
  else if (p < 5) { const k = p - 4; put(c, .74 + k * .25, -.42 - Math.sin(k * Math.PI) * .5 + k * .5, .9, c => { c.rotate(k * 3); fish(c, true); }); }
}
function pim(c, t, o = {}) {            // one loaf too big
  const b = Math.abs(Math.sin(t * (o.party ? 5 : 2.500))) * .05;
  dot(c, SHADE, .03, .02, .34, .1); c.translate(0, -b);
  c.fillStyle = '#8c4f9f'; c.beginPath(); c.moveTo(-.34, 0); c.quadraticCurveTo(-.34, -.62, 0, -.64); c.quadraticCurveTo(.34, -.62, .34, 0); c.fill();
  c.fillStyle = C.paper; c.beginPath(); c.moveTo(-.2, -.02); c.quadraticCurveTo(-.2, -.46, .03, -.46); c.quadraticCurveTo(.25, -.44, .25, -.02); c.fill();
  dot(c, '#8a4b32', 0, -.75, .25, .23); dot(c, '#b56f4c', .03, -.71, .2, .19); eyes(c, -.73, true, .05); arc(c, C.plum, .022, .06, -.68, .05, .3, Math.PI - .3);
  dot(c, '#f08d77', -.08, -.66, .035); dot(c, '#f08d77', .19, -.66, .035);
  for (const s of [-1, 1]) line(c, '#b56f4c', .07, s * .27, -.4, s * .3, -.92);
  put(c, 0, -.9, 1 + Math.sin(t * 2.500) * .05, c => loaf(c, 1.05, .42));
}
function osk(c, t, o = {}) {            // asleep, and on time
  const br = Math.sin(t * 1.800);
  dot(c, SHADE, .03, .02, .32, .1);
  box(c, '#46377a', -.15, -.16, .12, .17, .04); box(c, '#46377a', .05, -.16, .12, .17, .04);
  box(c, '#5e4a9c', -.24, -.68, .5, .58, .2); box(c, '#7a62b8', -.22, -.68 - br * .015, .45, .56, .2);
  c.save(); c.translate(0, -.66); c.rotate(.18 + br * .05);
  dot(c, '#f3cda8', .02, -.14, .2, .19); eyes(c, -.13, false, .05); dot(c, '#e8ac86', .08, -.07, .045);
  shape(c, '#fff', [-.05, -.02, .2, -.02, .1, .26]);
  c.fillStyle = C.coral; c.beginPath(); c.moveTo(-.2, -.2); c.quadraticCurveTo(-.05, -.46, .22, -.2); c.fill(); shape(c, C.coral, [-.17, -.24, -.46, -.08, -.04, -.36]); dot(c, C.paper, -.45, -.06, .06);
  c.restore();
  for (let i = 0; i < 3; i++) { const k = (t * .4 + i / 3) % 1; c.globalAlpha *= 1; c.save(); c.globalAlpha = Math.sin(k * Math.PI); c.translate(.25 + k * .5, -.95 - k * .6); const s = .06 + k * .06; line(c, C.paper, .035, -s, -s, s, -s, -s, s, s, s); c.restore(); }
}
const FOLK = { 1: tobb, 2: pim, 3: osk };
function snailArt(c, dir, lit) {
  dot(c, SHADE, 0, .16, .5, .1); c.scale(dir, 1);
  c.fillStyle = '#f2b38a'; c.beginPath(); c.moveTo(-.5, .15); c.quadraticCurveTo(.1, .02, .36, -.2); c.quadraticCurveTo(.62, -.3, .58, -.02); c.quadraticCurveTo(.5, .2, .1, .18); c.closePath(); c.fill();
  line(c, '#f2b38a', .04, .46, -.18, .44, -.42); line(c, '#f2b38a', .04, .54, -.18, .6, -.4); dot(c, C.plum, .44, -.44, .035); dot(c, C.plum, .6, -.42, .035);
  dot(c, '#a24f7c', -.08, -.14, .34); dot(c, '#cf6f9b', -.08, -.16, .28); arc(c, '#a24f7c', .05, -.08, -.16, .15, 0, 4.8);
  if (lit) lantern(c, -.08, -.55, 1.2, true);
}
function tree(c, x, y) {
  const h = hash(x, y), s = .9 + h * .25, w = calm ? 0 : Math.sin(time * 1.200 + x) * .02, tone = h > .5 ? ['#2f7d5b', '#469a63', '#6cb866'] : ['#c4602f', '#e27f3c', '#f5a54f'];
  dot(c, SHADE, .1, .05, .5, .16); c.scale(s, s); box(c, '#7a4a3a', -.08, -.45, .16, .5, .03);
  [0, 1, 2].forEach(i => { const wd = .56 - i * .12, yy = -.3 - i * .34, k = w * (i + 1); shape(c, SHADE, [-wd + k + .04, yy + .06, k + .04, yy - .62, wd + k + .04, yy + .06]); shape(c, tone[i], [-wd + k, yy, k, yy - .66, wd + k, yy, wd * .5 + k, yy + .06, k, yy - .01, -wd * .5 + k, yy + .06]); });
}
function rock(c, x) { dot(c, SHADE, .06, .1, .42, .14); shape(c, '#7f7790', [-.4, .12, -.32, -.26, 0, -.46, .3, -.28, .4, .12]); shape(c, '#a79fb4', [-.32, .06, -.24, -.24, 0, -.42, .08, -.1]); }
function house(c, z, on) {
  const p = { 1: ['#e8f1ea', '#2b8c98', '#1f6d79'], 2: ['#ffe2b8', '#c65a7c', '#a04462'], 3: ['#e9ddf5', '#6a55a8', '#4e3d85'] }[z];
  dot(c, SHADE, .15, .34, .9, .2);
  box(c, SHADE, -.58, -.72, 1.3, 1.1, .04); box(c, p[0], -.62, -.8, 1.24, 1.16, .05);
  if (z === 2) { box(c, '#a04462', .3, -1.75, .22, .6, .03); for (let i = 0; i < 3; i++) if (on) { const k = (time * .3 + i / 3) % 1; c.save(); c.globalAlpha = (1 - k) * .8; dot(c, C.paper, .41 + k * .2, -1.8 - k * .8, .1 + k * .12); c.restore(); } }
  if (z === 3) { box(c, '#4e3d85', -.28, -2.2, .56, .9, .04); box(c, '#2f2352', -.2, -2.05, .4, .5, .2); c.save(); c.translate(0, -2); c.rotate(on ? Math.sin(time * 1.800) * .35 : 0); shape(c, C.sun, [-.05, 0, .05, 0, .13, .3, -.13, .3]); dot(c, C.wood, 0, .33, .04); c.restore(); shape(c, '#4e3d85', [-.4, -2.15, 0, -2.6, .4, -2.15]); }
  shape(c, p[2], [-.84, -.66, 0, -1.6, .84, -.66]); shape(c, p[1], [-.84, -.74, 0, -1.66, .84, -.74, .5, -.7, .1, -.76, -.4, -.7]);
  box(c, '#7a4a3a', -.4, -.34, .36, .7, .16); dot(c, C.sun, -.12, 0, .035);
  box(c, C.plum, .12, -.42, .38, .36, .06); box(c, on ? C.sun : '#8d8799', .16, -.38, .3, .28, .04); line(c, C.plum, .03, .31, -.38, .31, -.1);
  line(c, C.plum, .04, .62, -.62, .84, -.62, .84, -.5); lantern(c, .84, -.34, 1.150, on);
}
function greatLantern(c, on) {
  dot(c, SHADE, .1, .2, .75, .22); box(c, '#8b7f9c', -.55, 0, 1.100, .28, .06); box(c, '#a99fb8', -.42, -.16, .84, .22, .05); box(c, '#5a4568', -.09, -1.2, .18, 1.1, .03);
  const w = calm ? 0 : Math.sin(time) * .03; c.translate(0, -1.200); c.rotate(w);
  box(c, C.plum, -.26, -1.18, .52, .12, .04); dot(c, on ? '#f0a832' : '#b9b0bd', 0, -.6, .54, .5); dot(c, on ? C.sun : '#cfc7d1', 0, -.6, .42, .5); dot(c, on ? '#fff3b8' : '#ded7de', 0, -.6, .2, .5); box(c, C.plum, -.26, -.14, .52, .1, .04); shape(c, C.coral, [-.05, -.05, .05, -.05, .09, .25, -.09, .25]);
}
function plank(c, x, y, k, z) {
  const flat = 'o.H'.includes(at(x - 1, y)) || 'o.H'.includes(at(x + 1, y)), up = 'oH.'.includes(at(x, y - 1)) && 'oH.'.includes(at(x, y + 1)) && !(at(x - 1, y) === 'o' || at(x + 1, y) === 'o');
  const e = k < 1 ? k * (2.200 - 1.200 * k) : 1; c.save(); c.translate(x, y); c.rotate((up ? Math.PI / 2 : 0) + (1 - k) * .5 + (hash(x, y) - .5) * .08); c.scale(e, e); c.globalAlpha = Math.min(1, k * 2);
  box(c, 'rgba(20,20,60,.25)', -.46, -.32, 1.02, .82, .06);
  for (let i = 0; i < 3; i++) box(c, i % 2 ? C.wood2 : '#d6964f', -.51 + i * .345, -.42 + hash(x + i, y) * .05, .32, .84, .05);
  for (const s of [-.26, .26]) line(c, '#a5683a', .05, -.45, s, .45, s); c.restore();
}
function hedge(c, k, soft) {
  if (soft) { for (const [i, col] of [[-1, C.coral], [0, C.sun], [1, '#fff']]) { dot(c, C.grass2, i * .26, .16, .13, .08); dot(c, col, i * .26, .04 + Math.abs(i) * .06, .09); } return; }
  c.scale(k, k * (1 + (1 - k) * .4)); dot(c, SHADE, .06, .3, .56, .18);
  dot(c, '#1f5a49', 0, .02, .54, .42); for (const [x, y, r] of [[-.28, -.22, .3], [.24, -.26, .32], [0, -.42, .3]]) { dot(c, '#1f5a49', x + .03, y + .05, r); dot(c, '#2f7a5c', x, y, r); }
  for (let i = 0; i < 7; i++) { const a = i * 2.4, x = Math.cos(a) * .36, y = -.15 + Math.sin(a) * .3; shape(c, '#f3dfe6', [x - .04, y + .04, x + .02, y - .12, x + .06, y + .04]); }
}
function boat(c) { dot(c, 'rgba(20,20,60,.25)', .1, .35, 1.400, .35); c.fillStyle = '#a8443c'; c.beginPath(); c.moveTo(-1.4, -.35); c.quadraticCurveTo(-1.1, .6, 0, .58); c.quadraticCurveTo(1.1, .6, 1.4, -.35); c.fill(); box(c, C.coral, -1.300, -.42, 2.600, .74, .3); box(c, '#e9b06b', -1.150, -.34, 2.300, .56, .22); for (let i = -2; i < 3; i++) line(c, '#c98549', .035, i * .4, -.3, i * .4, .18); }

// ---------- DRAWING: the island ----------
function waves(c, x0, y0, x1, y1) {
  c.fillStyle = '#1b8494'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let r = Math.floor(y0 / 1.500) - 1; r * 1.500 < y1 + 1; r++) {
    const y = r * 1.500, off = (calm ? 0 : Math.sin(time * .4 + r) * .5) + (r % 2) * .8;
    for (const [d, col] of [[.09, 'rgba(10,50,80,.16)'], [0, r % 2 ? '#2a98a5' : '#2390a0']]) {
      c.fillStyle = col; c.beginPath(); c.moveTo(x0, y + 1 + d);
      const s = Math.floor((x0 - off) / 1.600) * 1.600 + off; c.lineTo(s, y + d);
      for (let x = s; x < x1 + 1.600; x += 1.600) c.quadraticCurveTo(x + .8, y - .42 + d, x + 1.600, y + d);
      c.lineTo(x1 + 2, y + 1.800); c.lineTo(x0, y + 1.800); c.fill();
    }
  }
}
function wobble(c, x, y, r, seed) {
  for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, q = r * (1 + .025 * Math.sin(a * 5 + seed) + .02 * Math.sin(a * 9 + seed * 2)); i ? c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : c.moveTo(x + q, y); }
  c.closePath();
}
let glow = 2.9;
function lightShapes(extra) {           // every place that has its color back right now
  const p = new Path2D(), breathe = calm ? 0 : Math.sin(time * 1.700) * .05;
  const R = mode === 'title' ? 3.300 : S.awake.all ? 3 : mode === 'finale' ? 0 : S.hand === 2 ? 3.300 : S.hand === 1 ? 2.900 : 1.150;
  glow = lerp(glow, R, .08);
  if (glow > .1) wobble(p, S.x, S.y - .3, glow + breathe + extra, 1);
  lights().forEach((l, i) => wobble(p, l.x, l.y, 2.950 + breathe + extra, i * 2 + 3));
  if (!S.second) wobble(p, spot.L.x, spot.L.y - .1, .6 + breathe + extra, 4);
  if (mode === 'finale') for (const z of [1, 2, 3]) if (fin.t > 6 + z * .5) { const q = guestAt(z); wobble(p, q.x, q.y - .3, Math.min(2.200, (fin.t - 6 - z * .5) * 2) + extra, z); }
  for (const z of [1, 2, 3, 'all']) if (grow[z] > 0) { const o = spot[z] || spot.G; for (const c of areas[z]) if (Math.hypot(c.x - o.x, c.y - o.y) < grow[z]) { const r = 1.450 + extra; p.moveTo(c.x + r, c.y); p.arc(c.x, c.y, r, 0, TAU); } }
  return p;
}
let gloom = 0;
function draw() {
  const s = T * cam.z, ox = vw / 2 - cam.x * s, oy = vh * (mode === 'title' ? .6 : .5) - cam.y * s;
  const x0 = -ox / s - 1, y0 = -oy / s - 1, x1 = (vw - ox) / s + 1, y1 = (vh - oy) / s + 2.500;
  const inView = o => o.x > x0 - 1.500 && o.x < x1 + 1.500 && o.y > y0 - 1.500 && o.y < y1 + 1.500;
  g.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  waves(g, x0, y0, x1, y1);
  // land, as stacked sheets of paper
  const st = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(landPath); };
  st('rgba(120,220,210,.35)', 1.500); st('rgba(170,235,220,.4)', .95);
  g.save(); g.translate(.1, .24); g.fillStyle = g.strokeStyle = 'rgba(15,40,70,.32)'; g.lineWidth = .5; g.fill(landPath); g.stroke(landPath); g.restore();
  g.save(); g.translate(0, .1); g.fillStyle = '#d9ac68'; g.fill(landPath); st('#d9ac68', .5); g.restore();
  g.fillStyle = C.sand; g.fill(landPath); st(C.sand, .5);
  g.save(); g.translate(.02, .06); g.fillStyle = 'rgba(120,80,30,.25)'; g.fill(grassPath); g.restore();
  g.fillStyle = C.grass; g.fill(grassPath); g.strokeStyle = '#98d06c'; g.lineWidth = .05; g.stroke(grassPath);
  // the square
  dot(g, 'rgba(60,40,20,.2)', 21.050, 16.500, 3.250, 2.350); dot(g, '#f0cf97', 21, 16.400, 3.200, 2.300); dot(g, '#e4b97d', 21, 16.400, 2.350, 1.700); dot(g, '#f7dfae', 21, 16.400, 1.500, 1.100);
  for (const c of land) if (inView(c) && !isBeach(c)) { const h = hash(c.x * 3, c.y); if (at(c.x, c.y) === '.' && h > .55 && Math.hypot((c.x - 21) / 3.600, (c.y - 16.400) / 2.700) > 1) { const px = c.x + (h - .75) * .9, py = c.y + (hash(c.y, c.x) - .5) * .5; if (h > .86) { dot(g, h > .93 ? '#fff' : C.sun, px, py, .07); dot(g, h > .93 ? C.sun : C.coral, px, py, .03); } else line(g, C.grass2, .035, px - .07, py - .1, px, py, px + .08, py - .12); } }
  else if (inView(c) && hash(c.x, c.y * 2) > .7) dot(g, '#e2b673', c.x + .2, c.y, .05, .03);
  // things that come and go with light
  if (S.awake[2] && grow[2] > 6) put(g, 21, 12.700, 1, c => loaf(c, 1.250, 2.600));
  if (S.awake[1] && grow[1] > 6) put(g, 27.500, 18.050, 1, boat);
  for (const f of forgotten) if (f.c === 'o' && seen[f.k] > 0 && inView(f)) plank(g, f.x, f.y, seen[f.k]);
  // everything that stands up, back to front
  const stand = [];
  const add = (y, f) => stand.push({ y, f });
  for (const t of trees) if (inView(t)) add(t.y, () => put(g, t.x, t.y + .2, 1, c => t.c === 'T' ? tree(c, t.x, t.y) : rock(c, t.x)));
  for (const f of forgotten) if (f.c === 'H' && inView(f)) { const z = zoneOf[f.y][f.x]; if (S.awake[z] || S.awake.all) add(f.y, () => put(g, f.x, f.y, 1, c => hedge(c, 1, true))); else if (seen[f.k] > 0) add(f.y, () => put(g, f.x, f.y, 1, c => hedge(c, seen[f.k]))); }
  const party = mode === 'finale' || S.awake.all;
  for (const z of [1, 2, 3]) {
    add(spot[z].y, () => put(g, spot[z].x, spot[z].y, 1, c => house(c, z, !!S.awake[z])));
    if (party) { const q = guestAt(z); if (!fin || fin.t > 6) add(q.y, () => put(g, q.x, q.y + .2 - (q.moving ? Math.abs(Math.sin(time * 7)) * .07 : 0), 1, c => { FOLK[z](c, time + z, { party: S.awake.all, noRod: true }); if (!S.awake.all) lantern(c, -.42, -.3, 1.100, true); }, z === 2 ? -1 : 1)); }
    else if (S.awake[z]) { const q = { 1: [1.950, 13.300, -1], 2: [40.700, 12.300, 1], 3: [35.300, 2.300, 1] }[z]; add(q[1], () => put(g, q[0], q[1], 1, c => FOLK[z](c, time), q[2])); }
  }
  add(spot.G.y, () => put(g, spot.G.x, spot.G.y, 1, c => greatLantern(c, !!S.awake.all || mode === 'finale' && fin.t < .6)));
  for (const l of S.placed) add(l.y - .05, () => put(g, l.x, l.y, 1, c => { dot(c, SHADE, .05, .2, .22, .08); lantern(c, 0, .02 - (l === S.placed.at(-1) ? pop * .3 : 0), 1.500, true); }));
  if (!S.second) add(spot.L.y, () => put(g, spot.L.x, spot.L.y + Math.sin(time * 2) * .05, 1, c => { dot(c, SHADE, .05, .22, .22, .08); lantern(c, 0, 0, 1.400, true); }));
  add(snail.y, () => put(g, snail.x, snail.y + .05, 1, c => snailArt(c, snail.wait > 0 && snail.i > 4 ? -1 : snail.wait > 0 ? 1 : snail.dir, S.snailLit)));
  for (const t of trail) if (inView(t)) { dot(g, 'rgba(15,40,70,.25)', t.x + .05, t.y + .35, .42, .2); dot(g, '#3d9c6a', t.x, t.y + .26, .42, .2); dot(g, '#5bbb7a', t.x - .06, t.y + .23, .28, .12); }
  add(S.y, () => {
    const k = fall > 0 ? clamp(fall / .5 - .8, 0, 1) : 1; if (!k) return;
    put(g, S.x, S.y + .22 + (1 - k) * .4, k, c => keeper(c, { walk, lantern: S.hand }), face);
    for (let i = 1; i < S.hand; i++) { const a = time * 1.600 + i; lantern(g, S.x - face * .5 + Math.cos(a) * .07, S.y - .75 + Math.sin(a) * .08, .9, true); }
  });
  stand.sort((a, b) => a.y - b.y).forEach(o => o.f());
  if (S.awake.all) garland();

  // the forgetting: drain color everywhere light does not reach
  gloom = lerp(gloom, mode === 'finale' && fin.t < 13 ? 1 : 0, .03);
  if (grow.all < 45) {
    const q = .5; mg.setTransform(1, 0, 0, 1, 0, 0); mg.globalCompositeOperation = 'source-over'; mg.globalAlpha = 1;
    mg.fillStyle = `rgb(${lerp(190, 46, gloom) | 0},${lerp(184, 38, gloom) | 0},${lerp(203, 72, gloom) | 0})`; mg.fillRect(0, 0, mask.width, mask.height);
    mg.setTransform(s * q, 0, 0, s * q, ox * q, oy * q); mg.globalCompositeOperation = 'destination-out';
    mg.globalAlpha = .4; mg.fill(lightShapes(.38)); mg.globalAlpha = .4; mg.fill(lightShapes(.18)); mg.globalAlpha = 1; mg.fill(lightShapes(0));
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = true;
    g.globalCompositeOperation = 'saturation'; g.drawImage(mask, 0, 0, mask.width * 2, mask.height * 2);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = lerp(.5, .86, gloom); g.drawImage(mask, 0, 0, mask.width * 2, mask.height * 2); g.globalAlpha = 1;
  }
  g.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
  // warm halos
  const halo = (x, y, r, a) => { const h = g.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, `rgba(255,214,110,${a})`); h.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = h; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (const l of lights()) halo(l.x, l.y - (l.snail ? .5 : 0), 2, .5);
  if (S.hand && !fall) halo(S.x + face * .45, S.y - .4, 1.600, .42);
  if (!S.second) halo(spot.L.x, spot.L.y, 1.100, .5);
  if (S.awake.all) halo(21, 14.300, 3.500, .22);
  if (mode === 'finale') for (const z of [1, 2, 3]) if (fin.t > 6 + z * .5) { const q = guestAt(z); halo(q.x, q.y - .3, 1.800, .4); }
  // what your glow remembers, but has not made real yet
  const gr = S.hand === 2 ? 3.300 : S.hand === 1 ? 2.900 : 1.200;
  for (const f of forgotten) {
    if (S.awake[zoneOf[f.y][f.x]] || S.awake.all || !inView(f)) continue;
    const d = Math.hypot(f.x - S.x, f.y - S.y), a = (1 - (seen[f.k] || 0)) * clamp((gr + .4 - d) * 1.600, 0, 1);
    if (a > 0) {
      g.save(); g.globalAlpha = a * .95; g.translate(f.x, f.y); g.setLineDash([.13, .1]); g.lineDashOffset = calm ? 0 : -time * .15; g.lineWidth = .055; g.lineCap = 'butt';
      if (f.c === 'o') { g.strokeStyle = '#fffbe8'; g.fillStyle = 'rgba(255,248,220,.2)'; g.beginPath(); g.rect(-.4, -.36, .8, .72); g.fill(); g.stroke(); }
      else { g.strokeStyle = '#d0365a'; g.fillStyle = 'rgba(208,54,90,.12)'; g.beginPath(); for (let i = 0; i <= 16; i++) { const an = i / 16 * TAU, r = i % 2 ? .32 : .47; g.lineTo(Math.cos(an) * r, Math.sin(an) * r - .05); } g.closePath(); g.fill(); g.stroke(); }
      g.restore();
    } else if (d < 7 && !seen[f.k]) { const tw = Math.sin(time * 1.500 + f.x * 1.300 + f.y * 2.100); if (tw > .55) { g.globalAlpha = (tw - .55) * 1.600; const r = .1; shape(g, '#fff', [f.x, f.y - r, f.x + r * .3, f.y - r * .3, f.x + r, f.y, f.x + r * .3, f.y + r * .3, f.x, f.y + r, f.x - r * .3, f.y + r * .3, f.x - r, f.y, f.x - r * .3, f.y - r * .3]); g.globalAlpha = 1; } }
  }
  if (mode === 'play') moth();
  for (const b of bits) { g.globalAlpha = clamp((b.life - b.t) * 2, 0, 1); if (b.flip) { g.save(); g.translate(b.x + Math.sin(b.t * 2 + b.flip) * .3, b.y); g.rotate(b.t * 2 + b.flip); box(g, b.color, -b.r, -b.r * Math.abs(Math.cos(b.t * 4 + b.flip)), b.r * 2, b.r * 2 * Math.abs(Math.cos(b.t * 4 + b.flip)), .01); g.restore(); } else dot(g, b.color, b.x, b.y, b.r); } g.globalAlpha = 1;
  if (stick.on && mode !== 'title') { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = .4; dot(g, C.plum, stick.ox, stick.oy, 56); g.globalAlpha = .9; dot(g, C.paper, stick.ox + stick.x * 40, stick.oy + stick.y * 40, 24); g.globalAlpha = 1; }
}
function garland() {
  const cols = [C.coral, C.sun, '#2fa7b3', '#7a62b8', '#fff'];
  for (const [ax, ay, bx, by] of [[21, 13.200, 16.300, 13.500], [21, 13.200, 25.700, 13.500], [21, 13.200, 17, 18.200], [21, 13.200, 25, 18.200]]) {
    const mx = (ax + bx) / 2, my = (ay + by) / 2 + .9; g.strokeStyle = C.plum; g.lineWidth = .03; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(mx, my, bx, by); g.stroke();
    for (let i = 1; i < 6; i++) { const t = i / 6, u = 1 - t, x = u * u * ax + 2 * u * t * mx + t * t * bx, y = u * u * ay + 2 * u * t * my + t * t * by; dot(g, cols[(i + (bx | 0)) % 5], x, y + .18, .15, .18); box(g, C.plum, x - .06, y - .02, .12, .05, .01); }
  }
}
const mo = { x: S.x, y: S.y };
function moth() {
  const n = awakeCount(); let to = null;
  if (S.awake.all) to = null;
  else if (!S.second) to = S.placed.length || S.y < 20 ? spot.L : { x: 21, y: 22 };
  else if (S.hand === 0 && lights().length) to = lights()[0];
  else if (n === 0 && S.placed.some(l => l.y > 19)) to = S.placed.find(l => l.y > 19);
  else { const z = n + 1, home = zoneOf[Math.round(S.y)][Math.round(S.x)]; to = z === 4 ? spot.G : home === z ? spot[z] : home !== 0 ? spot.G : { 1: { x: 16, y: 18 }, 2: { x: 27.500, y: 18 }, 3: { x: 21, y: 11.500 } }[z]; }
  if (!to) return;
  const d = Math.hypot(to.x - S.x, to.y - S.y) || 1, r = Math.min(1.500, d), up = d < 1.800 ? 1.100 : 0, a = time * 2;
  const tx = S.x + (to.x - S.x) / d * r + Math.cos(a) * .18, ty = S.y - .4 - up + (to.y - S.y) / d * r + Math.sin(a * 1.300) * .18;
  mo.x = lerp(mo.x, tx, .06); mo.y = lerp(mo.y, ty, .06);
  const f = calm ? .8 : .35 + Math.abs(Math.sin(time * 13)) * .65;
  put(g, mo.x, mo.y, .9, c => { c.rotate(Math.atan2(to.y - mo.y, to.x - mo.x) + Math.PI / 2); for (const s of [-1, 1]) { shape(c, C.plum, [0, .02, s * .25 * f, -.17, s * .22 * f, .07, s * .12 * f, .17]); shape(c, C.paper, [0, 0, s * .21 * f, -.14, s * .18 * f, .05, s * .1 * f, .13]); } line(c, C.plum, .05, 0, -.09, 0, .1); });
}

// ---------- PAPER THEATRE: one small memory for each villager ----------
const LINES = {
  1: ['Every morning, Tobb caught the same fish.', 'Every morning, he told it he was sorry. Somebody small held the light.'],
  2: ['Pim baked for the whole village. She never got the size right.', 'There was always one slice too many. Somebody small always ate it.'],
  3: ['Osk rang the evening bell in his sleep.', 'He was never late. Somebody small held the rope, just in case.'],
};
const stage = $('stage'), sg = stage.getContext('2d'); let sc = null;
function playScene(z) {
  mode = 'scene'; letGo(); sc = { z, t: 0, k: 0 }; $('scene').hidden = false; label($('line'), LINES[z][0]); label($('next'), 'Continue'); $('next').focus({ preventScroll: true });
}
$('next').onclick = () => { if (!sc) return; if (sc.k === 0) { sc.k = 1; label($('line'), LINES[sc.z][1]); sfx([4, 5], .12, .1); return; } const z = sc.z; sc = null; $('scene').hidden = true; $('next').blur(); afterScene(z); };
function drawScene(dt) {
  sc.t += dt; const t = sc.t, r = stage.getBoundingClientRect(), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (!w) return;
  if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; }
  const c = sg, u = w / 4; c.setTransform(u, 0, 0, u, 0, 0);                    // the stage is 4 by 3
  const [sky, far, close] = { 1: ['#ffc98f', '#f39a6b', '#2a98a5'], 2: ['#bfe6df', '#8ccf9a', '#e0a765'], 3: ['#4a3d86', '#35296a', '#6a55a8'] }[sc.z];
  c.fillStyle = sky; c.fillRect(0, 0, 4, 3); dot(c, sc.z === 3 ? '#fff0c4' : '#fff3c9', 3.100, .75, .36);
  shape(c, far, [0, 2, .5, 1.500, 1.100, 1.850, 1.900, 1.350, 2.700, 1.900, 3.400, 1.550, 4, 1.900, 4, 3, 0, 3]); c.fillStyle = 'rgba(40,20,60,.18)'; c.fillRect(0, 2.150, 4, .85); c.fillStyle = close; c.fillRect(0, 2.200, 4, .8);
  if (sc.z === 1) {
    box(c, '#a5683a', .3, 2.150, 1.750, .14, .03); box(c, C.wood2, .3, 2.080, 1.750, .12, .03); box(c, '#a5683a', .5, 2.200, .1, .6, .02); box(c, '#a5683a', 1.700, 2.200, .1, .6, .02);
    put(c, .68, 2.080, .85, c => keeper(c, { lantern: 1 })); put(c, 1.500, 2.080, 1.400, c => tobb(c, t));
    for (let i = 0; i < 6; i++) { const y = 2.450 + i % 2 * .25; c.fillStyle = 'rgba(255,255,255,.25)'; box(c, 'rgba(255,255,255,.28)', ((i * .8 + t * .1) % 4.600) - .4, y, .4, .035, .02); }
  } else if (sc.z === 2) {
    const k = clamp((t - .8) / 3.200, 0, 1), e = k * k * (3 - 2 * k), lift = Math.max(0, e - .45) * .9;
    box(c, SHADE, 1.560, 1.280, 1.600, 1, .04); box(c, '#ffe2b8', 1.500, 1.200, 1.600, 1.050, .04); box(c, '#5a3346', 1.750, 1.400, 1.100, .8, .1);
    put(c, 2.300, 2.180, 1, c => loaf(c, .5 + e * 1.200, .3 + e * 1.300));
    c.save(); c.translate(2.300, 1.250 - lift); c.rotate(Math.sin(t * 9) * .02 * (k > .4 && k < 1 ? 1 : .2) + lift * .12); shape(c, '#a04462', [-1.050, .05, 0, -.75, 1.050, .05]); shape(c, '#c65a7c', [-1.050, 0, 0, -.8, 1.050, 0]); c.restore();
    put(c, 1.050, 2.350, 1.150, c => pim(c, t)); put(c, 3.500, 2.400, .85, c => { keeper(c, {}); if (t > 4) put(c, .2, -.45, .5, c => loaf(c, .6, .35)); }, -1);
  } else {
    for (let i = 0; i < 14; i++) dot(c, '#fff3c9', hash(i, 3) * 4, hash(i, 8) * 1.300, .015 + .012 * Math.sin(t * 2 + i));
    const a = Math.sin(t * 1.800) * .4; box(c, '#2f2352', 1.900, .35, 1, 1.900, .05); box(c, '#ffe2a0', 2.020, .5, .76, .85, .36); shape(c, '#6a55a8', [1.750, .42, 2.400, -.1, 3.050, .42]);
    c.save(); c.translate(2.400, .5); c.rotate(a); shape(c, '#f0a832', [-.08, 0, .08, 0, .27, .58, -.27, .58]); dot(c, C.wood, Math.sin(t * 1.800) * .1, .62, .06); c.restore();
    line(c, '#e9ddf5', .025, 2.400 + Math.sin(a) * -.4, 1.100, 2.900, 1.700, 3.350, 1.960);
    if (Math.abs(a) > .33) for (const s of [-1, 1]) arc(c, C.sun, .03, 2.400, .85, .6 + (t * 2 % 1) * .1, s > 0 ? -.4 : Math.PI - .4, s > 0 ? .4 : Math.PI + .4);
    put(c, 1.150, 2.400, 1.450, c => osk(c, t)); put(c, 3.400, 2.420, .85, c => keeper(c, {}), -1);
  }
  // curtains
  const o = clamp(t * 1.100, 0, 1), cw = lerp(2.100, .3, 1 - (1 - o) ** 3);
  for (const s of [0, 1]) for (let i = 0; i < 4; i++) { const ww = cw / 4, x = s ? 4 - ww * (i + 1) : ww * i; c.fillStyle = i % 2 ? '#b93f3a' : C.coral; c.fillRect(x, 0, ww + .01, 3); }
  for (let i = 0; i < 9; i++) dot(c, i % 2 ? '#b93f3a' : C.coral, i * .5, 0, .28, .3);
  c.fillStyle = '#7a4a3a'; c.fillRect(0, 2.900, 4, .1);
}

// ---------- MENUS AND START ----------
function openMenu() { if (mode !== 'play' && !(mode === 'party' && $('end').hidden)) return; letGo(); $('menu').hidden = false; $('hintText').hidden = true; $('home').hidden = mode === 'party'; $('hintBtn').hidden = mode === 'party'; $('resume').focus(); }
function closeMenu() { $('menu').hidden = true; document.activeElement?.blur?.(); }
$('menuBtn').onclick = openMenu; $('resume').onclick = closeMenu;
$('hintBtn').onclick = () => { label($('hintText'), bigHint()); $('hintText').hidden = false; };
$('home').onclick = () => { goHome(); closeMenu(); };
$('sound').onclick = () => { sound = !sound; label($('sound'), sound ? 'Sound: on' : 'Sound: off'); if (bus) bus.gain.value = sound ? .5 : 0; };
function restart() {
  S = fresh(); for (const z in grow) grow[z] = 0; for (const k in seen) seen[k] = 0; fin = null; pan = null; fall = 0; bits.length = 0; sayUntil = 0; delete once.h; gloom = 0; hudKey = '';
  Object.assign(snail, { i: 0, dir: 1, wait: 2 }); cam.x = S.x; cam.y = S.y; $('end').hidden = true; save(); play();
}
$('again').onclick = () => { if ($('again').dataset.sure) { closeMenu(); restart(); delete $('again').dataset.sure; label($('again'), 'Start over'); } else { $('again').dataset.sure = 1; label($('again'), 'Really start over?'); } };
$('replay').onclick = restart;
$('stay').onclick = () => { $('end').hidden = true; $('hud').hidden = $('menuBtn').hidden = false; $('stay').blur(); };
function play() { mode = S.awake.all ? 'party' : 'play'; $('title').hidden = true; $('hud').hidden = $('menuBtn').hidden = false; document.activeElement?.blur?.(); startSound(); hudKey = ''; }
$('begin').onclick = play; $('fresh').onclick = restart;
let prev = 0;
function frame(now) {
  const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now;
  if ($('menu').hidden) update(dt); else music();
  draw(); if (sc) drawScene(dt);
  requestAnimationFrame(frame);
}
function start(d) {
  const old = d?.S || load();
  if (old && old.awake && Number.isFinite(old.x)) { S = { ...fresh(), ...old }; if (old.awake.all || old.second || old.placed?.length) { label($('begin'), 'Continue'); $('fresh').hidden = false; } }
  for (const z in grow) if (S.awake[z]) grow[z] = 60;
  if (S.awake.all) { S.x = 21; S.y = 18; S.hand = 1; }
  cam.x = mo.x = S.x; cam.y = mo.y = S.y;
  window.lanternKeeper = { get state() { return S; }, get mode() { return mode; }, snail };   // for tests
  requestAnimationFrame(frame);
}
setLang(firstLang());
const hot = window.claude?.hot;
hot?.snapshot?.(() => mode === 'title' ? {} : { S });
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
