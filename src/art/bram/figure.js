// Bram's assembly: each part on its own layer, back to front, then the clean-up passes. The order is chosen per view.
// The gun arm is its own layer, drawn for the aim: the game puts it behind the body when he aims up the screen and over it otherwise.
import { layer, stamp, over, cast, turnEdge, declutter, trim, islands, limb, blade, shaft, poly, bladeTip, crescent } from '../rig/index.js';
import { K, P, KEEP, GP } from './kit.js';
import { HEAD, TORSO, COLLAR, HAND, STUB, FOOTS, FOOTF } from './maps.js';
import { BACK } from './pose.js';

/** a view's own tilted heads, leaning torsos and paws, filled by clips.js from the view files (views/<view>.js HEADS, TORSOS, FEET) */
export const VARIANT = { head: {}, torso: {}, foot: {} };
const LIMBS = new Set([P.legF, P.legN, P.armF, P.armN]);
const LIT = new Set([...LIMBS, P.collar, P.tail, P.blade, P.gun]); // parts the jaw's cast shadow never darkens

function drawLeg(t, l, view) {
  const far = !!l.far, part = far ? P.legF : P.legN, lit = far ? 'k' : 'f', own = VARIANT.foot[view] && VARIANT.foot[view][l.f];
  if (l.k) { // profile: hip, knee, ankle, thick at the hip, and a paw that meets the ground the way the pose says (l.f)
    const foot = own || FOOTS[l.f || 'flat'];
    limb(K, t, [l.hip, l.k, [l.a[0], l.a[1] + 1]], [2.6, 2.3, 1.8], [2.6, 2.2, 1.7], lit, far ? null : 'k', part, 1.2);
    stamp(K, t, foot.m, l.a[0] + foot.at[0], l.a[1] + foot.at[1], { far, part: P.paw });
  } else { // front and back: the leg down to the paw map (through a knee when the pose gives one), sole row on y - 1
    const m = own || FOOTF[BACK.has(view) ? 'back' : 'front'][l.f || 'front'], w = m[0].length, top = [l.x + 0.5, l.y - m.length - 0.5];
    limb(K, t, l.kn ? [l.hip, l.kn, top] : [l.hip, top], l.kn ? [2.6, 2.5, 2.3] : [2.6, 2.4], l.kn ? [2.6, 2.5, 2.3] : [2.6, 2.4], lit, far ? null : 'k', part, 1.3);
    stamp(K, t, m, l.x - (w >> 1), l.y - m.length, { far, part: P.paw, mirror: l.mirror });
  }
}
// grizzled above the elbow, black below it, as a badger is. The paw is stamped by the caller, over whatever it holds.
function drawArm(t, [s, e, h], far, part) {
  limb(K, t, [e, [h[0] + 0.5, h[1] + 0.5]], [1.9, 1.6], [1.8, 1.6], far ? 'k' : 'f', far ? null : 'k', part, 1);
  limb(K, t, [s, e], [2.1, 1.9], [2, 1.8], far ? 'f' : 'F', far ? 'k' : 'f', part, 0.6);
  turnEdge(K, t, new Set([part]));
}
const paw = (t, h, far) => stamp(K, t, HAND[far ? 'far' : 'near'], h[0], h[1], { part: P.paw });
/** the hedge-cleaver: a leather grip and a short broad blade with one bright edge. Re-drawn at each angle, never rotated. */
export function drawCleaver(t, h, deg) {
  shaft(K, t, h[0], h[1], deg, -2, 2, 2, 'j', P.blade);
  return blade(K, t, h[0], h[1], deg, 3, BLADE, [1, 1, 3], () => ['s', 'I', 'S'], P.blade);
}
// One stout bar of the gun, drawn fresh for its angle as two hard polygons: the lit face (up, or left when it stands upright) and the
// shade under it. o = the paw's pixel centre; a..b px along the aim; w0 -> w1 px across (a flare when they differ).
function bar(t, o, deg, a, b, w0, w1, lit, dark) {
  const r = (deg * Math.PI) / 180, ux = Math.cos(r), uy = Math.sin(r); let nx = -uy, ny = ux;
  if (ny < -1e-6 || (Math.abs(ny) <= 1e-6 && nx < 0)) { nx = -nx; ny = -ny; } // the normal points down the screen (or right): the shaded side
  const at = (d, s) => [o[0] + ux * d + nx * s, o[1] + uy * d + ny * s];
  poly(K, t, dark, [at(a, -w0 / 2), at(b, -w1 / 2), at(b, w1 / 2), at(a, w0 / 2)], P.gun);
  poly(K, t, lit, [at(a, -w0 / 2), at(b, -w1 / 2), at(b, w1 / 6), at(a, w0 / 6)], P.gun);
}
/** the dragon: a short blunderbuss. Wooden stock behind the paw, pale iron barrel, a brass bell at the muzzle. A gun that points up or down
 *  the screen is drawn shorter: the ground plane is tilted toward the camera. Returns the muzzle pixel. */
