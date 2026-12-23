// ---------- RULES: the map and what light does. No drawing in here. ----------
// ~ water   . land   T tree   R rock   o forgotten plank   H forgotten hedge   s snail trail
// b Tobb's boat   f Pim's loaf   L second light   G great lantern   1 2 3 villagers' lamps   P start
const STAMPS = [
  { zone: 0, x: 16, y: 13, rows: [
    '~.........~',
    '.T.......T.',
    '...........',
    '.....G.....',
    '...........',
    '...........',
    '~TL......T~',
    '~~~~~o~~~~~',
    '~~~~~o~~~~~',
    '~~.T...R.~~',
    '~~........~',
    '~~...P....~',
    '~~~......~~'] },
  { zone: 1, x: 1, y: 10, rows: [
    '~~~~~~~~~~~~~~~',
    '~~...~~~~~~~~~~',
    '~T...oooo.T~~~~',
    '~.1...~~~..~~~~',
    '~.....~~~~o~~~~',
    '~~..T~~~~~o~~~~',
    '~~~~~~~~~~o~~~~',
    '~~~~~~~~~...~~~',
    '~~~~~~~~~T...oo'] },
  { zone: 2, x: 27, y: 9, rows: [
    '~~~~~~~~~~~~~~~~~~~',
    '~~~~~~~~~~~~~~...~~',
    '~~~~~~~~~~~~~T....~',
    '~~~~~~~~~~~~~..2..~',
    '~~~~~~~~~~~~~....T~',
    '~~~~~~~~~~~~~~...~~',
    '~~~~~~~~~~~~~~~H~~~',
    '~~~~~~~~~~~~~~~o~~~',
    '~~T..~~.~~R~~~...~~',
    'bb...oo..H..ooo...~',
    '~~..~~~~~~~.~~~T.R~'] },
  { zone: 3, x: 20, y: 0, rows: [
    '~~~~~~~~~~~~~...~~',
    '~~~~~~~~~~~~T....~',
    '~~~~~~~~~~~~..3..~',
    '~~~~~~~~~~~~....T~',
    '~~~~~~~~~~~~~...~~',
    '~~~~~~~~~~~~~~H~~~',
    '~~~~~~~~~~~~~~o~~~',
    '~...oooooooo.H.o.~',
    '~...sssssssss~~~~~',
    'T..~~~~~~~~~~~~~~~',
    '~.R~~~~~~~~~~~~~~~',
    '~f~~~~~~~~~~~~~~~~',
    '~f~~~~~~~~~~~~~~~~'] },
];
const W = 47, H = 27, REACH = 2.6;          // a left light makes things real this far (tiles)
const cell = Array.from({ length: H }, () => Array(W).fill('~'));
const zoneOf = Array.from({ length: H }, () => Array(W).fill(0));
const spot = {}, trail = [];
for (const s of STAMPS) s.rows.forEach((r, j) => [...r].forEach((c, i) => {
  if (c === '~') return;
  const x = s.x + i, y = s.y + j;
  if (/[LG123P]/.test(c)) { spot[c] = { x, y }; c = /[LP]/.test(c) ? '.' : 'K'; }
  if (c === 's') { trail.push({ x, y }); }
  cell[y][x] = c; zoneOf[y][x] = s.zone;
}));
const at = (x, y) => (y >= 0 && y < H && x >= 0 && x < W ? cell[y][x] : '~');
const near = (x, y, l) => Math.hypot(x - l.x, y - l.y) <= REACH;
// lights: [{x,y}] lights that were left somewhere. awake: {1:true,...} villagers already back.
function isReal(x, y, lights, awake) {
  const z = zoneOf[y]?.[x];
  if (awake[z] || awake.all) return at(x, y) === 'o';   // once a place is remembered, planks stay and hedges open
  return lights.some(l => near(x, y, l));
}
function walkable(x, y, lights, awake) {
  const c = at(x, y);
  if (c === '.') return true;
  if (c === 'o') return isReal(x, y, lights, awake);
  if (c === 'H') return !isReal(x, y, lights, awake);
  if (c === 'b') return !!awake[1];
  if (c === 'f') return !!awake[2];
  return false;
}
