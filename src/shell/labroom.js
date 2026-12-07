// The lab's painter: the grey-box yard (src/world/room.js greybox()) dressed in flat fills so the renderer has something honest to light.
// Not art. Quiet turf in broad patches of steps 3 and 4, hedge walls with a cap and a face, the creek, a dirt path, two patches of tall
// dry grass (floor blades plus fringe sprites keyed to cells), two stumps that cast, one campfire and dapple over the north third.
// Seeded: the turf patches move with the seed, so a different seed is a different picture. DOM-free.
import { Buf, N_UP, N_BILL, nid } from '../art/buf.js';
import { MAT, CELL } from '../world/room.js';
import { PART } from '../render/pack.js';
import { rnd } from '../core/rng.js';

const LOOKS = ['base', 'cut', 'ash', 'bloom'];
const N_FACE = nid(0, 0.8, 0.6); // a hedge's face bulges: it sees some sky
const N_LEFT = nid(-0.75, 0.35, 0.55), N_RIGHT = nid(0.75, 0.35, 0.55), N_LEAF_W = nid(-0.45, 0.2, 0.87), N_LEAF_E = nid(0.45, 0.2, 0.87);

/** smooth value noise in 0..1 from integer hashes only (no trig): s = feature size in px */
function vnoise(x, y, s, seed) {
  const fx = x / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
  const a = rnd(ix, iy, seed), b = rnd(ix + 1, iy, seed), c = rnd(ix, iy + 1, seed), d = rnd(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const HEDGE = 24; // hedge height, px
export const STUMPS = [{ x: 232, y: 110 }, { x: 360, y: 222 }];
export const CAMPFIRE = { x: 330, y: 80 };

export function paintLab(room, seed = 1) {
  const W = room.w, H = room.h, bufs = {};
  for (const look of LOOKS) bufs[look] = paintFloor(room, seed, look);
  const occluders = [
    { x: 0, y: 0, w: W, h: 20, height: HEDGE }, { x: 0, y: 0, w: 16, h: H, height: HEDGE }, { x: W - 16, y: 0, w: 16, h: H, height: HEDGE }, { x: 0, y: H - 16, w: W, h: 16, height: HEDGE },
    ...STUMPS.map((s) => ({ x: s.x - 6, y: s.y - 7, w: 12, h: 6, height: 10 })),
  ];
  const sprites = [...grassFringe(room, seed), ...STUMPS.map((s, i) => ({ buf: stump(i), x: s.x, y: s.y, z: 0, cast: true, slot: 'prop' })), { cels: [0, 1, 2].map(campfire), x: CAMPFIRE.x, y: CAMPFIRE.y, z: 0, cast: false, slot: 'prop' }];
  const lights = [{ kind: 'campfire', x: CAMPFIRE.x, y: CAMPFIRE.y, z: 8, r: 80, color: ['flame', 5], power: 1, flicker: 1, shadow: true }];
  return { id: 'lab', w: W, h: H, floor: bufs.base, floorAlt: { cut: bufs.cut, ash: bufs.ash, bloom: bufs.bloom }, occluders, sprites, lights, dappleRects: [{ x: 0, y: 0, w: W, h: 107 }], mood: 'noon' };
}

function paintFloor(room, seed, look) {
  const W = room.w, H = room.h, b = new Buf(W, H, 0, 0), mat = (x, y) => room.mat[Math.floor(y / CELL) * room.cw + Math.floor(x / CELL)];
  const flo = (r, s, part = PART.FLOOR, n = N_UP, z = 0) => b.set(r, s, { n, z, em: 0, part });
  // ---- ground by material
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const m = mat(x, y), v = vnoise(x, y, 56, seed) * 0.6 + vnoise(x, y, 19, seed + 1) * 0.4, sp = rnd(x, y, seed, 7);
    if (m === MAT.WATER) {
      const band = vnoise(x * 3, y, 14, seed + 9), s = band > 0.62 ? 4 : band < 0.3 ? 2 : 3; flo('creek', s, PART.WATER).px(x, y);
    } else if (look === 'bloom') {
      if (m === MAT.DIRT && sp < 0.35) flo('loam', 4).px(x, y); else flo('clover', v > 0.48 ? 5 : 4, PART.FLOOR).px(x, y);
      if (sp > 0.985) flo(rnd(x >> 1, y >> 1, seed, 3) > 0.5 ? 'heather' : 'petal', 5).px(x, y);
    } else if (m === MAT.DIRT) {
      flo('loam', v > 0.5 ? 4 : 3).px(x, y); if (sp < 0.04) flo('stone', 3).px(x, y);
    } else if (m === MAT.GRASS) {
      if (look === 'cut') { flo(sp < 0.3 ? 'loam' : 'grass', sp < 0.3 ? 3 : v > 0.5 ? 4 : 3).px(x, y); }
      else if (look === 'ash') { flo(sp < 0.07 ? 'soot' : 'ash', sp < 0.07 ? 2 : v > 0.55 ? 5 : 4).px(x, y); }
      else flo('grass', 2, PART.FOLIAGE).px(x, y);
    } else {
      flo('turf', v > 0.5 ? 4 : 3).px(x, y);
      if (sp < 0.012) flo('turf', 5).px(x, y); else if (sp > 0.994) flo('turf', 2).px(x, y);
    }
  }
  // creek banks: a ragged pebble seam either side
  for (let y = 32; y < 288; y++) for (const [x0, dir] of [[48, -1], [80, 1]]) { const k = 1 + ((rnd(y >> 1, x0, seed) * 3) | 0); for (let i = 0; i < k; i++) flo('stone', i === 0 ? 4 : 3).px(x0 + (dir < 0 ? -1 - i : i), y); }
  // ---- tall dry grass: blades on a jittered lattice, painted top row first so nearer blades cover farther ones (base look only)
  if (look === 'base' || look === 'cut') {
    for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < W; gx += 2) {
      if (mat(gx, gy) !== MAT.GRASS || rnd(gx, gy, seed, 11) > (look === 'cut' ? 0.06 : 0.36)) continue;
      const top = topOfPatch(room, gx, gy), hb = look === 'cut' ? 1 + ((rnd(gx, gy, seed, 12) * 2) | 0) : 3 + ((rnd(gx, gy, seed, 12) * 7) | 0), x = gx + ((rnd(gx, gy, seed, 13) * 2) | 0);
      for (let k = 0; k < hb; k++) { const y = gy - k; if (y < top) break; const tip = k >= hb - 2, s = look === 'cut' ? 4 : tip ? (rnd(x, y, seed, 14) > 0.6 ? 6 : 5) : k < 2 ? 3 : 4; flo('grass', s, look === 'cut' ? PART.FLOOR : PART.FOLIAGE, k < 2 ? N_UP : N_BILL, look === 'cut' ? 0 : k).px(x, y); }
    }
  }
  paintHedges(b, room, seed);
  return b;
}
function topOfPatch(room, x, y) { let t = y; while (t > 0 && room.mat[Math.floor((t - 1) / CELL) * room.cw + Math.floor(x / CELL)] === MAT.GRASS) t--; return t; }

