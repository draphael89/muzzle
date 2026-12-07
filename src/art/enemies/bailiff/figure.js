// The Bailiff's assembly: one resolved pose (whole-pixel joints and map names) -> one Buf, each part on its own layer, back to front,
// then the clean-up passes. The order depends on the view: from the front the collar is behind the head; from behind it is over it.
import { layer, stamp, over, cast, limb, put, turnEdge, trim, islands, declutter } from '../../rig/index.js';
import { K, P, KEEP, GP, HOT, FLASH } from './kit.js';
import { HEAD, COAT, COLLAR, SKIRT, FOOT, PAW, GUN, EAR, LOOSE, LIE } from './maps.js';

export const BACK = new Set(['N', 'NE']);
const LIMBS = new Set([P.legF, P.legN, P.armF, P.armN, P.tail, P.earF, P.earN]);
const pick = (set, view, name) => (name && (set[`${view}.${name}`] || set[name])) || set[view] || set[view.replace(/E$/, '')];

/**
 * A pistol closed in its paw, from the typed map for its angle class (maps.js GUN). w = the paw's top-left pixel, d = [dx, dy] where the
 * barrel points; a west-pointing pistol is its east map mirrored. far: one tone darker. Returns the muzzle pixel.
 */
export function drawPistol(t, w, d, far = false) {
  const mir = d[0] < 0, G = GUN[`${Math.abs(d[0])},${d[1]}`]; if (!G) throw new Error(`bailiff: no pistol drawn at ${d}`);
  const W = G.g[0].length, ax = mir ? W - 2 - G.a[0] : G.a[0], x = w[0] - ax, y = w[1] - G.a[1];
  stamp(K, t, G.g, x, y, { mirror: mir, far, part: P.gun, parts: { F: P.paw, f: P.paw, t: P.paw } });
  return [x + (mir ? W - 1 - G.m[0] : G.m[0]), y + G.m[1]];
}

/**
 * A pistol out of the paw (maps.js LOOSE): the death's toss and the one left lying beside him. w = where the paw's top-left pixel is (or
 * was), d = where the barrel points; a west-pointing pistol is its east map mirrored. Returns the muzzle pixel.
 */
export function drawLoose(t, w, d, far = false) {
  const mir = d[0] < 0, G = LOOSE[`${Math.abs(d[0])},${d[1]}`]; if (!G) throw new Error(`bailiff: no loose pistol drawn at ${d}`);
  const W = G.g[0].length, ax = mir ? W - 1 - G.a[0] : G.a[0], x = w[0] - ax, y = w[1] - G.a[1];
  stamp(K, t, G.g, x, y, { mirror: mir, far, part: P.gun });
  return [x + (mir ? W - 1 - G.m[0] : G.m[0]), y + G.m[1]];
}

/** one ear. Hanging: a leaf of hide from its root on the skull to its tip, broad in the middle, thin at the tip, the far ear a tone darker.
 *  Thrown up (e.m names an EAR map): the typed flap, placed by its root pixel at e.p[0]; e.mirror for the screen-right ear. */
