// Collision against the room's tiles, and the live 4 px floor: materials, cut, ash and fire.
// Floor state byte per cell: NONE 0, CUT 1, ASH 2, BLOOM 3, OIL 4; 16..255 burning, value = 16 + ceil(ticks left / 2).
import { TILE, CELL, SOLID, MAT } from '../world/room.js';
import { emit } from './events.js';
import { dcos, dsin } from '../core/math.js';

export const CS = Object.freeze({ NONE: 0, CUT: 1, ASH: 2, BLOOM: 3, OIL: 4, BURN: 16 });
export const MAT_NAME = ['turf', 'grass', 'dirt', 'stone', 'water', 'void'];

// --- tiles ---
export const blocksBody = (v) => v === SOLID.WALL || v === SOLID.LOW;
export const blocksShot = (v) => v === SOLID.WALL;
export function tileV(room, tx, ty) { return tx < 0 || ty < 0 || tx >= room.tw || ty >= room.th ? SOLID.WALL : room.solid[ty * room.tw + tx]; }
export function tileAtPx(room, x, y) { return tileV(room, Math.floor(x / TILE), Math.floor(y / TILE)); }

/** contact normal of the last pushOut, read at once */
export const HIT = { nx: 0, ny: 0, any: 0 };
/** push a circle out of every body-blocking tile it overlaps. Returns 1 if it moved. */
export function pushOut(room, e, r) {
  HIT.any = 0;
  for (let it = 0; it < 3; it++) {
    let best = 0, bx = 0, by = 0;
    const x0 = Math.floor((e.x - r) / TILE), x1 = Math.floor((e.x + r) / TILE), y0 = Math.floor((e.y - r) / TILE), y1 = Math.floor((e.y + r) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!blocksBody(tileV(room, tx, ty))) continue;
      const L = tx * TILE, U = ty * TILE, R = L + TILE, D = U + TILE;
      const cx = e.x < L ? L : e.x > R ? R : e.x, cy = e.y < U ? U : e.y > D ? D : e.y;
      const dx = e.x - cx, dy = e.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      let p, nx, ny;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); p = r - d; nx = dx / d; ny = dy / d; } else {
        let m = e.x - L; nx = -1; ny = 0;
        if (R - e.x < m) { m = R - e.x; nx = 1; ny = 0; }
        if (e.y - U < m) { m = e.y - U; nx = 0; ny = -1; }
        if (D - e.y < m) { m = D - e.y; nx = 0; ny = 1; }
        p = m + r;
      }
      if (p > best) { best = p; bx = nx; by = ny; }
    }
    if (best <= 0) break;
    e.x += bx * best; e.y += by * best; HIT.nx = bx; HIT.ny = by; HIT.any = 1;
  }
  return HIT.any;
}
/** move a circle by (dx, dy) in steps of at most 3 px, sliding on walls. Returns 1 if it touched one. */
export function moveCircle(room, e, dx, dy, r) {
  const ad = (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy), n = ad > 3 ? Math.ceil(ad / 3) : 1; let hit = 0;
  dx /= n; dy /= n;
  for (let i = 0; i < n; i++) { e.x += dx; e.y += dy; if (pushOut(room, e, r)) hit = 1; }
  return hit;
}
/** true if a circle at (x, y) overlaps no body-blocking tile (outside the room counts as wall) */
export function circleFree(room, x, y, r) {
  const x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE), y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (!blocksBody(tileV(room, tx, ty))) continue;
    const L = tx * TILE, U = ty * TILE, cx = x < L ? L : x > L + TILE ? L + TILE : x, cy = y < U ? U : y > U + TILE ? U + TILE : y;
    if ((x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r) return false;
  }
  return true;
}
/** true if the segment crosses no shot-blocking tile (sampled every 4 px) */
export function lineClear(room, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = Math.sqrt(dx * dx + dy * dy), n = Math.ceil(l / 4);
  for (let i = 1; i < n; i++) { const t = i / n; if (blocksShot(tileAtPx(room, ax + dx * t, ay + dy * t))) return false; }
  return true;
}

