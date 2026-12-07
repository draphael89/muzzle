// The Timberline's wood, felled and standing: windrows of slash along the edges, the great felled oak (its ringed butt, the trunk lying
// north-west, the dead crown it fell into), and the one tree still standing, chalked with an X.
import { Buf, PART, raise, distTo, vnoise, smooth, nid, seedOf, rng, hash, LEAF, cluster, clamp, dsin, dcos } from './kit.js';
import { R } from '../palette.js';
import { canopyMass } from './trees.js';
import { curve, inPoly } from '../../world/rooms/shapes.js';
import { outlines } from '../../world/rooms/timberline.js';

const SUN = [-0.5, -0.55, 0.67];
const litOf = (hx, hy) => { const nl = Math.sqrt(hx * hx + hy * hy + 1); return (-hx * SUN[0] - hy * SUN[1] + SUN[2]) / nl; };

/**
 * Slash and the dead crown: heaps of cut branches. A lumpy mass raised from its footprint and toned as one heap (lit top, dark foot),
 * then laid over with branch strokes back to front (a lit upper px, a dark under px, forks), some poking out past the top so the
 * silhouette is twigs, and a few drifts of dead leaves. The crown also gets its big limbs, running out from where the trunk ends.
 */
export function paintSlash(ctx) {
  const { w, h, m, floor, seed, room } = ctx, s = seedOf(seed, 'slash'), r = rng(s), F = room.features, o = outlines(F);
  const isM = (i) => m.slash[i] || m.crown[i], inner = distTo(w, h, (i) => !isM(i));
  const H = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) if (isM(i)) { const x = i % w, y = (i / w) | 0, top = m.crown[i] ? 40 : 24; H[i] = top * (0.35 + 0.65 * smooth(0, 16, inner[i])) * (0.55 + 0.75 * vnoise(x / 18, y / 14, s) * (0.7 + 0.3 * vnoise(x / 6, y / 6, s + 9))); }
  ctx.slashH = H;
  const V = raise(w, h, isM, (i) => H[i]), Hat = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 30 : H[y * w + x]);
  const out = new Buf(w, h, 0, 0), tone = new Int8Array(w * h).fill(-1);
  for (let j = 0; j < w * h; j++) {
    if (V.gx[j] < 0) continue; const gx = V.gx[j], gy = V.gy[j], z = V.z[j], tz = z / Math.max(1, V.hgt[j]);
    const lit = litOf((Hat(gx + 4, gy) - Hat(gx - 4, gy)) / 8, (Hat(gx, gy + 4) - Hat(gx, gy - 4)) / 8);
    tone[j] = tz > 0.7 ? (lit > 0.78 ? 4 : lit > 0.5 ? 3 : 2) : z < 3 ? 0 : tz < 0.4 ? 1 : 2;
  }
  const t2 = tone.slice(); // big shapes
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const j = y * w + x; if (tone[j] < 0) continue; const c = [0, 0, 0, 0, 0]; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = tone[j + dy * w + dx]; if (t >= 0) c[t]++; } let b = tone[j]; for (let k = 0; k < 5; k++) if (c[k] > c[b]) b = k; t2[j] = b; }
  const TONE = [['bark', 1], ['bark', 1], ['bark', 1], ['bark', 2], ['bark', 3]];
  for (let pass = 0; pass < 1; pass++) { const t3 = t2.slice(); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const j = y * w + x; if (t3[j] < 0) continue; const c = [0, 0, 0, 0, 0]; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const t = t3[j + dy * w + dx]; if (t >= 0) c[t]++; } let b = t3[j]; for (let k = 0; k < 5; k++) if (c[k] > c[b]) b = k; t2[j] = b; } }
  for (let j = 0; j < w * h; j++) { if (t2[j] < 0) continue; const [rp, st] = TONE[t2[j]]; out.set(rp, st, { n: t2[j] >= 3 ? nid(-0.2, -0.2, 0.95) : nid(0, 0.85, 0.45), z: Math.min(255, Math.round(V.z[j])), em: 0, part: t2[j] >= 3 ? PART.CAP : PART.WALL }).px(j % w, (j / w) | 0); }
  const inMass = (i) => out.ramp[i] === R.bark || out.ramp[i] === R.ash;
  // what lies in the heaps, back to front: the crown's great boughs forking from where the trunk ends, bare, their ends snapped; in the
  // windrows a few clear limbs laid along the heap with side branches; then a sparse scatter of smaller branches; brown leaves last
  const strokes = [], end = F.oak.spine[F.oak.spine.length - 1];
  const bough = (x, y, a, len, wd, depth, limb) => {
    const pts = []; let px = x, py = y, aa = a;
    for (let q = 0; q <= len; q++) { pts.push([px, py]); aa += (vnoise(q / 9, len + depth, s + 21) - 0.5) * 0.06; px += dcos(aa); py += dsin(aa) * 0.55; }
    strokes.push({ pts, w0: wd, w1: Math.max(2, wd * 0.45), limb, snapped: true });
    if (depth > 0) for (const [t, da] of [[0.45 + r() * 0.2, 0.45 + r() * 0.25], [0.7 + r() * 0.15, -(0.4 + r() * 0.3)]]) { const k = Math.floor(len * t), [bx, by] = pts[k]; if (r() < 0.85) bough(bx, by, aa + da, Math.round(len * (0.42 + r() * 0.2)), Math.max(2, Math.round(wd * 0.55)), depth - 1, limb); }
  };
  for (const [a, len, wd] of [[-2.55, 70, 8], [-1.85, 62, 7], [-3.05, 54, 6], [-1.25, 46, 5]]) bough(end[0] + 2, end[1] - 20, a, len, wd, 2, true);
  for (const p of o.slash) { // the windrows: a few clear limbs along each heap
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), tall = y1 - y0 > x1 - x0;
    for (let k = 0; k < Math.round((tall ? y1 - y0 : x1 - x0) / 40) + 1; k++) {
      const cx = r.range(x0 + 6, x1 - 6), cy = r.range(y0 + 10, y1 - 6); if (!inPoly(p, cx, cy)) continue;
      const a = tall ? (r() < 0.5 ? 1.25 : -1.9) + r.range(-0.35, 0.35) : r.range(-0.4, 0.4) + (r() < 0.5 ? 0 : 3.14);
      bough(cx - dcos(a) * 16, cy - dsin(a) * 9, a, r.int(24, 38), r.int(3, 4), 1, false);
    }
  }
  for (let y = 0; y < h; y += 9) for (let x = (y * 7) % 13; x < w; x += 13) {
    const jx = x + r.int(-5, 5), jy = y + r.int(-3, 3); if (jx < 0 || jy < 0 || jx >= w || jy >= h) continue; const j = jy * w + jx; if (t2[j] < 1 || hash(jx, jy, s + 2) < 0.35) continue;
    const a = r.range(-1.1, 1.1) + (r() < 0.5 ? 0 : Math.PI), len = r.int(8, 15), pts = []; let px = jx, py = jy;
    for (let q = 0; q <= len; q++) { pts.push([px, py]); px += dcos(a); py += dsin(a) * 0.5; }
    strokes.push({ pts, w0: 2, w1: 2, fork: r() < 0.35 });
  }
  strokes.sort((p, q) => (p.limb ? 1e4 : 0) + p.pts[0][1] - (q.limb ? 1e4 : 0) - q.pts[0][1]); // the crown's boughs last, on top
  const clip = (X, Y, i) => inMass(i) || (Y + 3 < h && (inMass(i + w) || inMass(i + 2 * w) || inMass(i + 3 * w)) && !m.hedge[i] && !m.path[i] && !m.trunk[i]);
  const P0 = { em: 0, part: PART.BARK };
  for (const st of strokes) {
    const save = out.clip; out.clip = st.limb ? (X, Y, i) => inMass(i) || (Y + 4 < h && inMass(i + 4 * w)) : clip;
    const n = st.pts.length;
    for (let q = 0; q < n; q++) {
      const [x, y] = st.pts[q], wd = Math.max(2, Math.round(st.w0 + (st.w1 - st.w0) * (q / n))), X = Math.round(x), Y = Math.round(y);
      const j = Math.min(w * h - 1, Math.max(0, Y * w + X)), z = Math.min(255, Math.round((V.z[j] || 0) + 2 + (st.limb ? wd : 0)));
      const tip = st.snapped && q >= n - 2;
      for (let k = 0; k <= wd; k++) {
        const [rp, sv] = tip ? ['wood', k === 0 ? 6 : 5] : k === 0 ? ['bark', 5] : k === wd ? ['bark', 1] : ['bark', k <= wd / 3 ? 4 : 3];
        out.set(rp, sv, { ...P0, n: k === 0 ? nid(-0.3, -0.5, 0.8) : nid(0, 0.8, 0.5), z }).px(X, Y + k);
      }
      if (st.fork && q === n >> 1) for (let f = 1; f < 6; f++) { out.set('bark', 5, { ...P0, n: nid(-0.3, -0.5, 0.8), z }).px(X + f, Y - f); out.set('bark', 3, { ...P0, n: nid(0, 0.8, 0.5), z }).px(X + f, Y - f + 1); out.set('bark', 1, { ...P0, n: nid(0, 0.8, 0.5), z }).px(X + f, Y - f + 2); }
    }
    out.clip = save;
  }
  // leaves gone brown, still on the twigs: bunches in drifts, more on the crown
  for (let y = 0; y < h; y += 6) for (let x = (y * 3) % 7; x < w; x += 6) {
    const j = y * w + x; if (t2[j] < 1 || !inMass(j)) continue; const isCrown = V.gx[j] >= 0 && m.crown[V.gy[j] * w + V.gx[j]];
    if (hash(x, y, s + 5) > (isCrown ? 0.3 : 0.16) * smooth(0.35, 0.7, vnoise(x / 18, y / 14, s + 6))) continue;
    const big = hash(x, y, s + 9) < 0.3, mp = big ? LEAF.mid[Math.floor(hash(x, y, s + 7) * 4)] : LEAF.small[Math.floor(hash(x, y, s + 7) * 4)], save = out.clip; out.clip = (X, Y, i) => inMass(i);
    cluster(out, mp, x - 1, y - 1, 'loam', hash(y, x, s + 8) < 0.5 ? 6 : 5, { n: nid(-0.2, -0.3, 0.9), z: V.z[j] + 3, em: 0, part: PART.FOLIAGE }, hash(x, 1, s) < 0.5);
    out.clip = save;
  }
  for (let j = 0; j < w * h; j++) if (out.ramp[j]) for (const k of ['ramp', 'step', 'n', 'z', 'em', 'part']) floor[k][j] = out[k][j];
  void clamp;
}

