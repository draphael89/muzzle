// Env kit: seeded helpers every environment painter shares. DOM-free, deterministic, no module state except memo caches.
// rng hash seedOf vnoise smooth · distTo field(room) · raise (heightfield to 3/4 screen) · glyph stamps · leaf clusters · tufts · dress mask.
import { Buf, nid, N_UP, N_SOUTH, N_BILL, MIRROR_N } from '../buf.js';
import { R, RAMP_LCH } from '../palette.js';
import { PART } from './parts.js';
import { masks } from '../../world/rooms/hollow.js';
import { dsin, dcos } from '../../core/math.js';

export { Buf, nid, N_UP, N_SOUTH, N_BILL, MIRROR_N, PART, R, dsin, dcos };

// ---- normals by name (x east, y south, z up) ----
export const NN = Object.freeze({
  UP: N_UP, S: N_SOUTH, BILL: N_BILL,
  W: nid(-0.9, 0.2, 0.4), E: nid(0.9, 0.2, 0.4), NW: nid(-0.55, -0.35, 0.75), NE: nid(0.55, -0.35, 0.75), SW: nid(-0.5, 0.6, 0.6), SE: nid(0.5, 0.6, 0.6),
  topNW: nid(-0.3, -0.3, 0.9), topSE: nid(0.3, 0.3, 0.9), faceW: nid(-0.6, 0.78, 0.15), faceE: nid(0.6, 0.78, 0.15), faceT: nid(0, 0.7, 0.7),
});

// ---- randomness ----
/** seeded stream: r() 0..1, r.int(a,b) inclusive, r.pick(arr), r.chance(p), r.range(a,b) */
export function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) ^ 0x5bd1e995) >>> 0;
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1)); f.pick = (a) => a[Math.floor(f() * a.length)]; f.chance = (p) => f() < p; f.range = (a, b) => a + f() * (b - a); return f;
}
/** 0..1 from integer coordinates */
export function hash(x, y = 0, s = 0) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 7, 1597334677); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** integer seed from any mix of numbers and strings: one stream per kind of dressing, so changing one never reshuffles another */
export function seedOf(...v) { let h = 2166136261; for (const x of v) for (const c of String(x) + '|') { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); h ^= h >>> 13; } return h >>> 0; }
/** smooth value noise 0..1; steers shapes (where a boundary wanders), never painted directly */
export function vnoise(x, y, s = 0) {
  const X = Math.floor(x), Y = Math.floor(y), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y);
  const a = hash(X, Y, s), b = hash(X + 1, Y, s), c = hash(X, Y + 1, s), d = hash(X + 1, Y + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const chroma = (ramp, step) => RAMP_LCH[ramp][step][1];
export const L = (ramp, step) => RAMP_LCH[ramp][step][0];

/** distance (px, chamfer 1 / 1.4) from every pixel to the nearest true pixel of mask(i). Float32Array w*h */
export function distTo(w, h, mask, max = 1e4) {
  const d = new Float32Array(w * h), D = 1.4; for (let i = 0; i < w * h; i++) d[i] = mask(i) ? 0 : max;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = d[i]; if (!v) continue; if (x) v = Math.min(v, d[i - 1] + 1); if (y) { v = Math.min(v, d[i - w] + 1); if (x) v = Math.min(v, d[i - w - 1] + D); if (x < w - 1) v = Math.min(v, d[i - w + 1] + D); } d[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = d[i]; if (!v) continue; if (x < w - 1) v = Math.min(v, d[i + 1] + 1); if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + D); if (x) v = Math.min(v, d[i + w - 1] + D); } d[i] = v; }
  return d;
}

/**
 * Wildness 0..1 per pixel: 0 = quiet fighting floor, 1 = overgrown edge. High near walls, roots and water, in corners; held low on the
 * path, the yard's working ground and around the spawn. Every dressing decision reads it. -> { w, h, data, wall, water, quiet, at(x, y) }
 */
const fcache = new WeakMap();
export function field(room, seed = 1) {
  const key = fcache.get(room); if (key && key.seed === seed) return key.f;
  const w = room.w, h = room.h, m = masks(room);
  const wall = distTo(w, h, (i) => m.wall[i]), water = distTo(w, h, (i) => m.water[i] || m.stones[i]);
  const quiet = distTo(w, h, (i) => m.path[i] || m.yard[i]);
  const sp = room.spawn, data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, nz = vnoise(x / 44, y / 44, seed + 11) * 0.6 + vnoise(x / 15, y / 15, seed + 12) * 0.4;
    const eW = 1 - smooth(3, 56, wall[i]), eP = 1 - smooth(2, 30, water[i]);
    let v = Math.max(eW * 0.95, eP * 0.7); if (eW > 0.25 && eP > 0.25) v += 0.15; // pockets between wall and water
    const ex = Math.min(x, w - 1 - x, y, h - 1 - y); v = Math.max(v, 1 - smooth(0, 40, ex));
    v = v * (0.55 + nz * 0.9);
    const ds = Math.sqrt((x - sp.x) ** 2 + (y - sp.y) ** 2);
    v *= smooth(4, 26, quiet[i]) * (0.15 + 0.85 * smooth(26, 90, ds));
    data[i] = clamp(v, 0, 1);
  }
  const f = { w, h, data, wall, water, quiet, at: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 1 : data[(y | 0) * w + (x | 0)]) };
  fcache.set(room, { seed, f }); return f;
}

