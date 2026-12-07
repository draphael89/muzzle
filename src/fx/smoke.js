// Smoke, dust and the scorch, round 4: typed cels (cels.js) stamped through two protections. Pure functions of their arguments: variety
// comes from hashes of seeds and world pixels, never from an rng, so a shape is the same at any frame rate. Drawing allocates nothing.
//
//   guard    rule C: inside a ragged band round Bram's body box, anything these painters would put on the layer above the actors goes to
//            the ground layer instead (drawn under actors) with a small emissive GLOW (that layer is lit, and in shade it turned the routed
//            smoke slate grey): the smoke passes behind him in the same tone, never over him, never a punched hole.
//   clear    boxes round what the player must read (the dummy's damage number): smoke is simply not drawn there, so the number sits in a
//            clean gap of the cloud and is never under it.
//   smokeCel one typed cel through both.
//   scorch   a typed patch of burnt grass (cels.js SCORCH) that breaks up from its edge in by its typed order, and a few typed flecks.
import { hr } from './blast.js';
import { dcos, dsin, TAU } from '../core/math.js';
import { SCORCH, FLECK } from './cels.js';

/** Bram's body box for rule C (set by Fx.draw each frame): x-10..x+9, y-33..y in room px, plus a guard band. on = 0: no guard */
export const GUARD = { on: 0, x: 0, y: 0, G: null, F: null };
export const GLOW = 24; // emissive given to smoke on the lit ground layer, so shade does not turn it slate grey (too low to bloom)
const BAND = 2; // px round the box that always go under him; a further 0..3 px is ragged per row and column

/** up to 8 boxes (world px, inclusive) where no smoke is drawn; Fx.draw fills them each frame */
export const CLEAR = { n: 0, x0: new Int16Array(8), y0: new Int16Array(8), x1: new Int16Array(8), y1: new Int16Array(8) };
export function cleared(x, y) { for (let i = 0; i < CLEAR.n; i++) if (x >= CLEAR.x0[i] && x <= CLEAR.x1[i] && y >= CLEAR.y0[i] && y <= CLEAR.y1[i]) return true; return false; }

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

/** a typed cel through the clear boxes and rule C. flip mirrors it (the only transform finished pixels ever get) */
export function smokeCel(ov, c, x, y, flip) {
  x = Math.floor(x); y = Math.floor(y); const X = c.x, Y = c.y, cr = c.ramp, cs = c.step, ce = c.em;
  for (let i = 0; i < c.n; i++) { const px = flip ? x - X[i] : x + X[i], py = y + Y[i]; if (CLEAR.n && cleared(px, py)) continue; put(ov, px, py, cr[i], cs[i], ce[i]); }
}

// ------------------------------------------------------------------ the scorch
/** the patch to use for a blast of radius r and seed sd */
export const scorchKind = (r, sd) => (r > 36 ? 2 : sd & 1);
/** draw scorch k at (x, y), mirrored or not, broken up to brk (0 whole .. 1 gone): its edge goes first, in 2 px blocks fixed to the world */
export function scorchDraw(G, k, x, y, flip, brk, sd) {
  const c = SCORCH[k], X = c.x, Y = c.y, o = c.ord, top = c.top; x = Math.round(x); y = Math.round(y);
  const cut = brk * (top + 2.2);
  for (let i = 0; i < c.n; i++) {
    const px = flip ? x - X[i] : x + X[i], py = y + Y[i];
    if (brk > 0 && o[i] + 1 + hr(px >> 1, py >> 1, sd) * 1.2 < cut) continue;
    G.set(c.ramp[i], c.step[i], 0).px(px, py);
  }
  if (brk > 0.35) return; // the flecks go first
  const nf = 3 + (sd & 1), half = c.w >> 1;
  for (let f = 0; f < nf; f++) {
    const a = (f / nf) * TAU + hr(sd, f, 31) * 1.2, d = half + 2 + hr(sd, f, 32) * 4;
    G.cel(FLECK[(hr(sd, f, 33) * FLECK.length) | 0], x + dcos(a) * d, y + dsin(a) * d * 0.6, (f & 1) === 1);
  }
}