/**
 * The great felled oak: a trunk three bodies thick lying from its butt (facing south, toward the viewer: a pale ringed face) away
 * north-west into its crown. Raised from a lying-cylinder heightfield, toned by its normal, grooved along its length; the near belly in
 * shade; two lopped limbs show pale cut ends on top. Cut into 16 px chunks sorted at their feet, so a body behind it is hidden.
 */
export function paintFelledOak(ctx) {
  const { w, h, m, seed, room } = ctx, F = room.features.oak, s = seedOf(seed, 'felled'), r = rng(s), R0 = F.r;
  const sp = curve(F.spine, false, 8), cum = [0]; for (let i = 1; i < sp.length; i++) cum.push(cum[i - 1] + Math.sqrt((sp[i][0] - sp[i - 1][0]) ** 2 + (sp[i][1] - sp[i - 1][1]) ** 2));
  const L = cum[cum.length - 1], H = new Float32Array(w * h), U = new Float32Array(w * h), T = new Float32Array(w * h), PX = new Float32Array(w * h), PY = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!m.trunk[i]) continue; let bd = 1e9, bt = 0, bu = 0, bpx = 0, bpy = 0;
    for (let k = 1; k < sp.length; k++) {
      const [ax, ay] = sp[k - 1], [bx, by] = sp[k], vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1, q = clamp(((x + 0.5 - ax) * vx + (y + 0.5 - ay) * vy) / l2, 0, 1);
      const px = ax + vx * q - x - 0.5, py = ay + vy * q - y - 0.5, d = px * px + py * py; if (d < bd) { const l = Math.sqrt(l2); bd = d; bt = (cum[k - 1] + q * l) / L; bu = (vx * py - vy * px) / l / R0; bpx = -vy / l; bpy = vx / l; }
    }
    const u = clamp(bu, -1, 1), taper = 1 - 0.18 * bt; U[i] = u; T[i] = bt; PX[i] = bpx; PY[i] = bpy;
    H[i] = Math.max(1, R0 * taper * (1 + Math.sqrt(Math.max(0, 1 - u * u))) - 1);
  }
  ctx.felledH = H;
  const V = raise(w, h, (i) => m.trunk[i], (i) => H[i]), out = new Buf(w, h, 0, 0), grooves = [-0.7, -0.38, -0.05, 0.3, 0.62];
  for (let j = 0; j < w * h; j++) {
    const gx = V.gx[j]; if (gx < 0) continue; const gi = V.gy[j] * w + gx, z = V.z[j], top = z >= V.hgt[j] - 1.5, u = U[gi], t = T[gi];
    // the surface normal of a lying cylinder: sideways along the perpendicular by u, up by sqrt(1-u^2); the side wall below the top is the shaded belly
    let st, n;
    if (top) { const nx = PX[gi] * u, ny = PY[gi] * u, nz = Math.sqrt(Math.max(0.05, 1 - u * u)), lit = (nx * SUN[0] + ny * SUN[1] + nz * SUN[2]); n = nid(nx, ny, nz); st = lit > 0.74 ? 5 : lit > 0.52 ? 4 : lit > 0.2 ? 3 : 2; }
    else { n = nid(PX[gi] * 0.6, PY[gi] * 0.6 + 0.6, 0.2); st = z < 2 ? 1 : 2; }
    const ug = u + (vnoise(t * 30, u * 3, s) - 0.5) * 0.06; // grooves wander a little along the grain
    if (top && grooves.some((g) => Math.abs(ug - g) < 0.045) && hash(Math.floor(t * 40), Math.round(ug * 10), s) > 0.3) st = Math.max(1, st - 2);
    out.set('bark', st, { n, z: Math.min(255, Math.round(z)), em: 0, part: PART.BARK }).px(j % w, (j / w) | 0);
  }
  // the butt: a disc facing south at the spine's start, rings round a dark heart, pale sapwood, a bark rim, a radial check
  const [bx, by] = F.spine[0], cyF = by - R0, rr = R0 + 0.5;
  for (let y = Math.floor(cyF - rr); y <= Math.ceil(cyF + rr); y++) for (let x = Math.floor(bx - rr); x <= Math.ceil(bx + rr); x++) {
    const u = (x + 0.5 - bx) / rr, v = (y + 0.5 - cyF) / rr, d = Math.sqrt(u * u + v * v); if (d > 1) continue;
    let rp = 'wood', st;
    if (d > 0.9) { rp = 'bark'; st = u + v < -0.4 ? 4 : 2; }
    else if (d > 0.8) st = 6;
    else { const ring = Math.floor(d * 9 + (vnoise(u * 4, v * 4, s + 3) - 0.5) * 0.8); st = ring % 2 ? 5 : 6; if (d < 0.12) st = 4; else if (d < 0.2) st = 5; }
    out.set(rp, st, { n: nid(0.05, 0.95, 0.3), z: Math.round(by - y), em: 0, part: PART.PROP }).px(x, y);
  }
  for (let k = 3; k < R0 - 3; k++) out.set('wood', 4, { n: nid(0.05, 0.95, 0.3), z: Math.round(R0 + k * 0.5), em: 0, part: PART.PROP }).px(bx + Math.round(k * 0.45), Math.round(cyF - k * 0.75)); // the check
  // two lopped limbs: short stubs with pale cut ends, standing up off the trunk's crest
  for (const [t0, side] of [[0.38, -1], [0.66, 1]]) {
    const k = Math.round(t0 * (sp.length - 1)), [cx, cy] = sp[k], gi = Math.round(cy) * w + Math.round(cx), z0 = Math.round(H[gi] || R0 * 2), sx = Math.round(cx + side * 5), sy = Math.round(cy - z0);
    for (let q = 0; q < 5; q++) for (let p = -2; p <= 2; p++) out.set('bark', p < 0 ? 4 : 3, { n: nid(p * 0.4, 0.6, 0.6), z: z0 + q, em: 0, part: PART.BARK }).px(sx + p, sy - q);
    for (let p = -2; p <= 2; p++) for (let q = -1; q <= 0; q++) if (Math.abs(p) + Math.abs(q) < 3) out.set('wood', p < 0 ? 6 : 5, { n: nid(0, 0, 1), z: z0 + 6, em: 0, part: PART.PROP }).px(sx + p, sy - 5 + q);
    void r;
  }
  // chunks: 16 px columns of the layer, each sorted at the southmost ground point under it
  const chunks = new Map();
  for (let j = 0; j < w * h; j++) { if (!out.ramp[j]) continue; const x = j % w, k = Math.floor(x / 16); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(j); }
  for (const [k, list] of chunks) {
    let x0 = w, x1 = 0, y0 = h, y1 = 0, foot = 0;
    for (const j of list) { const x = j % w, y = (j / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (V.gx[j] >= 0) foot = Math.max(foot, V.gy[j]); else foot = Math.max(foot, Math.min(by, y + R0)); }
    foot = Math.max(foot, y1);
    const b = new Buf(x1 - x0 + 1, foot - y0 + 1, 0, 0); b.ox = (x1 - x0) >> 1; b.oy = foot - y0;
    for (const j of list) { const d = (((j / w) | 0) - y0) * b.w + (j % w) - x0; for (const c of ['ramp', 'step', 'n', 'z', 'em', 'part']) b[c][d] = out[c][j]; }
    ctx.sprites.push({ id: `felled-${k}`, kind: 'felled', buf: b, gx: x0 + b.ox, gy: foot, blob: false });
  }
}

