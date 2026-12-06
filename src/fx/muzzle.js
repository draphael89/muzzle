// The blunderbuss's muzzle flash: three authored cels (star, cone, wisp) written as shapes in the shot's own frame (u forward, v to the
// right, in px), re-rasterised at load for 32 directions. Finished pixels are never rotated: each direction is filled fresh.
import { Overlay } from './overlay.js';
import { fromPixels } from './cels.js';
import { R } from '../art/palette.js';
import { TAU, dcos, dsin } from '../core/math.js';

export const DIRS = 32;
/** hold of each cel in ticks: the star is one tick, the cone two, the wisp two */
export const HOLDS = [1, 2, 2];
export const LIFE = HOLDS[0] + HOLDS[1] + HOLDS[2];

// Each cel: a list of [kind, ramp, step, em, ...geometry] painted in order (later wins).
//   poly: flat [u, v, ...]     disc: u, v, r
const SHAPES = [
  [ // 0 star: a long tongue, two side spikes, two forward barbs, a white-hot heart
    ['poly', 'flame', 4, 140, 0, -4, 5, -3, 17, -1, 21, 0, 17, 1, 5, 3, 0, 4],
    ['poly', 'flame', 5, 170, 0, -2.6, 5, -2, 16, -0.6, 19, 0, 16, 0.6, 5, 2, 0, 2.6],
    ['poly', 'flame', 6, 200, 1.5, -1.2, 4.5, -8.5, 4, -0.5],
    ['poly', 'flame', 6, 200, 1.5, 1.2, 4.5, 8.5, 4, 0.5],
    ['poly', 'flame', 5, 170, 6, -1.2, 13, -6, 9.5, -0.6],
    ['poly', 'flame', 5, 170, 6, 1.2, 13, 6, 9.5, 0.6],
    ['poly', 'flame', 7, 240, 0, -1.1, 9, -0.5, 12, 0, 9, 0.5, 0, 1.1],
    ['disc', 'flame', 7, 255, 2, 0, 2],
  ],
  [ // 1 cone: three prongs, the heart spent
    ['poly', 'flame', 4, 130, 4, -2, 9, -6, 15, -6.5, 10, -2.6],
    ['poly', 'flame', 4, 130, 4, 2, 9, 6, 15, 6.5, 10, 2.6],
    ['poly', 'flame', 5, 160, 2, -2.2, 10, -2.6, 20, 0, 10, 2.6, 2, 2.2],
    ['poly', 'flame', 6, 200, 3, -1, 10, -1.1, 14, 0, 10, 1.1, 3, 1],
  ],
  [ // 2 wisp: the flame has left the barrel and breaks into licks
    ['poly', 'flame', 4, 110, 13, -3, 15.5, -2.5, 15, -1.6],
    ['poly', 'flame', 4, 110, 13, 3, 15.5, 2.5, 15, 1.6],
    ['poly', 'flame', 5, 140, 11, -0.8, 17, -0.6, 19, 0, 17, 0.6, 11, 0.8],
    ['disc', 'flame', 4, 100, 21, 0.5, 0],
  ],
];

const S = 48, H = S / 2, scratch = new Overlay(S, S), P = new Float64Array(64);
function bake(shape, a) {
  const c = dcos(a), s = dsin(a); scratch.begin(-H, -H);
  for (const part of shape) {
    scratch.set(part[1], part[2], part[3]);
    if (part[0] === 'disc') { const u = part[4], v = part[5]; scratch.disc(Math.round(u * c - v * s), Math.round(u * s + v * c), part[6]); continue; }
    const n = (part.length - 4) >> 1; for (let i = 0; i < n; i++) { const u = part[4 + i * 2], v = part[5 + i * 2]; P[i * 2] = u * c - v * s; P[i * 2 + 1] = u * s + v * c; }
    scratch.poly(P, n);
  }
  const px = []; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; if (scratch.ramp[i]) px.push(x - H, y - H, scratch.ramp[i], scratch.step[i], scratch.em[i]); }
  return fromPixels(px);
}
/** FLASH[dir][cel], dir = round(angle / TAU * 32) mod 32 */
export const FLASH = Array.from({ length: DIRS }, (_, d) => SHAPES.map((sh) => bake(sh, (d / DIRS) * TAU)));
export const dirIndex = (a) => ((Math.round((a / TAU) * DIRS) % DIRS) + DIRS) % DIRS;
/** which cel shows `t` ticks after the shot, or -1 when it is over */
export function celAt(t) { let k = t; for (let i = 0; i < HOLDS.length; i++) { if (k < HOLDS[i]) return i; k -= HOLDS[i]; } return -1; }
export { R };
