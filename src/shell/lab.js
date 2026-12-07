// The lab scene (?scene=lab): a stand-in walks the grey-box yard so the renderer can be judged. Lab code, not game logic: nothing here
// is a rule of MUZZLE. Deterministic: one seeded Rng, the tick, and the input; no clock, no Math.random, no trig.
//   WASD/arrows walk (1.6 px a tick)   1 cut the grass near you   2 set it alight (spreads, then ash)   3 a bloom ring   4 next mood (cross-fade)
//   ?stress=1  300 hostile shots in the fx layer, 64 lights, a fire front crossing a grass patch every tick
import { greybox, tileAt, SOLID, MAT, CELL } from '../world/room.js';
import { Rng } from '../core/rng.js';
import { dsin, dcos } from '../core/math.js';
import { makeGrid, setCell, markDirty, STATE, burnState, isBurning } from '../render/grid.js';
import { MOOD_NAMES } from '../render/moods.js';
import { Buf, N_UP, N_BILL, nid } from '../art/buf.js';
import { PART } from '../render/pack.js';
import { paintLab } from './labroom.js';
import { register } from './registry.js';

const SPEED = 1.6, BIN = 32, BURN_MIN = 70, BURN_MAX = 130, SPREAD = 0.035;

export function createLab({ seed = 1, stress = false } = {}) {
  register('bram', BRAM);
  const room = greybox(), painted = paintLab(room, seed), grid = makeGrid(room.cw, room.ch, room.mat), rng = new Rng(seed, 'lab');
  const hero = { kind: 'bram', x: room.spawn.x, y: room.spawn.y, px: room.spawn.x, py: room.spawn.y, z: 0, facing: 2, clip: 'idle', cel: 0, slot: 'hero', cast: true, walk: 0 };
  const actors = [hero], extra = [];
  for (const p of room.props) extra.push({ kind: p.type, x: p.x, y: p.y, z: 0, facing: 2, clip: 'idle', cel: 0, cast: true });
  actors.push(...extra);
  const bw = Math.ceil(room.w / BIN), bh = Math.ceil(room.h / BIN), binN = new Int32Array(bw * bh), binX = new Float64Array(bw * bh), binY = new Float64Array(bw * bh);
  const firePool = Array.from({ length: bw * bh }, () => ({ kind: 'fire', x: 0, y: 0, z: 6, r: 40, color: ['flame', 5], power: 0, flicker: 1, shadow: false }));
  const lights = [], ignite = new Int32Array(room.cw * room.ch); let nIgnite = 0;
  const S = {
    room, painted, grid, actors, shots: [], zones: [], lights, cam: { x: 0, y: 0 }, post: {}, t: 0, mood: null, bloomRing: null, particles: null, labels: null, hero, seed, stress,
    moodI: 0, fade: null, ring: null, burning: 0, front: 0,
  };
  S.spawn = (kind, x, y) => { const a = { kind, x, y, z: 0, facing: 2, clip: 'idle', cel: 0, cast: true }; actors.push(a); return a; };

  function blocked(x, y) { // a 10x4 foot box against walls and low things
    for (const [dx, dy] of [[-5, -3], [4, -3], [-5, 0], [4, 0]]) { const s = tileAt(room, x + dx, y + dy); if (s === SOLID.WALL || s === SOLID.LOW) return true; } return false;
  }
  function cells(x, y, r, fn) { const r2 = r * r, c0 = Math.max(0, Math.floor((x - r) / CELL)), c1 = Math.min(room.cw - 1, Math.floor((x + r) / CELL)), r0 = Math.max(0, Math.floor((y - r) / CELL)), r1 = Math.min(room.ch - 1, Math.floor((y + r) / CELL));
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { const dx = cx * CELL + 2 - x, dy = cy * CELL + 2 - y; if (dx * dx + dy * dy <= r2) fn(cx, cy, cy * room.cw + cx); } }
  const light = (cx, cy, i) => { if (grid.mat[i] === MAT.GRASS && (grid.state[i] === STATE.NONE || grid.state[i] === STATE.CUT)) setCell(grid, cx, cy, burnState(rng.int(BURN_MIN, BURN_MAX))); };

  function fire() { // each burning cell counts down two ticks a step; it may light a grass neighbour; at the end it is ash
    nIgnite = 0; const st = grid.state, W = room.cw, H = room.ch; let n = 0; binN.fill(0); binX.fill(0); binY.fill(0);
    for (let i = 0; i < st.length; i++) {
      const s = st[i]; if (!isBurning(s)) continue; n++;
      const cx = i % W, cy = (i / W) | 0, b = ((cy * CELL) / BIN | 0) * bw + ((cx * CELL) / BIN | 0); binN[b]++; binX[b] += cx * CELL + 2; binY[b] += cy * CELL + 2;
      if ((S.t & 1) === 0) { if (s <= 16) { st[i] = STATE.ASH; markDirty(grid, cx, cy); continue; } st[i] = s - 1; markDirty(grid, cx, cy); }
      if (rng.next() < SPREAD) { const d = rng.int(0, 3), nx = cx + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = cy + (d === 2 ? 1 : d === 3 ? -1 : 0); if (nx >= 0 && ny >= 0 && nx < W && ny < H) ignite[nIgnite++] = ny * W + nx; }
    }
    for (let k = 0; k < nIgnite; k++) { const i = ignite[k]; light(i % W, (i / W) | 0, i); }
    S.burning = n;
  }

  function fireLights() { // one light per 32 px bin that has fire in it, at the fire's middle, as strong as it is big
    let k = 0;
    for (let b = 0; b < binN.length; b++) { const c = binN[b]; if (!c) continue; const L = firePool[b]; L.x = Math.round(binX[b] / c); L.y = Math.round(binY[b] / c); L.power = Math.min(1, 0.25 + c / 40); L.r = 34 + Math.min(40, c); lights[k++] = L; }
    return k;
  }

  // ---- stress: 300 shots, 64 lights, a fire front
  const STRESS_SHOTS = 300, STRESS_LIGHTS = 64; const sLights = [];
  if (stress) {
    for (let i = 0; i < STRESS_SHOTS; i++) S.shots.push({ kind: 'pellet', x: rng.range(40, room.w - 40), y: rng.range(40, room.h - 40), z: 6, vx: rng.range(-1.5, 1.5), vy: rng.range(-1.5, 1.5), friendly: false });
    for (let i = 0; i < STRESS_LIGHTS; i++) sLights.push({ kind: i & 1 ? 'glow' : 'ember', x: 0, y: 0, z: 10, r: 36 + (i % 5) * 6, color: i & 1 ? ['jade', 5] : ['flame', 4], power: 0.6, flicker: 0, shadow: i < 4, cx: rng.range(60, room.w - 60), cy: rng.range(60, room.h - 60), ph: rng.range(0, 6.28) });
  }
  const FRONT = { x: 320, y: 176, w: 144, h: 80 };
  function stressStep() {
    for (const s of S.shots) { s.x += s.vx; s.y += s.vy; if (s.x < 24 || s.x > room.w - 24) s.vx = -s.vx; if (s.y < 30 || s.y > room.h - 24) s.vy = -s.vy; }
    for (const L of sLights) { const a = L.ph + S.t * 0.02; L.x = Math.round(L.cx + dcos(a) * 30); L.y = Math.round(L.cy + dsin(a) * 20); }
    // the front: one column of cells lit per tick, left to right across the south patch; when it reaches the end the patch grows back
    const c0 = FRONT.x / CELL, cols = FRONT.w / CELL, col = S.front % (cols + 40);
    if (col === 0) for (let cy = FRONT.y / CELL; cy < (FRONT.y + FRONT.h) / CELL; cy++) for (let cx = c0; cx < c0 + cols; cx++) setCell(grid, cx, cy, STATE.NONE);
    if (col < cols) for (let cy = FRONT.y / CELL; cy < (FRONT.y + FRONT.h) / CELL; cy++) setCell(grid, c0 + col, cy, burnState(40));
    S.front++;
  }

  S.step = function step(input, view) {
    S.t++; hero.px = hero.x; hero.py = hero.y;
    // walk
    let mx = input.mx, my = input.my; const k = mx && my ? SPEED * 0.7071 : SPEED;
    if (mx || my) { const nx = hero.x + mx * k, ny = hero.y + my * k; if (!blocked(nx, hero.y)) hero.x = nx; if (!blocked(hero.x, ny)) hero.y = ny; hero.walk++; hero.clip = 'walk'; hero.cel = ((hero.walk / 8) | 0) & 3; hero.facing = mx < 0 ? 6 : mx > 0 ? 2 : my < 0 ? 0 : 4; }
    else { hero.clip = 'idle'; hero.cel = 0; }
    // lab keys
    if (input.take('lab1')) cells(hero.x, hero.y - 2, 22, (cx, cy, i) => { if (grid.mat[i] === MAT.GRASS && grid.state[i] === STATE.NONE) setCell(grid, cx, cy, STATE.CUT); });
    if (input.take('lab2')) { const fx = hero.x + (hero.facing === 2 ? 14 : hero.facing === 6 ? -14 : 0), fy = hero.y + (hero.facing === 4 ? 12 : hero.facing === 0 ? -14 : 0); cells(fx, fy, 30, light); }
    if (input.take('lab3') && !S.ring) S.ring = { x: Math.round(hero.x), y: Math.round(hero.y), r: 0, t: 0 };
    if (input.take('lab4')) { const a = MOOD_NAMES[S.moodI]; S.moodI = (S.moodI + 1) % MOOD_NAMES.length; S.fade = { a, b: MOOD_NAMES[S.moodI], k: 0 }; }
    if (S.fade) { S.fade.k = Math.min(1, S.fade.k + 1 / 60); S.mood = S.fade; if (S.fade.k >= 1) { S.mood = S.fade.b; S.fade = null; } }
    if (S.ring) { const R0 = S.ring; R0.t++; R0.r = Math.min(96, R0.t * 2); S.bloomRing = R0; if (R0.t >= 70) { cells(R0.x, R0.y, R0.r, (cx, cy, i) => { if (grid.mat[i] !== MAT.WATER) setCell(grid, cx, cy, STATE.BLOOM); }); S.ring = null; S.bloomRing = null; } }
    if (stress) stressStep();
    fire();
    let n = fireLights(); if (stress) for (const L of sLights) lights[n++] = L; if (lights.length !== n) lights.length = n;
    return S;
  };
  return S;
}