/**
 * The one tree still standing: an oak in leaf (the last green on the clear-cut), its trunk flaring into the ground, a big chalk X on
 * the face toward the viewer. Anchor at the trunk's foot.
 */
export function standingTree(seed) {
  const W = 84, Hh = 104, fx = 42, foot = 100, b = new Buf(W, Hh, fx, foot), s = seedOf(seed, 'standing');
  const crown = canopyMass(80, 58, [[24, 30, 22, 18], [54, 26, 24, 20], [40, 14, 22, 13], [16, 44, 14, 10], [64, 44, 15, 11], [40, 42, 20, 13]], [[40, 58, 22, 30, 5, 3], [42, 58, 60, 32, 4, 2]], s + 1, { strands: 2, lit: 0.08 });
  // trunk: a cylinder of bark lit from the upper left, flaring at the foot, grooves along it
  const top = foot - 50;
  for (let y = top; y <= foot; y++) {
    const k = foot - y, half = 6 + (k < 7 ? (7 - k) * 0.9 : 0) - (k > 40 ? 1 : 0);
    for (let x = Math.floor(fx - half); x <= Math.ceil(fx + half - 1); x++) {
      const u = (x + 0.5 - fx) / half; if (Math.abs(u) > 1) continue;
      let st = u < -0.45 ? 5 : u < 0.35 ? 4 : 3; if ((x - fx + 30) % 4 === 0 && Math.abs(u) < 0.85 && hash(x, y >> 3, s) > 0.3) st -= 1; if (k < 3) st = Math.min(st, 2);
      b.set('bark', st, { n: nid(u * 0.95, Math.sqrt(1 - u * u), 0.15), z: k, em: 0, part: PART.BARK }).px(x, y);
    }
  }
  // the X: two chalk strokes, 2 px thick, on the trunk's face at chest height (mist 6: pale, under Bram's white)
  for (let q = 0; q < 9; q++) for (const [dx, dir] of [[-4, 1], [4, -1]]) { const x = fx + dx + dir * q - (dir < 0 ? 1 : 0), y = foot - 30 + q; b.set('mist', q === 0 || q === 8 ? 5 : 6, { n: nid(0, 0.95, 0.2), z: foot - y, em: 0, part: PART.PAPER }).px(x, y).px(x + dir, y); }
  // crown on top: copied in with its height above the foot
  const cx0 = fx - 40, cy0 = top - 46;
  for (let j = 0; j < crown.h; j++) for (let i = 0; i < crown.w; i++) { const p = j * crown.w + i; if (!crown.ramp[p]) continue; const x = cx0 + i, y = cy0 + j; if (x < 0 || y < 0 || x >= W || y >= Hh) continue; const d = y * W + x; b.ramp[d] = crown.ramp[p]; b.step[d] = crown.step[p]; b.n[d] = crown.n[p]; b.em[d] = 0; b.part[d] = crown.part[p]; b.z[d] = Math.max(0, foot - y); }
  return b;
}
