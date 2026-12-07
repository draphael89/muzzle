// Bram's motion: whole-pixel tables, typed by hand, applied to the standing poses. Every part is on its own clock.
// hold is in sim TICKS (60 a second). The swing's phases are the sim's: wind 4 / active 5 / recover 9, and 6 / 6 / 14 for the third hit.
import { VIEWS, STAND } from './pose.js';
import { BALL, DOWN, PITCH } from './maps.js';
import { VARIANT } from './figure.js';
import { checkMap } from '../rig/index.js';
import { K } from './kit.js';
import * as VS from './views/s.js';
import * as VSE from './views/se.js';
import * as VE from './views/e.js';
import * as VNE from './views/ne.js';
import * as VN from './views/n.js';

/** whole typed poses by view and clip (the second pass). A clip a view has not typed falls back to the offset tables below, on the same beat */
const TYPED = { S: VS, SE: VSE, E: VE, NE: VNE, N: VN };
for (const [v, m] of Object.entries(TYPED)) { // a view's own tilted heads, leaning torsos and paws, checked against the kit's tones
  VARIANT.head[v] = m.HEADS || {}; VARIANT.torso[v] = m.TORSOS || {}; VARIANT.foot[v] = m.FEET || {};
  for (const [k, q] of Object.entries({ ...VARIANT.head[v], ...VARIANT.torso[v] })) checkMap(K, `${v} ${k}`, q.m);
  for (const [k, q] of Object.entries(VARIANT.foot[v])) checkMap(K, `${v} paw ${k}`, q.m || q);
}

const add = (q, dx = 0, dy = 0) => [q[0] + dx, q[1] + dy];
const each = (fn) => Object.fromEntries(VIEWS.map((v) => [v, fn(v, STAND[v])]));
const late = (a, n = 1) => a.map((_, i) => a[(i - n + a.length) % a.length]);
/** one pixel step toward where a view faces, on screen */
const FWD = { S: [0, 1], SE: [1, 1], E: [1, 0], NE: [1, -1], N: [0, -1] };
/** move the trunk, the head and the cleaver paw by their own offsets; the feet stay where they are */
function moved(b, { chest = [0, 0], head = chest, paw = chest }) {
  return { ...b, head: add(b.head, ...head), collar: add(b.collar, ...chest), torso: add(b.torso, ...chest), stub: b.stub && add(b.stub, ...chest),
    armC: b.armC && { ...b.armC, p: [add(b.armC.p[0], ...chest), add(b.armC.p[1], ...chest), add(b.armC.p[2], ...paw)] },
    gun: b.gun && { sh: add(b.gun.sh, ...chest), pv: add(b.gun.pv, ...chest) }, tails: b.tails.map((t) => t.map((q) => add(q, ...chest))) };
}
/** the axis a view's scarf tails flutter on: across the way they hang */
const FLUTTER = { S: [0, 1], SE: [0, 1], E: [0, 1], NE: [1, 0], N: [1, 0] };

// ---- idle: one breath over six cels. The chest sinks, the head follows a cel later, the cleaver paw is last; the scarf never stops.
const BR = { chest: [0, 0, 1, 1, 0, 0], head: [0, 0, 0, 1, 1, 0], paw: [0, 0, 0, 1, 1, 1], tipA: [0, -1, -1, 0, 1, 1], tipB: [1, 0, -1, -1, 0, 1] };
const idle = each((v, b) => BR.chest.map((c, i) => {
  const p = moved(b, { chest: [0, c], head: [0, BR.head[i]], paw: [0, BR.paw[i]] }), [fx, fy] = FLUTTER[v];
  p.tails = b.tails.map((t, j) => { const w = (j ? BR.tipB : BR.tipA)[i]; return [add(t[0], 0, c), add(t[1], 0, c), add(t[2], fx * w, c + fy * w)]; });
  return p;
}));

