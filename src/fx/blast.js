// The detonation, authored on ticks. Pure functions of (blast, t): variety comes from the blast's seed, never from an rng.
//   t 0-1  a white-hot core and 5-9 tapered spikes thrown out to about the blast radius; no circle anywhere
//   t 2-4  the fireball: overlapping lobes of different sizes, lit off-centre, a ragged notched edge, no outline
//   t 4-8  it hollows from the middle and one side and breaks into 4-7 chunks that fly out and shrink, trailing embers
//   ring   the only round thing: 1 px (2 on its first tick), broken into uneven arcs that it loses as it grows; never filled
// Smoke clusters are born where chunks die (index.js spawns them from chunkAt) and drawn by smokeCluster (a billow, smoke.js).
// Nothing fades by alpha: shapes shrink, hollow and break. Drawing allocates nothing.
import { TAU, PI, dcos, dsin } from '../core/math.js';
import { lobes, lobe, billow } from './smoke.js';

/** stateless 0..1 from three integers (no rest arguments: no allocation) */
export function hr(a, b, c) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35) ^ Math.imul((c | 0) + 0x27d4eb2f, 0x165667b1);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return (h >>> 0) / 4294967296;
}
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) * (1 - u));
const SQ = 0.8; // the ground plane seen at a slant: sideways reach squashed vertically

export const spikeCount = (stk, sd) => Math.min(9, 5 + stk + (sd & 1));
const Rb0 = (r) => r * 0.6;
export const chunkCount = (stk, sd) => Math.min(7, 3 + stk + ((sd >> 3) & 1));
export const bodyR = (r) => r * 0.6;
/** tick a chunk dies (10..13) */
export const chunkDeath = (sd, k) => 10 + ((hr(sd, k, 71) * 4) | 0);

/** chunk k at tick t: writes [x, y, radius] into o (radius 0: not out yet / gone) */
export function chunkAt(o, x, y, r, stk, sd, k, t) {
  const n = chunkCount(stk, sd), Rb = bodyR(r), td = chunkDeath(sd, k), a0 = hr(sd, 5, 5) * TAU;
  const a = a0 + (k / n) * TAU + (hr(sd, k, 72) - 0.5) * (TAU / n) * 1.1, d0 = Rb * (0.9 + 0.35 * hr(sd, k, 73)), d1 = r * (0.6 + 0.6 * hr(sd, k, 74));
  const t0 = 5 + (hr(sd, k, 70) < 0.4 ? 1 : 0), u = (t - t0) / (td - t0), d = d0 + (d1 - d0) * ease(u), lift = (t - t0) * (0.3 + 0.9 * hr(sd, k, 75)) + Rb * 0.35;
  o[0] = x + dcos(a) * d; o[1] = y + dsin(a) * d * SQ - lift;
  o[2] = t < t0 || t > td ? 0 : Math.max(0.6, Rb * (0.15 + 0.12 * hr(sd, k, 76) + 0.02 * stk) * Math.pow(1 - u, 0.8));
  return o;
}
const C = new Float64Array(3), C2 = new Float64Array(3), BIN = new Float64Array(8), HA = new Float64Array(8), HB = new Float64Array(8);


/** a lumpy blob: its radius wanders round it over 7 bins (seeded), so no lobe is a coin. Pen as set */
export function blob(O, cx, cy, rl, seed, sq = 1) {
  if (rl < 1.2) { O.px(cx, cy); return; }
  // the radius runs rl·0.72..rl·1.22: inside the low bound is always in (no atan2), past the high bound never; the bins are hashed once
  const lo = rl * 0.72, hi = rl * 1.22, lo2 = lo * lo, hi2 = hi * hi, n = Math.ceil(hi), x0 = Math.round(cx), y0 = Math.round(cy), fx = cx - x0, fy = cy - y0;
  for (let b = 0; b < 7; b++) BIN[b] = hr(seed, b, 61); BIN[7] = BIN[0];
  for (let y = -n; y <= n; y++) {
    const dy = (y - fy) / sq, dy2 = dy * dy; let ia = 1, ib = 0; // the row's always-in span, one hline
    if (dy2 <= lo2) { const w = Math.sqrt(lo2 - dy2); ia = Math.ceil(fx - w); ib = Math.floor(fx + w); while (ia <= ib && (ia - fx) * (ia - fx) + dy2 > lo2) ia++; while (ib >= ia && (ib - fx) * (ib - fx) + dy2 > lo2) ib--; if (ia <= ib) O.hline(x0 + ia, x0 + ib, y0 + y); }
    for (let x = -n; x <= n; x++) {
      if (x >= ia && x <= ib) { x = ib; continue; }
      const dx = x - fx, d2 = dx * dx + dy2; if (d2 > hi2) continue;
      if (d2 <= lo2) { O.px(x0 + x, y0 + y); continue; }
      const a = (Math.atan2(dy, dx) / TAU + 0.5) * 7, b = a | 0, f = a - b, k0 = BIN[b % 7], k1 = BIN[b % 7 + 1], k = k0 + (k1 - k0) * f * f * (3 - 2 * f);
      const R = rl * (0.72 + 0.5 * k); if (d2 <= R * R) O.px(x0 + x, y0 + y);
    }
  }
}