/** hedges: the north one shows a cap (rows 0-5, lit) and a south face (rows 6-23, in its own shade); west, east and south show caps */
function paintHedges(b, room, seed) {
  const W = room.w, H = room.h;
  // leaf clumps: soft noise cut into three tones, the lit side of each clump (up and left) one step brighter
  const clump = (x, y) => vnoise(x, y, 5, seed + 21) * 0.7 + vnoise(x, y, 2.2, seed + 22) * 0.3;
  const leaf = (x, y, s0) => { const c = clump(x, y), lit = clump(x - 1, y - 1) < c - 0.04; return s0 + (c > 0.62 ? 1 : c < 0.36 ? -1 : 0) + (lit ? 1 : 0); };
  const cap = (x, y) => b.set('hedge', Math.max(3, Math.min(7, leaf(x, y, 5))), { n: clump(x - 1, y - 1) < clump(x, y) - 0.04 ? N_LEAF_W : N_UP, z: HEDGE, part: PART.CAP, em: 0 }).px(x, y);
  for (let x = 0; x < W; x++) {
    const ragged = (rnd(x >> 1, seed, 24) * 3) | 0; // the face's foot is leaves, not a ruler line
    for (let y = 0; y < 24 + ragged - 1; y++) {
      if (y < 6) cap(x, y);
      else { const z = Math.max(0, Math.round((HEDGE * (23 - y)) / 18)); b.set('hedge', Math.max(2, Math.min(6, leaf(x, y, y > 20 ? 3 : y < 10 ? 5 : 4))), { n: N_FACE, z, part: PART.WALL, em: 0 }).px(x, y); }
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < 16; x++) { if (y >= 6) cap(x, y); cap(W - 1 - x, y); }
  for (let y = H - 18; y < H; y++) for (let x = 0; x < W; x++) cap(x, y);
}

/** fringe sprites along the south row of each grass patch, plus a scatter inside: they stand in front of a body's feet. Keyed to their cell */
function grassFringe(room, seed) {
  const variants = Array.from({ length: 8 }, (_, i) => fringe(seed, i)), out = [];
  for (let cy = 0; cy < room.ch; cy++) for (let cx = 0; cx < room.cw; cx++) {
    const i = cy * room.cw + cx; if (room.mat[i] !== MAT.GRASS) continue;
    const south = cy + 1 >= room.ch || room.mat[i + room.cw] !== MAT.GRASS; if (!south && rnd(cx, cy, seed, 31) > 0.16) continue;
    out.push({ buf: variants[(rnd(cx, cy, seed, 32) * 8) | 0], x: cx * CELL + 2, y: cy * CELL + 3, z: 0, cast: false, cell: i, slot: 'prop' });
  }
  return out;
}
function fringe(seed, v) {
  const b = new Buf(7, 12, 3, 11);
  for (let k = 0; k < 4; k++) {
    const x = (rnd(v, k, seed, 41) * 7) | 0, h = 5 + ((rnd(v, k, seed, 42) * 7) | 0), lean = rnd(v, k, seed, 43) > 0.5 ? 1 : -1;
    for (let j = 0; j < h; j++) { const xx = x + (j > h * 0.6 ? lean : 0), y = 11 - j; b.set('grass', j >= h - 2 ? 6 : j < 2 ? 3 : (k & 1 ? 4 : 5), { n: j >= h - 2 ? (lean < 0 ? N_LEAF_W : N_LEAF_E) : N_BILL, z: -1, part: PART.FOLIAGE, em: 0 }).px(xx, y); }
  }
  return b;
}

/** a sawn stump: a ringed top (lit like a floor) on a bark drum with grooves; anchor = the middle of its foot */
function stump(v) {
  const w = 16, h = 16, b = new Buf(w, h, 8, 14), cx = 7.5, topY = 3.5, rx = 6.5, ry = 3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - cx) / rx, dyTop = (y - topY) / ry, drum = Math.abs(x - cx) <= rx + (y >= 12 ? 1 : 0) && y >= topY && y <= 13 + (Math.abs(x - cx) > rx - 1 ? 0 : 1);
    if (dx * dx + dyTop * dyTop <= 1) { const r = Math.sqrt(dx * dx + dyTop * dyTop), ring = ((r * 4 + v) | 0) & 1; b.set('wood', r > 0.85 ? 3 : ring ? 5 : 6, { n: N_UP, z: 10, part: PART.CAP, em: 0 }).px(x, y); continue; }
    if (!drum) continue;
    const side = (x - cx) / rx, groove = rnd(x, v, 51) > 0.7 ? -1 : 0, s = Math.max(1, (side < -0.4 ? 4 : side > 0.5 ? 2 : 3) + groove);
    b.set('bark', s, { n: side < -0.4 ? N_LEFT : side > 0.5 ? N_RIGHT : N_BILL, z: -1, part: PART.NONE, em: 0 }).px(x, y);
  }
  return b;
}

