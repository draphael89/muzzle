// Smoke, dust and the scorch mark, round 3. Pure functions of their arguments: variety comes from hashes of seeds and WORLD pixels,
// never from an rng, so a shape is the same at any frame rate and thins in a pattern that is stable from tick to tick.
//
//   billow   a few overlapping lobes of different sizes summed into one density field; a pixel is drawn where the density beats a
//            threshold that a coarse (3 px) value noise of the world pixel and the seed pushes up and down. So the outline is irregular,
//            the top is lit, there is no outline and no dark underside, and as `thin` rises holes open where the noise is high and the
//            rest comes apart into wisps and specks. Nothing fades by alpha.
//   guard    rule C: inside a ragged band round Bram's body box, anything these painters would put on the layer above the actors goes to
//            the ground layer instead (drawn under actors) with a small emissive GLOW (that layer is lit, and in shade it turned the routed
//            smoke slate grey): the smoke passes behind him in the same tone, never over him, never a punched hole.
//   scorch   a ragged burnt patch with tongues along the blast, in mid ash steps, laid out once when the blast goes off into a per-decal
//            mask; it breaks up from its edge inward in whole 2x2 blocks of 3-4 pixels, so no piece is ever smaller than three pixels.
// Drawing allocates nothing.
import { hr } from './blast.js';
import { TAU, dcos, dsin } from '../core/math.js';

/** Bram's body box for rule C (set by Fx.draw each frame): x-10..x+9, y-33..y in room px, plus a guard band. on = 0: no guard */
export const GUARD = { on: 0, x: 0, y: 0, G: null, F: null };
export const GLOW = 24; // emissive given to smoke on the lit ground layer, so shade does not turn it slate grey (too low to bloom)
const BAND = 2; // px round the box that always go under him; a further 0..3 px is ragged per row and column

const NL = 16, LX = new Float64Array(NL), LY = new Float64Array(NL), LR = new Float64Array(NL), LS = new Float64Array(NL);
let nl = 0;
const FW = 200, FH = 160, FD = new Float32Array(FW * FH); // the density field of one billow, reused
/** start a new billow */
export function lobes() { nl = 0; }
/** add a lobe at (x, y), radius r, vertical scale s (s > 1: taller, for wisps) */
export function lobe(x, y, r, s = 0.8) { if (nl < NL && r > 0.4) { LX[nl] = x; LY[nl] = y; LR[nl] = r; LS[nl] = s; nl++; } }

/** smooth value noise on a 3 px lattice of world pixels, 0..1 */
function vn1(x, y, seed) {
  const gx = x / 3, gy = y / 3, ix = Math.floor(gx), iy = Math.floor(gy); let fx = gx - ix, fy = gy - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hr(ix, iy, seed), b = hr(ix + 1, iy, seed), c = hr(ix, iy + 1, seed), d = hr(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
// Rule C for painters that do not go through put() (a blast's flame and its ring): hold(F) before they draw, pass(F) after. What they put
// inside the guard then lies on the ground layer, under him: the fireball stays whole and he stands in front of it, never lost in it.
const HW = 40, HH = 48, HR = new Uint8Array(HW * HH), HS = new Uint8Array(HW * HH), HE = new Uint8Array(HW * HH); let hx = 0, hy = 0, held = false;
export function hold(F) {
  held = !!GUARD.on && F === GUARD.F; if (!held) return;
  hx = Math.round(GUARD.x) - 10 - BAND - 4 - F.cx; hy = Math.round(GUARD.y) - 33 - BAND - 4 - F.cy; // the box's corner, in layer px
  for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
    const x = hx + i, y = hy + j, k = j * HW + i; if (x < 0 || y < 0 || x >= F.w || y >= F.h) { HR[k] = 0; continue; }
    const q = y * F.w + x; HR[k] = F.ramp[q]; HS[k] = F.step[q]; HE[k] = F.em[q];
  }
}
export function pass(F) {
  if (!held) return; held = false; const G = GUARD.G;
  for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
    const x = hx + i, y = hy + j; if (x < 0 || y < 0 || x >= F.w || y >= F.h) continue; const q = y * F.w + x, k = j * HW + i;
    if ((F.ramp[q] === HR[k] && F.step[q] === HS[k] && F.em[q] === HE[k]) || !guarded(x + F.cx, y + F.cy)) continue;
    if (F.ramp[q]) G.set(F.ramp[q], F.step[q], F.em[q]).px(x + F.cx, y + F.cy);
    F.ramp[q] = HR[k]; F.step[q] = HS[k]; F.em[q] = HE[k];
  }
}
/** two octaves (5 px and a third of 3 px, rotated off the grid), so holes and edges never run along lattice lines */
function vn(x, y, seed) { return vn1(x * 0.6 + y * 0.12, y * 0.6 - x * 0.12, seed) * 0.7 + vn1(x * 0.9 - y * 0.4, y * 0.9 + x * 0.4, seed + 3) * 0.3; }
/** is world pixel (x, y) inside the guard (box plus its ragged band)? */
export function guarded(x, y) {
  if (!GUARD.on) return false; const bx = Math.round(GUARD.x), by = Math.round(GUARD.y);
  const jx = (hr(y >> 1, 0, 811) * 4) | 0, jy = (hr(x >> 1, 0, 812) * 4) | 0; // the ragged edge is fixed to the world, so it never rerolls as he moves
  return x >= bx - 10 - BAND - jx && x <= bx + 9 + BAND + jx && y >= by - 33 - BAND - jy && y <= by + BAND;
}
/** one pixel through the guard: on the fx layer inside the guard it goes to the ground layer */
export function put(ov, x, y, ramp, step, em) {
  if (ov === GUARD.F && guarded(x, y)) GUARD.G.set(ramp, step, em > GLOW ? em : GLOW).px(x, y); else ov.set(ramp, step, em).px(x, y); // the ground layer is lit: a step up keeps it as pale as above
}