/** core and spikes, t 0 or 1 */
function spikes(F, x, y, r, stk, sd, t) {
  const n = spikeCount(stk, sd), a0 = hr(sd, 1, 1) * TAU, grow = t === 0 ? 0.78 : 1;
  for (let k = 0; k < n; k++) {
    const a = a0 + (k / n) * TAU + (hr(sd, k, 2) - 0.5) * (TAU / n) * 0.8, L = r * (0.3 + 0.7 * (k === 0 ? 1 : hr(sd, k, 3))) * grow, w = 3.5 + 0.9 * stk + 2.5 * hr(sd, k, 4);
    const ex = x + dcos(a) * L, ey = y + dsin(a) * L * SQ;
    if (t === 0) { F.set('flame', 5, 200).wedge(x, y, ex, ey, w * 1.25, 0); F.set('flame', 6, 230).wedge(x, y, x + (ex - x) * 0.85, y + (ey - y) * 0.85, w * 0.85, 0); F.set('flame', 7, 255).wedge(x, y, x + (ex - x) * 0.5, y + (ey - y) * 0.5, w * 0.55, 0); }
    else {
      F.set('flame', 5, 190).wedge(x, y, ex, ey, w * 1.1, 0); F.set('flame', 6, 230).wedge(x, y, x + (ex - x) * 0.72, y + (ey - y) * 0.72, w * 0.8, 0);
      F.set('flame', 7, 255).wedge(x, y, x + (ex - x) * 0.35, y + (ey - y) * 0.35, w * 0.45, 0);
    }
  }
  // the core: a few px of white heat, three offset specks rather than a disc
  F.set('flame', 7, 255); blob(F, x, y, t === 0 ? 2.5 : 3.5 + stk * 0.5, sd + 3, 0.85);
}

/** t 2: the spikes pulled back into the fireball, darker and shorter */
function stubs(F, x, y, r, stk, sd, t) {
  const n = spikeCount(stk, sd), a0 = hr(sd, 1, 1) * TAU;
  for (let k = 0; k < n; k++) {
    const a = a0 + (k / n) * TAU + (hr(sd, k, 2) - 0.5) * (TAU / n) * 0.8, f = k === 0 ? 1 : hr(sd, k, 3), L = r * (0.3 + 0.7 * f) * (t === 2 ? 0.9 : 0.72), w = (t === 2 ? 2.5 : 2) + 0.6 * stk; if (t === 3 && f < 0.5) continue;
    F.set('flame', t === 2 ? 4 : 3, 150).wedge(x, y, x + dcos(a) * L, y + dsin(a) * L * SQ, w, 0);
  }
}