// ---- run: eight cels, two steps. 0 contact, 1 down, 2 passing, 3 up (both feet off the ground), then the other leg.
const BOB = [0, 1, 0, -1, 0, 1, 0, -1], HEADB = late(BOB), PAWB = late(BOB, 2), WAVE = [0, 1, 2, 1, 0, -1, -2, -1];
const LEAN = { S: [0, 0], SE: [1, 0], E: [1, 0], NE: [1, 0], N: [0, 0] };
// where a sole lands, from its standing place: it reaches ahead, passes under the body, pushes off behind, lifts and swings through
const STEP = {
  S: [[0, 1], [0, 0], [0, -1], [0, -3], [0, -5], [0, -4], [0, -2], [0, 0]],
  SE: [[2, 1], [1, 0], [-1, -1], [-2, -3], [-1, -5], [0, -4], [1, -3], [2, -1]],
  NE: [[2, -2], [1, -1], [-1, 0], [-2, -1], [-1, -4], [0, -5], [1, -5], [2, -4]],
  N: [[0, -2], [0, -1], [0, 0], [0, -1], [0, -3], [0, -5], [0, -5], [0, -4]],
};
const STRIDE = [[4, 4], [2, 4], [-1, 4], [-4, 3], [-4, 1], [-1, 0], [2, 1], [4, 2]]; // profile: the ankle, from the hip
// the scarf streams behind him: root, middle, tip for each tail
const STREAM = {
  S: [[[5, -24], [9, -27], [12, -30]], [[5, -23], [9, -24], [13, -26]]],
  SE: [[[-5, -23], [-9, -26], [-13, -28]], [[-5, -22], [-10, -23], [-14, -23]]],
  E: [[[-6, -23], [-11, -24], [-16, -23]], [[-6, -22], [-11, -21], [-15, -19]]],
  NE: [[[-2, -19], [-5, -16], [-9, -14]], [[-1, -19], [-3, -14], [-6, -11]]],
  N: [[[1, -19], [2, -15], [4, -11]], [[0, -19], [-1, -15], [-2, -12]]],
};
const run = each((v, b) => (TYPED[v] && TYPED[v].run) || BOB.map((bob, i) => {
  const [lx, ly] = LEAN[v], p = moved(b, { chest: [lx, ly + bob], head: [lx, ly + HEADB[i]], paw: [lx, ly + PAWB[i]] }), [fx, fy] = FLUTTER[v];
  p.legs = b.legs.map((l, n) => {
    const ph = (i + n * 4) % 8;
    if (l.k) { const hip = [n ? -2 : 1, -11 + bob], a = add(hip, ...STRIDE[ph]); return { ...l, hip, a, k: [Math.round((hip[0] + a[0]) / 2) + 1, Math.round((hip[1] + a[1]) / 2)] }; }
    return { ...l, hip: add(l.hip, 0, bob), x: l.x + STEP[v][ph][0], y: l.y + STEP[v][ph][1] };
  });
  p.tails = STREAM[v].map((t, j) => { const m = WAVE[(i + j * 2) % 8], w = WAVE[(i + j * 2 + 7) % 8]; return [add(t[0], lx, bob), add(t[1], lx + fx * Math.sign(m), fy * Math.sign(m)), add(t[2], lx + fx * w, fy * w)]; });
  return p;
}));

// ---- roll: dive in, four quarter turns of the wheel, rise out. The wheel hops: nothing that rolls stays level. The cleaver whirls with
// him and the ribbons trail the scarf, so the wheel is seen to turn. The dive and the rise are different poses: in, head first and low;
// out, coming up off bent knees with the ribbons thrown ahead.
const HOP = [1, 3, 2, 1];
// per quarter turn, for a wheel resting on the ground: the cleaver's grip and angle, and the ribbons (root first)
const WHEEL = {
  side: [
    { blade: [[-8, -7], 165], tails: [[[3, -17], [0, -19], [-4, -19], [-7, -18], [-10, -15]], [[4, -16], [1, -18], [-3, -17]]] },
    { blade: [[-1, -17], 255], tails: [[[8, -7], [10, -10], [10, -14], [9, -17], [7, -20]], [[8, -8], [11, -11], [12, -14]]] },
    { blade: [[8, -10], 345], tails: [] },
    { blade: [[6, -4], 10], tails: [[[-8, -14], [-10, -11], [-11, -8], [-11, -5], [-10, -3]], [[-7, -15], [-10, -13], [-12, -10]]] },
  ],
  front: [
    { blade: [[9, -11], 300], tails: [[[2, -17], [4, -20], [5, -23], [5, -25], [4, -27]], [[-1, -17], [-2, -20], [-4, -22]]] },
    { blade: [[9, -8], 350], tails: [[[6, -6], [9, -8], [12, -8], [14, -6], [15, -4]]] },
    { blade: [[8, -4], 15], tails: [] },
    { blade: null, tails: [] },
  ],
};
const bent = (l, drop) => (l.k ? { ...l, hip: add(l.hip, 0, drop), k: add(l.k, 2, 1) } : { ...l, hip: add(l.hip, 0, drop), kn: [l.x + (l.x < 0 ? -2 : 2), Math.round((l.hip[1] + drop + l.y) / 2) - 1] });
const tuck = (v, b, c, h, drop, tip) => {
  const [fx, fy] = FWD[v], p = moved(b, { chest: [fx * c[0], c[1] + fy], head: [fx * h[0], h[1] + fy * 2], paw: [fx * c[0], c[1] - 1 + fy] });
  p.legs = b.legs.map((l) => bent(l, drop));
  p.tails = p.tails.map((t) => t.map((q, j) => (j === t.length - 1 ? add(q, fx * tip[0], tip[1]) : q)));
  return p;
};
const roll = each((v, b) => {
  const face = v === 'S' || v === 'N', set = face ? BALL.front : BALL.side, extra = face ? WHEEL.front : WHEEL.side, order = v === 'N' ? [3, 2, 1, 0] : [0, 1, 2, 3], m = v === 'N' ? -1 : 1;
  const wheel = (n, i) => {
    const up = HOP[i], w = extra[n], at = (q) => [q[0] * m, q[1] - up];
    return { ball: { m: set[n], at: [-9, -17 - up], blade: w.blade && [at(w.blade[0]), m < 0 ? 180 - w.blade[1] : w.blade[1]] }, head: [0, -12 - up], legs: [], tails: w.tails.map((t) => t.map(at)) };
  };
  // combat.md "Frame contracts": cels 0-3 (ticks 1-11) are the dive and the tumble, and he cannot be hit; cels 4-5 (ticks 12-16) are the
  // landing and the rise, drawn open, and he can. The landing is his lowest standing drawing: feet down, trunk thrown forward, head up.
  return [tuck(v, b, [2, 4], [4, 7], 3, [-2, -2]), ...order.slice(0, 3).map(wheel), tuck(v, b, [3, 6], [5, 9], 5, [-3, 1]), tuck(v, b, [1, 2], [1, 3], 2, [3, 1])];
});

