// The practice dummy: a home-made effigy of a Theodolite Surveyor that the rebels knocked together to hit. A dented cooking pot for a
// housing (its bail handle stands in for the carry handle), a patina-painted lens with a smudged dark pupil, a rolling pin for a
// telescope, a stuffed burlap sack for a body, all on a coiled spring post screwed to a crossed-plank foot. Rebels' materials only:
// wood, leather, iron, a little patina paint. One facing (S, three-quarter turned so the rolling pin shows). About 36 px tall.
// Holds are ticks at 60 Hz. Sockets: body (where powder puffs sit), head.
import { makeKit, layer, stamp, checkMap, over, put, islands, declutter } from '../rig/index.js';

export const K = makeKit({
  tones: {
    O: ['iron', 6, 'u'], o: ['iron', 4, 'f'], d: ['iron', 2, 'r'], // the pot and the spring
    S: ['leather', 6, 'u'], s: ['leather', 4, 'f'], // burlap sack
    R: ['wood', 6, 'u'], r: ['wood', 4, 'f'], q: ['wood', 2, 'r'], // planks, post, rolling pin
    G: ['patina', 6, 'f'], g: ['patina', 4, 'f'], // the painted lens (the joke: their best guess at the colour)
  },
  shade: ['Ood', 'Ss', 'Rrq', 'Gg'],
  size: [64, 64, 32, 54],
});
const P = { foot: 1, spring: 2, sack: 3, pot: 4, lens: 30, pin: 5, rope: 31 };
const KEEP = new Set([P.lens, P.rope]);

// ---- maps: { m, a } with `a` the pixel that lands on the anchor --------------------------------------------------------------
const POT = { a: [6, 10], m: [ // a dented pot, the dent on the upper right; bail handle; painted lens off-centre; pupil smudged low
  '...ddoooodd...',
  '..d........d..',
  '..d.OOOOO..d..',
  '.dOOOOOOOOood.',
  'OOOOOOOOOoddoo',
  'oooGGGGoooodod',
  'ooGGddGGoooood',
  'ooGGdddGoooodd',
  'ooGgGGgGooood.',
  '.oogggggoooodd',
  '..dddddddddd..',
] };
const PIN = { a: [0, 1], m: ['rRRRRr', 'qrrrrq'] }; // the rolling-pin "telescope", poked through the pot's side
const SACK = { // stuffed burlap, tied at the neck with rope, a patch, its lumpy hem; upper and lower halves bend on the spring
  top: { a: [6, 0], m: [
    '....RssS....',
    '..SSSSSSSs..',
    '.SSSSSSSSss.',
    'SSSSSSSSSSss',
    'SSSSRRrSSSss',
    'SSSSRrrSSsss',
  ] },
  low: { a: [6, 0], m: [
    'SSSSSSSSSsss',
    '.SSSSSSSSss.',
    '.SSSSSSSsss.',
    '..sSSSsss...',
    '...srrrs....',
  ] },
};
const FOOT = { a: [8, 2], m: [ // crossed planks: one across, one running back to front
  '......rRr........',
  'RRRRRRrrrRRRRRRrq',
  'qqqqqrrrrrqqqqqq.',
  '.....qqqq........',
] };
for (const [n, v] of Object.entries({ POT, PIN, FOOT, ...Object.fromEntries(Object.entries(SACK).map(([k, v]) => ['SACK.' + k, v])) })) checkMap(K, n, v.m);

const st = (t, m, x, y, part, parts) => stamp(K, t, m.m, x - m.a[0], y - m.a[1], { part, parts });

// ---- poses: whole px. low/top: where the sack halves sit (their top-centre), head: the pot's bottom-centre, spring: control x per row
// band (base, mid, top). The spring takes the bend: it leans first, the sack's top half leans further, the pot further still.
const pose = (l, t, h, sp, dy = 0) => ({ low: [l, -18 + dy], top: [t, -24 + dy], head: [h, -27 + dy], spring: sp });