/**
 * Raise a heightfield into the 3/4 view. mask(i) = ground footprint, hgt(i) = height in px at that ground pixel.
 * Ground rows are walked north to south; each ground pixel draws a column from its foot up to its top, so nearer columns hide farther
 * ones (no depth buffer, like the renderer's own sort). -> { gx, gy (Int16 source ground point or -1), z (height of this screen
 * pixel above that ground point), top (1 = the column's top surface), hgt (the column's full height) } per screen pixel.
 */
export function raise(w, h, mask, hgt, y0 = 0, y1 = h - 1) {
  const gx = new Int16Array(w * h).fill(-1), gy = new Int16Array(w * h).fill(-1), z = new Float32Array(w * h), top = new Uint8Array(w * h), H = new Float32Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!mask(i)) continue; const t = hgt(i), tr = Math.round(t);
    for (let k = 0; k <= tr; k++) { const sy = y - k; if (sy < 0) break; const j = sy * w + x; gx[j] = x; gy[j] = y; z[j] = k; top[j] = k === tr ? 1 : 0; H[j] = t; }
  }
  return { gx, gy, z, top, hgt: H };
}

// ---- glyph maps ----
/** pad a ragged map to a rectangle */
/** recolour lone pixels (no 8-neighbour of the same ramp and step) to the commonest neighbour colour on the same ramp; keep(i) spares
 *  the ones placed on purpose (nails, a tag number). Lint pressure: a prop under 2.5% lone pixels reads as shapes, not specks. */
export function despeckle(b, keep = () => false, passes = 3) {
  for (let q = 0; q < passes; q++) despeckle1(b, keep);
  return b;
}
function despeckle1(b, keep) {
  const key = (i) => b.ramp[i] * 8 + b.step[i];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x; if (!b.ramp[i] || keep(i)) continue; const same = new Map(), any = new Map(); let alone = true;
    for (let dy = -1; dy <= 1 && alone; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= b.w || Y >= b.h) continue; const j = Y * b.w + X; if (!b.ramp[j]) continue; const k = key(j); if (k === key(i)) { alone = false; break; } (b.ramp[j] === b.ramp[i] ? same : any).set(k, ((b.ramp[j] === b.ramp[i] ? same : any).get(k) || 0) + 1); }
    const votes = same.size ? same : any; // a neighbour on the same ramp first, else whatever the pixel sits in
    if (!alone) continue; // recolour in place, in scan order, so two lone neighbours don't just swap colours
    const k = votes.size ? [...votes].sort((p, q) => q[1] - p[1] || p[0] - q[0])[0][0] : 0; // no neighbour at all: a speck, cleared
    b.ramp[i] = k >> 3; b.step[i] = k & 7; if (!k) b.part[i] = 0;
  }
  return b;
}
export const pad = (rows, ch = '.') => { const w = Math.max(...rows.map((r) => r.length)); return rows.map((r) => r.padEnd(w, ch)); };
/** legend from a compact spec: leg({a: 'bark 3', b: 'flame 5 200' (em)}, {n, z, part}) */
export const leg = (spec, o = {}) => { const l = {}; for (const k in spec) { if (spec[k] === null) { l[k] = null; continue; } const [r, s, em] = spec[k].split(' '); l[k] = [r, +s, em ? { ...o, em: +em } : o]; } return l; };
/** stamp a (possibly ragged) map, top-left at (x, y), restoring the pen */
export const stampAt = (b, rows, legend, x, y, o) => { const s = { ...b.pen }; b.stamp(pad(rows), legend, x, y, o); b.pen = s; return b; };
/** map -> Buf. anchor defaults to bottom centre */
export function fromMap(rows, legend, ox, oy) { rows = pad(rows); const w = rows[0].length, b = new Buf(w, rows.length, ox ?? w >> 1, oy ?? rows.length - 1); b.pen.n = N_BILL; b.stamp(rows, legend, 0, 0); return b; }
/** run fn with an extra clip (x, y, i) => bool */
export function clipped(b, clip, fn) { const s = b.clip; b.clip = s ? (x, y, i) => s(x, y, i) && clip(x, y, i) : clip; fn(); b.clip = s; }
/** brush run: a broken stroke a..b of `on` px dashes with `off` gaps (ranges [lo, hi]); put(i) draws one pixel */
export function broken(a, b, r, on, off, put) { let i = a; if (r.chance(0.4)) i += r.int(0, 2); while (i <= b) { const l = r.int(on[0], on[1]); for (let k = 0; k < l && i <= b; k++, i++) put(i); i += r.int(off[0], off[1]); } }

