// Deterministic maths for the sim. Only + - * / floor and sqrt (IEEE exact), so results match across JS engines.
// Never use Math.sin/cos/atan2/pow/exp/hypot in src/game or src/world. Angles: radians, 0 = east (+x), PI/2 = south (+y, down).
export const PI = Math.PI, TAU = Math.PI * 2, DEG = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const len = (x, y) => Math.sqrt(x * x + y * y);
export const dist = (ax, ay, bx, by) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
/** move a toward b by at most s */
export const approach = (a, b, s) => (a < b ? (a + s > b ? b : a + s) : a - s < b ? b : a - s);
/** wrap to (-PI, PI] */
export function wrap(a) { a -= TAU * Math.floor((a + PI) / TAU); return a <= -PI ? a + TAU : a; }
/** shortest signed turn from a to b */
export const angDiff = (a, b) => wrap(b - a);

export function dsin(x) {
  x = wrap(x);
  if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
  const q = x * x;
  return x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800 + q * (1 / 6227020800 - q / 1307674368000)))))));
}
export const dcos = (x) => dsin(x + PI / 2);

function atanUnit(z) { // |z| <= 1
  let base = 0;
  if (z > 0.41421356) { base = PI / 4; z = (z - 1) / (z + 1); } else if (z < -0.41421356) { base = -PI / 4; z = (z + 1) / (1 - z); }
  const q = z * z;
  return base + z * (1 + q * (-1 / 3 + q * (1 / 5 + q * (-1 / 7 + q * (1 / 9 + q * (-1 / 11 + q * (1 / 13 + q * (-1 / 15 + q * (1 / 17 - q / 19)))))))));
}
export function datan2(y, x) {
  if (x === 0 && y === 0) return 0;
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
  if (ax >= ay) { const a = atanUnit(y / x); return x > 0 ? a : y >= 0 ? a + PI : a - PI; }
  const a = atanUnit(x / y); return y > 0 ? PI / 2 - a : -PI / 2 - a;
}

/** Facing index 0..7 = S, SE, E, NE, N, NW, W, SW (docs/design/03-architecture.md) from an angle. */
export const facing8 = (a) => (((2 - Math.round(a / (PI / 4))) % 8) + 8) % 8;
/** Angle of a facing index. */
export const facingAngle = (f) => wrap((2 - f) * (PI / 4));

/** Ease-out quadratic, per-tick share of a displacement of n ticks: step k (1-based). Shares sum to 1. */
export function outShare(k, n) { const a = (n - k + 1) / n, b = (n - k) / n; return a * a - b * b; }

// --- signed distances on the ground plane (negative = inside) ---
/** point to capsule a-b of radius r */
export function sdCapsule(px, py, ax, ay, bx, by, r) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
  return dist(px, py, ax + dx * t, ay + dy * t) - r;
}
/** point to a pie slice: apex (x,y), from angle a0 spanning sweep radians (signed), reach. |sweep| >= TAU is a disc. */
export function sdSector(px, py, x, y, a0, sweep, reach) {
  const dx = px - x, dy = py - y, d = Math.sqrt(dx * dx + dy * dy);
  const half = (sweep < 0 ? -sweep : sweep) / 2;
  if (half >= PI) return d - reach;
  const mid = a0 + sweep / 2;
  if (d < 1e-6) return 0;
  const off = angDiff(mid, datan2(dy, dx)), o = off < 0 ? -off : off;
  if (o <= half) return d - reach;
  const e = off < 0 ? mid - half : mid + half;
  const c = dcos(e), s = dsin(e), t = clamp(dx * c + dy * s, 0, reach);
  return dist(dx, dy, c * t, s * t);
}
