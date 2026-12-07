// The Bailiff's motion. hold is in sim TICKS (60 a second) and comes from docs/design/combat.md; index.js throws if they disagree.
// The fighting clips (vault, whistle, fire, rest, hurt) are typed per view in views/*.js: where each arm, paw and pistol is, the
// head's tilt and the ears, cel by cel. The small clips (idle, walk, stun) are offset tables on each view's standing pose, one row per
// part, each part on its own clock. The death is the view's own spin and toss, then a fall seen from the side, shared by every view.
import * as VS from './views/s.js';
import * as VSE from './views/se.js';
import * as VE from './views/e.js';
import * as VNE from './views/ne.js';
import * as VN from './views/n.js';

export const VIEWS = ['S', 'SE', 'E', 'NE', 'N'];
const V = { S: VS, SE: VSE, E: VE, NE: VNE, N: VN };
const cels = (...h) => h.map((hold) => ({ hold }));
export const CLIPS = {
  idle: { loop: true, cels: cels(10, 10, 10, 10) },
  walk: { loop: true, cels: cels(5, 5, 5, 5, 5, 5) },
  vault: { loop: false, cels: cels(4, 5, 6, 4) },
  whistle: { loop: false, cels: cels(6, 6, 6) },
  fire: { loop: false, cels: cels(2, 12, 2, 12, 2, 8) },
  rest: { loop: true, cels: cels(22, 23) },
  hurt: { loop: false, cels: [{ hold: 3, flash: true }, { hold: 7 }] },
  stun: { loop: true, cels: cels(8, 8) },
  die: { loop: false, holdLast: true, cels: cels(6, 4, 4, 5, 5, 6) },
};

const add = (q, d) => (q ? [q[0] + d[0], q[1] + d[1]] : q);
const clone = (o) => JSON.parse(JSON.stringify(o));
/** one px towards where a view faces, on screen; and the axis its tail swings on */
export const FWD = { S: [0, 1], SE: [1, 1], E: [1, 0], NE: [1, -1], N: [0, -1] };
const TAX = { S: [1, 0], SE: [0, 1], E: [0, 1], NE: [1, 0], N: [1, 0] };

/**
 * A pose from the standing one. o.body moves the whole upper figure (coat, skirt, head, ears, arms, tail, whistle, hips); o.head moves
 * the head, ears and a whistle at the mouth on top of that; o.ear = [[midDx, midDy, tipDx, tipDy], ...] per ear (one row serves all);
 * o.ears = absolute ear points, or { m, at, mirror } for a typed flung-up ear (maps.js EAR) rooted at `at` (moves with the head); o.arms = per arm { sh?, el, wr, gun, far? } absolute (sh follows the body if left out); o.feet = per
 * leg [dx, dy] off the standing sole; o.legs absolute; o.tail = px along the view's tail axis (the tip the whole way, the middle half);
 * o.hem, o.head2 (a head map name), o.whistle = { at } absolute, flags hot / whistleFront / armsFront.
 */