export function drawGun(t, h, deg) {
  const r = (deg * Math.PI) / 180, f = 0.75 + 0.25 * Math.abs(Math.cos(r)), o = [h[0] + 0.5, h[1] + 0.5];
  bar(t, o, deg, -4.5 * f, 0, 3, 3, 'o', 'O');
  bar(t, o, deg, 0, 8 * f, 3, 3, 'i', 'I');
  bar(t, o, deg, 8 * f, 8 * f + 2.6, 3.4, 6, 'g', 'b');
  return [Math.floor(o[0] + Math.cos(r) * (8 * f + 3)), Math.floor(o[1] + Math.sin(r) * (8 * f + 3))];
}
function drawTails(t, tails, slim = false) {
  // three points (root, middle, tip) or five for a ribbon that carries a wave: thick at the knot, a point at the end.
  // slim: from behind the ribbons lie on his back, so they are drawn narrower or they hide the vest and he reads as a red cape
  const W = slim ? [[1.5, 1.5, 1.4, 1.2, 0.8], [1.5, 1.4, 1.3, 1.1, 0.8]] : [[2.1, 2, 1.9, 1.6, 1], [2, 1.9, 1.7, 1.4, 1]];
  tails.forEach((pts, i) => { const five = pts.length > 3; limb(K, t, pts, five ? W[0] : [1.5, 1.4, 0.9], five ? W[1] : [1.5, 1.3, 0.9], i ? 'r' : 'R', i ? 'd' : 'r', P.tail, 0.7); });
}

/** where the gun paw sits for an aim, in local pixels */
export function gunHand(g, deg) {
  const r = (deg * Math.PI) / 180; return [g.pv[0] + Math.round(4 * Math.cos(r)), g.pv[1] + Math.round(3 * Math.sin(r))];
}
/** the gun arm and the gun, for one aim: { buf, hand, muzzle }. Arm, then the gun over it, then the paw over the grip. */
export function drawGunArm(g, deg) {
  const t = layer(K), h = gunHand(g, deg), e = [Math.round((g.sh[0] + h[0]) / 2), Math.round((g.sh[1] + h[1]) / 2) + 1];
  drawArm(t, [g.sh, e, h], false, P.armN);
  const gun = layer(K), muzzle = drawGun(gun, h, deg); over(K, t, gun, { seam: false }); paw(t, h, false);
  return { buf: t, hand: h, muzzle };
}

const BLADE = 11;
/** where the cleaver paw is thrown for a blade angle: the swing turns about the chest, flattened a little by the tilted ground */
const swingHand = (sw, deg, reach) => { const r = (deg * Math.PI) / 180; return [Math.round(sw.pv[0] + reach * Math.cos(r)), Math.round(sw.pv[1] + reach * 0.8 * Math.sin(r))]; };
/**
 * The cleaver arm of a swing cel, drawn for the aim: { arm, smear, deg, tip }. m = -1 turns the blow the other way round (unused: a
 * west-side view is the whole east-side frame mirrored). The smear is built from the blade's own path and decays where it struck.
 */
