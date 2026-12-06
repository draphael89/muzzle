// Trees: the Great Elder Oak's base and roots as one continuous body, raised from the ground plan into the 3/4 view.
// Bark has one groove per ~7.5 px that follows the limb: up the trunk, then bending out along each root.
import { PART, raise, nid, hash, seedOf, rng, clamp, smooth, dsin, vnoise, LEAF, cluster } from './kit.js';
import { Buf } from '../buf.js';
import { curve } from '../../world/rooms/shapes.js';
import { outlines } from '../../world/rooms/hollow.js';

const LEAF_BIG = LEAF.big, LEAF_MID = LEAF.mid, LEAF_SM = LEAF.small;

/** per ground pixel: which root it belongs to, how far along (t 0..1), across (u -1..1), and its height */
export function oakPlan(ctx) {
  const { w, h, m, room } = ctx, F = room.features.oak;
  const H = new Float32Array(w * h), T = new Float32Array(w * h).fill(-1), U = new Float32Array(w * h), RI = new Int8Array(w * h).fill(-1);
  const spines = F.roots.map((r) => {
    const pts = curve(r.pts, false, 6), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.sqrt((pts[i][0] - pts[i - 1][0]) ** 2 + (pts[i][1] - pts[i - 1][1]) ** 2));
    const wid = []; for (let i = 0; i < r.widths.length - 1; i++) for (let k = 0; k < 6; k++) wid.push(r.widths[i] + ((r.widths[i + 1] - r.widths[i]) * k) / 6); wid.push(r.widths[r.widths.length - 1]);
    return { pts, cum, wid, len: cum[cum.length - 1] };
  });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!m.oak[i]) continue;
    if (m.core[i]) { H[i] = 400; }
    let best = m.core[i] ? 400 : 0;
    spines.forEach((s, ri) => {
      // nearest point on the spine
      let bd = 1e9, bt = 0, bu = 0, bw = 4;
      for (let k = 1; k < s.pts.length; k++) {
        const [ax, ay] = s.pts[k - 1], [bx, by] = s.pts[k], vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1, q = clamp(((x + 0.5 - ax) * vx + (y + 0.5 - ay) * vy) / l2, 0, 1);
        const px = ax + vx * q - x - 0.5, py = ay + vy * q - y - 0.5, d = px * px + py * py;
        if (d < bd) { bd = d; const l = Math.sqrt(l2); bt = (s.cum[k - 1] + q * l) / s.len; bu = (vx * py - vy * px) / l; bw = (s.wid[k - 1] + (s.wid[k] - s.wid[k - 1]) * q) / 2; }
      }
      const d = Math.sqrt(bd); if (d > bw + 2.5) return;
      const u = clamp(bu / (bw + 1), -1, 1), ob = 1 - bt, hr = 3 + 44 * ob * ob, q = Math.sqrt(Math.sqrt(Math.max(0.12, 1 - u * u))), hh = Math.max(1.5, hr * q * Math.sqrt(q)); // (1-u^2)^0.375: sqrt only, exact in every engine
      if (hh > best || (best === 400 && RI[i] < 0)) { if (best !== 400) best = hh; T[i] = bt; U[i] = u; RI[i] = ri; if (!m.core[i]) H[i] = hh; }
    });
    if (!m.core[i] && !H[i]) H[i] = 2;
  }
  return { H, T, U, RI, spines };
}