export function moved(view, b, o = {}) {
  const p = clone(b), d = o.body || [0, 0], h = add(d, o.head || [0, 0]), ax = TAX[view];
  p.view = view;
  p.head = add(b.head, h); if (o.head2) p.head[2] = o.head2;
  p.coat = add(b.coat, d); if (o.coat2) p.coat[2] = o.coat2; if (b.collar) p.collar = add(b.collar, d); p.skirt = [b.skirt[0] + d[0], b.skirt[1] + d[1], o.skirt2 || b.skirt[2]];
  p.ears = o.ears ? o.ears.map((q, i) => (Array.isArray(q) ? { ...b.ears[i], p: q } : { ...b.ears[i], m: q.m, mirror: !!q.mirror, p: [add(q.at, h)] })) : b.ears.map((e, i) => {
    const r = o.ear ? o.ear[Math.min(i, o.ear.length - 1)] : [0, 0, 0, 0];
    return { ...e, p: [add(e.p[0], h), add(e.p[1], [h[0] + r[0], h[1] + r[1]]), add(e.p[2], [h[0] + r[2], h[1] + r[3]])] };
  });
  p.arms = b.arms.map((a, i) => {
    const q = o.arms && o.arms[i]; if (!q) return { ...a, sh: add(a.sh, d), el: add(a.el, d), wr: add(a.wr, d) };
    return { ...a, ...q, sh: q.sh || add(a.sh, d) };
  });
  p.legs = o.legs ? o.legs.map((l, i) => ({ ...b.legs[i], ...l })) : b.legs.map((l, i) => {
    const f = o.feet ? o.feet[i] : [0, 0], hip = add(l.hip, [d[0], Math.max(d[1], -99)]), foot = add(l.foot, f), q = { ...l, hip, foot };
    const drop = (foot[1] - hip[1]) - (l.foot[1] - l.hip[1]); // how much shorter the leg has become: the knee takes it
    if (l.k) q.k = add(l.k, [d[0] + Math.round((f[0] + Math.max(0, -drop)) / 2) + (drop < 0 ? 1 : 0), Math.round((d[1] + f[1]) / 2)]);
    else if (drop <= -2) { const out = l.foot[0] < 0 ? -1 : 1; q.kn = [Math.round((hip[0] + foot[0]) / 2) + out * Math.min(3, (1 - drop) >> 1), Math.round((hip[1] + foot[1]) / 2)]; }
    return q;
  });
  if (b.tail) { const n = o.tail || 0; p.tail = b.tail.map((q, i) => add(q, [d[0] + (ax[0] * n * Math.min(i, 2)) / 2, d[1] + (ax[1] * n * Math.min(i, 2)) / 2]).map(Math.round)); }
  if (b.whistle) p.whistle = o.whistle ? { ...b.whistle, ...o.whistle, root: add(b.whistle.root, h) } : { root: add(b.whistle.root, d), at: add(b.whistle.at, d) };
  else if (o.whistle) p.whistle = { root: add(b.head, h), ...o.whistle };
  for (const k of ['hem', 'hot', 'whistleFront', 'armsFront', 'flash']) if (o[k] !== undefined) p[k] = o[k];
  return p;
}

// ---- idle: weight on one hip, the ears lift and drop, a pistol twirls once. c0 easy; c1 the ears lift (head up 1) and the pistol
// starts to turn; c2 the chest sinks 1, the ears drop past rest, the pistol is upside down; c3 the pistol back level, the ears settle a
// cel late, the tail swings the other way. The hem sways on the slouching hip a cel behind the chest.
const IDLE = { body: [0, 0, 1, 0], head: [0, -1, 0, 0], ear: [[0, 0, 0, 0], [0, -1, 0, -2], [0, 1, 0, 2], [0, 1, 0, 1]], tail: [0, 2, 0, -2], hem: [0, 2, 2, 0] };
const idle = (v, b) => IDLE.body.map((y, i) => {
  const p = moved(v, b, { body: [0, y], head: [0, IDLE.head[i]], ear: [IDLE.ear[i]], tail: IDLE.tail[i], hem: [[IDLE.hem[i], 0], [IDLE.hem[i], 0]] });
  const tw = V[v].TWIRL && V[v].TWIRL[i]; if (tw) { const k = p.arms.findIndex((a) => a.side === 'L'); p.arms[k] = { ...p.arms[k], ...tw, sh: p.arms[k].sh }; }
  return p;
});

