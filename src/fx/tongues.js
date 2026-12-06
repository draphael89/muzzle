// Grass-fire tongues: typed by hand, four sizes x four flicker cels, bottom anchored on the burning cell's foot. DOM-free.
// Lightest low and inside (flame 7/6 at the root), orange body, a dark-orange tip, and a fleck above the tip that has broken off.
// Leaning cels are laid out from the upright maps at load by moving whole ROWS sideways (more near the top), before compiling:
// that is authoring, not transforming finished pixels. Left lean is the mirror of right lean (Overlay.cel flip).
import { cel } from './cels.js';

const FT = { W: ['flame', 7, 230], Y: ['flame', 6, 200], o: ['flame', 5, 160], p: ['flame', 4, 120], r: ['flame', 3, 80], d: ['flame', 2, 50] };

/** upright maps [size][frame]; size 0 guttering (~5 px) .. 3 a leading-edge tongue (14 px with its fleck) */
const UP = [
  [
    ['.r.', '...', '.r.', '.p.', 'poo', 'oY.'],
    ['...', '..r', '.r.', 'pp.', 'oYp', '.Y.'],
    ['r..', '...', '.r.', '.pp', 'poY', '.Yo'],
    ['..r', '...', '.rp', '.op', 'pYo', '.o.'],
  ],
  [
    ['..r.', '....', '.r..', '.rr.', '.pp.', 'ppor', '.oYp', 'pYW.', '.oo.'],
    ['...r', '....', '..r.', '.rp.', '.ppr', 'pooo', '.YYp', '.WYo', '.oo.'],
    ['....', '.r..', '.r..', '.pr.', 'ppp.', '.oop', 'pYYo', '.YWo', '..o.'],
    ['..r.', '....', '..r.', '.rp.', '.ppp', 'poo.', '.YYp', 'oWY.', '.oo.'],
  ],
  [
    ['..r..', '.....', '..r..', '..rr.', '.rpr.', '.ppp.', 'ppoo.', '.ooop', 'poYo.', '.YWYp', 'oYWo.', '.oo..'],
    ['...r.', '.....', '...r.', '..rp.', '.rpp.', '.ppor', 'poop.', '.oYop', 'oYYo.', '.YWYp', '.oWo.', '..oo.'],
    ['.r...', '.....', '.r...', '.rr..', '.rpp.', 'rppp.', '.poop', 'pooo.', '.YYop', 'oYWY.', '.YWo.', '.oo..'],
    ['..r..', '...r.', '.....', '..rr.', '.rpp.', '.ppor', 'ppoo.', '.ooYp', 'poYo.', '.YWYp', 'oWY..', '..oo.'],
  ],
  [
    ['...r..', '......', '..r...', '..rr..', '..rpr.', '.rppr.', '.pppp.', 'ppooor', 'pooYop', '.oYYo.', 'poYWYp', '.oYWo.', '..oo..'],
    ['..r...', '......', '...r..', '...rr.', '..rpp.', '.rppr.', 'ppoor.', '.pooop', 'poYYo.', '.oYWYp', 'poWWY.', '.oYWo.', '..oo..'],
    ['....r.', '...r..', '......', '..rr..', '.rpp..', '.rppr.', 'rppop.', '.pooop', 'pooYo.', '.oYWYp', 'oYWWY.', '.oWYo.', '..oo..'],
    ['...r..', '......', '...r..', '..rrr.', '.rppr.', '.ppor.', 'ppoop.', '.ooYop', 'poYYo.', '.YWYop', 'oYWWY.', '.oYWo.', '..oo..'],
  ],
];
/** how far the top row moves at full lean, per size */
const LEAN = [1, 2, 3, 3];

function leanRows(rows, k) {
  const h = rows.length, pad = '.'.repeat(k);
  return rows.map((row, j) => {
    const up = h - 1 - j, s = up < 3 ? 0 : Math.round(k * Math.pow((up - 2) / Math.max(1, h - 3), 1.2));
    return pad.slice(0, s) + row + pad.slice(s);
  });
}
/** a flame's side never runs straight: where three rows in a row share their outermost column, the middle one gives up that pixel */
function ragged(rows) {
  const R = rows.map((r) => r.split(''));
  for (const side of [0, 1]) {
    const edge = (r) => { const s = R[r].join(''); return side ? s.search(/[^.][.]*$/) : s.search(/[^.]/); };
    for (let j = 1; j + 1 < R.length; j++) {
      const e = edge(j); if (e < 0 || R[j].filter((c) => c !== '.').length < 3) continue;
      if (edge(j - 1) === e && edge(j + 1) === e) R[j][e] = '.';
    }
  }
  return R.map((r) => r.join(''));
}
const build = (rows, w) => cel(ragged(rows), FT, 'b', w >> 1, rows.length - 1);

/** TONGUE[size][lean 0 upright | 1 right][frame]; draw lean left with flip */
export const TONGUE = UP.map((frames, s) => [frames.map((f) => build(f, f[0].length)), frames.map((f) => build(leanRows(f, LEAN[s]), f[0].length))]);
/** px above the foot of the highest pixel, per size (the fleck included) */
export const TONGUE_H = TONGUE.map((leans) => Math.max(...leans.flat().map((c) => -c.by0)));
for (const h of TONGUE_H) if (h > 13) throw new Error('fx tongues: a tongue taller than 14 px (' + (h + 1) + ')');
