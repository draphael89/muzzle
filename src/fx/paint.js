// Shared painting helpers for effects: rings that break into arcs, and small stars drawn to size.
// Pure functions of their arguments (variety comes from rnd(seed, ...)), so drawing never touches an rng and frame rate changes nothing.
import { R } from '../art/palette.js';
import { rnd } from '../core/rng.js';
import { TAU, dcos, dsin } from '../core/math.js';

/** a thick ring broken into `segs` arcs, `fill` (0..1) of each arc drawn: outer half `so`, inner half `si` */
export function brokenRing(ov, x, y, r, th, segs, fill, seed, ramp, so, si, em) {
  if (r < 1 || th < 1) return; const span = TAU / segs, a0 = rnd(seed, 99) * TAU;
  for (let i = 0; i < segs; i++) {
    const f = fill * (0.65 + 0.7 * rnd(seed, i)); if (f < 0.18) continue;
    const a = a0 + i * span + (rnd(seed, i, 3) - 0.5) * span * 0.3, sw = span * (f > 1 ? 1 : f), t = Math.max(1, th - (rnd(seed, i, 5) < 0.4 ? 1 : 0));
    const mid = r - Math.ceil(t / 2);
    ov.set(ramp, so, em).sector(x, y, r, a, sw, Math.max(0, mid));
    if (t > 1) ov.set(ramp, si, em).sector(x, y, mid, a, sw, Math.max(0, r - t));
  }
}

const STR0 = new Float64Array(8), STR1 = new Float64Array(8);
/**
 * strokes of the brush along an arc (the effects language's way to draw a reach on the ground): `segs` strokes over `sweep` from a0, each
 * thick in its middle and pointed at its ends, never 1 px along its length. The outer edge lies exactly on r. `long` (0..1) is how much
 * of its share each stroke covers, `late` (0..1) drops strokes out one by one. so = the outer half's step, si = the inner half's
 */
export function strokeArc(ov, x, y, r, a0, sweep, th, segs, long, late, seed, ramp, so, si, em) {
  if (r < 3 || segs < 1) return; const R1 = r + 0.5, n = Math.ceil(R1), cx = Math.round(x), cy = Math.round(y), full = sweep >= TAU - 1e-6; let a = a0, m = 0;
  for (let k = 0; k < segs && m < 8; k++) {
    const span = (sweep / segs) * (full ? 0.8 + 0.4 * rnd(seed, k, 41) : 1), on = Math.max(5 / r, span * long * (0.85 + 0.3 * rnd(seed, k, 42)));
    if (late <= 0 || rnd(seed, k, 43) >= late * 0.75) { STR0[m] = a + (span - Math.min(span, on)) * 0.5; STR1[m] = Math.min(span, on); m++; } a += span;
  }
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const d2 = i * i + j * j; if (d2 > R1 * R1) continue; const in0 = R1 - Math.sqrt(d2); if (in0 >= th) continue;
    let ang = Math.atan2(j, i);
    for (let k = 0; k < m; k++) {
      let da = ang - STR0[k]; da -= Math.floor(da / TAU) * TAU; if (da > STR1[k]) continue;
      /* a stroke too short to taper (under 10 px of arc) is a dab: full thickness, its last pixel alone a point */
      const end = Math.min(da, STR1[k] - da) * r, w = STR1[k] * r < 10 ? (end < 1 ? Math.min(th, 2) : th) : end < 2 ? 1 : end < 5 ? Math.min(th, 2) : th, off = (th - w) * 0.5;
      if (in0 >= off && in0 < off + w) ov.set(ramp, in0 < off + w * 0.5 ? so : si, em).px(cx + i, cy + j);
      break;
    }
  }
}

/**
 * a dark bed one pixel round everything of the `pale` ramp inside the box (world px, inclusive): the effects language's rim, for strokes whose
 * own taper leaves no room for one. Only empty pixels are written, so nothing already drawn is covered
 */
