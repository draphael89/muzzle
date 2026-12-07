// Hedges: masses raised from their ground footprint, lit as one mass from the upper left (top lit, face darker, foot darkest),
// then covered in hand-cut leaf clusters so the edge is leaves and never a fill. A few leaning trunks break each run.
// The south hedge stands in front of the walkable floor, so it is cut into sprites that sort with the actors.
import { Buf, PART, raise, distTo, vnoise, smooth, nid, seedOf, rng, hash, LEAF, cluster, clamp } from './kit.js';
import { R } from '../palette.js';

// tone ladder of a hedge mass, dark to light: [ramp, step]
const TONES = [['hedge', 1], ['hedge', 2], ['hedge', 3], ['hedge', 4], ['leaf', 4], ['leaf', 5]];
const SUN = [-0.5, -0.55, 0.67];

export function paintHedges(ctx) {
  const { w, h, m, floor, seed, room } = ctx, s = seedOf(seed, 'hedge'), r = rng(s), F = room.features;
  const inner = distTo(w, h, (i) => !m.hedge[i]);
  const H = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) if (m.hedge[i]) { const x = i % w, y = (i / w) | 0, hd = F.hedges[m.hedgeId[i] - 1]; H[i] = hd.height * (0.4 + 0.6 * smooth(0, 20, inner[i])) * (0.62 + 0.7 * vnoise(x / 30, y / 24, s) * (0.7 + 0.3 * vnoise(x / 11, y / 11, s + 9))); }
  const V = raise(w, h, (i) => m.hedge[i], (i) => H[i]);
  const Hat = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 40 : H[y * w + x]);
  // which hedges are sprites (in front of walkable floor)
  const front = new Set(F.hedges.map((hd, k) => (hd.id === 's' || hd.id === 'sw' ? k + 1 : 0)).filter(Boolean));
  const out = new Buf(w, h, 0, 0); // the whole hedge layer, split into floor and sprites at the end
  const tone = new Int8Array(w * h).fill(-1);
  for (let j = 0; j < w * h; j++) {
    if (V.gx[j] < 0) continue; const gx = V.gx[j], gy = V.gy[j], z = V.z[j], tz = z / Math.max(1, V.hgt[j]);
    const hx = (Hat(gx + 4, gy) - Hat(gx - 4, gy)) / 8, hy = (Hat(gx, gy + 4) - Hat(gx, gy - 4)) / 8, nl = Math.sqrt(hx * hx + hy * hy + 1);
    const lit = (-hx * SUN[0] - hy * SUN[1] + SUN[2]) / nl;
    let t;
    if (tz > 0.72) t = lit > 0.8 ? 5 : lit > 0.55 ? 4 : 3;
    else t = z < 4 ? 1 : tz < 0.38 ? 2 : 3;
    tone[j] = t;
  }
  // big shapes: a 3x3 majority pass on the tone map
  const t2 = tone.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const j = y * w + x; if (tone[j] < 0) continue; const c = [0, 0, 0, 0, 0, 0];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = tone[j + dy * w + dx]; if (t >= 0) c[t]++; }
    let b = tone[j]; for (let k = 0; k < 6; k++) if (c[k] > c[b]) b = k; t2[j] = b;
  }
  for (let j = 0; j < w * h; j++) {
    if (t2[j] < 0) continue; const [rp, st] = TONES[t2[j]], z = V.z[j], top = t2[j] >= 3 && z / V.hgt[j] > 0.6;
    out.set(rp, st, { n: top ? nid(-0.15, -0.1, 1) : nid(0, 0.85, 0.45), z: Math.min(255, Math.round(z)), em: 0, part: top ? PART.CAP : PART.WALL }).px(j % w, (j / w) | 0);
  }
  // leaning trunks: one or two per long run, foot in the hedge's lower face
  const trunks = [];
  F.hedges.forEach((hd, k) => {
    const id = k + 1, xs = []; for (let x = 0; x < w; x++) for (let y = h - 1; y >= 0; y--) { const i = y * w + x; if (m.hedgeId[i] === id) { if (y < h - 2 && !m.hedge[i + w]) xs.push([x, y]); break; } }
    if (xs.length < 30) return; const n = xs.length > 140 ? 2 : 1;
    for (let q = 0; q < n; q++) {
      const [fx, fy] = xs[Math.floor(((q + 0.3 + r() * 0.4) / n) * xs.length)]; let nearOak = false; for (let d = -14; d <= 14 && !nearOak; d += 2) for (let e = -30; e <= 6 && !nearOak; e += 3) nearOak = fx + d >= 0 && fx + d < w && fy + e >= 0 && fy + e < h && m.oak[(fy + e) * w + fx + d]; if (nearOak) continue; const lean = (r() < 0.5 ? -1 : 1) * r.range(0.15, 0.35), ht = r.int(18, 26);
      trunks.push({ fx, fy, lean, ht, wd: r.int(6, 8) });
    }
  });
  // leaf clusters, back to front, on a jittered grid; the lower trunk stays bare
  const inMass = (i) => out.ramp[i] === R.hedge || out.ramp[i] === R.leaf;
  const cand = [];
  for (let y = 2; y < h; y += 5) for (let x = (y * 3) % 7; x < w; x += 6) {
    const jx = x + Math.floor(hash(x, y, s) * 5) - 2, jy = y + Math.floor(hash(y, x, s + 1) * 4) - 2; if (jx < 0 || jy < 0 || jx >= w || jy >= h) continue;
    const j = jy * w + jx; if (t2[j] < 0) continue; const tz0 = V.z[j] / Math.max(1, V.hgt[j]); if (hash(jx, jy, s + 2) < (tz0 > 0.7 ? 0.08 : t2[j] <= 1 ? 0.75 : 0.5)) continue;
    if (trunks.some((t) => jy > t.fy - t.ht * 0.65 && jy <= t.fy + 1 && Math.abs(jx - (t.fx + t.lean * (t.fy - jy))) < t.wd + 3)) continue;
    cand.push([jx, jy, j]);
  }
  cand.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [x, y, j] of cand) {
    const t = t2[j], z = V.z[j], tz = z / Math.max(1, V.hgt[j]), sz = tz > 0.7 ? (hash(x, y, s + 4) < 0.45 ? 'big' : 'mid') : z < 5 ? 'small' : (hash(x, y, s + 5) < 0.6 ? 'mid' : 'small');
    const set = LEAF[sz], mp = set[Math.floor(hash(x, y, s + 6) * set.length)], mw = mp[0].length, mh = mp.length;
    const up = Math.min(5, t + 1), [rp, st] = TONES[up];
    const o = { n: up >= 4 ? nid(-0.3, -0.2, 0.93) : nid(0, 0.8, 0.5), z: Math.min(255, Math.round(z)), em: 0, part: up >= 4 ? PART.CAP : PART.WALL };
    // clip: own mass, and a little above it where the top silhouette is (so the outline is leaves)
    const clipOk = (X, Y, i) => inMass(i) || (Y + 2 < h && (inMass(i + w) || inMass(i + 2 * w)) && tz > 0.6 && !m.oak[i] && !floorWall(m, i));
    const save = out.clip; out.clip = clipOk;
    if (rp === 'leaf') cluster(out, mp, x - (mw >> 1), y - (mh >> 1), 'leaf', st, o, hash(x, y, s + 7) < 0.5);
    else cluster(out, mp, x - (mw >> 1), y - (mh >> 1), 'hedge', Math.max(2, st), o, hash(x, y, s + 7) < 0.5);
    out.clip = save;
  }
  // trunks after the leaves: the bole shows in the lower face, flaring at the foot, its top lost in the leaves
  for (const t of trunks) {
    let face = 0; for (let y = t.fy; y >= 0 && out.ramp[y * w + t.fx]; y--) face++;
    const ht = Math.min(t.ht, Math.round(face * 0.62)); if (ht < 8) continue;
    for (let k = 0; k < ht; k++) {
      const y = t.fy - k, xc = t.fx + t.lean * k, flare = k < 3 ? 3 - k : 0, wd = t.wd + flare - (k > ht * 0.7 ? 1 : 0);
      for (let q = 0; q < wd; q++) {
        const x = Math.round(xc - wd / 2 + q); if (x < 0 || x >= w || y < 0 || !out.ramp[y * w + x]) continue;
        const u = q / (wd - 1), st = k < 2 ? 2 : u < 0.25 ? 5 : u < 0.6 ? 4 : u < 0.85 ? 3 : 2, groove = q === Math.round(wd * 0.55) && k % 9 > 1 && k > 2;
        out.set('bark', groove ? st - 1 : st, { n: nid((u - 0.5) * 1.6, 0.8, 0.15), z: k, em: 0, part: PART.BARK }).px(x, y);
      }
    }
    // a few leaves fall over the top of the bole so it vanishes into the mass
    for (let q = 0; q < 3; q++) { const x = Math.round(t.fx + t.lean * ht) + q * 4 - 6, y = t.fy - ht - 1 + (q % 2) * 2, mp = LEAF.mid[q % LEAF.mid.length]; const save = out.clip; out.clip = (X, Y, i) => !!out.ramp[i]; cluster(out, mp, x - 3, y - 2, 'hedge', 4, { n: nid(0, 0.8, 0.5), z: ht, em: 0, part: PART.WALL }); out.clip = save; }
  }
  // split: front hedges become sprites cut in ~48 px chunks; the rest go into the floor
  const chunks = new Map();
  for (let j = 0; j < w * h; j++) {
    if (!out.ramp[j]) continue; const x = j % w, y = (j / w) | 0; let src = V.gx[j] >= 0 ? m.hedgeId[V.gy[j] * w + V.gx[j]] : 0;
    if (!src) { for (let d = 1; d <= 3 && !src; d++) if (y + d < h && V.gx[j + d * w] >= 0) src = m.hedgeId[V.gy[j + d * w] * w + V.gx[j + d * w]]; }
    if (front.has(src)) { const k = Math.floor(x / 48); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(j); continue; }
    copyPx(out, floor, j, j);
  }
  for (const [k, list] of chunks) {
    let x0 = w, x1 = 0, y0 = h, y1 = 0, foot = 0; for (const j of list) { const x = j % w, y = (j / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    // sort line: the lowest foot in the chunk's walkable-facing edge
    foot = y1; for (const j of list) if (V.gx[j] >= 0) foot = Math.min(foot, V.gy[j]);
    const b = new Buf(x1 - x0 + 1, y1 - y0 + 1, 0, 0); b.ox = (x1 - x0) >> 1; b.oy = foot - y0;
    for (const j of list) copyPx(out, b, j, (((j / w) | 0) - y0) * b.w + (j % w) - x0);
    ctx.sprites.push({ id: `hedge-s-${k}`, kind: 'hedge', buf: b, gx: x0 + b.ox, gy: foot, cast: false });
  }
  ctx.hedgeTrunks = trunks; ctx.hedgeMap = V; ctx.hedgeH = H;
  void clamp;
}
const floorWall = (m, i) => m.barricade[i];
function copyPx(a, b, i, j) { for (const k of ['ramp', 'step', 'n', 'z', 'em', 'part']) b[k][j] = a[k][i]; }