export function paintOak(ctx) {
  const { w, h, m, floor, seed } = ctx, P = oakPlan(ctx), s = seedOf(seed, 'oak'), r = rng(s);
  ctx.oak = P;
  const R = raise(w, h, (i) => m.oak[i], (i) => P.H[i]);
  const Hat = (x, y) => (x < 0 || y < 0 || x >= w || y >= h || !m.oak[y * w + x] ? 0 : Math.min(60, P.H[y * w + x]));
  const cx = 240, half = 95;
  // grooves: on the trunk, vertical lines spaced ~7.5 px with a gentle drift; on roots, lines along the spine at fixed u
  const KNOTS = [[196, 38, 4], [262, 18, 3], [306, 52, 4]]; // screen positions on the trunk face: old branch scars
  const grooveX = []; { let x = 146 + r.int(0, 4); while (x < 340) { grooveX.push(x); x += 7 + (r() < 0.5 ? 0 : 1); } }
  for (let j = 0; j < w * h; j++) {
    const gx = R.gx[j]; if (gx < 0) continue; const gy = R.gy[j], gi = gy * w + gx, x = j % w, y = (j / w) | 0, z = R.z[j];
    const o = { z: Math.min(255, Math.round(z)), em: 0 };
    if (m.core[gi]) {
      // trunk face: a cylinder lit from the upper left
      const a = clamp((gx - cx) / half, -1, 1), n = nid(a * 0.95, Math.sqrt(Math.max(0, 1 - a * a)), 0.12);
      const aw = a + 0.22 * (vnoise(gx / 4, y / 44, s + 4) - 0.5); // tone bands meander with the bark instead of running as panels
      let step = aw < -0.42 ? 5 : aw < 0.38 ? 4 : 3;
      const drift = Math.round(2 * dsin((y + gx * 0.7) / 23));
      const gxx = gx + drift; let groove = false, ridge = false;
      for (const g of grooveX) { if (gxx === g) { groove = hash(g, (y / 11) | 0, s) > 0.28; break; } if (gxx === g + 1) { ridge = hash(g, (y / 9) | 0, s + 5) > 0.55; break; } }
      if (groove) step = Math.max(1, step - 2); else if (ridge && step < 5) step++; // the plate edge east of a crack faces the light
      if (z < 7 + 3 * hash(gx, 1, s)) step = Math.max(2, step - 1); // shade where the trunk meets the ground and the root crotches
      for (const [kx, ky, kr] of KNOTS) { const dx = (x - kx) / kr, dy = (y - ky) / (kr * 1.4), d = dx * dx + dy * dy; if (d < 1) step = d < 0.3 ? 3 : d < 0.62 ? 2 : dx + dy < 0 ? 5 : 3; }
      floor.set('bark', step, { ...o, n, part: PART.BARK }).px(x, y);
      continue;
    }
    // roots
    const t = P.T[gi], u = P.U[gi], hx = Hat(gx + 1, gy) - Hat(gx - 1, gy), hy = Hat(gx, gy + 1) - Hat(gx, gy - 1);
    const face = z < R.hgt[j] - 2.5;
    let n, step, ramp = 'bark', part = PART.ROOT;
    const v = face ? [-hx, -hy + 0.4, 0.35] : [-hx * 0.5, -hy * 0.5, 1], vl = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]), lit = (v[0] * -0.5 + v[1] * -0.55 + v[2] * 0.67) / vl;
    n = nid(v[0], v[1], v[2]);
    step = lit > 0.78 ? 5 : lit > 0.5 ? 4 : lit > 0.18 ? 3 : 2;
    if (face) step = Math.max(3, step - 1);
    if (z < 1.5) step = Math.min(step, 2);
    floor.set(ramp, step, { ...o, n, part }).px(x, y);
  }
  // grain along each root: two or three grooves following the spine, projected into the view, broken into runs
  P.spines.forEach((sp, ri) => {
    const hw0 = sp.wid[0] / 2, lanes = hw0 > 15 ? [-0.62, -0.18, 0.3, 0.7] : hw0 > 10 ? [-0.5, 0.15, 0.62] : [-0.3, 0.4];
    [...lanes.map((u) => [u, 1]), [0.85, 0.45], [0.55, 0.35]].forEach(([u, lift], li) => {
      const pts = []; for (let k = 1; k < sp.pts.length; k++) {
        const [ax, ay] = sp.pts[k - 1], [bx, by] = sp.pts[k], l = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l, hw = sp.wid[k] / 2;
        const gx = Math.round(bx + nx * u * hw), gy = Math.round(by + ny * u * hw); if (gx < 0 || gy < 0 || gx >= w || gy >= h) continue;
        const gi = gy * w + gx; if (!m.oak[gi] || m.core[gi]) continue; pts.push([gx, gy - Math.round(Math.min(60, P.H[gi]) * lift)]);
      }
      let on = r.int(4, 12), k0 = 0;
      for (let k = 1; k < pts.length; k++) {
        if (k - k0 > on) { k0 = k + r.int(1, 2); on = r.int(4, 10); continue; } if (k < k0) continue;
        const [x0, y0] = pts[k - 1], [x1, y1] = pts[k]; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let q = 0; q <= n; q++) { const x = Math.round(x0 + ((x1 - x0) * q) / (n || 1)), y = Math.round(y0 + ((y1 - y0) * q) / (n || 1)); if (x < 0 || y < 0 || x >= w || y >= h) continue; const j = y * w + x, g = R.gy[j] * w + R.gx[j];
          if (R.gx[j] < 0 || floor.part[j] !== PART.ROOT || P.RI[g] !== ri) continue; floor.step[j] = Math.max(1, floor.step[j] - 2); }
      }
      void li;
    });
  });
  // moss: clover leaf clusters along the lit crest of the near half of each root, in short runs, never a flat fill
  const ms = rng(seedOf(seed, 'moss'));
  for (let j = 0; j < w * h; j += 1) {
    if (floor.part[j] !== PART.ROOT || R.gx[j] < 0) continue; const gi = R.gy[j] * w + R.gx[j], t = P.T[gi], u = P.U[gi];
    if (t < 0.08 || t > 0.62 || u > 0.1 || u < -0.7 || floor.step[j] < 4 || hash(j % w >> 2, (j / w) >> 2, s + 9) > 0.5 - t * 0.5) continue;
    if (ms() > 0.08) continue; const x = j % w, y = (j / w) | 0, mp = LEAF_SM[ms.int(0, 3)];
    const save = floor.clip; floor.clip = (X, Y, i) => floor.part[i] === PART.ROOT || floor.part[i] === PART.MOSS;
    cluster(floor, mp, x - 1, y - 1, 'clover', ms() < 0.5 ? 4 : 3, { n: nid(-0.3, -0.3, 0.9), z: floor.z[j], em: 0, part: PART.MOSS }, ms() < 0.5);
    floor.clip = save;
  }
  void smooth;
}