function drawEar(t, e, far, part) {
  if (e.m) { const M = EAR[e.m], w = M.m[0].length, rx = e.mirror ? w - 1 - M.r[0] : M.r[0]; stamp(K, t, M.m, e.p[0][0] - rx, e.p[0][1] - M.r[1], { mirror: !!e.mirror, far, part }); return; }
  limb(K, t, e.p, [1.5, 2.3, 1.4], [1.3, 1.9, 1.1], far ? 'h' : 'H', far ? null : 'h', part, 0.7);
}
/** the whip tail: tan, thick at the vent, a point at the tip, the saddle's dark along its top */
function drawTail(t, pts) {
  const n = pts.length, wl = pts.map((_, i) => 1.3 - (0.75 * i) / (n - 1)), wr = pts.map((_, i) => 1.1 - (0.65 * i) / (n - 1));
  limb(K, t, pts, wl, wr, 'f', 't', P.tail, 0.5);
}
/** a sleeve from the shoulder through the elbow to the cuff, plum, thick at the shoulder; the armband is recoloured onto it */
function drawArm(t, a) {
  const far = !!a.far, part = far ? P.armF : P.armN;
  limb(K, t, [a.sh, a.el, a.wr], [1.9, 1.6, 1.4], [1.8, 1.5, 1.3], far ? 'c' : 'C', far ? 'p' : 'c', part, 0.4);
  turnEdge(K, t, new Set([part]));
  // along the arm: u = 0 at the shoulder, 1 at the elbow, 2 at the wrist. The paper band round the upper sleeve (u .35-.7) with its brass
  // badge at the middle of the band's lit side; the iron cuff over the last pixels before the paw (u > 1.72)
  const at = (x, y) => { const seg = (p0, p1) => { const dx = p1[0] - p0[0], dy = p1[1] - p0[1], l2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - p0[0]) * dx + (y - p0[1]) * dy) / l2));
    return [u, Math.hypot(x - p0[0] - u * dx, y - p0[1] - u * dy)]; }; const [u1, d1] = seg(a.sh, a.el), [u2, d2] = seg(a.el, a.wr); return d1 <= d2 ? u1 : 1 + u2; };
  let badge = null;
  for (let i = 0; i < t.ramp.length; i++) {
    if (t.part[i] !== part) continue; const x = (i % t.w) - K.OX + 0.5, y = ((i / t.w) | 0) - K.OY + 0.5, u = at(x, y);
    if (a.band && u >= 0.35 && u <= 0.7) { put(K, t, 'A', x, y, P.band); if (!badge || x < badge[0] || (x === badge[0] && y < badge[1])) badge = [x, y]; }
    else if (u > 1.72) put(K, t, t.step[i] >= 5 && !far ? 'J' : 'j', x, y, P.trim);
  }
  if (badge && a.band) put(K, t, 'b', badge[0] + (a.badge || [1, 0])[0], badge[1] + (a.badge || [1, 0])[1], P.brass);
  if (a.gun) a.muzzle = drawPistol(t, a.paw || a.wr, a.gun, far);
  else stamp(K, t, PAW[far ? 'far' : 'near'], (a.paw || a.wr)[0], (a.paw || a.wr)[1], { part: P.paw });
  // the death's toss: the paw has opened and the pistol is a few px out of it, turning (a.toss = { at, d }); its muzzle is the socket
  if (a.toss) a.muzzle = drawLoose(t, a.toss.at, a.toss.d, far);
}
function drawLeg(t, l, view) {
  const far = !!l.far, part = far ? P.legF : P.legN, lit = far ? 'h' : 'H', side = !!l.k; // the legs are the dark saddle (hide): the figure's dark base, as Bram's legs are
  const m = FOOT[side ? 'side' : BACK.has(view) ? 'back' : 'front'], w = m[0].length;
  const top = [l.foot[0] + 0.5, l.foot[1] - m.length + 0.5];
  limb(K, t, side ? [l.hip, l.k, top] : l.kn ? [l.hip, l.kn, top] : [l.hip, top], [1.9, 1.5, 1.3], [1.8, 1.4, 1.2], lit, far ? null : 'h', part, 0.9);
  stamp(K, t, m, side ? l.foot[0] - 1 : l.foot[0] - (w >> 1), l.foot[1] - m.length + 1, { far, part: P.foot, mirror: !!l.mirror });
}
/** the whistle on its cord: a dark cord from the neck to a small brass whistle. Blown (the tell) it is a block of 3x3 that goes hot, held
 *  where it shows against fur or ground, never the coat: wh.m names the map, the cord is dropped (the paw holds it). */
function drawWhistle(t, wh, hot) {
  const [a, b] = [wh.root, wh.at], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
  if (!hot) for (let i = 0; i < n; i++) put(K, t, 'h', Math.round(a[0] + ((b[0] - a[0]) * i) / n), Math.round(a[1] + ((b[1] - a[1]) * i) / n), P.cord);
  stamp(K, t, hot ? ['WWw', 'WWw', 'www'] : wh.m || ['Ww'], b[0], b[1], { part: P.whistle, swap: hot ? HOT : null });
}