/** the fireball into a private scratch layer S (so hollowing never cuts other effects), then copied onto F */
function fireball(S, F, x, y, r, stk, sd, t, fault) {
  const Rb = bodyR(r) * (t <= 2 ? 0.8 : t === 3 ? 1 : 1.1), m = 6 + 2 * stk + ((sd >> 5) & 1), ang0 = hr(sd, 3, 3) * TAU, cx = x, cy = y - 2 - (t - 2) * 1.5;
  const hx = cx - dcos(ang0) * Rb * 0.35, hy = cy - Rb * 0.4; // the hot point: off-centre, high, away from the long side
  const brk = t < 4 ? 0 : t === 4 ? 0.1 : (t - 3.6) / 3, drop = brk > 0.5 ? 1 : 0;
  S.begin(Math.round(x) - (S.w >> 1), Math.round(y) - (S.h >> 1)); S.cap = F.cap; // stamp copies steps as they are, so compose under the same cap
  for (let pass = 0; pass < 4; pass++) {
    for (let k = 0; k < m; k++) {
      const a = hr(sd, k, 11) * TAU, long = 0.5 + 0.95 * Math.max(0, dcos(a - ang0)), reach = k < 2 ? 0.98 : 0.12 + 0.6 * Math.pow(hr(sd, k, 12), 0.8);
      const d = Rb * reach * long, rl = Rb * (k < 2 ? 0.26 : 0.26 + 0.3 * hr(sd, k, 13)), lx = cx + dcos(a) * d, ly = cy + dsin(a) * d * 0.85;
      let vx = hx - lx, vy = hy - ly; const vl = Math.sqrt(vx * vx + vy * vy) || 1; vx /= vl; vy /= vl;
      if (fault === 'flat') { if (pass === 0) S.set('flame', 6, 230); blob(S, lx, ly, rl, sd + k, 0.9); continue; }
      if (pass === 0) { S.set('flame', 4 - drop, 150); blob(S, lx, ly, rl, sd + k, 0.9); }
      else if (pass === 1) { S.set('flame', 5 - drop, 190); blob(S, lx + vx * rl * 0.22, ly + vy * rl * 0.22, rl * 0.84, sd + k + 50, 0.9); }
      else if (pass === 2) { if ((vl < Rb * 1.1 || t === 4) && rl * 0.5 >= 1) { S.set('flame', 6 - drop, 225); blob(S, lx + vx * rl * 0.4, ly + vy * rl * 0.4, rl * 0.62, sd + k + 90, 0.9); } }
      else if (vl < Rb * (t === 2 ? 0.6 : 0.35) && !drop && rl * 0.25 >= 1) { S.set('flame', 7, 255); blob(S, lx + vx * rl * 0.6, ly + vy * rl * 0.6, rl * 0.28, sd + k + 130, 0.9); }
    }
  }
  // flame licks rising off the top: tapered tongues, not lobes
  if (fault !== 'flat' && t >= 3 && t <= 4) for (let k = 0; k < 2 + stk; k++) {
    const a = -PI / 2 + (k & 1 ? 1 : -1) * (0.35 + 0.7 * hr(sd, k, 31)), d = Rb * (0.7 + 0.2 * hr(sd, k, 32)), bx = cx + dcos(a) * d, by = cy + dsin(a) * d * 0.85, L = Rb * (0.3 + 0.35 * hr(sd, k, 33)) * (t >= 5 ? 0.6 : 1), lean = (hr(sd, k, 34) - 0.5) * L * 0.8;
    S.set('flame', 4 - drop, 150).wedge(bx, by, bx + lean + dcos(a) * L * 0.3, by - L, 5 + stk, 0); S.set('flame', 5 - drop, 190).wedge(bx, by + 1, bx + lean * 0.5, by - L * 0.55, 3.5, 0);
  }
  // notches bitten into the edge: walk out from the centre to the rim, take a bite
  const nn = 4 + stk;
  for (let k = 0; k < nn; k++) {
    const a = hr(sd, k, 21) * TAU, ux = dcos(a), uy = dsin(a) * 0.85; let d = 2; while (d < Rb * 2.2 && S.at(cx + ux * d, cy + uy * d)) d++;
    const br = 1.6 + 2.2 * hr(sd, k, 22) + (t >= 4 ? 1 : 0) + brk * 2; for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) if (xx * xx + yy * yy <= br * br) S.erase(cx + ux * d + xx, cy + uy * d + yy);
  }
  if (brk > 0) { // hollow: from the middle (round the hot point) and from one side, both growing
    const side = hr(sd, 4, 4) * TAU, h1 = Rb * (0.15 + 1.0 * brk), h2 = Rb * 1.4 * brk, sx = cx + dcos(side) * Rb * (1.25 - 0.3 * brk), sy = cy + dsin(side) * Rb * (1.25 - 0.3 * brk) * 0.85;
    const x0 = Math.floor(cx - Rb * 2.4), x1 = Math.ceil(cx + Rb * 2.4), y0 = Math.floor(cy - Rb * 2.4), y1 = Math.ceil(cy + Rb * 2.4);
    for (let b = 0; b < 7; b++) { HA[b] = hr(sd, b, 63); HB[b] = hr(sd + 1, b, 63); } HA[7] = HA[0]; HB[7] = HB[0]; // lump()'s bins, hashed once (per-pixel calls boxed doubles)
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      if (!S.at(xx, yy)) continue; const ax = xx - cx - (hx - cx) * 0.3, ay = yy - cy - (hy - cy) * 0.3 - Rb * 0.25, bx = xx - sx, by = yy - sy;
      const pa = (Math.atan2(ay, ax) / TAU + 0.5) * 7, ia = pa | 0, fa = pa - ia, la = HA[ia % 7] + (HA[ia % 7 + 1] - HA[ia % 7]) * fa * fa * (3 - 2 * fa);
      const pb = (Math.atan2(by, bx) / TAU + 0.5) * 7, ib = pb | 0, fb = pb - ib, lb = HB[ib % 7] + (HB[ib % 7 + 1] - HB[ib % 7]) * fb * fb * (3 - 2 * fb);
      const j = (hr(xx, yy, sd) - 0.5) * 2 + (la - 0.5) * (h1 * 0.9 + Rb * 0.25), j2 = (lb - 0.5) * h2 * 0.8;
      if (ax * ax + ay * ay < (h1 + j) * (h1 + j) || bx * bx + by * by < (h2 + j2) * (h2 + j2)) S.erase(xx, yy);
    }
  }
  S.ox = S.w >> 1; S.oy = S.h >> 1; F.stamp(S, Math.round(x), Math.round(y));
}