// ---------------------------------------------------------------- canopy: boughs that hang above the actors
const SHADE_STEPS = [2, 3, 4, 5]; // leaf ramp, deep underside .. lit crown
/**
 * A heap of hand-cut leaf clusters in three sizes lit as one mass from the upper left. lobes: [[x, y, rx, ry]] in the Buf's space.
 * limbs: [[x0, y0, x1, y1, w0, w1]] bark seen under and between the leaves. Gaps between lobes stay open.
 */
export function canopyMass(W, H, lobes, limbs, seed, opt = {}) {
  const r = rng(seed), b = new Buf(W, H, 0, 0), mask = new Uint8Array(W * H);
  for (const [cx, cy, rx, ry] of lobes) for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(H, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(W, cx + rx); x++) { const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry; if (u * u + v * v <= 1) mask[y * W + x] = 1; }
  // limbs first (behind the leaves)
  for (const [x0, y0, x1, y1, w0, w1] of limbs) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let q = 0; q <= n; q++) { const t = q / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, wd = w0 + (w1 - w0) * t;
      for (let k = 0; k < wd; k++) { const px = Math.round(x), py = Math.round(y - wd / 2 + k); b.set('bark', k === 0 ? 4 : k >= wd - 1 ? 1 : 2, { n: k === 0 ? nid(-0.3, -0.8, 0.5) : nid(0.2, 0.9, 0.3), z: opt.z ?? 60, em: 0, part: PART.BARK }).px(px, py); } }
  }
  // base tones: lit upper-left of the whole mass, deep at the bottom right
  let bx0 = W, by0 = H, bx1 = 0, by1 = 0; for (let i = 0; i < W * H; i++) if (mask[i]) { const x = i % W, y = (i / W) | 0; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
  const lightAt = (x, y) => { const u = (x - bx0) / Math.max(1, bx1 - bx0), v = (y - by0) / Math.max(1, by1 - by0); return 1 - (u * 0.45 + v * 0.75) + (opt.lit ?? 0); };
  for (let i = 0; i < W * H; i++) if (mask[i]) { const x = i % W, y = (i / W) | 0, l = lightAt(x, y); b.set('leaf', l > 0.75 ? 4 : l > 0.35 ? 3 : 2, { n: nid(-0.2, 0.3, 0.9), z: opt.z ?? 60, em: 0, part: PART.FOLIAGE }).px(x, y); }
  // clusters, back (top) to front (bottom), sizes by place: big in the crown, small at the fringes
  const cand = [];
  for (let y = 0; y < H; y += 5) for (let x = (y * 3) % 6; x < W; x += 6) {
    const jx = x + r.int(-2, 2), jy = y + r.int(-2, 2); if (jx < 0 || jy < 0 || jx >= W || jy >= H || !mask[jy * W + jx]) continue; cand.push([jx, jy]);
  }
  cand.sort((p, q) => p[1] - q[1]);
  const inM = (i) => b.ramp[i] === 7 ? false : true; void inM;
  for (const [x, y] of cand) {
    const l = lightAt(x, y), edge = !mask[Math.max(0, y - 6) * W + x] || !mask[Math.min(H - 1, y + 6) * W + x] || !mask[y * W + Math.max(0, x - 6)] || !mask[y * W + Math.min(W - 1, x + 6)];
    const set = edge ? LEAF_SM : l > 0.5 ? LEAF_BIG : LEAF_MID, mp = set[r.int(0, set.length - 1)];
    const top = SHADE_STEPS[Math.max(0, Math.min(3, Math.round(l * 3.2)))] + (r() < 0.15 ? 1 : 0);
    cluster(b, mp, x - (mp[0].length >> 1), y - (mp.length >> 1), 'leaf', Math.min(6, top), { n: top >= 5 ? nid(-0.4, -0.3, 0.86) : nid(0, 0.4, 0.9), z: opt.z ?? 60, em: 0, part: PART.FOLIAGE }, r() < 0.5);
  }
  // hanging strands at the lower edge
  for (let k = 0; k < (opt.strands ?? 3); k++) {
    let x = r.int(bx0 + 6, bx1 - 6), y = 0; for (let yy = H - 1; yy >= 0; yy--) if (mask[yy * W + x]) { y = yy; break; } if (!y) continue;
    const len = r.int(5, 11); for (let q = 0; q < len; q++) { const px = x + (q > len / 2 ? 1 : 0); if (q % 3 === 1) cluster(b, LEAF_SM[q % LEAF_SM.length], px - 1, y + q - 1, 'leaf', 3, { n: nid(0, 0.5, 0.85), z: opt.z ?? 60, em: 0, part: PART.FOLIAGE }); else b.set('leaf', 2, { n: N_BILL0, z: opt.z ?? 60, em: 0, part: PART.FOLIAGE }).px(px, y + q); }
  }
  return b;
}
const N_BILL0 = 2;

