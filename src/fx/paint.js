// Shared painting helpers for effects: puffs that hollow and break, rings that break into arcs, cel stamping that breaks up.
// Pure functions of their arguments (variety comes from rnd(seed, ...)), so drawing never touches an rng and frame rate changes nothing.
import { R } from '../art/palette.js';
import { rnd } from '../core/rng.js';
import { TAU, dcos, dsin } from '../core/math.js';

/**
 * a puff of smoke or dust at u = 0..1 of its life: a lit disc (underside, body, highlight), then a hollow ring, then four lumps.
 * tones: ramp id and three steps (dark, mid, light)
 */
export function puff(ov, x, y, r, u, ramp, lo, mid, hi, seed, em = 0) {
  x = Math.round(x); y = Math.round(y); const rr = Math.max(1, Math.round(r));
  if (u < 0.55 || rr < 2) {
    if (rr <= 1) { ov.set(ramp, u < 0.7 ? mid : lo, em).px(x, y); if (u < 0.4) ov.px(x + 1, y); return; }
    ov.set(ramp, lo, em).disc(x, y + 1, rr); ov.set(ramp, mid, em).disc(x, y, rr);
    if (rr >= 3) ov.set(ramp, hi, em).hline(x - rr + 1, x - 1, y - rr + 1).hline(x - rr + 2, x - rr + 2, y - rr + 2); // a lit top-left edge, not a sphere's highlight
    return;
  }
  if (u < 0.8 && rr >= 4) { ov.set(ramp, lo, em).annulus(x, y + 1, rr, Math.max(0, rr - 2)); ov.set(ramp, mid, em).annulus(x, y, rr, Math.max(0, rr - 2)); return; }
  const k = Math.max(1, Math.round(rr * 0.35)), a0 = rnd(seed, 7) * TAU;
  for (let i = 0; i < 4; i++) { const a = a0 + i * (TAU / 4) + (rnd(seed, i) - 0.5), lx = x + dcos(a) * (rr - k * 0.5), ly = y + dsin(a) * (rr - k * 0.5); ov.set(ramp, i & 1 ? lo : mid, em).disc(lx, ly, u > 0.92 ? Math.max(0, k - 1) : k); }
}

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

/** a compiled cel drawn only where (pixel index hash) < keep: for things that end by breaking up (keep 1 = whole) */
export function celBroken(ov, c, x, y, keep, seed, flip = false) {
  if (keep >= 1) { ov.cel(c, x, y, flip); return; }
  x = Math.floor(x); y = Math.floor(y);
  for (let i = 0; i < c.n; i++) { if (rnd(seed, i) >= keep) continue; ov.r = c.ramp[i]; ov.s = c.step[i]; ov.e = c.em[i]; ov.px(flip ? x - c.x[i] : x + c.x[i], y + c.y[i]); }
}

/** a 4-point star drawn as two tapering bars (for sizes no cel covers) */
export function bars(ov, x, y, len, ramp, step, em) {
  x = Math.round(x); y = Math.round(y); ov.set(ramp, step, em);
  ov.hline(x - len, x + len, y).vline(x, y - len, y + len);
  if (len >= 4) { const k = len >> 1; ov.hline(x - k, x + k, y - 1).hline(x - k, x + k, y + 1).vline(x - 1, y - k, y + k).vline(x + 1, y - k, y + k); }
}
export { R };