/** chunks that fly out and shrink, each trailing two or three embers */
function chunks(F, x, y, r, stk, sd, t) {
  const n = chunkCount(stk, sd);
  for (let k = 0; k < n; k++) {
    chunkAt(C, x, y, r, stk, sd, k, t); const rc = C[2]; if (rc <= 0) continue; const cx = C[0], cy = C[1];
    // embers behind, along the path it came
    for (let e = 1; e <= 3; e++) {
      const te = t - e * 1.4; if (te < 5.5) break; chunkAt(C2, x, y, r, stk, sd, k, te); if (rc < 1.5 && e === 3) break;
      F.set('flame', e === 1 ? 5 : e === 2 ? 4 : 3, 150 - e * 30).px(C2[0] + (hr(sd, k * 7 + e, t) - 0.5) * 2, C2[1] + (hr(sd, k * 5 + e, 31) - 0.5) * 2);
    }
    const late = t > chunkDeath(sd, k) - 3;
    if (rc < 1.6) { F.set('flame', late ? 4 : 5, 160).px(cx, cy); if (rc > 1) F.px(cx + 1, cy); continue; }
    let tx = x - cx, ty = y - Rb0(r) * 0.3 - cy; const tl = Math.sqrt(tx * tx + ty * ty) || 1; tx /= tl; ty /= tl; // the tail points back where it came from
    if (hr(sd, k, 78) < 0.5) { F.set('flame', late ? 3 : 4, 140).wedge(cx, cy, cx + tx * rc * 1.9, cy + ty * rc * 1.9 + rc * 0.5, rc * 1.5, 0); blob(F, cx, cy, rc, sd + k * 13, 0.9); }
    else { const sp = t * 0.9 + k, ox = dcos(sp) * rc * 0.8, oy = dsin(sp) * rc * 0.6; F.set('flame', late ? 3 : 4, 140); blob(F, cx + ox, cy + oy, rc * 0.75, sd + k * 17, 0.9); blob(F, cx - ox * 0.6, cy - oy * 0.6, rc * 0.9, sd + k * 13, 0.9); }
    F.set('flame', late ? 4 : 5, 180); blob(F, cx - 0.35 * rc, cy - 0.35 * rc, rc * 0.68, sd + k * 13 + 1, 0.9);
    if (rc >= 2.5) { F.set('flame', late ? 5 : 6, 220); blob(F, cx - 0.55 * rc, cy - 0.55 * rc, rc * 0.36, sd + k * 13 + 2, 1); }
    if (rc >= 4 && t < 7) F.set('flame', 7, 255).px(cx - 0.6 * rc, cy - 0.6 * rc);
  }
}

