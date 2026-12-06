// Bram, second pass: the body built from a full typed pose (side view first). Same kit, same tones, same parts as the first Bram; what
// changes is that nothing is derived from a standing pose. Each cel names its head, torso, feet, joints and scarf.
import { layer, stamp, over, cast, turnEdge, declutter, trim, islands, limb } from '../rig/index.js';
import { K, P, KEEP, GP } from '../bram/kit.js';
import { COLLAR, HAND, STUB } from '../bram/maps.js';
import { drawCleaver } from '../bram/figure.js';
import { HEAD, TORSO, FOOT } from './maps.js';

const LIMBS = new Set([P.legF, P.legN, P.armF, P.armN]);
const LIT = new Set([...LIMBS, P.collar, P.tail, P.blade, P.gun]);

function drawLeg(t, l) {
  const far = !!l.far, part = far ? P.legF : P.legN, f = FOOT[l.f || 'flat'];
  limb(K, t, [l.hip, l.k, [l.a[0], l.a[1] + 1]], [2.6, 2.3, 1.8], [2.6, 2.2, 1.7], far ? 'k' : 'f', far ? null : 'k', part, 1.2);
  stamp(K, t, f.m, l.a[0] + f.at[0], l.a[1] + f.at[1], { far, part: P.paw });
}
function drawArm(t, [s, e, h], far, part) {
  limb(K, t, [e, [h[0] + 0.5, h[1] + 0.5]], [1.9, 1.6], [1.8, 1.6], far ? 'k' : 'f', far ? null : 'k', part, 1);
  limb(K, t, [s, e], [2.1, 1.9], [2, 1.8], far ? 'f' : 'F', far ? 'k' : 'f', part, 0.6);
  turnEdge(K, t, new Set([part]));
}
const paw = (t, h, far) => stamp(K, t, HAND[far ? 'far' : 'near'], h[0], h[1], { part: P.paw });
/** two ribbons, five points each: root, three along, tip. Thick at the knot, a point at the end */
function drawTails(t, tails) {
  tails.forEach((pts, i) => limb(K, t, pts, [2.1, 2, 1.9, 1.6, 1], [2, 1.9, 1.7, 1.4, 1], i ? 'r' : 'R', i ? 'd' : 'r', P.tail, 0.7));
}

/** the side body from one pose. Back to front: far arm and cleaver, far leg, near leg, tail stub, torso, scarf band, ribbons, head */
export function drawBody(p) {
  const b = layer(K);
  const part = (fn, { seam = true, shadow = 0 } = {}) => { const t = layer(K); fn(t); if (shadow) cast(K, b, t, shadow, LIT); over(K, b, t, { seam }); };
  const map = (m, at, id, o = {}) => part((t) => stamp(K, t, m.m, at[0] - m.ax, at[1] - (m.ay ?? 0), { part: id, parts: GP }), { seam: false, ...o });
  if (p.armC) { part((t) => drawCleaver(t, p.armC.p[2], p.cleaver), { seam: false }); part((t) => { drawArm(t, p.armC.p, true, P.armF); paw(t, p.armC.p[2], true); }); }
  p.legs.forEach((l) => part((t) => drawLeg(t, l)));
  if (p.stub) part((t) => stamp(K, t, STUB.E, p.stub[0], p.stub[1], { part: P.tail }));
  map(TORSO[p.torso[2] || 'up'], p.torso, P.torso);
  map(COLLAR.E, p.collar, P.collar);
  part((t) => drawTails(t, p.tails), { seam: false });
  map(HEAD[p.head[2] || 'E'], p.head, P.head, { shadow: 1 });
  trim(b, LIMBS); islands(b); declutter(K, b, { max: 2, keep: KEEP });
  return b;
}