/** campfire: a ring of stones, two crossed logs and a flame (three cels, stepped) */
function campfire(cel) {
  const b = new Buf(20, 22, 10, 18);
  for (let a = 0; a < 12; a++) { const x = Math.round(10 + [7, 6, 4, 0, -4, -6, -7, -6, -4, 0, 4, 6][a]), y = Math.round(18 + [0, -2, -3, -3, -3, -2, 0, 2, 3, 3, 3, 2][a] * 0.8); for (const [ox, oy] of [[0, 0], [1, 0], [0, -1]]) b.set('stone', oy ? 5 : (a & 1 ? 3 : 4), { n: oy ? N_UP : N_BILL, z: oy ? 2 : 1, part: PART.NONE, em: 0 }).px(x + ox, y + oy); }
  for (let i = -5; i <= 5; i++) { b.set('bark', 3, { n: N_UP, z: 2, part: PART.NONE, em: 0 }).px(10 + i, 18 + (i >> 2)); b.set('wood', 4, { n: N_UP, z: 2, part: PART.NONE, em: 0 }).px(10 + i, 18 - (i >> 2)); }
  for (let y = 0; y < 14; y++) {
    const ht = 14 - y, half = Math.max(0, Math.round((ht / 14) * 4 - (y === 0 ? 0 : 0))), sway = ((cel + (y >> 2)) % 3) - 1;
    for (let x = -half; x <= half; x++) {
      if (rnd(x, y, cel, 61) < y / 22) continue; const core = Math.abs(x) <= half / 2 && y < 9, s = core ? (y < 4 ? 7 : 6) : y < 9 ? 5 : 4;
      b.set('flame', s, { n: N_BILL, z: 3 + y, part: PART.FLAME, em: 150 + s * 14 }).px(10 + x + (y > 4 ? sway : 0), 17 - y);
    }
  }
  return b;
}