export function drawSwing(sw, aim, m = 1) {
  const deg = aim + m * sw.off, h = swingHand(sw, deg, sw.reach), e = [Math.round((sw.sh[0] + h[0]) / 2), Math.round((sw.sh[1] + h[1]) / 2) + 1];
  const arm = layer(K), steel = layer(K); drawArm(arm, [sw.sh, e, h], false, P.armN);
  const { tip } = drawCleaver(steel, h, deg); over(K, arm, steel, { seam: false }); paw(arm, h, false);
  let smear = null;
  if (sw.stage >= 0) {
    const d0 = aim + m * sw.from, d1 = aim + m * sw.at.off, g0 = swingHand(sw, d0, sw.at.reach), g1 = swingHand(sw, d1, sw.at.reach);
    smear = layer(K);
    crescent(K, smear, [{ grip: g0, tip: bladeTip(g0[0], g0[1], d0, BLADE) }, { grip: g1, tip: bladeTip(g1[0], g1[1], d1, BLADE) }], m * sw.dir, sw.stage,
      { w: 6, R: 20, reach: sw.wide ? 3.6 : 2.4, tones: [['steel', 7], ['steel', 5]], part: P.smear, em: 140 });
  }
  return { arm, smear, deg: ((deg % 360) + 360) % 360, tip };
}

/** everything but the gun arm (and, in a swing, the cleaver arm) */

export function drawBody(p, view) {
  const b = layer(K), back = BACK.has(view), side = view === 'E', front = !back && !side;
  if (p.ball) { // a whole-figure map (the wheel of the roll, the fall). What trails it or lies beside it is drawn for the cel, under it
    const q = p.ball, t = layer(K);
    if (p.tails && p.tails.length) drawTails(b, p.tails);
    if (q.blade) drawCleaver(b, q.blade[0], q.blade[1]);
    stamp(K, t, q.m, q.at[0], q.at[1], { part: P.torso, parts: GP }); over(K, b, t);
    if (q.gun) { const g = layer(K); drawGun(g, q.gun[0], q.gun[1]); over(K, b, g, { seam: false }); }
    return b;
  }
  const part = (fn, { seam = true, shadow = 0 } = {}) => { const t = layer(K); fn(t); if (shadow) cast(K, b, t, shadow, LIT); over(K, b, t, { seam }); };
  // at[2] names a tilted or leaning map for this view; without one the standing map is used
  const map = (set, vset, at, id, o = {}) => part((t) => { const m = (vset && at[2] && vset[view] && vset[view][at[2]]) || set[view]; stamp(K, t, m.m, at[0] - m.ax, at[1] - (m.ay ?? 0), { part: id, parts: GP }); }, { seam: false, ...o });
  const cleaver = () => { part((t) => drawCleaver(t, p.armC.p[2], p.cleaver), { seam: false }); part((t) => { drawArm(t, p.armC.p, !!p.armC.far, p.armC.far ? P.armF : P.armN); paw(t, p.armC.p[2], !!p.armC.far); }); };
  const tails = () => part((t) => drawTails(t, p.tails, back), { seam: false });
  const stub = () => p.stub && part((t) => stamp(K, t, STUB[back ? 'N' : 'E'], p.stub[0], p.stub[1], { part: P.tail }));

  if (front) tails(); // from the front the knot is behind the neck
  if (p.armC && p.armC.far) cleaver(); // a far paw and its blade go in first: the body covers the root
  p.legs.forEach((l) => part((t) => drawLeg(t, l, view)));
  if (!back) stub();
  map(TORSO, VARIANT.torso, p.torso, P.torso);
  if (back) stub();
  if (!back) map(COLLAR, null, p.collar, P.collar);
  if (side) tails();
  if (p.armC && !p.armC.far) cleaver();
  map(HEAD, VARIANT.head, p.head, P.head, { shadow: 1 }); // one row of cast shadow under the jaw: the only baked shadow on him
  if (back) { map(COLLAR, null, p.collar, P.collar); tails(); } // from behind the scarf is a whole band over the nape, and the tails hang down the back

  trim(b, LIMBS); islands(b); declutter(K, b, { max: 2, keep: KEEP });
  return b;
}
