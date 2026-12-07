// Buf -> G-buffer bytes, the part-tag -> surface-class table, and the small lookup tables shared by every pass. DOM-free.
//   RT0: ramp id | step<<4 + class | emissive | coverage (atlas) or object id (G-buffer)
//   RT1: nx*127+128 | ny*127+128 | z+64 | part (atlas, floor) or AO (G-buffer)
import { NORMALS } from '../art/buf.js';
import { R, RAMP_RGB } from '../art/palette.js';

/**
 * Part tags a painter writes into Buf.part, and the surface class the renderer gives each. This table belongs with the art
 * (FARSICK keeps it in src/art/parts.js); it lives here until the lead moves it. Append only.
 *   NONE      ordinary lit surface                 WATER   lit, with a stepped sheen        VOID   nothing (the void colour)
 *   FLOOR     ground: takes AO and blob shadows    WALL    upright face of a hedge or wall  CAP    top of a wall: never shadow-tested
 *   FOLIAGE   grass blades and twigs: sway         METAL   (reserved for a gloss term)      ACTOR  a body
 *   FLAME     unlit, emissive (fire cels)          FX      unlit                            OUTLINE 255: buf.outline() writes it
 */
export const PART = Object.freeze({ NONE: 0, WATER: 1, VOID: 2, FLOOR: 3, WALL: 4, CAP: 5, FOLIAGE: 6, METAL: 7, ACTOR: 8, FLAME: 9, FX: 10, OUTLINE: 255 });
/** surface classes in the G-buffer (low 4 bits of RT0.g). GLOW = emissive particle or burning cell, PARTICLE = lit the same from every side */
export const CLASS = Object.freeze({ DEFAULT: 0, ACTOR: 1, METAL: 2, WATER: 3, FOLIAGE: 4, CAP: 5, UNLIT: 6, FLOOR: 7, GLOW: 8, PARTICLE: 9 });
const CLASS_OF = new Uint8Array(256);
CLASS_OF[PART.WATER] = CLASS.WATER; CLASS_OF[PART.VOID] = CLASS.UNLIT; CLASS_OF[PART.FLOOR] = CLASS.FLOOR; CLASS_OF[PART.CAP] = CLASS.CAP; CLASS_OF[PART.FOLIAGE] = CLASS.FOLIAGE;
CLASS_OF[PART.METAL] = CLASS.METAL; CLASS_OF[PART.ACTOR] = CLASS.ACTOR; CLASS_OF[PART.FLAME] = CLASS.UNLIT; CLASS_OF[PART.FX] = CLASS.UNLIT; CLASS_OF[PART.OUTLINE] = CLASS.ACTOR;
export const classOf = (part) => CLASS_OF[part];

export const Z0 = 64;
const NX = new Uint8Array(NORMALS.length), NY = new Uint8Array(NORMALS.length);
NORMALS.forEach((n, i) => { NX[i] = Math.round(n[0] * 127 + 128); NY[i] = Math.round(n[1] * 127 + 128); });

export const rampId = (r) => { const v = typeof r === 'string' ? R[r] : r; if (!v) throw new Error('unknown ramp ' + r); return v; };

/** tight bounds of the non-empty pixels into `out` {x,y,w,h}; w = 0 when empty */
export function tight(b, out) {
  let x0 = b.w, y0 = b.h, x1 = -1, y1 = -1; const { ramp, w, h } = b;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (ramp[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  out.x = x0; out.y = y0; out.w = x1 < 0 ? 0 : x1 - x0 + 1; out.h = x1 < 0 ? 0 : y1 - y0 + 1; return out;
}
/** pack a rect of a Buf into two RGBA8 arrays (rows tightly packed). Returns true when any pixel is class FOLIAGE. holes: the room floor, whose VOID pixels count even when their ramp is 0 */
export function packRect(b, x, y, w, h, rt0, rt1, holes = false) {
  let sway = false; rt0.fill(0, 0, w * h * 4); rt1.fill(0, 0, w * h * 4);
  const cls = b.cls || null; // part tags are local to an art module: a Buf that carries its module's part -> class table (src/art/parts.js) is read through it
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const s = (y + j) * b.w + x + i, o = (j * w + i) * 4, part = b.part[s], keep = holes && !cls && part === PART.VOID; if (!b.ramp[s] && !keep) continue;
    const c = cls ? cls[part] : classOf(part), n = b.n[s], z = b.z[s] + Z0; if (c === CLASS.FOLIAGE) sway = true;
    rt0[o] = b.ramp[s]; rt0[o + 1] = (b.step[s] << 4) | c; rt0[o + 2] = b.em[s]; rt0[o + 3] = 255;
    rt1[o] = NX[n]; rt1[o + 1] = NY[n]; rt1[o + 2] = z > 255 ? 255 : z; rt1[o + 3] = part;
  }
  return sway;
}

export const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
/** linear colour of every (ramp, step), scaled so the strongest channel is 1: what a light of that colour emits */
export const HUE = new Float32Array(64 * 8 * 3);
for (let r = 1; r < RAMP_RGB.length; r++) for (let s = 0; s < 8; s++) { const c = RAMP_RGB[r][s].map(lin), m = Math.max(...c, 1e-4), o = (r * 8 + s) * 3; for (let k = 0; k < 3; k++) HUE[o + k] = c[k] / m; }

/** ramp table bytes: 8 x 64 RGBA (row = ramp id, column = step) */
export function rampTable() { const o = new Uint8Array(8 * 64 * 4); for (let r = 1; r < RAMP_RGB.length && r < 64; r++) for (let s = 0; s < 8; s++) { const d = (r * 8 + s) * 4; o.set(RAMP_RGB[r][s], d); o[d + 3] = 255; } return o; }

/** tiling 128 px value noise, R8, two octaves baked (base cell 16). Deterministic. */
export function noiseTable(n = 128) {
  const h = (x, y, s) => { let v = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 7, 1597334677); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
  const oct = (x, y, cell, s) => { const p = n / cell, gx = Math.floor(x / cell), gy = Math.floor(y / cell), f = (t) => t * t * (3 - 2 * t), u = f(x / cell - gx), v = f(y / cell - gy), q = (i, j) => h(((gx + i) % p + p) % p, ((gy + j) % p + p) % p, s); return (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v; };
  const o = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) o[y * n + x] = Math.round(255 * (oct(x, y, 32, 1) * 0.55 + oct(x, y, 16, 2) * 0.3 + oct(x, y, 8, 3) * 0.15));
  return o;
}

/** the wind and the leaves advance in steps: the tick at which the current step began (7.5 Hz) */
export const STEP_TICKS = 8;
export const stepped = (t) => Math.floor(t / STEP_TICKS) * STEP_TICKS;