// --- the live floor ---
/** wheel of pending ignitions: slot = tick & (W-1); each slot a list of cell indices */
const W = 16; // a power of two above fire.spreadMax: a longer delay would be clamped
export function makeGrid(room, C) {
  const cw = room.cw, ch = room.ch, n = cw * ch, F = C.fire;
  if (F.spreadMax >= W || F.spreadMin < 1) throw new Error('fire.spreadMin/Max must lie in 1..' + (W - 1));
  if (F.oil.spreadMax >= W || F.oil.spreadMin < 1) throw new Error('fire.oil.spreadMin/Max must lie in 1..' + (W - 1));
  const g = {
    cw, ch, cell: CELL, mat: room.mat.slice(), state: new Uint8Array(n), burnT: new Uint16Array(n), sched: new Uint8Array(n), hot: new Uint8Array(n), oiled: 0, // hot: 1 while a cell that was oiled burns; oiled: cells in state OIL
    burning: 0, wheel: [], wheelN: new Int32Array(W), cap: F.workCap,
    dirty: { x0: 0, y0: 0, x1: cw - 1, y1: ch - 1 },
    capTicks: 0, ignitedTotal: 0, maxDelay: W - 1, // the longest delay the wheel holds; schedule clamps to it (a test lowers it to plant the silent clamp)
    clean() { g.dirty.x0 = cw; g.dirty.y0 = ch; g.dirty.x1 = -1; g.dirty.y1 = -1; },
  };
  for (let i = 0; i < W; i++) g.wheel.push(new Int32Array(n)); // worst case every cell scheduled in one slot
  return g;
}
export function touch(g, cx, cy) { const d = g.dirty; if (cx < d.x0) d.x0 = cx; if (cy < d.y0) d.y0 = cy; if (cx > d.x1) d.x1 = cx; if (cy > d.y1) d.y1 = cy; }
export const cellOf = (g, x, y) => { const cx = Math.floor(x / g.cell), cy = Math.floor(y / g.cell); return cx < 0 || cy < 0 || cx >= g.cw || cy >= g.ch ? -1 : cy * g.cw + cx; };
export const isBurning = (g, i) => i >= 0 && g.state[i] >= CS.BURN;
/** tall dry grass untouched, or an oiled cell on any floor but water */
const burnable = (g, i) => (g.state[i] === CS.OIL ? g.mat[i] !== MAT.WATER : g.mat[i] === MAT.GRASS && g.state[i] === CS.NONE);
/** oil dripped at (x, y): the cell takes state OIL unless it is water, void, burning or oiled already. Returns the cell index or -1 */
export function dripOil(sim, x, y) {
  const g = sim.grid, i = cellOf(g, x, y); if (i < 0) return -1;
  const m = g.mat[i], s = g.state[i]; if (m === MAT.WATER || m === MAT.VOID || s >= CS.BURN || s === CS.OIL) return -1;
  g.state[i] = CS.OIL; g.oiled++; touch(g, i % g.cw, (i / g.cw) | 0); return i;
}

