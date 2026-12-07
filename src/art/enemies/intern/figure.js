// The Defoliant Intern's assembly: one resolved pose (whole-pixel joints and map names, from a view file) -> one Buf, back to front,
// then the clean-up passes. The order of the parts is the view's own (views/<v>.js ORDER) unless a cel names another.
import { layer, stamp, over, limb, turnEdge, trim, islands, declutter, checkMap } from '../../rig/index.js';
import { RAMP_LCH, R } from '../../palette.js';
import { K, P, KEEP, GP } from './kit.js';
import { VALVE, GAUGE, NOZZLE, STARS } from './maps.js';

const LIMBS = new Set([P.legF, P.legN, P.armF, P.armN]);
/** stamp a map { a: [ax, ay], m } so its anchor pixel lands on (x, y) */
export function stampAt(t, map, x, y, o = {}) {
  const ax = o.mirror ? map.m[0].length - 1 - map.a[0] : map.a[0];
  stamp(K, t, map.m, x - ax, y - map.a[1], { parts: GP, ...o });
}

// ---- the tank: swell, then the liquid laid into the glass -----------------------------------------------------------------------------
// A tank map names two columns (sx) and one row (sy) inside its glass. Swell n repeats each of those columns n times and the row n times,
// the way a hand redraws a bulging can: the curve of the corners is kept, the flat runs get longer. The anchor stays on the bottom middle,
// so the tank grows up and out from the strap. Sockets in the map (v valve, g gauge, d hose root) move with it.
function swellMap(T, n) {
  if (!n) return T;
  const [cl, cr] = T.sx, rep = (s, c, k) => s.slice(0, c + 1) + s[c].repeat(k) + s.slice(c + 1);
  let m = T.m.map((r) => rep(rep(r, cr, n), cl, n));
  m = [...m.slice(0, T.sy + 1), ...Array(n).fill(m[T.sy]), ...m.slice(T.sy + 1)];
  const mv = (q) => q && [q[0] + (q[0] > cl ? n : 0) + (q[0] > cr ? n : 0), q[1] + (q[1] > T.sy ? n : 0)];
  return { ...T, m, a: mv(T.a), v: mv(T.v), g: mv(T.g), d: mv(T.d) };
}
/**
 * Lay the liquid into the glass glyphs ('g') of a tank map. level = rows of liquid above the lowest glass row; tilt = how many px the
 * surface climbs from left to right (negative: it climbs to the left), in even runs; boil = the surface heaves in 2 px humps.
 * The sheen streak (G) and the turned edge (h) stay glass: the liquid is seen through them.
 */
function pour(T, level, tilt = 0, boil = 0) {
  if (level == null) return T;
  let c0 = 1e9, c1 = -1, r1 = -1;
  T.m.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'g') { c0 = Math.min(c0, i); c1 = Math.max(c1, i); r1 = Math.max(r1, j); } }));
  const w = c1 - c0 + 1, top = r1 - level, a = Math.abs(tilt);
  const surf = (i) => {
    const run = Math.floor(((i - c0) * (a + 1)) / w); // 0..a in even runs across the glass
    let o = tilt > 0 ? a - run : run; o -= a >> 1;
    if (boil) o -= (Math.floor((i - c0) / 2) + boil) & 1;
    return top + o;
  };
  // the glass glyph under the surface becomes liquid; the sheen streak becomes the pale sheen; the lowest glass row is the amber dregs
  const m = T.m.map((r, j) => [...r].map((ch, i) => {
    if (ch === 'G') return j > surf(i) ? 'L' : ch;
    if (ch !== 'g') return ch;
    return j === surf(i) ? 'L' : j > surf(i) ? (j === r1 ? 'm' : 'l') : 'g';
  }).join(''));
  return { ...T, m };
}

// ---- after the parts are composited: the flash and the soot ---------------------------------------------------------------------------
/** the lightest step each ramp may show (L .78 is the Authority's ceiling): the hurt's flash cel paints every pixel in it */
const FLASH = Object.fromEntries(Object.keys(R).map((n) => { let s = 7; while (s > 0 && RAMP_LCH[R[n]][s][0] > 0.78) s--; return [R[n], s]; }));
function flash(b) { for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i] && b.ramp[i] !== R.danger) b.step[i] = FLASH[b.ramp[i]]; }
/** soot: fur, flesh and apron take tones two steps down their own ramps (the typed soot patches come from the die maps) */
const SOOTED = new Set([R.dun, R.flesh, R.mist]);
function soot(b) { for (let i = 0; i < b.ramp.length; i++) if (SOOTED.has(b.ramp[i])) b.step[i] = Math.max(1, b.step[i] - 2); }

// ---- the parts -----------------------------------------------------------------------------------------------------------------------
function drawLeg(t, l, V) {
  const far = !!l.far, part = far ? P.legF : P.legN;
  // a haunch thick at the hip, thin at the ankle; the far leg one tone darker
  limb(K, t, [l.hip, l.knee, l.ankle], [1.8, 1.5, 1.1], [1.7, 1.3, 1.0], far ? 'f' : 'F', far ? 'k' : 'f', part, 0.5);
  turnEdge(K, t, new Set([part]));
  if (l.f) stampAt(t, V.FOOT[l.f], l.ankle[0], l.ankle[1], { part: P.foot, far, mirror: l.mirror });
}
function drawArm(t, a, V) {
  const far = !!a.far, part = far ? P.armF : P.armN;
  limb(K, t, [a.sh, a.el, a.paw], [1.4, 1.2, 1.0], [1.3, 1.1, 0.9], far ? 'f' : 'F', far ? 'k' : 'f', part, 0.5);
  turnEdge(K, t, new Set([part]));
  if (a.f) stampAt(t, V.PAW[a.f], a.paw[0], a.paw[1], { part: P.paw, far, mirror: a.mirror });
}
/** the long bare tail: thick at the root (3 px), a point at the end. Re-drawn per cel from its control points, never rotated */
function drawTail(t, pts) {
  const n = pts.length, W = pts.map((_, i) => 1.5 - (1.0 * i) / (n - 1));
  limb(K, t, pts, W, W.map((w) => w * 0.9), 'P', 'p', P.tail, 0.4);
}
function drawHose(t, pts) { limb(K, t, pts, pts.map(() => 1.05), pts.map(() => 0.95), 'g', 'h', P.hose, 0.2); }
function drawStrings(t, s) { for (const pts of s) limb(K, t, pts, pts.map((_, i) => (i ? 0.8 : 1.0)), pts.map(() => 0.7), 't', null, P.string); }

