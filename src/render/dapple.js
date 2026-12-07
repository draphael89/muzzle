// Dappled canopy shade: a tiling mask of leaf clusters, and the coverage of the room it falls on. DOM-free and deterministic.
// Mask texel: 0 = a gap in the leaves (sun comes through), 1..255 = which leaf cluster covers it. Clusters are lobed hands of leaves
// in three sizes; a cluster's id doubles as its threshold and follows a slow field, so where coverage is partial the shade opens
// in drifts of whole clusters and its edge is ragged in leaf shapes, never a gradient, a dither or a scatter. Two flutter sets (odd and even ids) drift apart by whole pixels.
import { hash32 } from '../core/rng.js';

// Sun flecks: holes in the leaves, never single pixels. Rounded, 3-6 px across.
const FLECKS = [
  ['.##.', '####', '.##.'],
  ['.###.', '#####', '.###.'],
  ['.##..', '####.', '.####', '..##.'],
  ['..##..', '.####.', '######', '.####.', '..##..'],
  ['.###.', '#####', '#####', '.###.'],
  ['.##...', '#####.', '.#####', '...##.'],
];

/** tileable value noise on a `cell` lattice that wraps at `size` (cell divides size) */
function tnoise(seed, size, cell, x, y) {
  const n = size / cell, fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const v = (i, j) => hash32(seed, cell, ((i % n) + n) % n, ((j % n) + n) % n) / 4294967296, s = (t) => t * t * (3 - 2 * t), u = s(tx), w = s(ty);
  return (v(x0, y0) * (1 - u) + v(x0 + 1, y0) * u) * (1 - w) + (v(x0, y0 + 1) * (1 - u) + v(x0 + 1, y0 + 1) * u) * w;
}

/**
 * The default mask: size x size, tiling. Shade under a great tree is a dark field with sun coming through in small holes, so the
 * leaves cover ~88% at full cover. A cluster's id is its threshold, and ids follow a slow field (with a little jitter), so where
 * the cover thins the shade opens in drifts: whole regions of clusters drop out together and the sun pools grow and join, while
 * the edge of what is left stays a ragged edge of leaves. Where stamps overlap the lower id wins, so a cluster that stays is never
 * bitten by a neighbour that dropped. Every leaf region and every gap is 4 px or more: no lone pixels of sun or shade.
 */