// ---- walk: a loose lope, six cels, two steps. 0 contact (a paw lands), 1 down (the weight: lowest), 2 up (passing, highest), then
// the other paw. The head is a cel late, the ears two cels late and twice as far, the hem a cel behind the hips and swinging wide, the
// tail opposite the hips. The pistols ride with the chest and nothing else: still. Stride: each sole travels 6 px back while planted.
const BOB = [0, 1, -1, 0, 1, -1], LATE = (a, n) => a.map((_, i) => a[(i - n + a.length) % a.length]);
const SWAY = [1, 1, 0, -1, -1, 0];
const STEP = { // where a sole is, off its standing place, through its six phases: lands ahead, carries, passes under, pushes back, lifts, swings
  S: [[0, 2], [0, 1], [0, 0], [0, -1], [0, -3], [0, -1]],
  SE: [[2, 2], [1, 1], [0, 0], [-1, -1], [-1, -3], [1, -1]],
  NE: [[2, -3], [1, -2], [0, -1], [-1, 0], [-1, -2], [1, -4]],
  N: [[0, -3], [0, -2], [0, -1], [0, 0], [0, -2], [0, -4]],
};
const STRIDE = [[3, 0], [1, 0], [-1, 0], [-3, 0], [-2, -3], [2, -3]]; // profile: the sole, off its standing place
const walk = (v, b) => BOB.map((y, i) => {
  const f = FWD[v], hb = LATE(BOB, 1)[i], eb = LATE(BOB, 2)[i] * 2, s = LATE(SWAY, 1)[i] * 2, side = v === 'E';
  const feet = b.legs.map((l, n) => { const ph = (i + 3 * n) % 6; return side ? STRIDE[ph] : STEP[v][ph]; });
  return moved(v, b, { body: [side ? 1 : 0, y], head: [f[0], hb + (f[1] > 0 ? 1 : 0)], ear: [[-f[0], eb >> 1, -2 * f[0], eb]], feet, tail: -SWAY[i] * 2,
    hem: side ? [[-1 - (Math.abs(s) >> 1), 0], [s > 0 ? 1 : 0, 0]] : [[s, 0], [s, 0]] });
});

// ---- stun: swaying 2 px side to side, the head lolling the other way, the pistols hanging muzzle-down, the ears swinging late.
const stun = (v, b) => [1, -1].map((sx, i) => {
  const p = moved(v, b, { body: [sx * 2, 1], head: [-sx, 1], ear: [[sx * 2, 1, sx * 3, 2]], tail: sx * 2, hem: [[-sx * 2, 0], [-sx * 2, 0]] });
  p.arms = p.arms.map((a) => ({ ...a, el: [a.el[0], a.el[1] + 1], wr: [a.wr[0], a.wr[1] + 2], gun: [0, 1] }));
  return p;
});