/** schedule cell i to catch fire `delay` ticks from now (>= 1) */
export function schedule(sim, i, delay) {
  const g = sim.grid; if (!burnable(g, i) || g.sched[i]) return;
  if (delay < 1) delay = 1; if (delay > g.maxDelay) delay = g.maxDelay;
  const s = (sim.tick + delay) & (W - 1); g.wheel[s][g.wheelN[s]++] = i; g.sched[i] = 1;
}
/** light every burnable cell whose centre lies within r of (x, y), next tick */
export function lightDisc(sim, x, y, r) {
  const g = sim.grid, c = g.cell, cx0 = Math.max(0, Math.floor((x - r) / c)), cx1 = Math.min(g.cw - 1, Math.floor((x + r) / c)), cy0 = Math.max(0, Math.floor((y - r) / c)), cy1 = Math.min(g.ch - 1, Math.floor((y + r) / c));
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const dx = cx * c + c / 2 - x, dy = cy * c + c / 2 - y; if (dx * dx + dy * dy > r * r) continue;
    schedule(sim, cy * g.cw + cx, 1);
  }
}
function ignite(sim, i) {
  const g = sim.grid, F = sim.C.fire; g.sched[i] = 0; if (!burnable(g, i)) return false;
  const oil = g.state[i] === CS.OIL, B = oil ? F.oil : F; if (oil) g.oiled--;
  const t = sim.rng.grid.int(B.burnMin >> 1, B.burnMax >> 1) * 2;
  g.burnT[i] = t; g.state[i] = CS.BURN + (t >> 1); g.hot[i] = oil ? 1 : 0; g.burning++; g.ignitedTotal++;
  const cx = i % g.cw, cy = (i / g.cw) | 0; touch(g, cx, cy);
  if (cx > 0) spread(sim, i - 1, oil);
  if (cx < g.cw - 1) spread(sim, i + 1, oil);
  if (cy > 0) spread(sim, i - g.cw, oil);
  if (cy < g.ch - 1) spread(sim, i + g.cw, oil);
  if (oil) { // an oil fire jumps to oiled cells up to 2 cells away: a drip every 6 px leaves one-cell gaps in a 4 px grid, and diagonal steps
    const O = F.oil;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if ((dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy) <= 1) continue; // itself and the four neighbours are done above
      const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= g.cw || y >= g.ch) continue;
      const j = y * g.cw + x; if (g.state[j] === CS.OIL && !g.sched[j]) schedule(sim, j, sim.rng.grid.int(O.spreadMin, O.spreadMax));
    }
  }
  return true;
}
/** schedule neighbour j from a cell that just caught: oil on either side passes the fire on in fire.oil.spreadMin..Max ticks */
function spread(sim, j, fromOil) {
  const g = sim.grid, F = sim.C.fire, S = fromOil || g.state[j] === CS.OIL ? F.oil : F; // the rng is drawn for every neighbour, as before oil
  schedule(sim, j, sim.rng.grid.int(S.spreadMin, S.spreadMax));
}
/** one tick of fire: due ignitions (capped; the rest wait for the next tick), then every burning cell burns down */
export function stepGrid(sim) {
  const g = sim.grid, s = sim.tick & (W - 1), q = g.wheel[s], n = g.wheelN[s]; let lit = 0, first = -1, done = 0;
  if (n > 0) {
    const m = n < g.cap ? n : g.cap;
    for (let k = 0; k < m; k++) { const i = q[k]; if (ignite(sim, i)) { if (first < 0) first = i; lit++; } done++; }
    if (n > m) { // over the cap: carry the rest to the next slot, in order
      g.capTicks++; sim.stats.fireCapTicks++;
      const s2 = (s + 1) & (W - 1), q2 = g.wheel[s2];
      for (let k = m; k < n; k++) q2[g.wheelN[s2]++] = q[k];
    }
    g.wheelN[s] = 0;
  }
  if (lit) emit(sim, 'ignite', (first % g.cw) * g.cell + 2, ((first / g.cw) | 0) * g.cell + 2, 0, lit);
  if (g.burning > 0) {
    let out = 0, f0 = -1; const st = g.state, bt = g.burnT, len = st.length;
    for (let i = 0; i < len; i++) {
      if (st[i] < CS.BURN) continue;
      const t = --bt[i];
      if (t <= 0) { st[i] = CS.ASH; g.hot[i] = 0; g.burning--; out++; if (f0 < 0) f0 = i; touch(g, i % g.cw, (i / g.cw) | 0); } else {
        const v = CS.BURN + ((t + 1) >> 1); if (v !== st[i]) { st[i] = v; touch(g, i % g.cw, (i / g.cw) | 0); }
      }
    }
    if (out) emit(sim, 'burnout', (f0 % g.cw) * g.cell + 2, ((f0 / g.cw) | 0) * g.cell + 2, 0, out);
  }
  return done;
}
/** cut every tall-grass cell whose centre is inside the sector; returns the count */
export function mowSector(sim, x, y, a, half, reach, cosHalf) {
  const g = sim.grid, c = g.cell, cx0 = Math.max(0, Math.floor((x - reach) / c)), cx1 = Math.min(g.cw - 1, Math.floor((x + reach) / c)), cy0 = Math.max(0, Math.floor((y - reach) / c)), cy1 = Math.min(g.ch - 1, Math.floor((y + reach) / c));
  const ux = dcos(a), uy = dsin(a); let n = 0;
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const i = cy * g.cw + cx; if (g.mat[i] !== MAT.GRASS || g.state[i] !== CS.NONE) continue;
    const dx = cx * c + c / 2 - x, dy = cy * c + c / 2 - y, d2 = dx * dx + dy * dy; if (d2 > reach * reach) continue;
    const d = Math.sqrt(d2); if (d > 1e-6 && (dx * ux + dy * uy) / d < cosHalf) continue;
    g.state[i] = CS.CUT; touch(g, cx, cy); n++;
  }
  return n;
}
