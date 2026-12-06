// Shape helpers shared by room data (src/world/rooms) and the painter (src/art/env). Sim-safe: only + - * / floor sqrt and core/rng.
// A room's features are plain polygons and polylines in ground px. These helpers turn them into pixel masks and tile coverage, so
// collision, floor materials and painted pixels all come from the same outline.
import { rnd } from '../../core/rng.js';
import { len } from '../../core/math.js';

/** Catmull-Rom through control points; closed or open; seg samples per segment. */
export function curve(pts, closed = false, seg = 6) {
  const o = [], n = pts.length, g = (i) => (closed ? pts[(i + n * 4) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < seg; k++) {
    const t = k / seg, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    const f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
    o.push([f(0), f(1)]);
  }
  if (!closed) o.push(pts[n - 1]);
  return o;
}

/**
 * Break a smooth outline so it never runs straight: every `step` px along the line a point is pushed sideways by up to `amp` px.
 * Deterministic in `salt` (room data stays the same for every paint seed).
 */
export function wander(pts, closed, step, amp, salt) {
  const o = [], n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = len(dx, dy) || 1, k = Math.max(1, Math.round(l / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, s = (rnd(salt, i, j) - 0.5) * 2 * amp * (j === 0 ? 0.4 : 1);
      o.push([a[0] + dx * t - (dy / l) * s, a[1] + dy * t + (dx / l) * s]);
    }
  }
  if (!closed) o.push(pts[n - 1]);
  return o;
}

/** Outline of a band of varying width along a polyline (one width per point). */
export function band(pts, widths) {
  const A = [], B = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = len(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = widths[i] / 2;
    A.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); B.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  return A.concat(B.reverse());
}

/** Fill a polygon into a w*h mask (pixel-centre sampling, even-odd) with value v. */
export function fillPoly(mask, w, h, pts, v = 1) {
  let y0 = Infinity, y1 = -Infinity; for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.ceil(y1)); y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x + 0.5 < xs[i + 1] && x < w; x++) mask[y * w + x] = v;
  }
  return mask;
}
/** Fill a disc into a mask. */
export function fillDisc(mask, w, h, cx, cy, rx, ry = rx, v = 1) {
  for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(h - 1, Math.ceil(cy + ry)); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(w - 1, Math.ceil(cx + rx)); x++) {
    const u = (x + 0.5 - cx) / rx, q = (y + 0.5 - cy) / ry; if (u * u + q * q <= 1) mask[y * w + x] = v;
  }
  return mask;
}
/** Even-odd point-in-polygon. */
export function inPoly(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
/** Share of the pixels in a (sx, sy, sw, sh) rect that are set in mask. */
export function coverage(mask, w, sx, sy, sw, sh) {
  let n = 0; for (let y = sy; y < sy + sh; y++) for (let x = sx; x < sx + sw; x++) if (mask[y * w + x]) n++;
  return n / (sw * sh);
}