// ---- die (6, 4, 4, 5, 5, 6): the head falls on one quarter arc, from where he stood to the ground a body length to screen right.
//   c0 struck: he spins on one heel (drawn as the view a quarter round).
//   c1 the pistols leave his paws: half round, sunk 2, both arms flung out and up with the paws open, each pistol a few px clear of its
//      paw and turning; the ears thrown up, the coat flaring. Typed per view (TOSS); the muzzle sockets follow the flying pistols.
//   c2 the legs fold: seen from the side whatever view he spun out of (c2..c5 are shared by every view: DEAD), knees thrown forward,
//      sunk 8, the arms hanging slack ahead of him, the nose dropping, the ear flung up a cel late, the skirt bunched over the thighs.
//   c3 the fall: tipped 45 degrees to screen right on the folded legs, one arm thrown out to catch the ground, the other flung up, the ear
//      and the tail streaming up behind, the skirt trailing.
//   c4 down on his side: the impact, the body on the ground, the skirt end, the hind legs, the tail and the ear thrown up by it.
//   c5 settled: a hound on his side, long and low, four legs out stiff (front paws forward, hind paws back), the ear spilled over his
//      neck, the tail out flat; the two pistols he dropped lying flat on the ground beside him.
// The pistols are gone from his paws from c2 (muzzleL and muzzleR null): they fall on their own arcs, one behind him and one past his
// nose, turning, land in c4 and lie there in c5, each on its own shadow row. pieces() gives the effects layer both to throw instead.
const SPIN = { S: ['E', 'N'], SE: ['NE', 'S'], E: ['N', 'SE'], NE: ['S', 'E'], N: ['SE', 'NE'] };
// c1 per view: for each arm (in STAND order) where the elbow and wrist go off the shoulder, and where the pistol is off the wrist and
// which way it points. Typed per view so each pistol leaves on its own side, one turning up and one turning over.
const TOSS = {
  S: [{ el: [-3, -3], wr: [-5, -7], at: [-3, -6], d: [-1, -1] }, { el: [3, -3], wr: [6, -6], at: [3, 2], d: [1, 1] }],
  SE: [{ el: [3, -2], wr: [5, -6], at: [3, -5], d: [1, -1] }, { el: [-3, -3], wr: [-5, -7], at: [-4, 2], d: [-1, 1] }],
  E: [{ el: [3, -3], wr: [5, -7], at: [3, -6], d: [1, -1] }, { el: [-3, -2], wr: [-6, -5], at: [-4, 2], d: [-1, 1] }],
  NE: [{ el: [-3, -3], wr: [-5, -7], at: [-3, -6], d: [-1, -1] }, { el: [3, -2], wr: [6, -6], at: [3, 2], d: [1, 1] }],
  N: [{ el: [-3, -3], wr: [-5, -7], at: [-3, -6], d: [-1, -1] }, { el: [3, -3], wr: [6, -6], at: [3, 2], d: [1, 1] }],
};
function toss(c) {
  const p = moved(c, V[c].STAND, { body: [0, 2], head: [0, 1], ear: [[1, -3, 1, -7]], skirt2: 'flare' });
  p.arms = p.arms.map((a, i) => { const q = TOSS[c][i], wr = add(a.sh, q.wr); return { ...a, el: add(a.sh, q.el), wr, gun: null, toss: { at: add(wr, q.at), d: q.d } }; });
  return p;
}
const dead = (o) => ({ view: 'E', skirt: null, whistle: null, hem: [[0, 0], [0, 0]], ...o });
const DEAD = [
  // c2 the legs fold
  dead({ head: [3, -20, 'E.down'], headAt: [4, -27], coat: [1, -21], skirt: [1, -7, 'bunch'],
    legs: [{ far: true, hip: [2, -8], k: [10, -5], foot: [4, -1] }, { hip: [0, -8], k: [9, -4], foot: [1, -1] }],
    arms: [{ far: true, sh: [5, -20], el: [9, -17], wr: [12, -13], side: 'L' }, { sh: [3, -19], el: [7, -15], wr: [10, -11], band: true, side: 'R' }],
    ears: [{ p: [[2, -25], [0, -29], [-2, -31]] }], tail: [[-4, -9], [-7, -9], [-9, -11], [-10, -14]],
    drop: [{ gun: [-2, 1], at: [-8, -15] }, { gun: [1, -1], at: [17, -17] }],
    shade: [[-4, -2, 16, 2], [-2, 0, 12, 1]] }),
  // c3 the fall
  dead({ head: [9, -13, 'E.fall'], headAt: [10, -21], coat: [-9, -20, 'fall'],
    legs: [{ far: true, hip: [0, -7], k: [4, -4], foot: [2, -1] }, { hip: [-2, -6], k: [2, -3], foot: [-2, -1] }],
    arms: [{ far: true, sh: [6, -15], el: [9, -11], wr: [10, -7], side: 'L' }, { sh: [7, -14], el: [11, -10], wr: [13, -6], band: true, side: 'R' }],
    ears: [{ p: [[8, -19], [5, -22], [2, -23]] }], tail: [[-6, -5], [-9, -7], [-11, -10], [-11, -13]],
    drop: [{ gun: [-1, 0], at: [-13, -6] }, { gun: [2, 1], at: [17, -9] }],
    shade: [[-4, -2, 10, 2]] }),
  // c4 down on his side, bounced: the hind legs and the tail thrown back by the impact (back and up, never straight up: a leg upright read as
  // a post), the ear flung back; both pistols already down, one behind his hips and one past his nose
  dead({ head: [13, -4, 'E'], headAt: [12, -12], coat: [-11, -10, 'land'],
    legs: [{ far: true, hip: [-6, -6], k: [-10, -9], foot: [-14, -9], mirror: true }, { hip: [-7, -5], k: [-11, -6], foot: [-16, -5], mirror: true }],
    arms: [{ far: true, sh: [4, -4], el: [6, -1], wr: [8, 0], side: 'L' }, { sh: [6, -4], el: [9, -1], wr: [11, 0], band: true, side: 'R' }],
    ears: [{ p: [[11, -10], [8, -13], [5, -14]] }], tail: [[-11, -7], [-15, -9], [-18, -11], [-21, -11]],
    drop: [{ lie: -1, at: [-2, 11] }, { lie: 1, at: [22, 5] }],
    shade: [[-12, -2, 35, 2], [-6, 0, 20, 1], [-11, 12, 9, 1], [23, 6, 9, 1]] }),
  // c5 settled: a hound on his side, flat on the ground. The head lies on the floor clear of the coat, past the collar, the long muzzle
  // along the ground with the eye shut; the ear dropped back onto the ground behind the skull; the four legs lying along the ground, the
  // forelegs out under his chin and the hind legs folded back under the tail (round 5, the lead: legs straight down from the belly are the
  // side view of a dog standing, and the last read still could not name him at 1x; legs fore and aft in the air had read as a gallop);
  // the tail curled down to the ground; the coat one dark shape spread under and behind him with one fold.
  // The pistols lie flat as Ls, apart from each other and from his paws. The brass he keeps is the belt's buckle (round 4 dropped the
  // loose badge: a read called it a stray pixel). The contact shadow is a thin line under him (a read called the old slab a smear).
  dead({ head: [8, -4, 'E.dead'], headAt: [10, -9], coat: [-13, -7, 'lie'],
    legs: [{ far: true, hip: [-9, -2], k: [-13, -1], foot: [-17, 0], mirror: true }, { hip: [-11, -1], k: [-15, 1], foot: [-19, 2], mirror: true },
      { far: true, hip: [2, -2], k: [6, 0], foot: [10, 1] }, { hip: [4, -1], k: [8, 1], foot: [13, 2] }],
    arms: [], ears: [{ p: [[10, -7], [7, -9], [3, -9]] }], tail: [[-13, -4], [-17, -5], [-20, -4], [-21, -1]],
    drop: [{ lie: -1, at: [-2, 11] }, { lie: 1, at: [22, 5] }],
    shade: [[-17, -1, 36, 1], [-13, 0, 18, 1], [-11, 12, 9, 1], [23, 6, 9, 1]] }),
];
const die = (v, b) => {
  const [a, c] = SPIN[v], fa = moved(a, V[a].STAND, { body: [0, 0], ear: [[2, -1, 4, -2]], hem: [[-2, 0], [2, 0]] });
  return [fa, toss(c), ...DEAD.map(clone)];
};

const GEN = { idle, walk, stun, die };
const cache = {};
export function celPose(view, clip, cel) {
  const key = `${view}:${clip}`;
  if (!cache[key]) {
    const m = V[view], b = m.STAND;
    cache[key] = m[clip] ? m[clip].map((o) => moved(view, b, o)) : GEN[clip] ? GEN[clip](view, b) : CLIPS[clip].cels.map(() => moved(view, b, {}));
    if (cache[key].length !== CLIPS[clip].cels.length) throw new Error(`bailiff: ${view} ${clip} has ${cache[key].length} cels, the clip ${CLIPS[clip].cels.length}`);
  }
  const p = clone(cache[key][cel]);
  if (clip === 'hurt' && cel === 0) p.flash = true;
  return p;
}