export function bed(ov, x0, y0, x1, y1, pale, ramp, step) {
  const w = ov.w, h = ov.h, A = ov.ramp, B = ov.step, C = ov.em; ov.set(pale, 0); const P = ov.r; ov.set(ramp, step, 0); const r = ov.r, s = ov.s;
  const ax = Math.max(1, Math.floor(x0) - ov.cx), ay = Math.max(1, Math.floor(y0) - ov.cy), bx = Math.min(w - 2, Math.floor(x1) - ov.cx), by = Math.min(h - 2, Math.floor(y1) - ov.cy);
  if (bx < ax || by < ay) return;
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
    const i = y * w + x; if (A[i] !== P) continue;
    if (!A[i - 1]) { A[i - 1] = r; B[i - 1] = s; C[i - 1] = 0; } if (!A[i + 1]) { A[i + 1] = r; B[i + 1] = s; C[i + 1] = 0; }
    if (!A[i - w]) { A[i - w] = r; B[i - w] = s; C[i - w] = 0; } if (!A[i + w]) { A[i + w] = r; B[i + w] = s; C[i + w] = 0; }
  }
  ov.mark(ax - 1, ay - 1, bx + 2, by + 2);
}

/** a 4-point star drawn as two tapering bars (for sizes no cel covers) */
export function bars(ov, x, y, len, ramp, step, em) {
  x = Math.round(x); y = Math.round(y); ov.set(ramp, step, em);
  ov.hline(x - len, x + len, y).vline(x, y - len, y + len);
  if (len >= 4) { const k = len >> 1; ov.hline(x - k, x + k, y - 1).hline(x - k, x + k, y + 1).vline(x - 1, y - k, y + k).vline(x + 1, y - k, y + k); }
}
// ---------------------------------------------------------------- the contact of a blow (docs/design/fx-language.md)
// A hit is one mass thrown out of the body along the cut, not a four-point twinkle laid on it. Typed as rays [k, r0, r1, w]: k =
// sixteenths of a turn from the blow's heading, r0..r1 px from the contact, w px wide at its root. A ray ends blunt, 2 px wide: a
// ray that ended in a point was a hairline for half its length and the burst read as a crackle. No ray goes back along the blow:
// that side is the body, which is flashing white. Three cels:
//   burst   2 ticks (the freeze): a white heart inside a body of glim 5 inside an edge of glim 1. The edge is the dark of Bram's
//           steel, so the burst keeps its shape on a body flashed white and on turf alike (a pale edge fused with the flash)
//   thrown  3 ticks: the middle is empty and the rays have left it; the edge stays on their down-right side only; no white
//   broken  3 ticks: what is left of each ray, as square dabs of 2 px flying on along it
// It glows too little to raise a halo (emissive 40): the halo round it read as a pale bubble on the turf.
const HIT_RAYS = [
  [ // a blow
    { core: 2, rays: [[0, 0, 12, 5], [2, 0, 7, 3], [14, 0, 7, 3], [5, 0, 5, 3], [11, 0, 5, 3]] },
    { rays: [[0, 6, 15, 4], [2, 5, 10, 2], [14, 5, 10, 2], [5, 4, 7, 2], [11, 4, 7, 2]] },
    { rays: [[0, 12, 16, 2], [2, 9, 12, 2], [14, 9, 12, 2]] }],
  [ // the third blow of the string, and a body thrown into a wall
    { core: 3, rays: [[0, 0, 17, 7], [2, 0, 10, 4], [14, 0, 10, 4], [4, 0, 8, 3], [12, 0, 8, 3], [7, 0, 5, 3], [9, 0, 5, 3]] },
    { rays: [[0, 8, 21, 5], [2, 7, 14, 3], [14, 7, 14, 3], [4, 6, 11, 2], [12, 6, 11, 2], [8, 4, 7, 2]] },
    { rays: [[0, 16, 22, 2], [2, 12, 16, 2], [14, 12, 16, 2], [4, 10, 13, 2], [12, 10, 13, 2]] }],
];
export const HIT_HOLD = [2, 3, 3], HIT_LIFE = 8;
const D16X = new Float64Array(16), D16Y = new Float64Array(16); for (let k = 0; k < 16; k++) { D16X[k] = dcos((k / 16) * TAU); D16Y[k] = dsin((k / 16) * TAU); }
/** the nearest of sixteen headings to an angle */
export const dir16 = (a) => ((Math.round((a / TAU) * 16) % 16) + 16) % 16;
/** every ray of a cel, dw px wider and dr px longer than typed, moved by (ox, oy); it ends tip px wide */
function hitRays(ov, x, y, c, d, dw, dr, tip, ox = 0, oy = 0) {
  for (let i = 0; i < c.rays.length; i++) { const q = c.rays[i], k = (d + q[0]) & 15, r0 = Math.max(0, q[1] - (q[1] > 0 ? dr : 0)), L = q[2] + dr; if (L > r0) ov.wedge(x + ox + D16X[k] * r0, y + oy + D16Y[k] * r0, x + ox + D16X[k] * L, y + oy + D16Y[k] * L, Math.max(2, q[3] + dw), tip); }
}
/** the contact at (x, y), heading d (0..15), tick t of HIT_LIFE. big: the third blow. faults the checks plant: 'bare' the white with no rim, 'twinkle' four loose points, 'hair' rays 1 px thick */
export function hitStar(ov, x, y, big, d, t, fault) {
  x = Math.round(x); y = Math.round(y); const ci = t < HIT_HOLD[0] ? 0 : t < HIT_HOLD[0] + HIT_HOLD[1] ? 1 : 2, c = HIT_RAYS[big ? 1 : 0][ci];
  if (fault === 'twinkle') { ov.set('glim', 7, 40); ov.rect(x - 9, y - 1, 2, 2); ov.rect(x + 8, y - 1, 2, 2); ov.rect(x - 1, y - 9, 2, 2); ov.rect(x - 1, y + 8, 2, 2); ov.set('glim', 5, 40); ov.disc(x, y, 2); return; }
  if (fault === 'hair') { ov.set('glim', 5, 40); for (let i = 0; i < c.rays.length; i++) { const q = c.rays[i], k = (d + q[0]) & 15; ov.wedge(x + D16X[k] * q[1], y + D16Y[k] * q[1], x + D16X[k] * q[2], y + D16Y[k] * q[2], 1, 1); } return; }
  if (ci === 0) {
    if (fault === 'bare') { ov.set('glim', 7, 40); hitRays(ov, x, y, c, d, 0, 0, 2); ov.disc(x, y, c.core + 1); return; }
    ov.set('glim', 1, 0); hitRays(ov, x, y, c, d, 2, 1, 4); ov.disc(x, y, c.core + 2);
    ov.set('glim', 5, 40); hitRays(ov, x, y, c, d, 0, 0, 2); ov.disc(x, y, c.core + 1);
    ov.set('glim', 7, 40); ov.disc(x, y, c.core - 1);
    for (let i = 0; i < c.rays.length; i++) { const q = c.rays[i], k = (d + q[0]) & 15; if (q[3] >= 5) ov.wedge(x, y, x + D16X[k] * (q[2] - 4), y + D16Y[k] * (q[2] - 4), q[3] - 2, 2); }
  } else if (ci === 1) {
    ov.set('glim', 1, 0); hitRays(ov, x, y, c, d, 0, 0, 2, 1, 1);
    ov.set('glim', 5, 40); hitRays(ov, x, y, c, d, 0, 0, 2);
    /* the thrown rays keep a pale core, not white: white is the burst's two ticks only (rule 4), and here it reached the ray's bare edge */
    ov.set('glim', 6, 40); for (let i = 0; i < c.rays.length; i++) { const q = c.rays[i], k = (d + q[0]) & 15, m = q[1] + (q[2] - q[1]) * 0.55; if (q[3] >= 4) ov.wedge(x + D16X[k] * (q[1] + 1), y + D16Y[k] * (q[1] + 1), x + D16X[k] * m, y + D16Y[k] * m, q[3] - 2, 2); }
  } else {
    /* broken: each ray is now two square dabs flying on along it (one on the last tick). Short slanted wedges left single pixels hanging off their ends */
    ov.set('glim', t < HIT_LIFE - 1 ? 4 : 2, 40);
    for (let i = 0; i < c.rays.length; i++) { if (t >= HIT_LIFE - 1 && (i & 1)) continue; const q = c.rays[i], k = (d + q[0]) & 15, far = q[2] + (t - HIT_HOLD[0] - HIT_HOLD[1]);
      ov.rect(Math.round(x + D16X[k] * far) - 1, Math.round(y + D16Y[k] * far) - 1, 2, 2);
      if (t < HIT_LIFE - 1 && q[2] - q[1] >= 4) ov.rect(Math.round(x + D16X[k] * q[1]) - 1, Math.round(y + D16Y[k] * q[1]) - 1, 2, 2); }
  }
}

export { R };
