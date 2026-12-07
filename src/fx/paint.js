// Shared painting helpers for effects: rings that break into arcs, and small stars drawn to size.
// Pure functions of their arguments (variety comes from rnd(seed, ...)), so drawing never touches an rng and frame rate changes nothing.
import { R } from '../art/palette.js';
import { rnd } from '../core/rng.js';
import { TAU } from '../core/math.js';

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

/** a 4-point star drawn as two tapering bars (for sizes no cel covers) */
export function bars(ov, x, y, len, ramp, step, em) {
  x = Math.round(x); y = Math.round(y); ov.set(ramp, step, em);
  ov.hline(x - len, x + len, y).vline(x, y - len, y + len);
  if (len >= 4) { const k = len >> 1; ov.hline(x - k, x + k, y - 1).hline(x - k, x + k, y + 1).vline(x - 1, y - k, y + k).vline(x + 1, y - k, y + k); }
}
export { R };
