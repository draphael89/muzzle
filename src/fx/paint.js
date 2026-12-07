// Shared painting helpers for effects: puffs that billow, rise and thin into wisps, rings that break into arcs, cel stamping that breaks up.
// Pure functions of their arguments (variety comes from rnd(seed, ...)), so drawing never touches an rng and frame rate changes nothing.
import { R } from '../art/palette.js';
import { rnd } from '../core/rng.js';
import { TAU, dcos, dsin } from '../core/math.js';
import { hr } from './blast.js';
import { lobes, lobe, billow, put } from './smoke.js';

/**
 * a puff of smoke or dust at u = 0..1 of its life: two to four overlapping lobes of different sizes (smoke.js billow) that spread, rise
 * unevenly (the top lobe fastest, so it stretches into a wisp) and thin into holes, wisps and specks. No outline, no dark underside.
 * tones: ramp id and three steps (lo: broken fringe, mid: body, hi: lit top); rise: px the top lobe climbs over the life;
 * thin0: how thin it is from the start (dust is a veil that is gone fast, never a clod)
 */
export function puff(ov, x, y, r, u, ramp, lo, mid, hi, seed, em = 0, rise = 3, thin0 = 0) {
  if (r < 1.6) { // a speck or two, thinning
    if (u > 0.8) return; const X = Math.round(x), Y = Math.round(y); put(ov, X, Y, ramp, u < 0.5 ? hi : mid, em); if (u < 0.45 && r > 1.1) put(ov, X + 1, Y, ramp, mid, em); return;
  }
  const side = seed & 1 ? 1 : -1, sp = 1 + u * 0.7, th = Math.min(1, (u < 0.3 ? 0 : (u - 0.3) / 0.7) + thin0 * (0.5 + u)), h1 = hr(seed, 1, 81), h2 = hr(seed, 2, 81);
  lobes();
  lobe(x, y, r * 0.78, 0.82);
  lobe(x + side * r * (0.55 + 0.25 * h1) * sp, y + r * 0.2 - u * rise * 0.4, r * (0.5 + 0.15 * h2), 0.8);
  lobe(x - side * r * 0.35 * sp, y - r * (0.45 + 0.2 * h2) - u * rise, r * (0.55 + 0.15 * h1), 0.85 + u * 0.6);
  if (r >= 3) lobe(x + side * r * 0.15, y - r * 0.9 - u * rise * 1.6, r * 0.32, 1 + u * 0.8);
  billow(ov, ramp, lo, mid, hi, th * th * 0.9 + th * 0.25, seed, em);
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