// The three chain: 1 chops down across his front and ends low; 2 is the backhand up from there; 3 is the heavy one, hauled from high on his
// far side round and down to finish low on the near side, where the whole blade can be seen (it used to end up behind his head).
// ---- the cleaver: three swings. The trunk winds back, jumps along the aim and holds; the blade is drawn for the aim itself (see figure.js),
// so one set of cels serves every direction. off = the blade's angle from the aim, reach = how far the paw is thrown, smear = the arc's stage.
const SWINGS = {
  swing1: { hold: [4, 2, 3, 3, 3, 3], lunge: [-1, 3, 3, 1, 0, 0], head: [-1, 3, 4, 2, 1, 0], dip: [0, 1, 1, 2, 1, 0], off: [-115, 60, 75, 95, 110, 118], reach: [4, 7, 7, 5, 4, 4], smear: [-1, 0, 1, 2, -1, -1], dir: 1, from: -65, hit: 1 },
  swing2: { hold: [4, 2, 3, 4, 5], lunge: [-1, 3, 3, 1, 0], head: [-1, 3, 4, 2, 0], dip: [0, 1, 1, 2, 0], off: [115, -60, -75, -95, -110], reach: [4, 7, 7, 5, 4], smear: [-1, 0, 1, 2, -1], dir: -1, from: 65, hit: 1 },
  swing3: { hold: [6, 2, 4, 6, 8], lunge: [-2, 4, 4, 2, 0], head: [-2, 4, 5, 2, 0], dip: [-1, 2, 2, 3, 0], off: [-150, 100, 115, 130, 140], reach: [4, 9, 9, 5, 4], smear: [-1, 0, 1, 2, -1], dir: 1, from: -105, hit: 1 },
};
// a typed swing cel names only its own joints and blade; the arc it belongs to (direction, where it starts, where it lands) is the beat's
const typedSwing = (s, cels) => cels.map((p) => (p.swing ? { ...p, swing: { ...p.swing, dir: s.dir, from: s.from, at: { off: s.off[s.hit], reach: s.reach[s.hit] }, wide: s.from > 90 || s.from < -90 } } : p));
const swing = (s, name) => each((v, b) => (TYPED[v] && TYPED[v][name] ? typedSwing(s, TYPED[v][name]) : s.hold.map((_, i) => {
  const [fx, fy] = FWD[v], c = [fx * s.lunge[i], fy * s.lunge[i] + s.dip[i]], p = moved(b, { chest: c, head: [fx * s.head[i], fy * s.head[i] + s.dip[i]] }), [ax, ay] = FLUTTER[v];
  p.swing = { sh: p.armC.p[0], pv: add([0, -16], ...c), off: s.off[i], reach: s.reach[i], stage: s.smear[i], dir: s.dir, from: s.from, at: { off: s.off[s.hit], reach: s.reach[s.hit] }, wide: s.from > 90 || s.from < -90 };
  p.armC = null;
  const whip = [0, -2, 2, 1, 0][i]; p.tails = p.tails.map((t) => [t[0], t[1], add(t[2], ax * whip, ay * whip)]); // the scarf arrives late and overshoots
  if (i === 1 || i === 2) p.legs = p.legs.map((l, n) => (n ? l : l.k ? { ...l, a: add(l.a, fx * 2, 0), k: add(l.k, fx, 0) } : { ...l, x: l.x + fx * 2, y: l.y + Math.max(0, fy) })); // one foot goes with the blow
  return p;
})));