/** the body of a blast at tick t: spikes, fireball, chunks. S is a scratch Overlay of at least 4r square */
export function blastBody(S, F, x, y, r, stk, sd, t, fault) {
  x = Math.round(x); y = Math.round(y);
  if (fault === 'disc') { // round 1's drawing, kept as the planted fault for the roundness check
    if (t === 0) { F.set('flame', 6, 240).disc(x, y, Math.round(r)); F.set('flame', 7, 255).disc(x, y, Math.round(r) - 2); }
    else if (t === 1) { F.set('flame', 6, 230).disc(x, y, Math.round(r)); F.set('flame', 7, 255).disc(x, y, Math.round(r * 0.6)); }
    else if (t <= 4) { F.set('flame', 6, 230).disc(x, y, Math.round(r * 0.9)); F.set('flame', 5, 230).disc(x, y, Math.round(r * 0.6)); F.set('flame', 7, 230).disc(x, y, Math.round(r * 0.3)); }
    return;
  }
  if (t <= 1) { spikes(F, x, y, r, stk, sd, t); return; }
  if (t === 2 || t === 3) stubs(F, x, y, r, stk, sd, t);
  if (t <= 7) fireball(S, F, x, y, r, stk, sd, t, fault);
  if (t >= 4) chunks(F, x, y, r, stk, sd, t);
}

/** the shock ring: thin, broken into uneven arcs from the start, losing arcs as it grows */
export function blastRing(F, x, y, r, stk, sd, t, fault) {
  if (t < 1 || t > 10) return; const u = (t - 1) / 9, rr = Math.round(r * (0.62 + 0.55 * ease(u)));
  if (fault === 'ringfill') { F.set('flame', 6, 200).disc(x, y, rr); return; }
  const segs = 7 + (sd & 3); let a = hr(sd, 6, 6) * TAU;
  for (let k = 0; k < segs; k++) {
    const span = (TAU / segs) * (0.6 + 0.8 * hr(sd, k, 41)), on = span * (0.45 + 0.4 * hr(sd, k, 42)), alive = hr(sd, k, 43) > u * 1.15 - 0.15;
    if (alive) {
      if (t <= 3) F.set('flame', t === 1 ? 7 : 6, 220 - t * 20); else F.set('smoke', t < 7 ? 7 : 6, 0);
      F.arc(x, y, rr, a, on); if (t === 1) F.arc(x, y, rr - 1, a, on);
    }
    a += span;
  }
}

/**
 * blast smoke: one billow of 3-4 lobes of different sizes (smoke.js), pale and cool, sootier only while young. It grows, rises and drifts,
 * its lobes pull apart and stretch upward, and it thins into holes, wisps and a few specks. No outline, no dark underside.
 * u = 0..1 of its life
 */
export function smokeCluster(F, x, y, r, u, seed, drift) {
  const nl = 4 + (seed & 1), R = r * 1.4, spread = u < 0.35 ? 0 : (u - 0.35) * R * 1.2, rise = 26 * (1 - (1 - u) * (1 - u)) + u * 4;
  const grow = u < 0.3 ? 0.7 + u : u < 0.6 ? 1 : 1 - (u - 0.6) * 1.3, th = u < 0.35 ? 0 : (u - 0.35) / 0.65, cx = x + drift * u * 8, cy = y - rise;
  lobes();
  // a wide base (two lobes side by side), a crown above, and a smaller lobe off one shoulder; each of a seeded size
  for (let k = 0; k < nl; k++) {
    const h1 = hr(seed, k, 1), h2 = hr(seed, k, 3), sx = k === 0 ? -0.45 : k === 1 ? 0.5 : k === 2 ? (h1 - 0.5) * 0.5 : k === 3 ? (seed & 2 ? 0.85 : -0.85) : (h1 - 0.5) * 0.9;
    const sy = k < 2 ? 0.15 : k === 2 ? -0.55 : k === 3 ? -0.1 : -1.0, lr = R * (k < 2 ? 0.55 + 0.15 * h2 : k === 2 ? 0.6 + 0.15 * h2 : 0.35 + 0.15 * h2) * grow;
    const s = 1 + Math.min(1.2, spread / R), up = k >= 2 ? u * R * (0.5 + 0.5 * h1) : 0; // the crown climbs faster: the billow stretches upward into wisps
    lobe(cx + sx * R * s, cy + sy * R * s * 0.8 - up, lr, 0.75 + (k >= 2 ? u * 0.8 : u * 0.2));
  }
  const young = u < 0.18;
  billow(F, 'smoke', young ? 3 : 4, young ? 4 : 5, young ? 6 : 7, th * 0.55 + th * th * 0.3, seed);
}
export { PI };