export function drawBody(p) {
  const v = p.view, back = BACK.has(v), side = v === 'E', b = layer(K);
  const part = (fn, { seam = true, shadow = 0 } = {}) => { const t = layer(K); fn(t); if (shadow) cast(K, b, t, shadow, LIMBS); over(K, b, t, { seam }); };
  const map = (set, at, id, o = {}) => part((t) => { const m = pick(set, v, at[2]); stamp(K, t, m.m, at[0] - m.ax, at[1] - (m.ay ?? 0), { part: id, parts: GP, mirror: !!m.mirror }); }, { seam: false, ...o });
  const ears = (far) => p.ears.forEach((e, i) => { if (!!e.far === far) part((t) => drawEar(t, e, !!e.far, e.far ? P.earF : P.earN), { seam: false }); });
  const arms = (far) => p.arms.forEach((a) => { if (!!a.far === far) part((t) => drawArm(t, a)); });
  // the skirt: its typed map, with the hem of each half (left and right of the anchor column) carried by p.hem = [[dx, dy], [dx, dy]]:
  // the bottom three rows go the whole way, the three above them half (rounded towards zero), the top stays on the belt
  const skirt = () => p.skirt && part((t) => {
    const st = p.skirt[2] || 'rest', m = pick(SKIRT, v, p.skirt[3])[st] || SKIRT[v[0]][st], rows = m.m.length, hem = p.hem || [[0, 0], [0, 0]];
    if (hem.some((h) => Math.abs(h[0]) > 2 || h[1] > 0)) throw new Error(`bailiff: a hem swings ${JSON.stringify(hem)}: more than 2 px is a typed skirt (flare), and a hem never drops`);
    m.m.forEach((row, j) => [...row].forEach((g, i) => {
      if (g === '.') return; const h = hem[i < m.ax ? 0 : 1], k = j >= rows - 3 ? 1 : j >= rows - 6 ? 0.5 : 0;
      put(K, t, g, p.skirt[0] - m.ax + i + Math.trunc(h[0] * k), p.skirt[1] + j + Math.trunc(h[1] * k), P.skirt);
    }));
  }, { seam: false });
  const tail = () => p.tail && part((t) => drawTail(t, p.tail));
  const whistle = () => p.whistle && part((t) => drawWhistle(t, p.whistle, p.hot), { seam: false });

  // what he dropped, lying on the ground behind everything (the death's last cels): p.drop = [{ gun: [dx, dy], at } (falling), { lie: +1 | -1, at }
  // (a pistol lying flat, pointing right or left, at = its grip's heel), { badge: at }]
  for (const q of p.drop || []) part((t) => { if (q.lie) { const mir = q.lie < 0, w = LIE.g[0].length; stamp(K, t, LIE.g, q.at[0] - (mir ? w - 1 - LIE.a[0] : LIE.a[0]), q.at[1] - LIE.a[1], { mirror: mir, part: P.gun }); } else if (q.gun) drawLoose(t, q.at, q.gun); else stamp(K, t, ['Bb', 'bb'], q.badge[0], q.badge[1], { part: P.brass, parts: GP }); }, { seam: false });
  if (!back) tail();
  ears(true);
  arms(true);
  p.legs.forEach((l) => part((t) => drawLeg(t, l, v)));
  skirt();
  if (back) tail();
  map(COAT, p.coat, P.coat, { shadow: 0 });
  if (!back && !p.whistleFront) whistle();
  if (!back && !p.armsFront) arms(false);
  map(HEAD, p.head, P.head);
  if (!back && p.whistleFront) whistle();
  if (!back && p.armsFront) arms(false);
  if (back) { if (p.collar) map(COLLAR, p.collar, P.collar); }
  ears(false);
  if (back) { arms(false); whistle(); }

  trim(b, new Set([P.legF, P.legN, P.tail])); islands(b, 4); declutter(K, b, { max: 2, keep: KEEP });
  if (p.flash) for (let i = 0; i < b.ramp.length; i++) { // the hurt's first cel: every tone to the lightest its material allows
    if (!b.ramp[i]) continue; const g = Object.keys(K.T).find((k) => { const q = K.T[k]; return q[0] && b.ramp[i] && b.step[i] === q[1] && R_OF(q[0]) === b.ramp[i]; });
    const to = g && FLASH[g]; if (to) { const q = K.T[to]; b.ramp[i] = R_OF(q[0]); b.step[i] = q[1]; b.n[i] = q[2]; }
  }
  return b;
}
import { R } from '../../palette.js';
const R_OF = (name) => R[name];