/**
 * draw the lobes added since lobes(): ramp, three steps (lo: the broken fringe, mid: the body, hi: the lit top), thin 0..1 (holes, then wisps
 * and specks), seed for the noise; (nx, ny) slides the noise slowly through the mass so a long-lived cloud churns (never per-frame random). The fringe and the top are one step either side of the body: no dark rim, no outline.
 */
export function billow(ov, ramp, lo, mid, hi, thin, seed, em = 0, nx = 0, ny = 0) {
  if (!nl) return;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let k = 0; k < nl; k++) { const r = LR[k], ry = r * LS[k]; if (LX[k] - r < x0) x0 = LX[k] - r; if (LX[k] + r > x1) x1 = LX[k] + r; if (LY[k] - ry < y0) y0 = LY[k] - ry; if (LY[k] + ry > y1) y1 = LY[k] + ry; }
  x0 = Math.floor(x0); x1 = Math.ceil(x1); y0 = Math.floor(y0) - 2; y1 = Math.ceil(y1); if (x1 - x0 >= FW) x1 = x0 + FW - 1; if (y1 - y0 >= FH) y1 = y0 + FH - 1;
  const guardOn = ov === GUARD.F && GUARD.on, G = GUARD.G, th0 = 0.2 + thin * 1.1, w = x1 - x0 + 1;
  // pass 1: the density field, a metaball sum, so neighbouring lobes fuse with a neck instead of meeting at a crease
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let d = 0;
    for (let k = 0; k < nl; k++) { const dx = (x - LX[k]) / LR[k], dy = (y - LY[k]) / (LR[k] * LS[k]), q = dx * dx + dy * dy; if (q < 1) d += 1 - q; }
    FD[(y - y0) * w + (x - x0)] = d;
  }
  // pass 2: lit by the field's slope, light from above and a little left: every billow's crown is lit, the crease under a billow
  // above it takes the fringe step; the fringe and the top are one step either side of the body (no dark rim, no outline)
  for (let y = y0 + 2; y <= y1; y++) for (let x = x0 + 1; x <= x1; x++) {
    const i = (y - y0) * w + (x - x0), raw = FD[i]; if (raw <= 0.05) continue; const d = raw > 1 ? 1 : raw; // deep overlaps saturate, so thinning reaches the middle
    const n = vn(x + nx, y + ny, seed), thr = th0 * (0.5 + n) + (n - 0.5) * 0.3; if (d <= thr) continue;
    const g = raw - FD[i - 2 * w] + (raw - FD[i - 1]) * 0.5 + (n - 0.5) * 0.12, m = d - thr;
    if (m < 0.09 && ((x + y + seed) & 1)) continue; // the fringe is broken on a checker: a soft edge, not a line
    const step = m < 0.09 ? lo : g > 0.2 ? hi : mid;
    if (guardOn && guarded(x, y)) G.set(ramp, step, em > GLOW ? em : GLOW).px(x, y); else ov.set(ramp, step, em).px(x, y); // the ground layer is lit: a step up keeps it as pale as above
  }
  nl = 0;
}

