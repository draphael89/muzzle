// The pitcher: the rebels' clockwork ball-thrower for parry practice. A squat riveted iron boiler on a wooden trestle, a short throwing
// spout cocked up and to the right, a brass bell hanging off an iron arm on the left (ring it and the thing starts), brass bands,
// a little valve on top that chugs. One facing (S). About 30 px tall. Holds are ticks at 60 Hz. Sockets: spout (where the orb leaves),
// bell. Nothing gold on it: the orb it throws is gold, and that belongs to the effects layer.
import { makeKit, layer, stamp, checkMap, over, put, islands, declutter } from '../rig/index.js';

export const K = makeKit({
  tones: {
    O: ['iron', 6, 'u'], o: ['iron', 4, 'f'], d: ['iron', 2, 'r'], // boiler, spout, arm
    B: ['brass', 5, 'u'], b: ['brass', 3, 'f'], // bands, bell, spout mouth
    R: ['wood', 6, 'u'], r: ['wood', 4, 'f'], q: ['wood', 2, 'r'], // trestle
    k: ['soot', 2, 'r'], // the spout's bore, the bell's mouth
  },
  shade: ['Ood', 'Bb', 'Rrq'],
  size: [64, 64, 32, 54],
});
const P = { stand: 1, boiler: 2, spout: 3, bell: 30, valve: 4, arm: 5, rivet: 31 };
const KEEP = new Set([P.bell, P.rivet]);

// ---- maps ({ m, a }: a = the pixel on the anchor) ------------------------------------------------------------------------------
const BOILER = { a: [8, 10], m: [ // a squat drum: domed top lit on the left, two brass bands, rivets on the bands' edges, shade on the right
  '....ooOOOOooo...',
  '..oOOOOOOOOOood.',
  '.oOOOOOOOOOOoodd',
  'bBBBBBBBBBBBbbbb',
  'oOkOooooookOoodd',
  'oOoooooooooooddd',
  'oOoooooooooooddd',
  'oOkOooooookOoddd',
  'bBBBBBBBBBBbbbbb',
  '.oooooooooodddd.',
  '..dddddddddddd..',
] };
const STAND = { a: [8, 6], m: [ // a wooden trestle: two near legs splayed, two far legs shorter and darker between them
  '.RRrrrrrrrrrrrq.',
  '.Rr..qq..qq..rq.',
  '.Rr..qq..qq..rq.',
  'Rr...qq..qq...rq',
  'Rr...qq..qq...rq',
  'Rr............rq',
  'rq............qq',
] };
const VALVE = { a: [1, 2], m: ['dOd', '.o.', 'oOd'] };
// the spout at each angle it is drawn at, anchored on its root pixel (where it leaves the boiler's top right)
const SPOUT = {
  rest: { a: [0, 5], m: ['....bB', '...bkb', '..oOb.', '.oOo..', 'oOo...', 'do....'] },
  back1: { a: [1, 6], m: ['...bB', '...kb', '..oOb', '..Oo.', '.oOo.', '.Oo..', 'do...'] },
  back2: { a: [1, 6], m: ['.bB.', '.kb.', '.Oo.', '.Oo.', '.Oo.', 'oOd.', 'do..'] },
  back3: { a: [3, 6], m: ['Bb...', 'bk...', '.Oo..', '.oOo.', '..Oo.', '..oOd', '...do'] },
  fore: { a: [0, 4], m: ['.......Bb', '.....oObk', '...oOOobb', '.oOOo....', 'do.......'] },
};
const ARM = { a: [5, 1], m: ['dddoo.', 'd.....'] }; // the bell's iron arm, bolted to the boiler's left band
const BELL = { a: [2, 0], m: ['.d..', '.d..', '.Bb.', 'BBbb', 'Bbbb', 'bkkb', '.d..'] };
for (const [n, v] of Object.entries({ BOILER, STAND, VALVE, ARM, BELL, ...Object.fromEntries(Object.entries(SPOUT).map(([k, v]) => ['SPOUT.' + k, v])) })) checkMap(K, n, v.m);