// ---- shove: a shoulder barge. Back a pixel, then the whole trunk goes four along the facing and the cleaver paw punches out ahead of it.
const SHOVE = { hold: [2, 4, 4], lunge: [-1, 4, 2], head: [-1, 4, 3], paw: [-2, 7, 3], dip: [0, 1, 1] };
const shove = each((v, b) => (TYPED[v] && TYPED[v].shove) || SHOVE.hold.map((_, i) => {
  const [fx, fy] = FWD[v], d = SHOVE.dip[i], at = (n) => [fx * n, fy * n + d];
  return moved(b, { chest: at(SHOVE.lunge[i]), head: at(SHOVE.head[i]), paw: at(SHOVE.paw[i]) });
}));

// ---- hurt: the white flash is the renderer's. Here he is thrown back off the blow, head first, and the scarf is left behind.
const HURT = { hold: [3, 7], chest: [-2, -1], head: [-3, -1], dip: [0, 1], whip: [3, 1] };
const hurtPose = (v, b, i) => {
  const [fx, fy] = FWD[v], d = HURT.dip[i], p = moved(b, { chest: [fx * HURT.chest[i], fy * HURT.chest[i] + d], head: [fx * HURT.head[i], fy * HURT.head[i] + d] });
  p.tails = p.tails.map((t) => [t[0], t[1], add(t[2], fx * HURT.whip[i], fy * HURT.whip[i])]); return p;
};
const hurt = each((v, b) => (TYPED[v] && TYPED[v].hurt) || HURT.hold.map((_, i) => hurtPose(v, b, i)));

// ---- die: the blow, the knees go, he pitches onto his paws, lands and bounces once, settles, lies still. Ends lower and flatter than he
// stood. The cleaver leaves his paw as he pitches and lies where it fell; the gun ends on the ground in front of him. Every view falls the
// same way, toward +x (the west side mirrors it).
const DIE = [3, 4, 4, 4, 8, 30];
const die = each((v, b) => {
  const [fx, fy] = FWD[v], sag = (c, h) => { const p = moved(b, { chest: [fx, c + fy], head: [fx * 3, h + fy * 2], paw: [fx, c + 2] }); p.legs = b.legs.map((l) => bent(l, 2)); return p; };
  const lying = (m, lift, o) => ({ ball: { m, at: [-(m[0].length >> 1), -m.length - lift], blade: o.blade, gun: o.gun }, head: [8, -6 - lift], legs: [], tails: o.tails });
  const typed = TYPED[v] && TYPED[v].hurt; // a view's own hurt opens its death: the blow, then the low landing he never gets up from
  return [typed ? typed[0] : hurtPose(v, b, 0), typed ? typed[1] : sag(3, 5),
    lying(PITCH, 0, { blade: [[18, -17], 300], gun: [[6, -3], 30], tails: [[[3, -13], [1, -17], [-2, -20], [-4, -22], [-5, -24]], [[4, -12], [3, -16], [1, -19]]] }),
    lying(DOWN, 2, { blade: [[13, 0], 25], gun: [[-7, 0], 0], tails: [[[3, -8], [2, -12], [0, -15], [-3, -17], [-5, -18]], [[4, -8], [4, -12], [2, -14]]] }),
    lying(DOWN, 0, { blade: [[9, 3], 8], gun: [[-7, 1], 0], tails: [[[3, -6], [1, -9], [-2, -10], [-5, -9], [-7, -7]], [[4, -6], [3, -9], [1, -10]]] }),
    lying(DOWN, 0, { blade: [[9, 3], 8], gun: [[-7, 1], 0], tails: [[[3, -5], [0, -7], [-3, -7], [-6, -5], [-8, -3]], [[3, -4], [1, -6], [-2, -5]]] }),
  ];
});

const cels = (holds) => holds.map((hold) => ({ hold }));
export const clips = {
  idle: { loop: true, cels: cels([10, 10, 16, 10, 10, 16]) },
  run: { loop: true, cels: cels([4, 3, 3, 2, 4, 3, 3, 2]) },
  roll: { loop: false, cels: cels([2, 3, 3, 3, 2, 3]) },
  swing1: { loop: false, cels: cels(SWINGS.swing1.hold) },
  swing2: { loop: false, cels: cels(SWINGS.swing2.hold) },
  swing3: { loop: false, cels: cels(SWINGS.swing3.hold) },
  shove: { loop: false, cels: cels(SHOVE.hold) },
  hurt: { loop: false, cels: cels(HURT.hold) },
  die: { loop: false, holdLast: true, cels: cels(DIE) },
};
export const DATA = { idle, run, roll, swing1: swing(SWINGS.swing1, 'swing1'), swing2: swing(SWINGS.swing2, 'swing2'), swing3: swing(SWINGS.swing3, 'swing3'), shove, hurt, die };