export function dappleMask(seed = 1, size = 256) {
  const data = new Uint8Array(size * size), S = hash32(seed, 'dapple-field');
  // the field is warped by a second noise so its level lines wander instead of running along the lattice's diagonals
  const field = (x, y) => { const wx = x + (tnoise(S + 5, size, 32, x, y) - 0.5) * 28, wy = y + (tnoise(S + 6, size, 32, x, y) - 0.5) * 28;
    return tnoise(S, size, 64, wx, wy) * 0.6 + tnoise(S + 1, size, 32, wx, wy) * 0.28 + tnoise(S + 2, size, 16, x, y) * 0.12; };
  const put = (x, y, id) => { const k = (((y % size) + size) % size) * size + (((x % size) + size) % size); if (!data[k] || id < data[k]) data[k] = id; };
  // dense jittered lattices: big clusters, then mid, then small to close the gaps. A cluster is 2-4 round lobes (a hand of leaves
  // seen from below), so its edge curves; typed stamps with diagonal sides lined up into long 45-degree stairs at the shade's rim.
  for (const [cell, rad, keep] of [[11, [3.2, 5.2], 1], [8, [2.4, 4], 1], [6, [1.8, 2.8], 0.7]]) {
    const n = Math.floor(size / cell);
    for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
      const h = hash32(seed, cell, gx, gy); if ((h >>> 24) / 256 > keep) continue;
      const q = (k) => hash32(seed, 'lobe', cell, gx, gy, k) / 4294967296, cx = gx * cell + q(0) * cell, cy = gy * cell + q(1) * cell;
      const jit = (q(2) - 0.5) * 0.16, f = Math.min(1, Math.max(0, (field(cx, cy) - 0.22) / 0.56 + jit)); let id = 1 + Math.round(f * 250);
      // flutter set (odd or even) by bough, a coarse field, not by cluster: the two sets drift apart by whole pixels, and per-cluster
      // parity cracked the full shade open along every odd/even seam; by bough it moves together and only bough edges shimmer
      const par = tnoise(S + 9, size, 64, cx, cy) * 0.7 + tnoise(S + 10, size, 32, cx, cy) * 0.3 > 0.5 ? 1 : 0; if ((id & 1) !== par) id += id < 251 ? 1 : -1;
      const lobes = 2 + Math.floor(q(3) * 3);
      for (let L = 0; L < lobes; L++) {
        const r = rad[0] + q(10 + L) * (rad[1] - rad[0]), lx = cx + (L ? (q(20 + L) - 0.5) * rad[1] * 1.8 : 0), ly = cy + (L ? (q(30 + L) - 0.5) * rad[1] * 1.4 : 0);
        for (let y = Math.floor(ly - r); y <= Math.ceil(ly + r); y++) for (let x = Math.floor(lx - r); x <= Math.ceil(lx + r); x++) {
          const dx = x + 0.5 - lx, dy = (y + 0.5 - ly) * 1.15; if (dx * dx + dy * dy <= r * r) put(x, y, id);
        }
      }
    }
  }
  cleanRegions(data, size, 24, true); // the slivers left between stamps close: sun comes through in flecks, not cracks
  // sun flecks: cut where the field is high (the canopy thins first there), in drifts, not evenly
  const r = (k) => hash32(seed, 'fleck', k) / 4294967296;
  for (let k = 0; k < (size * size) / 110; k++) {
    const x = Math.floor(r(k * 3) * size), y = Math.floor(r(k * 3 + 1) * size), f = field(x, y);
    if (r(k * 3 + 2) > 0.03 + f * f * f * 1.8) continue; // in drifts where the canopy is thin, rare where it is thick
    const st = FLECKS[hash32(seed, 'fk', k) % FLECKS.length];
    for (let j = 0; j < st.length; j++) for (let i = 0; i < st[j].length; i++) if (st[j][i] === '#') data[(((y + j) % size) * size) + ((x + i) % size)] = 0;
  }
  // no region under 4 px: tiny gaps close, tiny leaf scraps join the neighbour with the lowest id
  for (let pass = 0; pass < 2; pass++) cleanRegions(data, size, 4);
  return { w: size, h: size, data, tile: true };
}

/** merge 4-connected regions of one value smaller than `min` into their lowest-id neighbour (a gap prefers leaves) */
function cleanRegions(d, size, min, gapsOnly = false) {
  const seen = new Uint8Array(d.length), st = [], list = [];
  for (let i0 = 0; i0 < d.length; i0++) {
    if (seen[i0]) continue; const v = d[i0]; st.length = 0; list.length = 0; st.push(i0); seen[i0] = 1; let leaf = 256, gap = false;
    while (st.length) {
      const i = st.pop(); list.push(i); const x = i % size, y = (i / size) | 0;
      for (const j of [y * size + (x + 1) % size, y * size + (x + size - 1) % size, ((y + 1) % size) * size + x, ((y + size - 1) % size) * size + x]) {
        if (d[j] === v) { if (!seen[j]) { seen[j] = 1; st.push(j); } } else if (d[j]) leaf = Math.min(leaf, d[j]); else gap = true;
      }
    }
    const best = leaf < 256 ? leaf : gap ? 0 : 256;
    if (list.length < min && best !== 256 && (!gapsOnly || v === 0)) for (const i of list) d[i] = best;
  }
}

/** coverage of a room by the dapple, one byte per 8 px: from rects [{x, y, w, h}] (feathered over `feather` px so the edge thins out in whole clusters) or a given map */
export const DCELL = 8;
export function dappleCoverage(roomW, roomH, painted) {
  const w = Math.ceil(roomW / DCELL), h = Math.ceil(roomH / DCELL), data = new Uint8Array(w * h);
  if (painted.dappleMap) { data.set(painted.dappleMap.subarray(0, w * h)); return { w, h, data }; }
  for (const r of painted.dappleRects || []) {
    const f = r.feather ?? 24;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const cx = x * DCELL + DCELL / 2, cy = y * DCELL + DCELL / 2, dx = Math.max(r.x - cx, cx - (r.x + r.w), 0), dy = Math.max(r.y - cy, cy - (r.y + r.h), 0), d = Math.max(dx, dy);
      const v = d <= 0 ? 255 : d >= f ? 0 : Math.round(255 * (1 - d / f)); if (v > data[y * w + x]) data[y * w + x] = v;
    }
  }
  return { w, h, data };
}