// idle: two slow cels of sway; the pot leads by 2 px, the sack by 1, the spring base stays.
// hit: c0 whip back (away from the blow, taken from the right): pot 6 px left and down 1, the sack folds under it;
// c1 overshoot forward past upright; c2 swing back a little; c3 settle, nearly home. Holds 2, 3, 4, 6.
// blast: c0 a much bigger whip, everything down 2 as the spring squashes; c1 a big overshoot that stretches the spring up 1;
// c2 the settle with the pot still 2 off. Holds 3, 5, 8.
const POSES = {
  idle: [pose(0, 0, 0, [0, 0, 0]), pose(0, 1, 2, [0, 0, 1])],
  hit: [pose(-2, -4, -6, [0, -1, -2], 1), pose(1, 3, 4, [0, 1, 1]), pose(-1, -1, -2, [0, 0, -1]), pose(0, 1, 1, [0, 0, 0])],
  blast: [pose(-3, -7, -10, [0, -1, -3], 2), pose(2, 5, 7, [0, 1, 2], -1), pose(0, -1, -2, [0, 0, -1])],
};
export const id = 'dummy';
export const kit = K;
export const clips = {
  idle: { loop: true, cels: [{ hold: 40 }, { hold: 40 }] },
  hit: { loop: false, cels: [{ hold: 2 }, { hold: 3 }, { hold: 4 }, { hold: 6 }] },
  blast: { loop: false, cels: [{ hold: 3 }, { hold: 5 }, { hold: 8 }] },
};
for (const [c, v] of Object.entries(clips)) if (v.cels.length !== POSES[c].length) throw new Error(`dummy: clip ${c} has ${v.cels.length} cels, ${POSES[c].length} poses`);

function draw(p) {
  const b = layer(K), part = (fn) => { const t = layer(K); fn(t); over(K, b, t, { seam: false }); };
  part((t) => st(t, FOOT, 0, -1, P.foot));
  // the spring: a 3 px coil from the foot (y -3) to the sack's hem, its centre line bending through the three control x
  part((t) => {
    const y0 = -3, y1 = p.low[1] + 4, n = y0 - y1;
    for (let j = 0; j <= n; j++) {
      const y = y0 - j, k = j / n, cx = Math.round(k < 0.5 ? p.spring[0] + (p.spring[1] - p.spring[0]) * k * 2 : p.spring[1] + (p.spring[2] - p.spring[1]) * (k - 0.5) * 2);
      const coil = j % 3; // each turn: a lit run over a shaded one, so it reads as a coil and never as a stick
      if (coil === 0) { put(K, t, 'O', cx - 1, y, P.spring); put(K, t, 'O', cx, y, P.spring); put(K, t, 'o', cx + 1, y, P.spring); }
      else if (coil === 1) { put(K, t, 'o', cx - 1, y, P.spring); put(K, t, 'd', cx, y, P.spring); put(K, t, 'd', cx + 1, y, P.spring); }
      else { put(K, t, 'd', cx - 1, y, P.spring); put(K, t, 'o', cx, y, P.spring); put(K, t, 'd', cx + 1, y, P.spring); }
    }
  });
  part((t) => st(t, SACK.low, p.low[0], p.low[1], P.sack));
  part((t) => st(t, SACK.top, p.top[0], p.top[1], P.sack, { R: P.rope, r: P.rope }));
  // the broom-handle neck the pot is jammed on: 2 px of wood from the sack's knot to the pot, leaning with them
  part((t) => { const x0 = p.top[0], x1 = p.head[0]; for (let y = p.head[1] - 1; y <= p.top[1] + 1; y++) { const x = y <= p.head[1] ? x1 : x0 + Math.trunc((x1 - x0) / 2); put(K, t, 'r', x - 1, y, P.pin); put(K, t, 'q', x, y, P.pin); } });
  part((t) => st(t, PIN, p.head[0] + 7, p.head[1] - 5, P.pin));
  part((t) => st(t, POT, p.head[0], p.head[1], P.pot, { G: P.lens, g: P.lens }));
  islands(b, 3); declutter(K, b, { max: 1, keep: KEEP });
  return b;
}
const cache = new Map();
export function frame(clip, cel, facing = 0) {
  const key = `${clip}:${cel}`, pz = POSES[clip]?.[cel]; if (!pz) throw new Error(`dummy: no cel ${clip}:${cel}`);
  if (facing <= 4 && cache.has(key)) return cache.get(key);
  const b = draw(pz), out = [facing > 4 ? b.mirror() : b]; if (facing <= 4) cache.set(key, out); return out;
}
export function sockets(clip, cel, facing = 0) {
  const p = POSES[clip][cel], fx = (q) => (facing > 4 ? [-q[0], q[1]] : q);
  return { body: fx([p.top[0], p.top[1] + 4]), head: fx([p.head[0], p.head[1] - 10]), feet: [fx([-6, -1]), fx([6, -1])], tip: fx([p.head[0] + 12, p.head[1] - 5]) };
}
/** contact shadow: the floor's own shade (turf 2), as wide as the crossed foot, touching it */
export function shadow() { const b = layer(K); b.tag = 'shadow'; b.set('turf', 2); b.rect(K.OX - 9, K.OY - 2, 18, 2); return b; }
