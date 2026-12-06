// Dappled canopy shade: a tiling mask of leaf clusters, and the coverage of the room it falls on. DOM-free and deterministic.
// Mask texel: 0 = a gap in the leaves (sun comes through), 1..255 = which leaf cluster covers it. Clusters are hand-typed stamps
// in three sizes; a cluster's id doubles as its threshold, so where coverage is partial whole clusters drop out and the edge of
// the shade is ragged in leaf shapes, never a gradient or a dither. Two flutter sets (odd and even ids) drift apart by whole pixels.
import { hash32 } from '../core/rng.js';

// '#' leaf, '.' nothing. Lobed, uneven, each one a hand of leaves seen from below. Big ones first.
const STAMPS = [
  [
    '....####......',
    '..########....',
    '.###########..',
    '############..',
    '.############.',
    '..############',
    '.############.',
    '###########...',
    '.#########....',
    '...######.....',
    '.....##.......',
  ],
  [
    '...###......',
    '.#######.##.',
    '###########.',
    '.##########.',
    '..#########.',
    '.#########..',
    '..######....',
    '....##......',
  ],
  [
    '..####.....',
    '.######.##.',
    '##########.',
    '.########..',
    '..######...',
    '...###.....',
  ],
  [
    '.###...',
    '######.',
    '.######',
    '..####.',
    '...##..',
  ],
  [
    '.##..',
    '####.',
    '.####',
    '..##.',
  ],
];

/** a default mask: size x size, tiling. Covers about two thirds, with sun flecks of every size between clusters. */
export function dappleMask(seed = 1, size = 128) {
  const data = new Uint8Array(size * size); let id = 0;
  // jittered grid of clusters: big ones on a coarse lattice, small ones filling between, so gaps never line up
  for (const [cell, kinds] of [[16, [0, 1]], [12, [1, 2, 3]], [8, [3, 4]]]) {
    const n = Math.floor(size / cell);
    for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
      const h = hash32(seed, cell, gx, gy); if (cell === 8 && (h & 1) !== 0) continue; // the smallest only here and there
      const st = STAMPS[kinds[(h >>> 4) % kinds.length]], flip = (h >>> 8) & 1, ox = gx * cell + ((h >>> 9) % cell), oy = gy * cell + ((h >>> 15) % cell);
      id = 1 + (hash32(seed, 'id', cell, gx, gy) % 255);
      for (let j = 0; j < st.length; j++) for (let i = 0; i < st[j].length; i++) {
        if (st[j][flip ? st[j].length - 1 - i : i] !== '#') continue; const x = (ox + i) % size, y = (oy + j) % size; data[y * size + x] = id;
      }
    }
  }
  return { w: size, h: size, data, tile: true };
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
