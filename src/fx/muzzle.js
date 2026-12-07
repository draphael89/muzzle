// The blunderbuss's muzzle flash, round 5: typed cels (cels-gun.js FLASH16), three a shot. The fan holds 1 tick, the split prongs 2, the
// licks 3: gone by tick 6. 32 direction slots are kept for the callers (and the sheet), each showing the nearest of the 16 typed directions.
import { FLASH16 } from './cels-gun.js';
import { TAU } from '../core/math.js';

export const DIRS = 32;
/** hold of each cel in ticks: the white fan, the split prongs, the licks */
export const HOLDS = [1, 2, 3];
export const LIFE = HOLDS[0] + HOLDS[1] + HOLDS[2];

/** FLASH[dir][cel], dir = round(angle / TAU * 32) mod 32 */
export const FLASH = Array.from({ length: DIRS }, (_, d) => FLASH16[Math.round(d / 2) % 16]);
export const dirIndex = (a) => ((Math.round((a / TAU) * DIRS) % DIRS) + DIRS) % DIRS;
/** which cel shows `t` ticks after the shot, or -1 when it is over */
export function celAt(t) { let k = t; for (let i = 0; i < HOLDS.length; i++) { if (k < HOLDS[i]) return i; k -= HOLDS[i]; } return -1; }