// ---- leaf clusters: hand-cut, three sizes, a = shade underside, b = body, c = lit upper-left edge ----
export const LEAF = {
  big: [
    ['...cc.cc....', '..cbbcbbc...', '.cbbbbbbbc..', 'cbbbbabbbbc.', 'cbbbabbbbbba', '.bbaabbbabba', '.abbbbbbaab.', '..aabbbaaa..', '....aaa.....'],
    ['..cc..ccc...', '.cbbccbbbc..', 'cbbbbbbbbbc.', 'cbbabbbbbbb.', '.bbbbabbbbba', 'cbbbbbbabba.', '.abbabbbbba.', '..aaabbaaa..', '.....aa.....'],
    ['....ccc..c..', '..ccbbbccbc.', '.cbbbbbbbbb.', 'cbbbbbabbbba', 'cbbabbbbbba.', '.abbbbbbbaa.', '..aabbaaba..', '....aa.aa...'],
  ],
  mid: [
    ['.cc.cc.', 'cbbcbbc', 'cbbbbba', '.babbba', '.aabba.', '...a...'],
    ['..ccc..', '.cbbbc.', 'cbbabbc', 'cbbbbba', '.abbaa.', '..aa...'],
    ['.c.cc..', 'cbcbbc.', 'cbbbbba', 'bbabbba', '.aabaa.'],
    ['..cc.c.', '.cbbcbc', 'cbbbbba', '.bbabba', '..aaaa.'],
  ],
  small: [['.cc.', 'cbbc', 'bbba', '.aa.'], ['cc.', 'cbb', 'bba', '.a.'], ['.cc', 'cbb', 'bba', 'aa.'], ['.c.', 'cbc', 'bba', '.a.']],
};
/**
 * Stamp one leaf cluster with its own drop shade on whatever leaves lie under it (so a heap parts into clusters, never speckle).
 * top = step of the lit edge; ramp; o = pen opts (n, z, part); onlyOn(i) limits the drop shade to pixels of the same mass.
 */
export function cluster(b, m, x, y, ramp, top, o, mirror = false, onlyOn = null) {
  const shadeLeg = { a: null, b: null, c: null }, s = { ...b.pen };
  // drop shade one px down-right: darken the existing leaf pixels there
  const w = m[0].length;
  for (let j = 0; j < m.length; j++) for (let i = 0; i < w; i++) {
    const c = m[j][mirror ? w - 1 - i : i]; if (c === '.') continue; const X = x + i + 1, Y = y + j + 1; if (X < 0 || Y < 0 || X >= b.w || Y >= b.h) continue;
    const k = Y * b.w + X; if (b.ramp[k] === R[ramp] && (!onlyOn || onlyOn(k)) && (!b.clip || b.clip(X, Y, k))) b.step[k] = Math.max(1, Math.min(b.step[k], top - 2));
  }
  void shadeLeg;
  const L3 = { a: [ramp, Math.max(1, top - 2), o], b: [ramp, Math.max(1, top - 1), o], c: [ramp, top, o] };
  b.stamp(pad(m), L3, x, y, { mirror }); b.pen = s; return b;
}

// ---- tufts of turf: 3-7 px clusters (a dark root, b blade, c lit tip) ----
export const TUFTS = [
  ['..c..', '.cbc.', 'cbbb.', '.aba.'], ['c.c.', 'bcb.', 'abba'], ['..c.c..', 'c.bcb..', 'bcbbbc.', '.abbba.'], ['.c.', 'cbc', 'aba'],
  ['c...c', 'bc.cb', 'abbba'], ['.cc..', 'cbbc.', '.abba'], ['...c..', '.c.bc.', 'cbcbb.', '.abba.'],
];

/** Dress mask: every dressing stamp records the pixels it wrote, so composition asserts can check what lies where. */
export function dressTracker(w, h) {
  const m = new Uint8Array(w * h);
  return { m, mark(x, y) { if (x >= 0 && y >= 0 && x < w && y < h) m[(y | 0) * w + (x | 0)] = 1; }, markBuf(b, x0, y0) { for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) if (b.ramp[j * b.w + i]) this.mark(x0 + i - b.ox, y0 + j - b.oy); } };
}