// ------------------------------------------------------------------ the scorch mark
export const SW = 120, SH = 104; // the mask box per decal, centred on the blast (r up to 44: tongues reach about 1.2 r)
/** lay out a scorch of radius r into tone (ash step, 0 = none) and order (0..255: the higher, the later it breaks) */
export function scorchMask(tone, order, r, sd) {
  tone.fill(0); order.fill(0);
  const cx = SW >> 1, cy = SH >> 1, nt = 4 + (sd & 3), a0 = hr(sd, 1, 401) * TAU;
  for (let b = 0; b < 7; b++) SB[b] = hr(sd, b, 402); SB[7] = SB[0];
  for (let t = 0; t < nt; t++) { const a = a0 + (t / nt) * TAU + (hr(sd, t, 403) - 0.5) * 1.1; TU[t] = dcos(a); TV[t] = dsin(a); TL[t] = r * (0.6 + 0.4 * hr(sd, t, 404)); TW[t] = r * (0.11 + 0.08 * hr(sd, t, 405)); }
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const dx = x - cx, dy = (y - cy) / 0.78; // the ground seen at a slant
    const dist = Math.sqrt(dx * dx + dy * dy); if (dist > r * 1.3) continue;
    // the patch: a radius that wanders over 7 bins round it
    const pa = (Math.atan2(dy, dx) / TAU + 0.5) * 7, b = pa | 0, f = pa - b, k0 = SB[b % 7], k1 = SB[b % 7 + 1], kk = k0 + (k1 - k0) * f * f * (3 - 2 * f);
    const rp = r * (0.42 + 0.22 * kk); let v = 1 - dist / rp;
    // tongues along the blast: tapered streaks from the patch out to 0.7..1.2 r
    for (let t = 0; t < nt; t++) {
      const L = TL[t], w = TW[t], ux = TU[t], uy = TV[t], along = dx * ux + dy * uy; if (along <= 0 || along > L) continue;
      const side = Math.abs(dx * uy - dy * ux), ww = w * (1 - along / L) + 0.6; const s = (1 - side / ww) * (1 - 0.55 * along / L); if (s > v) v = s;
    }
    if (v <= -0.09) continue; if (v < 0.41) { const n = vn(x + sd, y, sd + 7); if (v <= 0.16 + (n - 0.5) * 0.5) continue; } // the edge noise only where it can matter
    const nt2 = vn1(x * 0.7, y * 0.7 + 40, sd + 11); tone[y * SW + x] = v > 0.55 ? (nt2 < 0.4 ? 4 : 5) : v > 0.28 ? (nt2 < 0.55 ? 5 : 6) : 6; // charred in patches, browner out to the edge
    const bx = x >> 1, by = y >> 1, nb = hr(bx, by, sd + 9); // break order per 2 px block: the edge first, in blobs
    order[y * SW + x] = 1 + Math.min(254, (Math.max(0, Math.min(1, v * 0.75 + nb * 0.35 - 0.05)) * 253) | 0);
  }
  // it lives and breaks in whole 2x2 blocks of three or four pixels (a block with fewer is dropped), so every piece ever drawn is a
  // cluster of three or more: no single-pixel scatter, at any tick of its life
  for (let y = 0; y < SH; y += 2) for (let x = 0; x < SW; x += 2) {
    const i = y * SW + x, c = (tone[i] ? 1 : 0) + (tone[i + 1] ? 1 : 0) + (tone[i + SW] ? 1 : 0) + (tone[i + SW + 1] ? 1 : 0);
    let o = 255; for (let q = 0; q < 4; q++) { const j = BLK[q]; if (tone[i + j] && order[i + j] < o) o = order[i + j]; }
    for (let q = 0; q < 4; q++) { const j = BLK[q]; if (c < 3) { tone[i + j] = 0; order[i + j] = 0; } else if (tone[i + j]) order[i + j] = o; }
  }
}
const BLK = new Int32Array([0, 1, SW, SW + 1]), SB = new Float64Array(8), TU = new Float64Array(8), TV = new Float64Array(8), TL = new Float64Array(8), TW = new Float64Array(8);
/** draw a scorch mask at (x, y), broken up to brk (0 whole .. 1 gone) */
export function scorchDraw(G, ramp, tone, order, x, y, brk) {
  const cut = (brk * 255) | 0, ox = Math.round(x) - (SW >> 1), oy = Math.round(y) - (SH >> 1);
  for (let yy = 0; yy < SH; yy++) for (let xx = 0; xx < SW; xx++) { const i = yy * SW + xx; if (order[i] > cut) G.set(ramp, tone[i], 0).px(ox + xx, oy + yy); }
}