/** the Hollow's canopy: the oak's low boughs along the north edge, and boughs over the corners. Screen-placed: gy - z = top row. */
export function paintCanopy(ctx) {
  const { seed, w, h } = ctx, s = seedOf(seed, 'canopy'), Z = 64;
  const add = (id, x0, y0, b) => ctx.canopy.push({ id, kind: 'canopy', buf: b, gx: x0, gy: y0 + Z, z: Z, cast: true });
  // north-west: a bough of the oak sweeping over the NW hedge
  add('oak-nw', 20, 0, canopyMass(150, 40, [[30, 6, 34, 14], [74, 10, 30, 16], [116, 4, 30, 12], [56, 22, 18, 9]], [[148, 2, 60, 12, 7, 4], [90, 10, 30, 6, 4, 2]], s + 1, { strands: 4 }));
  // north-east: over the hedge east of the trunk, stopping short of the path's lane
  add('oak-ne', 330, 0, canopyMass(128, 36, [[24, 6, 30, 12], [66, 8, 28, 14], [104, 4, 24, 11], [44, 20, 16, 8]], [[0, 4, 70, 10, 7, 3]], s + 2, { strands: 3 }));
  // the oak's own crown edge above the trunk (the top of the screen)
  add('oak-n', 150, 0, canopyMass(190, 22, [[30, 2, 36, 10], [90, 0, 40, 12], [150, 2, 38, 10]], [], s + 3, { strands: 2, lit: 0.1 }));
  // west edge: an alder leaning in over the brook's mouth
  add('w-alder', 0, 150, canopyMass(54, 70, [[10, 20, 22, 18], [22, 44, 20, 16], [8, 60, 14, 9]], [[0, 30, 30, 34, 5, 3]], s + 4, { strands: 3 }));
  // south-west and south-east corners
  add('sw', 0, 318, canopyMass(110, 50, [[24, 30, 30, 18], [66, 38, 28, 14], [96, 46, 18, 8]], [[0, 44, 50, 34, 6, 3]], s + 5, { strands: 2 }));
  add('se', 470, 312, canopyMass(106, 56, [[78, 30, 32, 20], [40, 40, 26, 14], [12, 50, 16, 8]], [[106, 44, 60, 34, 6, 3]], s + 6, { strands: 2 }));
  // east edge: a holly leaning over the hedge
  add('e-holly', 528, 120, canopyMass(48, 70, [[34, 22, 18, 20], [26, 50, 20, 18]], [], s + 7, { strands: 1 }));
  void w; void h;
}
