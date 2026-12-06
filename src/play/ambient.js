// Ambient life: pollen in the sun, leaves coming down from the canopy, embers off the hearth. Look only: its own seeded stream, stepped
// on sim ticks (a seeded capture is the same twice), never read by the sim. The motes go to the renderer as lit one- and two-pixel points.
//   const amb = createAmbient({ seed, emitters });   amb.step()  each tick   amb.write(P)  each frame, after fx has filled P
import { Rng } from '../core/rng.js';
import { dsin } from '../core/math.js';
import { R } from '../art/palette.js';

const CAP = 192, POLLEN = 1, LEAF = 2, EMBER = 3;
const LEAF_TONES = [[R.leaf, 6, 4], [R.leaf, 5, 3], [R.grass, 6, 4], [R.wood, 5, 3]]; // [ramp, lit side, under side]
const WIND = 0.07; // px a tick, east: everything in the air leans the same way

export function createAmbient({ seed = 1, emitters = [] } = {}) {
  const rng = new Rng(seed, 'ambient');
  const kind = new Uint8Array(CAP), x = new Float32Array(CAP), y = new Float32Array(CAP), z = new Float32Array(CAP), vz = new Float32Array(CAP), vx = new Float32Array(CAP), vy = new Float32Array(CAP);
  const t = new Uint16Array(CAP), life = new Uint16Array(CAP), ph = new Float32Array(CAP), tone = new Uint8Array(CAP), acc = new Float32Array(emitters.length);
  const own = { n: 0, cap: CAP, x: new Float32Array(CAP), y: new Float32Array(CAP), z: new Float32Array(CAP), size: new Float32Array(CAP), ramp: new Uint8Array(CAP), step: new Uint8Array(CAP), em: new Uint8Array(CAP) };
  let next = 0, tick = 0;

  function spawn(e) {
    let i = -1; for (let k = 0; k < CAP; k++) { const j = (next + k) % CAP; if (!kind[j]) { i = j; break; } } if (i < 0) return; next = i + 1;
    x[i] = e.x + rng.next() * e.w; y[i] = e.y + rng.next() * e.h; t[i] = 0; ph[i] = rng.next() * 6.283;
    if (e.kind === 'pollen') { kind[i] = POLLEN; z[i] = 5 + rng.next() * 22; vx[i] = WIND * (0.6 + rng.next()); vy[i] = (rng.next() - 0.5) * 0.04; vz[i] = 0; life[i] = 300 + rng.int(0, 300); tone[i] = rng.chance(0.3) ? 7 : 6; }
    else if (e.kind === 'leaves') { kind[i] = LEAF; z[i] = 58 + rng.next() * 16; vx[i] = WIND * (1 + rng.next()); vy[i] = 0.02 + rng.next() * 0.04; vz[i] = -(0.17 + rng.next() * 0.12); life[i] = 0; tone[i] = rng.int(0, LEAF_TONES.length - 1); }
    else { kind[i] = EMBER; z[i] = 7 + rng.next() * 5; vx[i] = (rng.next() - 0.4) * 0.12; vy[i] = 0; vz[i] = 0.32 + rng.next() * 0.34; life[i] = 46 + rng.int(0, 60); tone[i] = 0; }
  }

  return {
    /** one sim tick */
    step() {
      tick++;
      for (let e = 0; e < emitters.length; e++) { acc[e] += emitters[e].rate / 60; while (acc[e] >= 1) { acc[e] -= 1; spawn(emitters[e]); } }
      for (let i = 0; i < CAP; i++) {
        const k = kind[i]; if (!k) continue; const a = ++t[i];
        if (k === POLLEN) { x[i] += vx[i]; y[i] += vy[i]; z[i] += dsin(ph[i] + a * 0.035) * 0.05; if (a >= life[i]) kind[i] = 0; }
        else if (k === EMBER) { x[i] += vx[i] + dsin(ph[i] + a * 0.21) * 0.16; z[i] += vz[i]; vz[i] *= 0.992; if (a >= life[i]) kind[i] = 0; }
        else if (z[i] > 0) { x[i] += vx[i] + dsin(ph[i] + a * 0.07) * 0.34; y[i] += vy[i]; z[i] += vz[i] * (0.7 + 0.3 * dsin(ph[i] * 2 + a * 0.14)); if (z[i] <= 0) { z[i] = 0; life[i] = a + 200 + ((ph[i] * 40) | 0); } }
        else if (a >= life[i]) kind[i] = 0; // a leaf lies a few seconds, then the meadow has it
      }
    },
    /** warm the room: a room that has stood there a while, not one that began this tick */
    warm(n = 600) { for (let i = 0; i < n; i++) this.step(); tick = 0; return this; },
    /** append this frame's motes to P (fx's particle table), or to an own table when there is none. Returns the table */
    write(P) {
      if (!P) { P = own; P.n = 0; }
      for (let i = 0; i < CAP && P.n < P.cap; i++) {
        const k = kind[i]; if (!k) continue; const j = P.n++; P.x[j] = Math.floor(x[i]); P.y[j] = Math.floor(y[i]); P.z[j] = Math.round(z[i]); P.size[j] = 1; P.em[j] = 0;
        if (k === POLLEN) { P.ramp[j] = R.petal; P.step[j] = tone[i]; }
        else if (k === EMBER) { const f = t[i] / life[i]; P.ramp[j] = R.flame; P.step[j] = f < 0.4 ? 7 : f < 0.75 ? 5 : 3; P.em[j] = 255; }
        else { const T = LEAF_TONES[tone[i]], turn = z[i] > 0 ? ((t[i] + ((ph[i] * 9) | 0)) >> 3) & 3 : 0; P.ramp[j] = T[0]; P.step[j] = turn === 2 ? T[2] : T[1]; P.size[j] = turn === 1 || turn === 3 ? 1 : 2; }
      }
      return P;
    },
    get alive() { let n = 0; for (let i = 0; i < CAP; i++) if (kind[i]) n++; return n; },
  };
}
