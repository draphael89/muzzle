// The Bulwark's assembly: one whole-pixel pose -> one Buf. Each part on its own layer, composited back to front in the order the view
// (or the pose) gives, then the clean-up passes. Nothing here moves a part: the pose says where everything is.
import { layer, stamp, over, cast, limb, turnEdge, trim, islands, declutter } from '../../rig/index.js';
import { K, P, KEEP, GP, FLASH } from './kit.js';
import { HEAD, HELM, TORSO, TROT, HAND, TAIL, WHOLE } from './maps.js';
import { drawShield } from './shield.js';
import { R, lightness } from '../../palette.js';

/** a view's own tilted heads, slumped torsos and helmets, filled by clips.js from the view files (HEADS, TORSOS, HELMS) */
export const VARIANT = { head: {}, torso: {}, helm: {} };
const pick = (set, vset, view, name) => (name && vset[view] && vset[view][name]) || set[view] || set[{ SE: 'S', NE: 'N' }[view]];
const LIMBS = new Set([P.legF, P.legN, P.armF, P.armN]);

/** default stacking per view, low to high. A pose may override any of these (p.z). */
const Z = {
  S: { shieldBack: 0, armF: 1, legF: 2, legN: 3, tail: 4, torso: 5, armMid: 6, head: 7, helm: 8, shield: 9, armFront: 10 },
  SE: { shieldBack: 0, armF: 1, legF: 2, legN: 3, tail: 4, torso: 5, armMid: 6, head: 7, helm: 8, shield: 9, armFront: 10 },
  E: { shieldBack: 0, armF: 1, legF: 2, tail: 2.5, legN: 3, torso: 5, armMid: 6, shield: 7, head: 8, helm: 8.5, armFront: 10 },
  NE: { shieldBack: 0, armF: 1, legF: 2, legN: 3, torso: 5, tail: 5.5, armMid: 6, head: 7, helm: 8, shield: 9, armFront: 10 },
  N: { shieldBack: 0, armF: 1, legF: 2, legN: 3, torso: 5, tail: 5.5, armMid: 6, head: 7, helm: 8, shield: 9, armFront: 10 },
};

function drawLeg(t, l, view) {
  const far = !!l.far, part = far ? P.legF : P.legN, lit = far ? 'k' : 'h', sh = far ? null : 'k';
  const tr = TROT[l.f || ({ E: 'side', N: 'back', NE: 'back' }[view] || 'front')], top = [l.x + 0.5, l.y - 1.5];
  const pts = l.kn ? [l.hip, l.kn, top] : [l.hip, top], wl = l.w || [3, 2.6, 2.2], wr = l.wr || [2.8, 2.4, 2];
  limb(K, t, pts, wl.slice(0, pts.length), wr.slice(0, pts.length), lit, sh, part, 1.2);
  stamp(K, t, tr.m, l.x + tr.at[0], l.y + tr.at[1], { part: P.hoof, mirror: l.mirror, parts: GP });
}
function drawArm(t, a) {
  const [s, e, h] = a.p, far = !!a.far, part = far ? P.armF : P.armN;
  limb(K, t, [e, [h[0] + 0.5, h[1] + 0.5]], [2, 1.7], [1.9, 1.6], far ? 'k' : 'h', far ? null : 'k', part, 0.8);
  limb(K, t, [s, e], [2.4, 2.1], [2.3, 2], far ? 'h' : 'H', far ? 'k' : 'h', part, 0.5);
  turnEdge(K, t, new Set([part]));
  if (a.hand !== 'none') { const m = HAND[a.hand || 'front']; stamp(K, t, m.m, h[0] + m.at[0], h[1] + m.at[1], { part: P.hand, mirror: a.mirror, parts: GP }); }
}
const anchored = (t, m, x, y, part, o = {}) => stamp(K, t, m.m, x - (o.mirror ? m.m[0].length - 1 - m.ax : m.ax), y - (m.ay ?? 0), { part, parts: GP, ...o });

export function drawBody(p, view) {
  const b = layer(K), z = { ...Z[view], ...(p.z || {}) }, steps = [];
  const add = (key, fn, seam = false, shadow = 0) => steps.push([z[key] ?? 5, steps.length, fn, seam, shadow]);
  for (const a of p.arms || []) add(a.z || (a.far ? 'armF' : 'armMid'), (t) => drawArm(t, a), true, a.far ? 0 : 1);
  for (const l of p.legs || []) add(l.far ? 'legF' : 'legN', (t) => drawLeg(t, l, view), true);
  if (p.tail) add('tail', (t) => { const m = TAIL[p.tail[2] || view] || TAIL.N; stamp(K, t, m.m, p.tail[0] + m.at[0], p.tail[1] + m.at[1], { part: P.tail }); });
  if (p.whole) add('torso', (t) => stamp(K, t, WHOLE[p.whole[0]].m, p.whole[1], p.whole[2], { part: P.torso, parts: GP, mirror: !!p.whole[3] }));
  if (p.torso && !p.whole) add('torso', (t) => anchored(t, pick(TORSO, VARIANT.torso, view, p.torso[2]), p.torso[0], p.torso[1], P.torso));
  if (p.head && !p.whole) add('head', (t) => anchored(t, pick(HEAD, VARIANT.head, view, p.head[2]), p.head[0], p.head[1], P.head, { mirror: !!p.head[3] }), false, 1);
  if (p.helm) add('helm', (t) => anchored(t, pick(HELM, VARIANT.helm, view, p.helm[2]), p.helm[0], p.helm[1], P.helm));
  if (p.shield) add(p.shield.z || 'shield', (t) => drawShield(t, p.shield.st, p.shield.at[0], p.shield.at[1], !!p.shield.hot, !!p.shield.mirror));
  steps.sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  for (const [, , fn, seam, shadow] of steps) { const t = layer(K); fn(t); if (shadow) cast(K, b, t, shadow, LIMBS); over(K, b, t, { seam }); }
  trim(b, LIMBS); islands(b, 4); declutter(K, b, { max: 1, keep: KEEP });
  if (p.flash) flash(b);
  return b;
}

/** the flash cel: the whole figure in ivory, its shaded half in ivory's shade, so a hurt reads at 1x even without the engine's flash */
function flash(b) {
  for (let i = 0; i < b.ramp.length; i++) {
    if (!b.ramp[i]) continue; const [r, s] = lightness(b.ramp[i], b.step[i]) < 0.3 ? FLASH.shade : FLASH.lit; b.ramp[i] = R[r]; b.step[i] = s;
  }
}