// ---- the stand-in Bram: a 20x30 box in fur, blaze and scarf. Four walk cels (the legs swap), mirrored for west
const N_L = nid(-0.7, 0.4, 0.6), N_R = nid(0.7, 0.4, 0.6);
function bramCel(cel, flip) {
  const b = new Buf(20, 30, 10, 29), stride = cel & 1 ? (cel === 1 ? 1 : -1) : 0;
  for (let y = 0; y < 30; y++) for (let x = 3; x < 17; x++) {
    const head = y < 10, scarf = y >= 10 && y < 13, legs = y >= 26; if (head && (x < 5 || x > 14)) continue; if (legs && x > 7 && x < 12) continue;
    const xx = flip ? 19 - x : x, edgeL = x <= 4, edgeR = x >= 15, n = y < 3 ? N_UP : edgeL ? (flip ? N_R : N_L) : edgeR ? (flip ? N_L : N_R) : N_BILL;
    let r = 'fur', s = edgeR ? 2 : 4; if (head && x >= 8 && x <= 11) { r = 'blaze'; s = y < 2 ? 7 : 6; } if (scarf) { r = 'scarf'; s = y === 10 ? 5 : 4; if (x === 13 && flip === false) s = 6; }
    if (legs) { s = 2; const left = x <= 7; if ((left && stride > 0) || (!left && stride < 0)) { if (y === 29) continue; } }
    b.set(r, s, { n, z: -1, part: PART.ACTOR, em: 0 }).px(xx, y);
  }
  b.set('fur', 1, { n: N_BILL, z: -1, part: PART.ACTOR, em: 0 }).px(flip ? 19 - 9 : 9, 5).px(flip ? 19 - 12 : 12, 5); // eyes, either side of the blaze
  return b;
}
const CELS = { idle: [[bramCel(0, false)], [bramCel(0, true)]], walk: [[0, 1, 2, 3].map((c) => [bramCel(c, false)]), [0, 1, 2, 3].map((c) => [bramCel(c, true)])] };
const BRAM = {
  clips: { idle: 1, walk: 4 }, sockets: {},
  frame(clip, cel, facing) { const west = facing >= 5 && facing <= 7; return clip === 'walk' ? CELS.walk[west ? 1 : 0][cel & 3] : CELS.idle[west ? 1 : 0]; },
};