// ---- poses (whole px). body: the boiler's bottom-centre lift above the trestle; valve: its lift; bell: its swing in px. -------------
// off: still. on: c0 the boiler squats 1, the valve pops up 2, the bell swings left 2; c1 the boiler back up, the valve down, the
// bell back past centre. wind: the spout draws back cel by cel while the boiler rises on its trestle and the valve lifts: the
// silhouette grows every cel. throw: c0 the spout is already forward and low, the boiler slammed down 1 (no in-between); c1 recoil to
// rest with the bell still swinging.
const POSES = {
  off: [{ body: 0, valve: 0, bell: 0, spout: 'rest' }],
  on: [{ body: -1, valve: 2, bell: -2, spout: 'rest' }, { body: 0, valve: 0, bell: 1, spout: 'rest' }],
  wind: [{ body: 0, valve: 1, bell: 0, spout: 'back1' }, { body: 1, valve: 2, bell: 1, spout: 'back2' }, { body: 2, valve: 3, bell: 1, spout: 'back3' }],
  throw: [{ body: -1, valve: 0, bell: -2, spout: 'fore' }, { body: 0, valve: 1, bell: 2, spout: 'rest' }],
};
export const id = 'pitcher';
export const kit = K;
export const clips = {
  off: { loop: true, cels: [{ hold: 60 }] },
  on: { loop: true, cels: [{ hold: 12 }, { hold: 12 }] },
  wind: { loop: false, cels: [{ hold: 8 }, { hold: 8 }, { hold: 8 }] },
  throw: { loop: false, cels: [{ hold: 2 }, { hold: 6 }] },
};
const SIM = { on: [12, 12], wind: [8, 8, 8], throw: [2, 6] };
for (const [c, h] of Object.entries(SIM)) if (clips[c].cels.map((x) => x.hold).join() !== h.join()) throw new Error(`pitcher: clip ${c} holds differ from the brief`);
for (const [c, v] of Object.entries(clips)) if (v.cels.length !== POSES[c].length) throw new Error(`pitcher: clip ${c} cels != poses`);

const st = (t, m, x, y, part, parts) => stamp(K, t, m.m, x - m.a[0], y - m.a[1], { part, parts });
const geo = (p) => { const by = -8 - p.body; return { by, spout: [5, by - 10], arm: [-9, by - 7], bellAt: [-14 + p.bell, by - 6] }; };
function draw(p) {
  const b = layer(K), g = geo(p), part = (fn) => { const t = layer(K); fn(t); over(K, b, t, { seam: false }); };
  // the trestle's legs stretch when the boiler rises: extra rows of leg under the top rail
  part((t) => { st(t, STAND, 0, -1, P.stand); for (let j = 0; j < p.body; j++) for (const x of [-7, -6, 6, 7]) put(K, t, x < 0 ? (x === -7 ? 'R' : 'r') : (x === 6 ? 'r' : 'q'), x, -8 - j, P.stand); });
  part((t) => st(t, VALVE, -4, g.by - 11 - p.valve, P.valve));
  part((t) => { if (p.valve > 0) for (let j = 0; j <= p.valve; j++) put(K, t, 'd', -4, g.by - 10 - j, P.valve); });
  part((t) => st(t, SPOUT[p.spout], g.spout[0], g.spout[1], P.spout));
  part((t) => st(t, BOILER, 0, g.by, P.boiler, { k: P.rivet }));
  part((t) => st(t, ARM, g.arm[0], g.arm[1], P.arm));
  part((t) => { st(t, BELL, g.bellAt[0], g.bellAt[1], P.bell); t.set('iron', 2, { part: P.bell }).line(K.OX - 14, K.OY + g.by - 7, K.OX + g.bellAt[0], K.OY + g.bellAt[1]); }); // the bell's cord, from the arm's tip
  islands(b, 3); declutter(K, b, { max: 1, keep: KEEP });
  return b;
}
const cache = new Map();
export function frame(clip, cel, facing = 0) {
  const key = `${clip}:${cel}`; const pz = POSES[clip]?.[cel]; if (!pz) throw new Error(`pitcher: no cel ${clip}:${cel}`);
  if (facing <= 4 && cache.has(key)) return cache.get(key);
  const b = draw(pz), out = [facing > 4 ? b.mirror() : b]; if (facing <= 4) cache.set(key, out); return out;
}
/** spout: the mouth of the spout (where the orb leaves); bell: the bell's middle */
export function sockets(clip, cel, facing = 0) {
  const p = POSES[clip][cel], g = geo(p), m = SPOUT[p.spout], fx = (q) => (facing > 4 ? [-q[0], q[1]] : q);
  let mx = 0, my = 0; m.m.forEach((r, j) => [...r].forEach((c, i) => { if (c === 'k') { mx = i; my = j; } }));
  const spout = [g.spout[0] + mx - m.a[0], g.spout[1] + my - m.a[1]], bell = [g.bellAt[0], g.bellAt[1] + 4];
  return { spout: fx(spout), bell: fx(bell), head: fx([0, g.by - 12]), feet: [fx([-7, -1]), fx([7, -1])], tip: fx(spout) };
}
/** contact shadow: the floor's own shade (turf 2) under the trestle */
export function shadow() { const b = layer(K); b.tag = 'shadow'; b.set('turf', 2); b.rect(K.OX - 9, K.OY - 2, 18, 2); return b; }