function drawTank(t, p, V) {
  const q = p.tank, T0 = V.TANK[q[2] || 'rest'], T = pour(swellMap(T0, q[3] || 0), p.level, p.tilt || 0, p.boil || 0);
  const mir = q[4] === 'm', w = T.m[0].length;
  stampAt(t, T, q[0], q[1], { part: P.tank, mirror: mir, parts: { ...GP, B: P.band, b: P.band, L: P.liquid, l: P.liquid, m: P.liquid } });
  const at = (s) => (mir ? [q[0] + T.a[0] - s[0], q[1] - T.a[1] + s[1]] : [q[0] - T.a[0] + s[0], q[1] - T.a[1] + s[1]]);
  if (T.g && p.gauge !== null) { const [gx, gy] = at(T.g), G = GAUGE[T.gm || 'side'][p.gauge || 'ok']; stampAt(t, G, gx, gy, { part: P.gauge }); }
  if (T.v && p.valve !== null) { const [vx, vy] = at(T.v); stampAt(t, VALVE[p.valve || 'rest'], vx, vy, { part: P.valve, parts: { X: P.valve, h: P.valve } }); }
  return T.d ? at(T.d) : null;
}
/** the valve and hose sockets of a pose, in local px (the same arithmetic drawTank does) */
export function tankSockets(p, V) {
  if (!p.tank) return { valve: null, drip: null };
  const q = p.tank, T = swellMap(V.TANK[q[2] || 'rest'], q[3] || 0), mir = q[4] === 'm';
  const at = (s) => s && (mir ? [q[0] + T.a[0] - s[0], q[1] - T.a[1] + s[1]] : [q[0] - T.a[0] + s[0], q[1] - T.a[1] + s[1]]);
  return { valve: at(T.v), hoseRoot: at(T.d) };
}

export function drawBody(p, V) {
  const b = layer(K);
  const part = (fn, seam = false) => { const t = layer(K); fn(t); over(K, b, t, { seam }); };
  const map = (set, at, id) => at && part((t) => stampAt(t, set[at[2] || 'rest'], at[0], at[1], { part: id, mirror: at[3] === 'm' }));
  for (const k of p.order || V.ORDER) {
    if (k === 'tail' && p.tail) part((t) => drawTail(t, p.tail));
    else if (k === 'tank' && p.tank) part((t) => drawTank(t, p, V));
    else if (k === 'hose' && p.hose) part((t) => drawHose(t, p.hose));
    else if (k === 'legF') p.legs.filter((l) => l.far).forEach((l) => part((t) => drawLeg(t, l, V), true));
    else if (k === 'legN') p.legs.filter((l) => !l.far).forEach((l) => part((t) => drawLeg(t, l, V), true));
    else if (k === 'armF') p.arms.filter((a) => a.far).forEach((a) => part((t) => drawArm(t, a, V), true));
    else if (k === 'armN') p.arms.filter((a) => !a.far).forEach((a) => part((t) => drawArm(t, a, V), true));
    else if (k === 'torso') map(V.TORSO, p.torso, P.torso);
    else if (k === 'apron') map(V.APRON, p.apron, P.apron);
    else if (k === 'head') map(V.HEAD, p.head, P.head);
    else if (k === 'strings' && p.strings) part((t) => drawStrings(t, p.strings));
    else if (k === 'nozzle' && p.nozzle) part((t) => stampAt(t, NOZZLE[p.nozzle[2]], p.nozzle[0], p.nozzle[1], { part: P.nozzle }));
    else if (k === 'whole' && p.whole) part((t) => stampAt(t, p.whole.map, p.whole.at[0], p.whole.at[1], { part: P.torso, mirror: p.whole.mirror, parts: { ...GP, S: P.torso } }));
    else if (k === 'stars' && p.stars) part((t) => stampAt(t, STARS[p.stars[2]], p.stars[0], p.stars[1], { part: P.star }));
  }
  trim(b, LIMBS); islands(b, 3); declutter(K, b, { max: 1, keep: KEEP });
  if (p.fx === 'flash') flash(b);
  if (p.fx === 'soot') soot(b);
  return b;
}

/** check every map a view exports at load */
export function checkView(V) {
  for (const [set, maps] of Object.entries({ HEAD: V.HEAD, TORSO: V.TORSO, APRON: V.APRON, TANK: V.TANK, FOOT: V.FOOT, PAW: V.PAW })) {
    for (const [k, q] of Object.entries(maps || {})) {
      checkMap(K, `${V.view} ${set}.${k}`, q.m);
      if (!q.a || q.a[0] >= q.m[0].length || q.a[1] >= q.m.length + 2) throw new Error(`${V.view} ${set}.${k}: anchor outside the map`);
    }
  }
}
