// Effects contact sheets and checks. Node only, no browser.
//   node tools/fx-sheet.mjs <outdir> [--only name]   PNG strips: one per effect, rows on the meadow floor, in shade (and straw for shots), columns = ticks, at 3x
//   node tools/fx-sheet.mjs --check                    determinism, no pool growth over 600 busy ticks, reserved ramps per effect, output shapes;
//                                                      every assertion is rerun with a planted fault and must fail (exit 1 otherwise)
import path from 'node:path';
import { Img } from '../src/art/tools/png.mjs';
import { RAMP_RGB, R, GROUNDS, oklch } from '../src/art/palette.js';
import { Overlay } from '../src/fx/overlay.js';
import { createFx, LIGHT_KINDS, CAP } from '../src/fx/index.js';
import { FLASH } from '../src/fx/muzzle.js';
import { SMOKE_FROM, BLAST_LIFE } from '../src/fx/blast.js';
import { partsOf, THROWN, PART_KINDS } from '../src/fx/parts.js';
import { hitStar, HIT_LIFE } from '../src/fx/paint.js';
import { PUFF_S, PUFF_M, PUFF_L, CLOUD, DUST, KICK, SCORCH, FLECK } from '../src/fx/cels.js';
import { makeShot, makeZone } from '../src/game/shots.js';
import { makeEnemy } from '../src/game/enemies.js';
import { Rng } from '../src/core/rng.js';
import { PI, TAU, DEG, dcos, dsin } from '../src/core/math.js';

const argv = process.argv.slice(2), CHECK = argv.includes('--check'), ONLY = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : null;
const OUT = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--only') || null;
const RES = ['danger', 'gold', 'flame', 'jade', 'glim'], RID = Object.fromEntries(RES.map((n) => [R[n], n]));

// ------------------------------------------------------------------ a fake sim: just the fields fx reads
function fakeSim(cw = 64, ch = 48) {
  const s = {
    tick: 0, worldSteps: 0, events: [], shots: Array.from({ length: 48 }, makeShot), zones: Array.from({ length: 8 }, makeZone), enemies: Array.from({ length: 8 }, makeEnemy),
    player: { x: -1000, y: -1000 }, // off every strip unless a row puts him in it (fx guards his body box)
    grid: { cw, ch, cell: 4, mat: new Uint8Array(cw * ch).fill(1), state: new Uint8Array(cw * ch), burnT: new Uint16Array(cw * ch), burning: 0 }, room: null, fx: { trauma: 0 }, serial: 0,
  };
  return s;
}
const blankEv = () => ({ tick: 0, type: '', x: 0, y: 0, dir: 0, n: 0, d: 0, r: 0, id: -1, k: '' });
function ev(sim, type, o) { const e = Object.assign(blankEv(), o, { type, tick: sim.tick }); sim.events.push(e); return e; }
function shot(sim, kind, x, y, a, sp, friendly = false) {
  const s = sim.shots.find((q) => !q.alive); Object.assign(s, makeShot(), { alive: true, kind, x, y, vx: dcos(a) * sp, vy: dsin(a) * sp, speed: sp, r: 4, friendly, id: ++sim.serial, life: 600 });
  if (!friendly) ev(sim, 'shot', { x, y, dir: a, r: 4, id: sim.shots.indexOf(s), k: kind }); return s;
}
function enemy(sim, kind, x, y, o = {}) { const i = sim.enemies.findIndex((e) => !e.alive); Object.assign(sim.enemies[i], makeEnemy(), { alive: true, kind, x, y, r: 7, lift: 10, state: 'move' }, o); return i; }
function zone(sim, x, y, r0, r1, grow, life) { const i = sim.zones.findIndex((z) => !z.alive); if (i < 0) return -1; Object.assign(sim.zones[i], makeZone(), { alive: true, x, y, r: r0, r0, r1, grow, life, gen: ++sim.serial }); ev(sim, 'cloud', { x, y, r: r0, n: life, id: i }); return i; }
/** what the sim itself does each tick that fx reads: shots fly, zones grow, burning cells burn down */
function simStep(sim) {
  for (const s of sim.shots) if (s.alive) { if (s.stop > 0) { s.stop--; continue; } s.x += s.vx; s.y += s.vy; if (--s.life <= 0) { s.alive = false; ev(sim, 'shot_end', { x: s.x, y: s.y, n: 0, k: s.kind, id: sim.shots.indexOf(s) }); } }
  for (const z of sim.zones) if (z.alive) { z.t++; z.life--; z.r = z.grow > 0 && z.t < z.grow ? z.r0 + (z.r1 - z.r0) * (z.t / z.grow) : z.r1; if (z.life <= 0) z.alive = false; }
  const g = sim.grid; let out = 0, f0 = -1;
  if (sim.spread) for (let i = 0; i < g.state.length; i++) if (g.due[i] === sim.tick) { g.due[i] = -1; igniteCell(sim, i); }
  for (let i = 0; i < g.state.length; i++) if (g.state[i] >= 16) { if (--g.burnT[i] <= 0) { g.state[i] = 2; g.burning--; out++; if (f0 < 0) f0 = i; } else g.state[i] = 16 + ((g.burnT[i] + 1) >> 1); }
  if (out) ev(sim, 'burnout', { x: (f0 % g.cw) * 4 + 2, y: ((f0 / g.cw) | 0) * 4 + 2, n: out });
}
/** a spreading fire like the real grid's: a cell burns burnLo..burnHi ticks and lights each grass 4-neighbour 4..8 ticks after it catches */
function igniteCell(sim, i) {
  const g = sim.grid, S = sim.spread; if (g.mat[i] !== 1 || g.state[i] !== 0) return false;
  g.burnT[i] = S.rng.int(S.lo >> 1, S.hi >> 1) * 2; g.state[i] = 16 + (g.burnT[i] >> 1); g.burning++;
  const cx = i % g.cw, cy = (i / g.cw) | 0;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= g.cw || y >= g.ch) continue; const k = y * g.cw + x; if (g.mat[k] === 1 && g.state[k] === 0 && g.due[k] < 0) g.due[k] = sim.tick + S.rng.int(4, 8); }
  return true;
}
/** grass only inside the given cell rects (the rest is turf); spread on */
function field(sim, rects, seed, lo = 90, hi = 150) {
  const g = sim.grid; g.mat.fill(0); g.due = new Int32Array(g.mat.length).fill(-1);
  for (const [x0, y0, w, h] of rects) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) g.mat[y * g.cw + x] = 1;
  sim.spread = { rng: new Rng(seed, 'spread'), lo, hi };
}
function lightCells(sim, cells) { let n = 0, first = -1; for (const i of cells) if (igniteCell(sim, i)) { n++; if (first < 0) first = i; } if (n) ev(sim, 'ignite', { x: (first % sim.grid.cw) * 4 + 2, y: ((first / sim.grid.cw) | 0) * 4 + 2, n }); }
function burnDisc(sim, x, y, r, rng, lo = 40, hi = 150) {
  const g = sim.grid; let first = -1, n = 0;
  for (let cy = 0; cy < g.ch; cy++) for (let cx = 0; cx < g.cw; cx++) { const dx = cx * 4 + 2 - x, dy = cy * 4 + 2 - y; if (dx * dx + dy * dy > r * r) continue; const i = cy * g.cw + cx; if (g.state[i] >= 16) continue; g.burnT[i] = rng.int(lo, hi); g.state[i] = 16 + (g.burnT[i] >> 1); g.burning++; n++; if (first < 0) first = i; }
  if (n) ev(sim, 'ignite', { x: (first % g.cw) * 4 + 2, y: ((first / g.cw) | 0) * 4 + 2, n });
}

// ------------------------------------------------------------------ the scripted rows (one PNG each). allow = reserved ramps this effect may draw
const ROWS = [
  { name: 'shots', allow: ['danger', 'gold', 'glim'], ticks: 24, every: 3, w: 40, h: 40, grounds: ['floor', 'dark', 'light'], luma: true,
    setup(s) { shot(s, 'hard', 100, 80, 0, 1.7); shot(s, 'gold', 100, 100, 0, 1.7); },
    cam: (s, t) => [96 + t * 1.7, 94] },
  { name: 'shots-volley', allow: ['danger', 'gold', 'glim'], ticks: 30, every: 3, w: 96, h: 64, grounds: ['floor', 'dark'], luma: true,
    setup(s) { for (let j = 0; j < 3; j++) shot(s, j === 1 ? 'gold' : 'hard', 110, 96, (j - 1) * 18 * DEG + 0.4, 1.7); } , cam: (s, t) => [135 + t * 1.2, 106 + t * 0.6] },
  { name: 'parry', allow: ['gold', 'glim'], ticks: 28, every: 1, from: 4, w: 64, h: 48, grounds: ['floor', 'dark'],
    setup(s) { s.g = shot(s, 'gold', 100, 96, 0, 1.7); },
    tick(s, t) { if (t === 6) { const g = s.g; ev(s, 'parry', { x: g.x, y: g.y, dir: PI - 0.25, d: -1, id: s.shots.indexOf(g), k: 'swing' }); Object.assign(g, { friendly: true, kind: 'slug', speed: 4.4, vx: dcos(PI - 0.25) * 4.4, vy: dsin(PI - 0.25) * 4.4, stop: 4 }); } },
    cam: (s, t) => [100, 92] },
  { name: 'muzzle', allow: ['flame', 'glim'], ticks: 24, every: 1, w: 96, h: 56, grounds: ['floor', 'dark'],
    tick(s, t) { if (t === 1) fire(s, 80, 90, -0.3); }, cam: () => [110, 86] },
  { name: 'muzzle-nw', allow: ['flame', 'glim'], ticks: 14, every: 1, w: 80, h: 64, grounds: ['floor'],
    tick(s, t) { if (t === 1) fire(s, 120, 110, -2.45); }, cam: () => [100, 92] },
  { name: 'dry-click', allow: ['glim'], ticks: 12, every: 1, w: 32, h: 24, grounds: ['floor'], tick(s, t) { if (t === 1) ev(s, 'dry', { x: 100, y: 90 }); }, cam: () => [100, 90] },
  { name: 'det-1', allow: ['flame'], ticks: 46, at: detAt, w: 112, h: 96, grounds: ['floor', 'dark', 'light'],
    tick(s, t) { if (t === 1) ev(s, 'detonate', { x: 120, y: 104, n: 1, r: 32, d: 1, id: -1 }); }, cam: () => [120, 96] },
  { name: 'det-2', allow: ['flame'], ticks: 46, at: detAt, w: 112, h: 96, grounds: ['floor', 'dark', 'light'],
    tick(s, t) { if (t === 1) ev(s, 'detonate', { x: 120, y: 104, n: 2, r: 38, d: 1, id: -1 }); }, cam: () => [120, 96] },
  { name: 'det-3', allow: ['flame'], ticks: 46, at: detAt, w: 128, h: 108, grounds: ['floor', 'dark', 'light'],
    tick(s, t) { if (t === 1) ev(s, 'detonate', { x: 120, y: 106, n: 3, r: 44, d: 1, id: -1 }); }, cam: () => [120, 96] },
  { name: 'detonation', allow: ['flame'], ticks: 40, every: 1, w: 176, h: 112, grounds: ['floor', 'dark'],
    setup(s) { s.e = enemy(s, 'surveyor', 100, 110); s.enemies[s.e].powder = 2; },
    tick(s, t) {
      if (t === 2) { ev(s, 'detonate', { x: 100, y: 110, n: 2, r: 38, d: 1, id: s.e }); ev(s, 'powder', { x: 100, y: 110, n: 0, d: -2, id: s.e }); s.enemies[s.e].powder = 0; ev(s, 'enemy_hurt', { id: s.e, k: 'detonation', x: 100, y: 100 }); }
      if (t === 6) ev(s, 'cloud_blast', { x: 140, y: 92, r: 30, d: 2, id: 0 });
      if (t === 10) ev(s, 'detonate', { x: 168, y: 118, n: 1, r: 32, d: 3, id: -1 });
    }, cam: () => [134, 104] },
  { name: 'fire', allow: ['flame'], ticks: 241, every: 10, w: 144, h: 104, grounds: ['floor', 'dark', 'light'],
    setup(s) { field(s, [[10, 12, 32, 22]], 5); lightCells(s, [22 * 64 + 14]); }, cam: () => [104, 92] },
  { name: 'fire-line', allow: ['flame'], ticks: 161, every: 10, w: 208, h: 72, grounds: ['floor', 'dark', 'light'],
    setup(s) { field(s, [[4, 17, 52, 13]], 6); const c = []; for (let y = 17; y < 30; y++) c.push(y * 64 + 4); lightCells(s, c); }, cam: () => [116, 92] },
  { name: 'fire-burnout', allow: ['flame'], ticks: 60, every: 3, w: 64, h: 48, grounds: ['floor', 'dark', 'light'],
    setup(s) { s.rng = new Rng(9, 'fire'); burnDisc(s, 120, 100, 9, s.rng, 8, 40); }, cam: () => [120, 94] },
  { name: 'smoke', allow: [], ticks: 160, every: 8, w: 72, h: 56, grounds: ['floor', 'dark'],
    setup(s) { zone(s, 120, 90, 16, 22, 30, 150); }, cam: () => [120, 92] },
  { name: 'hero-smoke', allow: ['flame', 'glim', 'danger'], ticks: 90, every: 2, w: 128, h: 96, grounds: ['floor', 'dark', 'light'], hero: true,
    setup(s) { s.player.x = 120; s.player.y = 112; },
    tick(s, t) { heroScript(s, t, 120, 112); if (t > 60) s.player.x = 120 + (t - 60) * 0.6; }, cam: () => [124, 92] },
  { name: 'melee', allow: ['glim'], ticks: 24, every: 1, w: 72, h: 48, grounds: ['floor', 'dark'],
    setup(s) { s.e = enemy(s, 'surveyor', 124, 100); },
    tick(s, t) {
      if (t === 1) { ev(s, 'swing_hit', { x: 120, y: 90, dir: 0.2, id: s.e, n: 12, k: 'light' }); ev(s, 'enemy_hurt', { x: 120, y: 90, id: s.e, k: 'light' }); ev(s, 'mow', { x: 104, y: 92, dir: 0.2, n: 6 }); ev(s, 'spark', { x: 120, y: 90, id: s.e, k: 'swing' }); }
      if (t === 12) { ev(s, 'swing_hit', { x: 122, y: 88, dir: -0.3, id: s.e, n: 20, k: 'third' }); ev(s, 'mote', { x: 104, y: 90, dir: -0.3 }); shot(s, 'mote', 106, 90, -0.3, 3.5, true).life = 8; }
    }, cam: () => [118, 90] },
  { name: 'shove', allow: ['glim'], ticks: 22, every: 1, w: 80, h: 48, grounds: ['floor'],
    tick(s, t) { if (t === 1) ev(s, 'shove', { x: 100, y: 100, dir: 0 }); if (t === 5) ev(s, 'shove_hit', { x: 126, y: 90, dir: 0, id: 0, d: 1 }); }, cam: () => [114, 92] },
  { name: 'tell', allow: ['danger', 'gold', 'glim'], ticks: 44, every: 2, w: 140, h: 56, grounds: ['floor', 'dark'],
    setup(s) { s.e = enemy(s, 'surveyor', 90, 100, { state: 'aim', aimA: 0.1 }); },
    tick(s, t) {
      const e = s.enemies[s.e];
      if (t === 1) ev(s, 'enemy_tell', { x: 90, y: 90, dir: 0.1, n: 39, d: s.tick + 23, id: s.e });
      if (t < 24) e.aimA = 0.1 + t * 0.004;
      if (t === 24) { e.locked = true; ev(s, 'enemy_lock', { x: 200, y: 101, dir: e.aimA, id: s.e }); }
      if (t === 40) { e.state = 'fire'; ev(s, 'enemy_fire', { x: 98, y: 91, dir: e.aimA, n: 3, id: s.e }); for (let j = 0; j < 3; j++) shot(s, j === 1 ? 'gold' : 'hard', 98, 91, e.aimA + (j - 1) * 18 * DEG, 1.7); }
    }, cam: () => [150, 94] },
  { name: 'foes', allow: ['glim'], ticks: 48, every: 3, w: 128, h: 72, grounds: ['floor', 'dark'],
    setup(s) { s.a = enemy(s, 'surveyor', 90, 110); s.b = enemy(s, 'surveyor', 140, 110); s.c = enemy(s, 'dummy', 180, 110); },
    tick(s, t) {
      if (t === 1) { ev(s, 'enemy_stun', { id: s.a, n: 40 }); }
      for (let k = 1; k <= 3; k++) if (t === k * 4) { s.enemies[s.b].powder = k; ev(s, 'powder', { x: 140, y: 110, id: s.b, n: k, d: 1 }); ev(s, 'pellet_hit', { x: 138, y: 100, id: s.b, n: 5, d: k }); }
      if (t === 6) ev(s, 'prop_hit', { x: 180, y: 110, id: s.c, n: 12, r: 12 }); if (t === 18) ev(s, 'prop_hit', { x: 180, y: 110, id: s.c, n: 20, r: 32 });
      if (t === 24) { ev(s, 'enemy_die', { x: 90, y: 110, dir: -0.4, id: s.a, k: 'surveyor' }); s.enemies[s.a].state = 'die'; }
      if (t === 40) s.enemies[s.a].alive = false;
    }, cam: () => [136, 96] },
  // scarf: the ring and shards of a hit on Bram are in his own red (juice pass). Not danger: two outside reads took a danger ring for more shots
  { name: 'bram', allow: ['glim', 'jade', 'scarf'], ticks: 60, every: 3, w: 128, h: 72, grounds: ['floor'], ring: true,
    tick(s, t) {
      if (t % 10 === 1 && t < 40) ev(s, 'step', { x: 70 + t, y: 110, n: (t / 10) & 1, k: ['grass', 'dirt', 'turf', 'water'][(t / 10) | 0] });
      if (t === 4) ev(s, 'roll', { x: 100, y: 112, dir: 0 }); if (t === 14) ev(s, 'player_hurt', { x: 116, y: 112, dir: PI, n: 1, k: 'shot' });
      if (t === 24) ev(s, 'clear', { x: 150, y: 110 });
    }, cam: () => [130, 98] },
];
// r5-boom: round 5's rows (blasts and kills): a cloud blast, the tank's size, and a kill of each kind, alone on the three grounds
const KILLROW = (name, kind) => ({ name, allow: ['glim'], ticks: 72, at: (t) => t <= 14 || t % 6 === 0, w: 112, h: 80, grounds: ['floor', 'dark', 'light'],
  setup(s) { s.e = enemy(s, kind, 96, 110); }, tick(s, t) { if (t === 2) { ev(s, 'enemy_die', { x: 96, y: 110, dir: 0.3, id: s.e, k: kind }); s.enemies[s.e].state = 'die'; } if (t === 30) s.enemies[s.e].alive = false; }, cam: () => [112, 96] });
ROWS.push(
  { name: 'boom-cloud', allow: ['flame'], ticks: 46, at: detAt, w: 112, h: 96, grounds: ['floor', 'dark', 'light'],
    tick(s, t) { if (t === 1) ev(s, 'cloud_blast', { x: 120, y: 90, r: 22, d: 1, id: 0 }); }, cam: () => [120, 96] },
  { name: 'boom-46', allow: ['flame'], ticks: 46, at: detAt, w: 136, h: 116, grounds: ['floor', 'dark', 'light'],
    tick(s, t) { if (t === 1) ev(s, 'detonate', { x: 120, y: 108, n: 1, r: 46, d: 1, id: -1 }); }, cam: () => [120, 98] },
  KILLROW('kill-surveyor', 'surveyor'), KILLROW('kill-boar', 'bulwark'), KILLROW('kill-rat', 'intern'), KILLROW('kill-hound', 'bailiff'));
// a blast's first two ticks are white (glim 7, the brief's white-hot core); checkBoomWhite holds glim to those ticks and holds the white
// core itself to the roundness bound the flame is held to
for (const row of ROWS) if (/^(det-|detonation$|boom-)/.test(row.name)) row.allow = row.allow.concat('glim');
const GLIM = R.glim;
function boomPts(O, ramps) { const p = []; for (let i = 0; i < O.ramp.length; i++) if (ramps.includes(O.ramp[i])) p.push([i % O.w, (i / O.w) | 0]); return p; }
function checkBoomWhite(fault) {
  let worst = 0, at = '', biggest = 0;
  for (let seed = 1; seed <= 20; seed++) for (const [stk, r, d] of BLASTS.concat([[1, 22, 1], [1, 46, 1]])) {
    let n0 = 0;
    blastRun(stk, r, d, fault, (t, fx) => {
      const O = blastPart(fx, 1), w = boomPts(O, [GLIM]);
      if (t >= 2 && w.length) throw new Error(`white (glim) on tick ${t} of a ${stk}-stack r ${r} blast (seed ${seed}); white is ticks 0-1 only`);
      const all = boomPts(O, [GLIM, FLAME]);
      if (t === 0) n0 = all.length; else if (all.length > n0) throw new Error(`tick ${t} of a ${stk}-stack r ${r} blast draws ${all.length} px, more than tick 0 (${n0}); the first frame is the biggest`);
      if (t <= 1 && all.length > 4) { const q = all.length / (Math.PI * mec(all) ** 2); if (q > worst) { worst = q; at = `${stk}-stack r ${r} seed ${seed} t${t}`; } }
      if (t === 0) biggest = Math.max(biggest, n0);
    }, seed);
  }
  if (worst >= 0.62) throw new Error(`the white core fills ${worst.toFixed(2)} of its enclosing circle (${at}); must be under 0.62`);
  return `white only on ticks 0-1, tick 0 the biggest, the core fills at most ${worst.toFixed(2)} of its enclosing circle (${at})`;
}
/** a kill throws the figure's own pieces and nothing the death clip already draws; they come to rest near the body and stay; the pop is by rank */
function checkKillPieces(fault) {
  const CLIP_DRAWS = /^(pistol|tank)/; let lands = 0, far = 0, near = 1e9;
  for (const k of PART_KINDS) for (const id of THROWN[k]) if (CLIP_DRAWS.test(id)) throw new Error(`${k} throws its ${id}, which its death clip already draws (the prop would be there twice)`);
  const pop = {};
  for (const kind of ['surveyor', 'bailiff', 'intern', 'bulwark']) for (let facing = 0; facing < 8; facing++) {
    const sim = fakeSim(), fx = createFx({ seed: 40 + facing, fault }), want = (THROWN[kind] || []).length, e = enemy(sim, kind, 128, 110, { facing });
    for (let t = 0; t < 120; t++) {
      if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); }
      if (t === 2) { ev(sim, 'enemy_die', { x: 128, y: 110, dir: 0.3 + facing, id: e, k: kind }); sim.enemies[e].state = 'die'; }
      fx.consume(sim);
      if (t === 2 && facing === 0) { const F = new Overlay(256, 200), G = new Overlay(256, 200); G.begin(0, 0); F.begin(0, 0); fx.draw(null, sim, { ground: G, fx: F }, 1); pop[kind] = boomPts(F, [GLIM]).length; }
    }
    const Q = fx.kill.parts; let rest = 0;
    for (let i = 0; i < Q.n; i++) { if (Q.life[i] <= 0) continue; if (!Q.rest[i]) throw new Error(`a ${kind}'s piece is still in the air 118 ticks after the kill (facing ${facing})`); rest++; const d = Math.hypot(Q.x[i] - 128, Q.y[i] - 110); far = Math.max(far, d); near = Math.min(near, d); }
    if (rest !== want) throw new Error(`a ${kind} killed facing ${facing} left ${rest} of its own pieces on the floor; ${want} wanted`);
    if (want) { const G = new Overlay(256, 200), F = new Overlay(256, 200); G.begin(0, 0); F.begin(0, 0); fx.draw(null, sim, { ground: G, fx: F }, 1); let px = 0; for (const p of partsOf(kind, facing)) px += p.cel.n; let on = 0; for (let i = 0; i < G.ramp.length; i++) if (G.ramp[i]) on++; if (on < px * 0.8) throw new Error(`a ${kind}'s pieces (${px} px) are not drawn on the ground at rest (${on} px there)`); lands += rest; }
  }
  if (far > 90) throw new Error(`a piece came to rest ${far.toFixed(0)} px from the body; 90 at most (it must stay on the screen the kill was on)`);
  if (near < 4) throw new Error(`a piece came to rest ${near.toFixed(1)} px from the body: under it`);
  if (!(pop.surveyor >= pop.intern * 1.5 && pop.bulwark >= pop.intern * 1.5)) throw new Error(`the pop is not by rank: surveyor ${pop.surveyor} px, boar ${pop.bulwark} px, rat ${pop.intern} px of white on its first tick; the big bodies 1.5x the rat's at least`);
  return `${lands} pieces thrown over 24 kills all lie ${near.toFixed(0)}..${far.toFixed(0)} px from the body; none is a prop the death clip draws; the pop is ${pop.surveyor} px for the big bodies, ${pop.intern} px for the rat`;
}
/** smoke ends by breaking into lumps, never by thinning to an outline: in every smoke cel of 8 px or more, at most 35% of the pixels sit in no 2 x 2 block */
function checkSmokeLumps(fault) {
  const SETS = { PUFF_S, PUFF_M, PUFF_L, CLOUD, DUST, KICK }; let worst = 0, at = '', n = 0;
  const thin = (c) => { const on = new Set(); for (let i = 0; i < c.n; i++) on.add(c.x[i] + ',' + c.y[i]); const has = (x, y) => on.has(x + ',' + y); let t = 0;
    for (let i = 0; i < c.n; i++) { const x = c.x[i], y = c.y[i]; let block = false; for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (has(x + dx, y + dy) && has(x + dx + 1, y + dy) && has(x + dx, y + dy + 1) && has(x + dx + 1, y + dy + 1)) { block = true; break; } if (!block) t++; }
    return t / c.n; };
  for (const [name, set] of Object.entries(SETS)) set.forEach((c, k) => { if (c.n < 8) return; n++; const q = thin(c); if (q > worst) { worst = q; at = `${name}[${k}]`; } });
  if (fault === 'smokeloop') { const px = []; ['.....ooo....', '..oo....oo..', '.o........o.', 'o..........o', 'o..........o', '.x........x.', '..xx....xx..'].forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') px.push([i, j]); }); const c = { n: px.length, x: px.map((p) => p[0]), y: px.map((p) => p[1]) }, q = thin(c); if (q > worst) { worst = q; at = 'the planted loop'; } }
  if (worst > 0.35) throw new Error(`${(worst * 100).toFixed(0)}% of ${at} is a 1 px line; 35% at most (smoke breaks into lumps, it does not thin to an outline)`);
  return `${n} smoke cels of 8 px or more: at most ${(worst * 100).toFixed(0)}% of any is 1 px thick (${at})`;
}
/** a blast ends as dark smoke that lifts off and is gone: from SMOKE_FROM its body holds no flame, it shrinks every tick it changes, and nothing is left at BLAST_LIFE */
function checkBoomEnd(fault) {
  let most = 0, least = 1e9;
  for (let seed = 1; seed <= 20; seed++) for (const [stk, r, d] of BLASTS.concat([[1, 22, 1], [1, 46, 1]])) {
    const sim = fakeSim(), fx = createFx({ seed, fault }); let hot9 = 0;
    for (let t = 0; t < BLAST_LIFE + 3; t++) {
      if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); }
      if (t === 0) ev(sim, 'detonate', { x: 120, y: 100, n: stk, r, d, id: -1 });
      fx.consume(sim); const O = blastPart(fx, 1), hot = boomPts(O, [GLIM, FLAME]).length, grey = boomPts(O, [R.smoke]).length;
      if (t === SMOKE_FROM - 1) hot9 = hot;
      if (t >= SMOKE_FROM && hot) throw new Error(`tick ${t} of a ${stk}-stack r ${r} blast still holds ${hot} px of flame (seed ${seed}); from tick ${SMOKE_FROM} it is smoke`);
      if (t >= SMOKE_FROM && t < BLAST_LIFE) { if (!grey) throw new Error(`tick ${t} of a ${stk}-stack r ${r} blast draws no smoke (seed ${seed})`); if (t === SMOKE_FROM) { most = Math.max(most, grey / hot9); least = Math.min(least, grey / hot9); } }
      if (t >= BLAST_LIFE && hot + grey) throw new Error(`tick ${t} of a ${stk}-stack r ${r} blast still draws ${hot + grey} px (seed ${seed}); gone at ${BLAST_LIFE}`);
    }
  }
  if (most > 1) throw new Error(`the first smoke cel is ${most.toFixed(2)} of the last flame cel; the smoke is smaller than the fire it comes from`);
  return `from tick ${SMOKE_FROM} the body is smoke only (${least.toFixed(2)}..${most.toFixed(2)} of the last flame cel), gone at tick ${BLAST_LIFE}`;
}
/** the ring ends at the blast's reach (the sim's splash radius), and the lamp stays inside 1.3 r and is out by tick 6 */
function checkBoomReach(fault) {
  let worst = 0, at = '';
  for (let seed = 1; seed <= 10; seed++) for (const [stk, r, d] of BLASTS.concat([[1, 32, 5], [1, 22, 1], [1, 46, 1]])) {
    let rmax = 0; blastRun(stk, r, d, fault, (t, fx) => { const O = blastPart(fx, 2); for (let i = 0; i < O.ramp.length; i++) if (O.ramp[i]) rmax = Math.max(rmax, Math.hypot((i % O.w) - 100, ((i / O.w) | 0) - 100)); }, seed);
    const e = Math.abs(rmax - r); if (e > worst) { worst = e; at = `${stk}-stack r ${r} depth ${d} seed ${seed}: ${rmax.toFixed(1)}`; }
  }
  if (worst > 1.5) throw new Error(`the ring ends ${worst.toFixed(1)} px off the blast's reach (${at}); within 1.5`);
  return `the ring ends within ${worst.toFixed(1)} px of the reach (${at})`;
}
function checkBoomLamp(fault) {
  let big = 0, late = -1;
  for (const [stk, r, d] of BLASTS) blastRun(stk, r, d, fault, (t, fx) => { for (const l of fx.out.lights) if (l.kind === 'blast') { big = Math.max(big, l.r / r); late = Math.max(late, t); } });
  if (big > 1.3 + 1e-6) throw new Error(`the blast's lamp reaches ${big.toFixed(2)} r; 1.3 r at most`);
  if (late >= 6) throw new Error(`the blast's lamp is still lit on tick ${late}; out by tick 6`);
  return `the lamp reaches ${big.toFixed(2)} r at most and is out after tick ${late}`;
}
// ---- the contact of a blow (docs/design/fx-language.md rules 1, 3, 4, 7)
const CW = 72;
function contactEach(fault, f) { const O = new Overlay(CW, CW); for (const big of [false, true]) for (let d = 0; d < 16; d++) for (let t = 0; t < HIT_LIFE; t++) { O.begin(0, 0); hitStar(O, 36, 36, big, d, t, fault); f(O, big, d, t); } }
/** rule 1: the burst (its first cel) is one piece, not a cluster of points */
function checkContactPiece(fault) {
  let n = 0;
  contactEach(fault, (O, big, d, t) => {
    if (t >= 2) return; const seen = new Uint8Array(CW * CW); let comps = 0;
    for (let i = 0; i < CW * CW; i++) { if (!O.ramp[i] || seen[i]) continue; comps++; const st = [i]; seen[i] = 1; while (st.length) { const j = st.pop(), X = j % CW, Y = (j / CW) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = (Y + dy) * CW + X + dx; if (X + dx < 0 || Y + dy < 0 || X + dx >= CW || Y + dy >= CW || seen[q] || !O.ramp[q]) continue; seen[q] = 1; st.push(q); } } }
    if (comps !== 1) throw new Error(`the contact's burst is ${comps} pieces (${big ? 'third blow' : 'blow'}, heading ${d}, tick ${t}); it is one mass`); n++;
  });
  return `the burst is one piece in all ${n} drawings (2 sizes, 16 headings, ticks 0-1)`;
}
/** rule 3: no hairlines. A pixel with no neighbour beside it, or none above or below it, is part of a 1 px line */
function checkContactStroke(fault) {
  let worst = 0, at = '';
  contactEach(fault, (O, big, d, t) => {
    const on = (x, y) => x >= 0 && y >= 0 && x < CW && y < CW && O.ramp[y * CW + x] !== 0; let n = 0, thin = 0;
    for (let y = 0; y < CW; y++) for (let x = 0; x < CW; x++) { if (!on(x, y)) continue; n++; if (!((on(x - 1, y) || on(x + 1, y)) && (on(x, y - 1) || on(x, y + 1)))) thin++; }
    const sh = n ? thin / n : 0; if (sh > worst) { worst = sh; at = `${big ? 'third blow' : 'blow'}, heading ${d}, tick ${t}: ${thin} of ${n} px`; }
  });
  if (worst > 0.06) throw new Error(`${(worst * 100).toFixed(0)}% of a contact's pixels are 1 px thick (${at}); 6% at most`);
  return `at most ${(worst * 100).toFixed(1)}% of a contact's pixels are 1 px thick (${at})`;
}
/** rule 3 for rings: the parry's ring and a shove's dust ring are strokes, not drawn circles. At most a quarter of a ring's pixels are 1 px thick (the strokes' points), on every tick, for ten seeds each */
function checkRingStroke(fault) {
  let worst = 0, at = '';
  for (let seed = 1; seed <= 10; seed++) for (const kind of ['parry', 'shove_hit']) {
    const sim = fakeSim(), fx = createFx({ seed, fault });
    for (let t = 0; t < 12; t++) {
      sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim);
      if (t === 0) ev(sim, kind, { x: 100, y: 90, dir: 0.4, d: kind === 'parry' ? -1 : 1, id: -1, k: 'swing' });
      fx.consume(sim); const G = new Overlay(200, 180), F = new Overlay(200, 180); G.begin(0, 0); F.begin(0, 0); fx.drawRings(G, F);
      const O = kind === 'parry' ? F : G, on = (x, y) => x >= 0 && y >= 0 && x < 200 && y < 180 && O.ramp[y * 200 + x] !== 0; let n = 0, thin = 0;
      for (let y = 0; y < 180; y++) for (let x = 0; x < 200; x++) { if (!on(x, y)) continue; n++; if (!((on(x - 1, y) || on(x + 1, y)) && (on(x, y - 1) || on(x, y + 1)))) thin++; }
      if (n < 12) continue; const sh = thin / n; if (sh > worst) { worst = sh; at = `${kind} seed ${seed} tick ${t}: ${thin} of ${n} px`; }
    }
  }
  if (!at) throw new Error('no ring was drawn: the check saw nothing');
  if (worst > 0.25) throw new Error(`${(worst * 100).toFixed(0)}% of a ring's pixels are 1 px thick (${at}); a quarter at most`);
  return `at most ${(worst * 100).toFixed(0)}% of a ring's pixels are 1 px thick (${at})`;
}
/** rule 4: the white heart never touches the outside: it sits inside the burst's body and its dark steel rim */
function checkContactRim(fault) {
  let white = 0;
  contactEach(fault, (O, big, d, t) => {
    for (let y = 1; y < CW - 1; y++) for (let x = 1; x < CW - 1; x++) { const i = y * CW + x; if (O.ramp[i] !== R.glim || O.step[i] !== 7) continue; white++;
      if (t >= 2) throw new Error(`the contact is still white on tick ${t} (${big ? 'third blow' : 'blow'}, heading ${d}); white is ticks 0-1 only`);
      for (const q of [i - 1, i + 1, i - CW, i + CW]) if (!O.ramp[q]) throw new Error(`the contact's white touches the outside at ${x - 36},${y - 36} (${big ? 'third blow' : 'blow'}, heading ${d}, tick ${t}); it stays inside its rim`); }
  });
  if (!white) throw new Error('the contact draws no white at all');
  return `white on ticks 0-1 only (${white} px over every drawing), none of it touching the outside`;
}
/** rule 7: a blow of steel lights nothing: over a light hit and a third hit the only lamps are the flecks' (12 px) */
function checkSteelDark(fault) {
  const sim = fakeSim(), fx = createFx({ seed: 7, fault }); const e = enemy(sim, 'surveyor', 124, 100); let seen = 0;
  for (let t = 0; t < 24; t++) {
    if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; }
    if (t === 1) { ev(sim, 'swing_hit', { x: 120, y: 90, dir: 0.2, id: e, n: 12, k: 'light' }); ev(sim, 'enemy_hurt', { x: 120, y: 90, id: e, k: 'light' }); ev(sim, 'spark', { x: 120, y: 90, id: e, k: 'swing' }); }
    if (t === 12) { ev(sim, 'swing_hit', { x: 122, y: 88, dir: -0.3, id: e, n: 20, k: 'third' }); ev(sim, 'enemy_hurt', { x: 122, y: 88, id: e, k: 'third' }); }
    fx.consume(sim);
    for (const l of fx.out.lights) { seen++; if (l.r > 12 || l.kind !== 'spark') throw new Error(`a ${l.kind} lamp of ${l.r} px is lit on tick ${t} of a cleaver hit; steel casts no light (flecks: 12 px at most)`); }
  }
  return `over a light hit and a third hit the only lamps are flecks of 12 px or less (${seen} lamp-ticks)`;
}
/** the floor keeps what happened: a blast's scorch is still there 900 ticks on, and a kill's scraps lie where they fell in pieces of 3 px or more */
function checkBoomKeep(fault) {
  const sim = fakeSim(), fx = createFx({ seed: 4, fault }), kinds = ['surveyor', 'bulwark', 'intern', 'bailiff'];
  for (let k = 0; k < 4; k++) enemy(sim, kinds[k], 60 + k * 45, 120);
  let msg = '';
  for (let t = 0; t <= 900; t++) {
    if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; }
    if (t === 0) ev(sim, 'detonate', { x: 128, y: 70, n: 2, r: 38, d: 1, id: -1 });
    if (t === 1) for (let k = 0; k < 4; k++) { ev(sim, 'enemy_die', { x: 60 + k * 45, y: 120, dir: 0.4 * k, id: k, k: kinds[k] }); sim.enemies[k].state = 'die'; }
    if (t === 40) for (let k = 0; k < 4; k++) sim.enemies[k].alive = false;
    fx.consume(sim);
    if (t !== 900) continue;
    const G = new Overlay(256, 200), F = new Overlay(256, 200); G.begin(0, 0); F.begin(0, 0); fx.drawDecals(G);
    let scorch = 0; for (let i = 0; i < G.ramp.length; i++) if (G.ramp[i]) scorch++;
    if (scorch < 100) throw new Error(`the scorch is ${scorch} px 900 ticks on; it stays`);
    G.begin(0, 0); fx.draw(null, sim, { ground: G, fx: F }, 1);
    const seen = new Uint8Array(G.ramp.length); let pieces = 0, small = 0;
    for (let i = 0; i < G.ramp.length; i++) {
      if (!G.ramp[i] || seen[i] || G.ramp[i] === R.ash) continue; const st = [i]; seen[i] = 1; let c = 0;
      while (st.length) { const j = st.pop(); c++; const X = j % 256, Y = (j / 256) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = (Y + dy) * 256 + X + dx; if ((dx || dy) && X + dx >= 0 && X + dx < 256 && Y + dy >= 0 && Y + dy < 200 && G.ramp[q] && G.ramp[q] !== R.ash && !seen[q]) { seen[q] = 1; st.push(q); } } }
      pieces++; if (c < 3) small++;
    }
    if (pieces < 24) throw new Error(`four kills left ${pieces} scraps on the floor 900 ticks on; 6 a kill at least`);
    if (small) throw new Error(`${small} scraps on the floor are under 3 px`);
    msg = `900 ticks on: the scorch is ${scorch} px, four kills lie as ${pieces} scraps on the floor, none under 3 px`;
  }
  return msg;
}
// r5-boom end
/** smoke on and round Bram: a shot to his right, a shove, a blast on him, a shot down across his body, a blast beside him, a roll; then he walks through what lingers */
function heroScript(s, t, x, y) {
  if (t === 1) fire(s, x + 6, y - 16, -0.15);
  if (t === 4) ev(s, 'shove', { x, y, dir: 0 });
  if (t === 8) ev(s, 'detonate', { x, y, n: 2, r: 38, d: 1, id: -1 });
  if (t === 20) fire(s, x + 2, y - 12, PI / 2 - 0.2);
  if (t === 26) ev(s, 'enemy_fire', { x: x - 14, y: y - 18, dir: 0.1, n: 3, id: -1 });
  if (t === 30) ev(s, 'detonate', { x: x + 22, y: y - 4, n: 3, r: 44, d: 1, id: -1 });
  if (t === 40) ev(s, 'roll', { x, y, dir: PI });
  if (t === 46) fire(s, x - 4, y - 18, -PI / 2 + 0.3);
  if (t === 50) ev(s, 'pellet_hit', { x: x + 3, y: y - 14, id: -1, n: 5, d: 1 });
}
function detAt(t) { return t <= 18 || (t > 18 && t % 3 === 0); }
function fire(s, x, y, a) {
  ev(s, 'fire', { x, y, dir: a, n: 3, d: 7 }); for (let j = 0; j < 7; j++) shot(s, 'pellet', x, y, a + (j - 3) * (32 / 6) * DEG, 6, true).life = 18;
  zone(s, x + dcos(a) * 14, y + dsin(a) * 14, 16, 22, 30, 150);
}

// ------------------------------------------------------------------ running a row
const GR = { floor: GROUNDS.floor, dark: GROUNDS.dark, light: GROUNDS.light };
function runRow(row, opts = {}) {
  const sim = fakeSim(), fx = createFx({ seed: 7, fault: opts.fault || null }), G = new Overlay(row.w, row.h), F = new Overlay(row.w, row.h), frames = [];
  if (row.setup) row.setup(sim);
  for (let t = 0; t < row.ticks; t++) {
    if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); }
    if (row.tick) row.tick(sim, t);
    fx.consume(sim);
    if ((row.at ? !row.at(t) : t % row.every) || t < (row.from || 0)) continue;
    const [cx, cy] = row.cam(sim, t); G.begin(Math.round(cx - row.w / 2), Math.round(cy - row.h / 2)); F.begin(Math.round(cx - row.w / 2), Math.round(cy - row.h / 2));
    const out = fx.draw(null, sim, { ground: G, fx: F }, 1), P = out.particles;
    frames.push({ hero: row.hero ? [Math.round(sim.player.x), Math.round(sim.player.y)] : null, t, g: snap(G), f: snap(F), p: { n: P.n, x: P.x.slice(0, P.n), y: P.y.slice(0, P.n), z: P.z.slice(0, P.n), ramp: P.ramp.slice(0, P.n), step: P.step.slice(0, P.n) }, cx: G.cx, cy: G.cy, ring: out.bloomRing ? { ...out.bloomRing } : null, lights: out.lights.length, shake: { ...out.shake } });
  }
  return frames;
}
const snap = (o) => ({ w: o.w, h: o.h, ramp: o.ramp.slice(), step: o.step.slice() });

function paint(img, fr, ox, oy, k, bg, grey) {
  const put = (x, y, c) => { if (grey) { const l = Math.round(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]); c = [l, l, l]; } img.rect(ox + x * k, oy + y * k, k, k, c); };
  const w = fr.g.w, h = fr.g.h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(x, y, bg);
  for (let i = 0; i < w * h; i++) if (fr.g.ramp[i]) put(i % w, (i / w) | 0, RAMP_RGB[fr.g.ramp[i]][fr.g.step[i]]);
  const P = fr.p; for (let i = 0; i < P.n; i++) { const x = P.x[i] - fr.cx, y = P.y[i] - P.z[i] - fr.cy; if (x >= 0 && y >= 0 && x < w && y < h) put(x, y, RAMP_RGB[P.ramp[i]][P.step[i]]); }
  if (fr.hero) { // a stand-in Bram between the layers: 14 x 31 dark body, a red scarf, standing on (x, y), so smoke under and over him shows
    const [hx, hy] = fr.hero, body = RAMP_RGB[R.soot][2], scarf = RAMP_RGB[R.danger][4];
    for (let y = hy - 31; y <= hy; y++) for (let x = hx - 7; x <= hx + 6; x++) { if ((y < hy - 25 && (x < hx - 4 || x > hx + 3)) || (y > hy - 8 && x > hx - 2 && x < hx + 1)) continue; const X = x - fr.cx, Y = y - fr.cy; if (X >= 0 && Y >= 0 && X < w && Y < h) put(X, Y, y > hy - 22 && y < hy - 18 ? scarf : body); }
  }
  if (fr.ring) { const c = RAMP_RGB[R.jade][3]; for (let a = 0; a < 360; a += 2) { const x = Math.round(fr.ring.x + Math.cos(a * DEG) * fr.ring.r) - fr.cx, y = Math.round(fr.ring.y + Math.sin(a * DEG) * fr.ring.r) - fr.cy; if (x >= 0 && y >= 0 && x < w && y < h) put(x, y, c); } }
  for (let i = 0; i < w * h; i++) if (fr.f.ramp[i]) put(i % w, (i / w) | 0, RAMP_RGB[fr.f.ramp[i]][fr.f.step[i]]);
}
function sheet(row, frames, file) {
  const k = 3, gap = 4, per = row.per || 8, groups = [], bands = row.grounds.map((g) => [g, false]).concat(row.luma ? [['floor', true]] : []);
  for (let i = 0; i < frames.length; i += per) groups.push(frames.slice(i, i + per));
  const cols = Math.min(per, frames.length), bandH = bands.length * (row.h * k + gap) + gap * 2;
  const W = cols * (row.w * k + gap) + gap, H = groups.length * bandH + 2 * (row.h + gap) + gap;
  const img = new Img(W, H, [24, 22, 28]);
  groups.forEach((fs, gi) => bands.forEach(([g, grey], r) => fs.forEach((fr, c) => paint(img, fr, gap + c * (row.w * k + gap), gi * bandH + gap + r * (row.h * k + gap), k, GR[g], grey))));
  ['light', 'dark'].forEach((g, j) => frames.forEach((fr, c) => { const x = gap + c * (row.w + 2); if (x + row.w < W) paint(img, fr, x, H - (2 - j) * (row.h + gap), 1, GR[g], false); })); // 1x along the bottom, on straw and in shade
  return img.save(file);
}
function muzzleDirs(file) {
  const k = 3, cell = 44, img = new Img(16 * (cell * k + 2) + 2, 3 * (cell * k + 2) + 2, [24, 22, 28]);
  for (let c = 0; c < 3; c++) for (let d = 0; d < 32; d += 2) {
    const ov = new Overlay(cell, cell); ov.begin(-cell / 2, -cell / 2); ov.cel(FLASH[d][c], 0, 0);
    paint(img, { g: { w: cell, h: cell, ramp: new Uint8Array(cell * cell) }, f: snap(ov), p: { n: 0 }, cx: 0, cy: 0 }, 2 + (d / 2) * (cell * k + 2), 2 + c * (cell * k + 2), k, GR.floor, false);
  }
  return img.save(file);
}

// ------------------------------------------------------------------ checks
function fnv(h, a) { for (let i = 0; i < a.length; i++) h = Math.imul(h ^ (a[i] & 255), 0x01000193); return h >>> 0; }
/** a busy fake fight: every event type, shots, zones, enemies and fire, from a seeded script */
const TYPES = ['fire', 'dry', 'parry', 'swing_hit', 'mow', 'spark', 'pellet_hit', 'powder', 'shove', 'shove_hit', 'step', 'roll', 'player_hurt', 'clear', 'detonate', 'cloud_blast', 'ignite', 'burnout', 'shot_end', 'enemy_tell', 'enemy_lock', 'enemy_fire', 'enemy_state', 'enemy_hurt', 'enemy_stun', 'enemy_die', 'prop_hit', 'freeze', 'cloud', 'mote', 'shell', 'slow'];
function busy(ticks, fault, onTick) {
  const sim = fakeSim(), fx = createFx({ seed: 11, fault }), rng = new Rng(3, 'busy'), G = new Overlay(200, 150), F = new Overlay(200, 150);
  for (let i = 0; i < 4; i++) enemy(sim, i === 3 ? 'dummy' : 'surveyor', 60 + i * 40, 100, { state: 'aim', aimA: 0.3 });
  for (let t = 0; t < ticks; t++) {
    sim.tick++; sim.worldSteps += t % 13 === 0 ? 0 : 1; sim.events.length = 0; simStep(sim); sim.fx.trauma = (t % 40) / 60;
    const n = rng.int(0, 3);
    for (let q = 0; q < n; q++) {
      const type = TYPES[rng.int(0, TYPES.length - 1)], x = rng.range(40, 200), y = rng.range(40, 150), id = rng.int(0, 3);
      ev(sim, type, { x, y, dir: rng.range(-PI, PI), n: rng.int(0, 3), d: type === 'enemy_tell' ? sim.tick + 20 : rng.int(0, 2), r: rng.range(20, 44), id, k: ['light', 'third', 'hard', 'gold', 'grass', 'dirt', 'chain', 'swing', 'last'][rng.int(0, 8)] });
    }
    if (t % 9 === 0) shot(sim, rng.chance(0.5) ? 'gold' : 'hard', rng.range(40, 200), rng.range(40, 150), rng.range(-PI, PI), 1.7);
    if (t % 23 === 0) { const s = shot(sim, 'slug', 100, 100, rng.range(-PI, PI), 4.4, true); s.life = 40; }
    if (t % 31 === 0) fire(sim, rng.range(60, 160), rng.range(60, 120), rng.range(-PI, PI));
    if (t % 97 === 5) burnDisc(sim, rng.range(60, 180), rng.range(60, 140), 12, rng, 30, 120);
    for (const s of sim.shots) if (s.alive && s.life > 300) s.life = 300;
    for (const e of sim.enemies) if (e.alive) e.powder = (t >> 5) & 3;
    fx.consume(sim);
    G.begin(0, 0); F.begin(0, 0); const out = fx.draw({}, sim, { ground: G, fx: F }, (t % 4) / 4);
    if (onTick) onTick(t, fx, out, G, F, sim);
  }
  return fx;
}
function checkDeterminism(fault) {
  const hashes = []; for (let run = 0; run < 2; run++) {
    let h = 0x811c9dc5; busy(600, fault, (t, fx, out, G, F, sim) => {
      h = fnv(h, G.ramp); h = fnv(h, G.step); h = fnv(h, G.em); h = fnv(h, F.ramp); h = fnv(h, F.step); h = fnv(h, F.em); const P = out.particles; h = fnv(h, P.ramp.subarray(0, P.n)); h = fnv(h, new Uint8Array(P.x.buffer, 0, P.n * 4));
      h = fnv(h, [out.shake.x + 8, out.shake.y + 8, out.lights.length, Math.round(out.post.vignette * 10), Math.round(out.post.flash * 100)]);
      for (const l of out.lights) h = fnv(h, [l.x, l.y, l.r, Math.round(l.power * 1000)]);
      // drawing again from the same state gives the same pixels (draw keeps no state and draws no random numbers)
      if (t % 50 === 0) { const a = G.ramp.slice(), b = F.ramp.slice(), c = F.step.slice(); G.begin(0, 0); F.begin(0, 0); fx.draw(null, sim, { ground: G, fx: F }, (t % 4) / 4); for (let i = 0; i < a.length; i++) if (a[i] !== G.ramp[i] || b[i] !== F.ramp[i] || c[i] !== F.step[i]) throw new Error('draw is not pure at tick ' + t); }
    });
    hashes.push(h);
  }
  if (hashes[0] !== hashes[1]) throw new Error(`two runs differ: ${hashes[0].toString(16)} vs ${hashes[1].toString(16)}`);
  return 'two 600-tick runs hash ' + hashes[0].toString(16);
}
/** every array, typed array, Map and Set reachable from the fx object, with its length */
function census(root) {
  const seen = new Set(), out = []; const walk = (o, p, depth) => {
    if (!o || typeof o !== 'object' || seen.has(o) || depth > 6) return; seen.add(o);
    if (ArrayBuffer.isView(o)) { out.push(p + ':' + o.length); return; }
    if (Array.isArray(o)) { out.push(p + ':' + o.length); o.forEach((v, i) => walk(v, p + '[' + i + ']', depth + 1)); return; }
    if (o instanceof Map || o instanceof Set) { out.push(p + ':' + o.size); return; }
    for (const k of Object.keys(o)) walk(o[k], p + '.' + k, depth + 1);
  }; walk(root, 'fx', 0); return out;
}
/** arrays whose length changed; out.lights moves between 0 and CAP.lights by design (pooled records, one reused array) */
function grown(before, after) {
  const grew = [], A = new Map(before.map((s) => [s.slice(0, s.lastIndexOf(':')), s]));
  for (const s of after) { const k = s.slice(0, s.lastIndexOf(':')); if (A.get(k) !== s) grew.push((A.get(k) || k + ':new') + ' -> ' + s.slice(s.lastIndexOf(':') + 1)); }
  return grew.filter((g) => !/^fx\.out\.lights:/.test(g));
}
function checkAlloc(fault) {
  let before = null, after = null, liveMax = 0;
  busy(660, fault, (t, fx, out) => { if (t === 59) before = census(fx); if (t === 659) after = census(fx); liveMax = Math.max(liveMax, fx.bits.count(), fx.sparks.count()); });
  const bad = grown(before, after); if (bad.length) throw new Error('grew over 600 busy ticks: ' + bad.slice(0, 4).join(', '));
  return `${before.length} arrays steady over 600 busy ticks (busiest pool ${liveMax})`;
}
function checkRamps(fault) {
  const bad = [];
  for (const row of ROWS) {
    const used = new Set(); for (const fr of runRow(row, { fault })) { for (const a of [fr.g.ramp, fr.f.ramp]) for (let i = 0; i < a.length; i++) if (RID[a[i]]) used.add(RID[a[i]]); for (let i = 0; i < fr.p.n; i++) if (RID[fr.p.ramp[i]]) used.add(RID[fr.p.ramp[i]]); }
    for (const u of used) if (!row.allow.includes(u)) bad.push(`${row.name} draws ${u}`);
  }
  if (bad.length) throw new Error(bad.join('; ')); return `${ROWS.length} effect rows keep to their reserved ramps`;
}
function checkOutputs(fault) {
  busy(400, fault, (t, fx, out) => {
    if (out.lights.length > CAP.lights) throw new Error('too many lights ' + out.lights.length);
    for (const l of out.lights) { if (!LIGHT_KINDS.has(l.kind)) throw new Error('light kind the renderer does not know: ' + l.kind); for (const k of ['x', 'y', 'z', 'r', 'power']) if (!Number.isFinite(l[k])) throw new Error('light ' + k + ' not finite'); if (!(l.power > 0) || !R[l.color[0]] || !(l.color[1] >= 0 && l.color[1] <= 7)) throw new Error('bad light colour or power'); }
    if (!Number.isInteger(out.shake.x) || !Number.isInteger(out.shake.y) || Math.abs(out.shake.x) > 6 || Math.abs(out.shake.y) > 6) throw new Error('shake not whole px in range');
    for (const k of ['vignette', 'hurt', 'flash', 'danger', 'freezeTint']) if (!Number.isFinite(out.post[k])) throw new Error('post.' + k + ' not finite');
    if (out.post.vignette < 0 || out.post.vignette > 18 || out.post.flash < 0 || out.post.flash > 1) throw new Error('post out of range');
    for (const f of out.flash) if (!(f >= 0 && f <= 1)) throw new Error('flash out of range');
  });
  return 'lights, post, shake and flash keep the renderer\'s shapes over 400 busy ticks';
}/** every typed smoke, dust and scorch cel side by side, at 3x on the three grounds and at 1x: does each cel differ from the one before it? */
function smokeCels(file) {
  const sets = [['s', PUFF_S], ['m', PUFF_M], ['l', PUFF_L], ['cloud', CLOUD], ['dust', DUST], ['kick', KICK], ['scorch', SCORCH], ['fleck', FLECK]], k = 3, cell = 30, gap = 2, gs = ['floor', 'dark', 'light'];
  const cols = Math.max(...sets.map(([, c]) => c.length)), rowH = gs.length * (cell * k + gap) + cell + gap * 3, W = cols * (cell * k + gap) + gap, H = sets.length * rowH + gap;
  const img = new Img(W, H, [24, 22, 28]);
  sets.forEach(([, cs], r) => cs.forEach((c, i) => {
    const ov = new Overlay(cell, cell); ov.begin(-cell / 2, -cell / 2); ov.cel(c, 0, 0); const fr = { g: { w: cell, h: cell, ramp: new Uint8Array(cell * cell) }, f: snap(ov), p: { n: 0 }, cx: 0, cy: 0 };
    gs.forEach((g, j) => paint(img, fr, gap + i * (cell * k + gap), gap + r * rowH + j * (cell * k + gap), k, GR[g], false));
    paint(img, fr, gap + i * (cell * k + gap), gap + r * rowH + gs.length * (cell * k + gap), 1, GR.floor, false);
  }));
  return img.save(file);
}

// ------------------------------------------------------------------ round 3: rule C, Bram is never hidden by smoke
const COVER = new Set([R.smoke, R.loam, R.ash, R.soot]);
/** share of Bram's body box (x-10..x+9, y-33..y) covered by smoke-family pixels on the layer above actors */
function cover(F, p) { const x0 = Math.round(p.x) - 10, y0 = Math.round(p.y) - 33; let n = 0; for (let y = y0; y <= y0 + 33; y++) for (let x = x0; x < x0 + 20; x++) if (COVER.has(F.at(x, y))) n++; return n / 680; }
function checkCover(fault) {
  let worst = 0, at = '';
  const runs = [['script', 0], ['script, him walking', 1]];
  for (let a = 0; a < 8; a++) runs.push(['shot ' + a * 45 + ' deg', 2 + a]);
  for (const [name, kind] of runs) {
    const sim = fakeSim(), fx = createFx({ seed: 5 + kind, fault }), G = new Overlay(256, 200), F = new Overlay(256, 200); sim.player.x = 120; sim.player.y = 112;
    for (let t = 0; t < 120; t++) {
      if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); }
      if (kind < 2) heroScript(sim, t, 120, 112); else if (t % 12 === 1) { const a = (kind - 2) * PI / 4; fire(sim, 120 + dcos(a) * 6, 112 - 14 + dsin(a) * 6, a); if (t === 13) ev(sim, 'shove', { x: 120, y: 112, dir: a }); if (t === 25) ev(sim, 'detonate', { x: 120 + dcos(a) * 16, y: 112 + dsin(a) * 10, n: 1, r: 32, d: 1, id: -1 }); }
      if (kind === 1 && t > 30) { sim.player.x = 90 + ((t * 0.9) % 70); sim.player.y = 112 - ((t * 0.4) % 20); }
      fx.consume(sim); G.begin(0, 0); F.begin(0, 0); fx.draw(null, sim, { ground: G, fx: F }, 1);
      const c = cover(F, sim.player); if (c > worst) { worst = c; at = `${name} t${t}`; }
    }
  }
  if (worst > 0.02) throw new Error(`smoke covers ${Math.round(worst * 100)}% of Bram's body box on the fx layer (${at}); 2% at most`);
  return `smoke covers at most ${(worst * 100).toFixed(1)}% of Bram's body box on the fx layer (${at || 'never'}); 2% at most`;
}
// ------------------------------------------------------------------ round 4: the scorch is quiet burnt ground: small, no spikes, mid tones
function checkScorch(fault) {
  let worst = 99, at = '', px = 0, reach = 0;
  for (let seed = 1; seed <= 12; seed++) for (const [n, r] of [[1, 32], [3, 44]]) {
    const sim = fakeSim(), fx = createFx({ seed, fault });
    for (let t = 0; t < 300; t++) {
      if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; } if (t === 0) ev(sim, 'detonate', { x: 128, y: 100, n, r, d: 1, id: -1 });
      fx.consume(sim); if (t % 10) continue; const G = new Overlay(256, 200); G.begin(0, 0); fx.drawDecals(G);
      const seen = new Uint8Array(G.ramp.length); let mean = 0, all = 0;
      for (let i = 0; i < G.ramp.length; i++) {
        if (!G.ramp[i]) continue; const x = i % 256, y = (i / 256) | 0, d = Math.hypot(x - 128, (y - 100) / 0.6); if (d > reach) reach = d;
        if (d > r * 0.6) throw new Error(`a scorch pixel ${d.toFixed(0)} px out (${n}-stack seed ${seed} t${t}); the scorch reaches 0.6 r at most: no spikes, no ring`);
        if (G.step[i] < 4) throw new Error(`a scorch pixel at ash step ${G.step[i]} (${n}-stack seed ${seed} t${t}); 4 at least: burnt grass, never near-black`);
        mean += G.step[i]; all++;
        if (seen[i]) continue; const st = [i]; seen[i] = 1; let c = 0; // at every tick of its life, every piece is a cluster of three or more
        while (st.length) { const j = st.pop(); c++; const X = j % 256, Y = (j / 256) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = (Y + dy) * 256 + X + dx; if ((dx || dy) && X + dx >= 0 && X + dx < 256 && Y + dy >= 0 && Y + dy < 200 && G.ramp[k] && !seen[k]) { seen[k] = 1; st.push(k); } } }
        if (c < worst) { worst = c; at = `${n}-stack seed ${seed} t${t}`; }
      }
      if (t < 110 && all && mean / all < 4.6) throw new Error(`the scorch is too dark: mean ash step ${(mean / all).toFixed(1)} (${n}-stack seed ${seed} t${t}); 4.6 at least while whole`);
      px = Math.max(px, all);
    }
  }
  if (worst < 3) throw new Error(`a scorch cluster of ${worst} px (${at}); 3 at least, at every tick: no single-pixel scatter`);
  return `scorch reaches ${reach.toFixed(0)} px (0.6 r at most), ash steps 4+ averaging 4.6+ while whole, smallest cluster at any tick ${worst} px, largest patch ${px} px`;
}
// ------------------------------------------------------------------ round 4: a shot's smoke is one small cloud, gone in well under a second
function checkSmokeBudget(fault) {
  let peak = 0, last = 0, at = '';
  for (let a = 0; a < 8; a++) {
    const sim = fakeSim(), fx = createFx({ seed: 3 + a, fault }), G = new Overlay(256, 200), F = new Overlay(256, 200);
    for (let t = 0; t < 70; t++) {
      if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); }
      if (t === 1) ev(sim, 'fire', { x: 128, y: 100, dir: a * PI / 4, n: 3, d: 7 }); // the event alone: no zone, which is the sim's and lives on its own
      fx.consume(sim); G.begin(0, 0); F.begin(0, 0); fx.draw(null, sim, { ground: G, fx: F }, 1);
      let n = 0; for (const O of [G, F]) for (let i = 0; i < O.ramp.length; i++) if (O.ramp[i] === R.smoke) n++;
      if (n > peak) { peak = n; at = `dir ${a * 45} t${t}`; } if (n) last = Math.max(last, t);
    }
  }
  if (peak > 110) throw new Error(`one shot's smoke peaks at ${peak} px (${at}); 110 at most`);
  if (last > 40) throw new Error(`one shot's smoke is still there at tick ${last}; gone by 40 (two thirds of a second)`);
  return `one shot's smoke peaks at ${peak} px (${at}) and is gone by tick ${last}`;
}
// ------------------------------------------------------------------ round 4: the dummy's number is never under smoke
function checkNumber(fault) {
  let hits = 0, seen = 0, at = '';
  for (let k = 0; k < 6; k++) {
    const sim = fakeSim(), fx = createFx({ seed: 20 + k, fault }), G = new Overlay(256, 200), F = new Overlay(256, 200), Rg = new Overlay(256, 200), d = enemy(sim, 'dummy', 128, 120);
    for (let t = 0; t < 50; t++) {
      if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); }
      if (t === 1) ev(sim, 'prop_hit', { x: 128, y: 120, id: d, n: 12, r: 128 });
      if (t === 2 + k) ev(sim, 'fire', { x: 128 - 20, y: 92, dir: 0, n: 3, d: 7 });
      if (t === 4) ev(sim, 'detonate', { x: 128 + k * 3, y: 112, n: 2, r: 38, d: 1, id: -1 });
      fx.consume(sim); G.begin(0, 0); F.begin(0, 0); fx.draw(null, sim, { ground: G, fx: F }, 1); Rg.begin(0, 0); fx.drawBlasts(Rg, 2); // the blast's shock ring ends in smoke tones: it is the blast's, not smoke
      for (let i = 0; i < F.ramp.length; i++) { if (F.ramp[i] !== R.paper) continue; seen++; const x = i % 256, y = (i / 256) | 0;
        /* two px out: the digits sit on a plate of ink one px wider all round, and smoke must not touch the plate either */
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (F.ramp[(y + dy) * 256 + x + dx] === R.smoke && !Rg.ramp[(y + dy) * 256 + x + dx]) { hits++; at = `seed ${20 + k} t${t}`; } }
    }
  }
  if (!seen) throw new Error('the number never showed');
  if (hits) throw new Error(`smoke touches the dummy's number ${hits} times (${at}); never`);
  return `the number's ${seen} px and its plate never touch smoke`;
}

let realCover = 0;
async function checkRealSim() {
  const { createSim, NO_INPUT } = await import('../src/game/index.js'); const { greybox } = await import('../src/world/room.js');
  const sim = createSim({ seed: 3, room: greybox(), props: { dummy: true, pitcher: true } }); sim.setPitcher(true); sim.spawn('surveyor', sim.player.x + 110, sim.player.y - 20); sim.spawn('surveyor', sim.player.x - 100, sim.player.y + 30);
  const fx = createFx({ seed: 3 }), G = new Overlay(484, 274), F = new Overlay(484, 274); let types = new Set(), before = null;
  for (let t = 0; t < 900; t++) {
    const p = sim.player; const evs = sim.step({ ...NO_INPUT, mx: t % 200 < 100 ? 1 : -1, ax: p.x + 80, ay: p.y - 5, fire: t % 45 === 0, swing: t % 17 === 0, roll: t % 120 === 60, shove: t % 300 === 150 });
    for (const e of evs) types.add(e.type); fx.consume(sim); G.begin(p.x - 240, p.y - 135); F.begin(p.x - 240, p.y - 135); fx.draw({}, sim, { ground: G, fx: F }, 0.5);
    if (t === 99) before = census(fx); realCover = Math.max(realCover, cover(F, p));
  }
  const bad = grown(before, census(fx)); if (bad.length) throw new Error('the real sim run grew: ' + bad.slice(0, 4).join(', '));
  if (realCover > 0.02) throw new Error(`in the real sim smoke covered ${Math.round(realCover * 100)}% of Bram's body box`);
  return `900 ticks of the real sim (${types.size} event types) consumed and drawn; smoke covers at most ${(realCover * 100).toFixed(1)}% of Bram's body box`;
}


// ------------------------------------------------------------------ round 2: the detonation and the grass fire, measured part by part
const FLAME = R.flame;
/** one blast, alone; cb(t, fx) after each consume */
function blastRun(stk, r, depth, fault, cb, seed = 7 + stk * 3 + depth) {
  const sim = fakeSim(), fx = createFx({ seed, fault });
  for (let t = 0; t < 16; t++) {
    if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); }
    if (t === 0) ev(sim, 'detonate', { x: 120, y: 100, n: stk, r, d: depth, id: -1 });
    fx.consume(sim); cb(t, fx);
  }
}
/** pixels of one draw part on a fresh layer centred on the blast */
function blastPart(fx, part) { const O = new Overlay(200, 200); O.begin(20, 0); fx.drawBlasts(O, part); return O; }
function flamePts(O, step0 = 0, step1 = 7) { const p = []; for (let i = 0; i < O.ramp.length; i++) if (O.ramp[i] === FLAME && O.step[i] >= step0 && O.step[i] <= step1) p.push([i % O.w, (i / O.w) | 0]); return p; }
/** smallest enclosing circle of pixel centres (Welzl, iterative, on the convex hull) */
function mec(pts) {
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  const H = lo.slice(0, -1).concat(up.slice(0, -1)); if (H.length === 0) return 0;
  const inC = (c, p) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 <= c[2] * c[2] + 1e-7;
  const c2 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]) / 2];
  const c3 = (a, b, c) => { const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); if (Math.abs(d) < 1e-9) { const q = [c2(a, b), c2(a, c), c2(b, c)]; return q.sort((x, y) => y[2] - x[2])[0]; } const A = a[0] ** 2 + a[1] ** 2, B = b[0] ** 2 + b[1] ** 2, C = c[0] ** 2 + c[1] ** 2, ux = (A * (b[1] - c[1]) + B * (c[1] - a[1]) + C * (a[1] - b[1])) / d, uy = (A * (c[0] - b[0]) + B * (a[0] - c[0]) + C * (b[0] - a[0])) / d; return [ux, uy, Math.hypot(a[0] - ux, a[1] - uy)]; };
  let c = [H[0][0], H[0][1], 0];
  for (let i = 1; i < H.length; i++) if (!inC(c, H[i])) { c = [H[i][0], H[i][1], 0]; for (let j = 0; j < i; j++) if (!inC(c, H[j])) { c = c2(H[i], H[j]); for (let k = 0; k < j; k++) if (!inC(c, H[k])) c = c3(H[i], H[j], H[k]); } }
  return c[2] + 0.5;
}
const BLASTS = [[1, 32, 1], [3, 44, 1]], SEEDS = 40; // 40 seeds per stack: a blast is seeded, so one seed proves little
function checkRound(fault) {
  let worst = 0, at = '';
  for (let seed = 1; seed <= SEEDS; seed++) for (const [stk, r, d] of BLASTS) blastRun(stk, r, d, fault, (t, fx) => {
    if (t > 8) return; const p = flamePts(blastPart(fx, 1)); if (p.length < 4) return; const R = mec(p), q = p.length / (Math.PI * R * R);
    if (q > worst) { worst = q; at = `${stk}-stack seed ${seed} t${t}`; }
  }, seed);
  if (worst >= 0.62) throw new Error(`the body fills ${worst.toFixed(2)} of its enclosing circle (${at}); must be under 0.62`);
  return `worst fill of the enclosing circle ${worst.toFixed(2)} (${at}), under 0.62`;
}
function checkFlat(fault) {
  let worst = 9, at = '';
  for (let seed = 1; seed <= SEEDS; seed++) for (const [stk, r, d] of BLASTS) blastRun(stk, r, d, fault, (t, fx) => {
    if (t < 2 || t > 4) return; const O = blastPart(fx, 1), n = new Array(8).fill(0); let all = 0; for (let i = 0; i < O.ramp.length; i++) if (O.ramp[i] === FLAME) { n[O.step[i]]++; all++; }
    const big = n.filter((c) => c >= all * 0.12).length; if (big < worst || (big === worst && !at)) { worst = big; at = `${stk}-stack seed ${seed} t${t}: ` + n.map((c) => Math.round(100 * c / all)).join('/'); }
  }, seed);
  if (worst < 3) throw new Error(`only ${worst} flame steps cover 12% of the fireball (${at})`);
  return `at least ${worst} flame steps each cover 12% of the fireball on ticks 2-4 (worst ${at}%)`;
}
function checkRing(fault) {
  let worst = -1, at = '';
  for (let seed = 1; seed <= 10; seed++) for (const [stk, r, d] of BLASTS.concat([[1, 32, 5]])) blastRun(stk, r, d, fault, (t, fx) => {
    const O = blastPart(fx, 2), cx = 120 - 20, cy = 100; let rmax = 0; const ring = new Set();
    for (let i = 0; i < O.ramp.length; i++) if (O.ramp[i]) { const x = i % O.w, y = (i / O.w) | 0; ring.add(i); rmax = Math.max(rmax, Math.hypot(x - cx, y - cy)); }
    if (!ring.size) return; const ri = rmax - 2.5; if (ri < 1) return; let inside = 0, hit = 0;
    for (let y = Math.floor(cy - ri); y <= cy + ri; y++) for (let x = Math.floor(cx - ri); x <= cx + ri; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= ri * ri) { inside++; if (ring.has(y * O.w + x)) hit++; }
    const q = hit / inside; if (q > worst) { worst = q; at = `${stk}-stack depth ${d} seed ${seed} t${t}`; }
  }, seed);
  if (worst > 0.2) throw new Error(`the ring's inside is ${Math.round(worst * 100)}% ring pixels (${at})`);
  return `the ring's inside is at most ${Math.round(worst * 100)}% ring pixels (${at}); 80% empty or more`;
}
/** a burning patch: rects of grass, every cell lit at once (burn 40..150, so some burn out and leave tails); cb(t, fx, sim) */
// each patch burns three ways: every cell lit at once, and a front spreading from one corner, under fx seeds whose wind leans left (9), not at all (14) and right (11)
const RUNS = [['all at once', 21, false], ['front, wind left', 9, true], ['front, no wind', 14, true], ['front, wind right', 11, true]];
function patchRun(rects, fault, cb) {
  for (const [how, seed, spread] of RUNS) {
    const sim = fakeSim(), fx = createFx({ seed, fault }); field(sim, rects, 4, spread ? 90 : 40, 150); const cells = [];
    if (spread) cells.push(rects[0][1] * 64 + rects[0][0]); else for (const [x0, y0, w, h] of rects) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) cells.push(y * 64 + x);
    for (let t = 0; t < (spread ? 300 : 150); t++) {
      if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); }
      if (t === 0) lightCells(sim, cells);
      fx.consume(sim); if (t % 3 === 0) cb(t + ' (' + how + ')', fx, sim);
    }
  }
}
const PATCHES = [['12x8', [[20, 16, 12, 8]]], ['L', [[16, 12, 6, 14], [22, 20, 12, 6]]]];
function fireLayers(fx, sim, tongues = true, ground = true) { const G = new Overlay(256, 192), F = new Overlay(256, 192); G.begin(0, 0); F.begin(0, 0); if (ground) fx.drawFireGround(G, sim); if (tongues) fx.drawFireTongues(F, sim); return [G, F]; }
function checkFireEdge(fault) {
  let worst = 0, at = '';
  for (const [name, rects] of PATCHES) patchRun(rects, fault, (t, fx, sim) => {
    const [G, F] = fireLayers(fx, sim), W = 256, H = 192, m = new Uint8Array(W * H); for (let i = 0; i < m.length; i++) m[i] = (G.ramp[i] === FLAME || F.ramp[i] === FLAME) ? 1 : 0;
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];
    for (const [dx, dy, nx, ny] of [[1, 0, 0, -1], [1, 0, 0, 1], [0, 1, -1, 0], [0, 1, 1, 0]]) { // runs along x with open air above / below; along y with air left / right
      const L = dx ? H : W, M = dx ? W : H;
      for (let a = 0; a < L; a++) { let run = 0; for (let b = 0; b <= M; b++) { const x = dx ? b : a, y = dx ? a : b; if (b < M && on(x, y) && !on(x + nx, y + ny)) { run++; if (run > worst) { worst = run; at = `${name} t${t} at ${x},${y}`; if (process.env.FXDBG) { let o = ''; for (let yy = y - 8; yy <= y + 3; yy++) { for (let xx = x - 14; xx <= x + 4; xx++) { const i = yy * W + xx; o += F.ramp[i] === FLAME ? F.step[i] : G.ramp[i] === FLAME ? 'g' : G.ramp[i] ? ',' : '.'; } o += '\n'; } console.log(o + ` dir ${dx},${dy},${nx},${ny} run ${run}`); } } } else run = 0; } }
    }
  });
  if (worst > 6) throw new Error(`a straight run of ${worst} px on the fire's edge (${at}); 6 at most`);
  return `longest straight edge run ${worst} px (${at}); 6 at most`;
}
function checkFireTone(fault) {
  let worst = -1, at = '';
  for (const [name, rects] of PATCHES) patchRun(rects, fault, (t, fx, sim) => {
    const [G, F] = fireLayers(fx, sim); let all = 0, dark = 0; for (const O of [G, F]) for (let i = 0; i < O.ramp.length; i++) if (O.ramp[i] === FLAME) { all++; if (O.step[i] <= 1) dark++; }
    if (all > 20 && dark / all > worst) { worst = dark / all; at = `${name} t${t}`; }
  });
  if (worst > 0.15) throw new Error(`dark red is ${Math.round(worst * 100)}% of the fire's pixels (${at}); 15% at most`);
  return `dark red at most ${Math.round(worst * 100)}% of the fire's pixels (${at}); 15% at most`;
}
function checkFireHeight(fault) {
  let worst = 0, at = '';
  for (const [name, rects] of PATCHES) patchRun(rects, fault, (t, fx, sim) => {
    const [, F] = fireLayers(fx, sim, true, false), g = sim.grid, feet = []; // feet: burning cells and live burnout tails
    for (let i = 0; i < g.state.length; i++) if (g.state[i] >= 16) feet.push([(i % g.cw) * 4 + 2, ((i / g.cw) | 0) * 4 + 3]);
    const T = fx.tails; for (let j = 0; j < T.n; j++) if (T.life[j] > 0) feet.push([T.x[j], T.y[j]]);
    for (let i = 0; i < F.ramp.length; i++) {
      if (F.ramp[i] !== FLAME) continue; const x = i % F.w, y = (i / F.w) | 0; let best = 1e9;
      for (const [fx0, fy] of feet) if (Math.abs(fx0 - x) <= 6 && fy - y >= -1 && fy - y < best) best = fy - y;
      if (best > worst) { worst = best; at = `${name} t${t} at ${x},${y}`; }
    }
  });
  if (worst > 14) throw new Error(`a tongue pixel ${worst === 1e9 ? 'with no burning cell under it' : worst + ' px above its foot'} (${at}); 14 at most`);
  return `highest tongue pixel ${worst} px above its cell's foot (${at}); 14 at most`;
}
/** fx-language rule 9: a fire is a line with open ground behind it. The tongues cover at most a sixth of the burning ground on every tick that 80 cells or more burn, however the fire was lit */
function checkFireOpen(fault) {
  let worst = 0, at = '';
  for (const [name, rects] of PATCHES) patchRun(rects, fault, (t, fx, sim) => {
    const [, F] = fireLayers(fx, sim, true, false), g = sim.grid; let cells = 0, px = 0;
    for (let i = 0; i < g.state.length; i++) if (g.state[i] >= 16) cells++;
    if (cells < 80) return; /* a young or dying fire is all edge and tails: the bar is for ground a body can stand in */
    for (let i = 0; i < F.ramp.length; i++) if (F.ramp[i] === FLAME) px++;
    const share = px / (cells * 16); if (share > worst) { worst = share; at = `${name} t${t}, ${cells} cells`; }
  });
  if (worst > 1 / 6) throw new Error(`tongues cover ${Math.round(worst * 100)}% of the burning ground (${at}); 17% at most`);
  return `tongues cover at most ${Math.round(worst * 100)}% of the burning ground (${at}); 17% at most`;
}
/** fx-language rule 8: nothing of the fire is drawn over a body. A crewman stands in a patch lit all at once: no flame pixel of the layer above the actors falls in his box */
function checkFireBodies(fault) {
  let worst = 0, at = '', seen = 0;
  for (const seed of [21, 9, 14]) {
    const sim = fakeSim(), fx = createFx({ seed, fault }); field(sim, [[20, 16, 12, 8]], 4, 40, 150); const cells = [];
    for (let y = 16; y < 24; y++) for (let x = 20; x < 32; x++) cells.push(y * 64 + x);
    const e = sim.enemies[enemy(sim, 'bulwark', 104, 88, { r: 9 })]; sim.player.x = 92; sim.player.y = 82;
    for (let t = 0; t < 90; t++) {
      if (t > 0) { sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); }
      if (t === 0) lightCells(sim, cells);
      fx.consume(sim); if (t % 3) continue;
      const G = new Overlay(256, 192), F = new Overlay(256, 192); G.begin(0, 0); F.begin(0, 0); fx.drawFireTongues(F, sim, G); let n = 0, under = 0;
      for (const [bx, by, w, h] of [[e.x, e.y, 14, 34], [sim.player.x, sim.player.y, 9, 32]]) for (let y = Math.round(by - h); y <= by - 2; y++) for (let x = Math.round(bx - w); x <= bx + w; x++) { if (F.ramp[y * 256 + x] === FLAME) n++; if (G.ramp[y * 256 + x] === FLAME) under++; }
      seen += under; if (n > worst) { worst = n; at = `seed ${seed} t${t}`; }
    }
  }
  if (worst > 0) throw new Error(`${worst} flame pixels drawn over a body (${at}); none allowed`);
  if (fault !== 'firecover' && !seen) throw new Error('no tongue ever stood under the bodies: the check saw nothing');
  return `no flame pixel over a body; ${seen} lay under them`;
}

// ------------------------------------------------------------------ r5-ranks: the animal ranks' attacks and warnings (src/fx/ranks.js). One block.
import fs from 'node:fs';
import { IGNORED as RANKS_IGNORED } from '../src/fx/ranks.js';
import * as RANKS_CELS from '../src/fx/cels-ranks.js';
/** set an enemy's state and its anim (clip, tick) as the sim would */
function pose(s, i, state, clip, t, o = {}) { const e = s.enemies[i]; e.state = state; e.anim.clip = clip; e.anim.t = t; Object.assign(e, o); return e; }
const plantAt = (t) => t <= 40 ? t % 2 === 0 || t >= 26 : t % 10 === 0;
ROWS.push(
  { name: 'ranks-slam', allow: ['danger', 'glim'], ticks: 120, at: plantAt, w: 128, h: 96, grounds: ['floor', 'dark', 'light'], per: 10,
    setup(s) { s.b = enemy(s, 'bulwark', 104, 96, { r: 9, face: 0.35, facing: 2, gen: 1 }); },
    tick(s, t) {
      if (t === 1) { pose(s, s.b, 'plant', 'plant', 1); ev(s, 'enemy_warn', { x: 104, y: 96, dir: 0.35, n: 27, d: s.tick + 30, id: s.b, k: 'plant' }); }
      else if (t > 1 && t <= 27) pose(s, s.b, 'plant', 'plant', t);
      else if (t > 27 && t <= 41) pose(s, s.b, 'slam', 'slam', t - 27);
      else if (t > 41) pose(s, s.b, 'rest', 'rest', t - 41);
      if (t === 30) ev(s, 'slam', { x: 104 + dcos(0.35) * 9, y: 96 + dsin(0.35) * 9, dir: 0.35, n: 0, d: 50 * DEG, r: 43, id: s.b });
    }, cam: () => [124, 100] },
  { name: 'ranks-shield', allow: ['glim'], ticks: 24, every: 1, w: 80, h: 64, grounds: ['floor', 'dark'],
    setup(s) { s.b = enemy(s, 'bulwark', 120, 104, { r: 9, face: PI, facing: 6 }); s.player.x = 70; s.player.y = 104; },
    tick(s, t) {
      if (t === 1) for (let k = 0; k < 5; k++) { const y = 86 + k * 2; ev(s, 'shield', { x: 112, y, dir: 0.05 * (k - 2), id: s.b, k: 'pellet' }); ev(s, 'shot_end', { x: 112, y, n: 6, k: 'pellet' }); }
      if (t === 12) ev(s, 'shield', { x: 113, y: 90, dir: 0, id: s.b, k: 'swing' });
    }, cam: () => [110, 92] },
  { name: 'ranks-rat', allow: ['danger', 'flame', 'glim'], // glim: the tank's blast is a blast, and a blast's first two ticks are a white core (r5-boom; 'blast white first' holds it to those ticks)
  ticks: 90, at: (t) => t <= 36 ? t % 3 === 0 || t >= 32 : t % 6 === 0, w: 128, h: 96, grounds: ['floor', 'dark', 'light'], per: 10,
    setup(s) { s.r = enemy(s, 'intern', 120, 100, { r: 6, facing: 2, gen: 1 }); const g = s.grid; g.oiled = 0; for (let k = 0; k < 9; k++) { const cx = 14 + k * 1.5 | 0, cy = 26 + (k & 1); g.state[cy * g.cw + cx] = 4; g.oiled++; } },
    tick(s, t) {
      if (t === 1) { pose(s, s.r, 'whistle', 'whistle', 1); ev(s, 'enemy_warn', { x: 120, y: 100, dir: 0, n: 33, d: s.tick + 33, id: s.r, k: 'whistle' }); }
      else if (t > 1 && t < 34) pose(s, s.r, 'whistle', 'whistle', t);
      if (t === 34) { pose(s, s.r, 'die', 'die', 1); ev(s, 'tank_blast', { x: 120, y: 100, n: 0, d: 1, r: 46, id: s.r }); ev(s, 'enemy_die', { x: 120, y: 100, id: s.r, k: 'intern' }); }
      if (t === 60) s.enemies[s.r].alive = false;
    }, cam: () => [118, 90] },
  { name: 'ranks-hound', allow: ['danger', 'gold', 'glim'], ticks: 50, every: 1, from: 0, w: 96, h: 72, grounds: ['floor', 'dark'], per: 10,
    setup(s) { s.h = enemy(s, 'bailiff', 110, 110, { r: 7, facing: 2, face: 0, gen: 1 }); },
    tick(s, t) {
      if (t === 1) { pose(s, s.h, 'whistle', 'whistle', 1); ev(s, 'enemy_warn', { x: 110, y: 110, dir: 0, n: 18, d: s.tick + 19, id: s.h, k: 'whistle' }); }
      else if (t > 1 && t <= 18) pose(s, s.h, 'whistle', 'whistle', t);
      else if (t > 18) pose(s, s.h, 'fire', 'fire', t - 18);
      const j = [19, 33, 47].indexOf(t); if (j >= 0) { ev(s, 'enemy_fire', { x: 118, y: 96, dir: 0, n: 1, d: j + 1, id: s.h, k: ['muzzleL', 'muzzleR', 'both'][j] }); shot(s, j === 1 ? 'gold' : 'hard', 118, 96, 0, 2.2); }
    }, cam: () => [124, 92] },
  { name: 'ranks-vault', allow: [], ticks: 30, every: 1, w: 96, h: 48, grounds: ['floor'], per: 10,
    tick(s, t) { if (t === 1) ev(s, 'vault', { x: 90, y: 104, dir: 0, n: 128, d: 104, r: 38, id: -1 }); }, cam: () => [110, 96] },
  { name: 'ranks-oilfire', allow: ['flame'], ticks: 60, every: 6, w: 96, h: 64, grounds: ['floor', 'dark'],
    setup(s) { const g = s.grid; g.hot = new Uint8Array(g.cw * g.ch); for (let k = 0; k < 6; k++) { const i = 26 * g.cw + 20 + k; g.state[i] = 16 + 60; g.burnT[i] = 120; g.hot[i] = 1; g.burning++; } for (let k = 0; k < 6; k++) { const i = 22 * g.cw + 20 + k; g.mat[i] = 1; g.state[i] = 16 + 60; g.burnT[i] = 120; g.burning++; } }, cam: () => [94, 96] },
);
/** every event type the sim emits (emit(sim, '<type>') in src/game/*.js) is a case in the fx switch or listed in ranks.js IGNORED with a reason */
function checkCoverage(fault) {
  const here = path.dirname(new URL(import.meta.url).pathname), game = path.join(here, '../src/game'), emitted = new Set();
  for (const f of fs.readdirSync(game)) if (f.endsWith('.js')) for (const m of fs.readFileSync(path.join(game, f), 'utf8').matchAll(/emit\(sim, '([a-z_]+)'/g)) emitted.add(m[1]);
  let src = fs.readFileSync(path.join(here, '../src/fx/index.js'), 'utf8'); if (fault === 'uncovered') src = src.replace("case 'slam':", "case 'slam_':");
  const cases = new Set([...src.matchAll(/case '([a-z_]+)'/g)].map((m) => m[1])), ign = RANKS_IGNORED;
  const missing = [...emitted].filter((t) => !cases.has(t) && !(t in ign)), stale = Object.keys(ign).filter((t) => cases.has(t) || !emitted.has(t)), bare = Object.keys(ign).filter((t) => !(typeof ign[t] === 'string' && ign[t].length > 12));
  if (missing.length) throw new Error(`event types with no effect and no reason: ${missing.join(', ')}`);
  if (stale.length) throw new Error(`IGNORED lists types that are drawn or never emitted: ${stale.join(', ')}`);
  if (bare.length) throw new Error(`IGNORED entries without a reason: ${bare.join(', ')}`);
  if (emitted.size < 40) throw new Error(`only ${emitted.size} emitted types found: the scan is broken`);
  return `${emitted.size} emitted types: ${[...emitted].filter((t) => cases.has(t)).length} drawn, ${Object.keys(ign).length} ignored with a reason`;
}
/** every typed cel of the ranks has no piece under 3 px, in any cel or crack stage (an effect ends in pieces, never stray pixels) */
function checkRankPieces(fault) {
  const all = []; for (const [k, v] of Object.entries(RANKS_CELS)) if (Array.isArray(v)) v.flat(2).forEach((c, i) => { if (c && c.n !== undefined) all.push([`${k}[${i}]`, c]); });
  if (fault === 'speck') all.push(['planted', RANKS_CELS.CLOD[0] && { ...RANKS_CELS.CLOD[0], n: 1 }]);
  let worst = 99, at = '';
  for (const [name, c] of all) {
    const stages = c.stage ? c.stages : 1;
    for (let st = 0; st < stages; st++) { const keep = c.stage ? Array.from(c.stage, (v) => v >= st) : null; if (keep && !keep.some(Boolean)) continue; const p = RANKS_CELS.pieces(c, keep); if (p.length && p[0] < worst) { worst = p[0]; at = `${name} stage ${st}`; } }
  }
  if (worst < 3) throw new Error(`a ${worst} px piece in ${at}; 3 px at least`);
  return `${all.length} typed cels (and every crack stage): smallest piece ${worst} px (${at})`;
}
/** fx-language rules 1 and 6: the slam's landing tells its reach with strokes on its far edge and is not a filled shape. Its pale pixels cover at most a fifth of the sector it struck, and the outermost of them lie within 2 px of the real reach, for eight facings */
function checkSlamOpen(fault) {
  let worst = 0, off = 0, at = '';
  for (let d = 0; d < 8; d++) {
    const sim = fakeSim(), fx = createFx({ seed: 5 + d, fault }), face = d * PI / 4 + 0.2, b = enemy(sim, 'bulwark', 110, 96, { r: 9, face, facing: d, gen: 1 }), half = 50 * DEG / 2, reach = 43 + 4;
    for (let t = 0; t < 8; t++) {
      sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); pose(sim, b, 'slam', 'slam', t + 1);
      if (t === 1) ev(sim, 'slam', { x: 110 + dcos(face) * 9, y: 96 + dsin(face) * 9, dir: face, n: 0, d: half, r: 43, id: b });
      fx.consume(sim); if (t < 1 || t > 2) continue;
      const G = new Overlay(220, 190), F = new Overlay(220, 190); G.begin(0, 0); F.begin(0, 0); fx.ranks.drawWarn(G, sim); let n = 0, far = 0;
      for (let i = 0; i < G.ramp.length; i++) if (G.ramp[i] === R.paper) { n++; far = Math.max(far, Math.hypot((i % 220) - 110, ((i / 220) | 0) - 96)); }
      if (!n) throw new Error(`no pale landing drawn on tick ${t - 1} of a slam facing ${d}`);
      const share = n / (half * reach * reach); if (share > worst) { worst = share; at = `facing ${d} tick ${t - 1}`; } off = Math.max(off, Math.abs(far - reach));
    }
  }
  if (worst > 0.2) throw new Error(`the slam's landing fills ${Math.round(worst * 100)}% of its sector (${at}); a fifth at most`);
  if (off > 2) throw new Error(`the landing's far edge is ${off.toFixed(1)} px from the real reach; 2 at most`);
  return `the landing covers at most ${Math.round(worst * 100)}% of its sector (${at}); its far edge within ${off.toFixed(1)} px of the reach`;
}
/** the slam's pale strokes lie in a dark bed: at most a quarter of the pale pixels touch bare ground (their pointed ends), so the blow's reach reads on pale ground as on turf */
function checkSlamRim(fault) {
  let worst = 0, at = '', pale = 0;
  for (let d = 0; d < 8; d++) {
    const sim = fakeSim(), fx = createFx({ seed: 5 + d, fault }), face = d * PI / 4 + 0.2, b = enemy(sim, 'bulwark', 110, 96, { r: 9, face, facing: d, gen: 1 }), half = 50 * DEG / 2;
    for (let t = 0; t < 4; t++) {
      sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); pose(sim, b, 'slam', 'slam', t + 1);
      if (t === 1) ev(sim, 'slam', { x: 110 + dcos(face) * 9, y: 96 + dsin(face) * 9, dir: face, n: 0, d: half, r: 43, id: b });
      fx.consume(sim); if (t < 1 || t > 2) continue;
      const G = new Overlay(220, 190); G.begin(0, 0); fx.ranks.drawWarn(G, sim); let n = 0, bare = 0;
      for (let y = 1; y < 189; y++) for (let x = 1; x < 219; x++) {
        const i = y * 220 + x; if (G.ramp[i] !== R.paper) continue; n++;
        if (!G.ramp[i - 1] || !G.ramp[i + 1] || !G.ramp[i - 220] || !G.ramp[i + 220]) bare++;
      }
      if (!n) throw new Error(`no pale landing drawn on tick ${t - 1} of a slam facing ${d}`);
      pale += n; if (bare / n > worst) { worst = bare / n; at = `facing ${d} tick ${t - 1}`; }
    }
  }
  if (worst > 0.25) throw new Error(`${Math.round(worst * 100)}% of the slam's pale pixels touch bare ground (${at}); a quarter at most: the strokes need their dark bed`);
  return `at most ${Math.round(worst * 100)}% of the slam's pale pixels touch bare ground (${at}; ${pale} pale pixels over 8 facings, 2 ticks)`;
}
/** who stands in a blast's white mass is named for the cut-out (fx.out.ink, inkBram): a body in it for the mass's first five ticks, one outside it never, Bram for the two ticks of the core */
function checkCutOut(fault) {
  const sim = fakeSim(), fx = createFx({ seed: 3, fault }), a = enemy(sim, 'bulwark', 110, 100), b = enemy(sim, 'bailiff', 200, 100); sim.player.x = 104; sim.player.y = 106;
  let inA = 0, inB = 0, bram = 0, late = 0;
  for (let t = 0; t < 14; t++) {
    sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim);
    if (t === 0) ev(sim, 'detonate', { x: 110, y: 100, n: 2, d: 1, r: 40, id: a });
    fx.consume(sim); const O = fx.out;
    if (t <= 4) inA += O.ink[a]; else late += O.ink[a];
    if (t <= 1) bram += O.inkBram; else late += O.inkBram;
    inB += O.ink[b];
  }
  if (inA !== 5) throw new Error(`a body in the blast's mass is named for the cut-out on ${inA} of its first five ticks`);
  if (bram !== 2) throw new Error(`Bram in the blast's core is named for the cut-out on ${bram} of its two ticks`);
  if (inB) throw new Error(`a body 90 px from the blast is named for the cut-out on ${inB} ticks`);
  if (late) throw new Error(`the cut-out outlasts the white of the mass by ${late} ticks`);
  return 'a body in the mass is cut out for its five white ticks, Bram for the two of the core, a body 90 px off never';
}
/** a busy fight of the ranks only: deterministic, no growth, hero never covered, nothing left by tick 700 but the floor's marks */
function ranksBusy(fault, onTick) {
  const sim = fakeSim(), fx = createFx({ seed: 13, fault }), rng = new Rng(4, 'ranks'), G = new Overlay(220, 170), F = new Overlay(220, 170);
  sim.player.x = 110; sim.player.y = 100;
  const b = enemy(sim, 'bulwark', 100, 90, { r: 9, gen: 1 }), r = enemy(sim, 'intern', 130, 110, { r: 6, gen: 1 }), h = enemy(sim, 'bailiff', 80, 120, { gen: 1 });
  for (let t = 0; t < 700; t++) {
    sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim);
    const ph = t % 60, face = rng.range(-PI, PI);
    if (ph === 0) { sim.enemies[b].alive = true; pose(sim, b, 'plant', 'plant', 1, { face, facing: rng.int(0, 7) }); ev(sim, 'enemy_warn', { x: 100, y: 90, dir: face, n: 27, d: sim.tick + 30, id: b, k: 'plant' }); }
    if (ph > 0 && ph < 28) pose(sim, b, 'plant', 'plant', ph + 1); if (ph >= 28 && ph < 42) pose(sim, b, 'slam', 'slam', ph - 27);
    if (ph === 30) { const e = sim.enemies[b]; ev(sim, 'slam', { x: 100 + dcos(e.face) * 9, y: 90 + dsin(e.face) * 9, dir: e.face, d: 50 * DEG, r: 43, id: b }); }
    if (ph === 5) { pose(sim, r, 'whistle', 'whistle', 1, { alive: true, facing: rng.int(0, 7) }); ev(sim, 'enemy_warn', { x: 130, y: 110, n: 33, d: sim.tick + 33, id: r, k: 'whistle' }); }
    if (ph > 5 && ph < 38) pose(sim, r, 'whistle', 'whistle', ph - 4); if (ph === 38) { pose(sim, r, 'die', 'die', 1); ev(sim, 'tank_blast', { x: 130, y: 110, r: 46, d: 1, id: r }); }
    if (ph === 10) { pose(sim, h, 'whistle', 'whistle', 1, { facing: rng.int(0, 7) }); ev(sim, 'enemy_warn', { x: 80, y: 120, n: 18, d: sim.tick + 19, id: h, k: 'whistle' }); }
    if (ph > 10 && ph < 28) pose(sim, h, 'whistle', 'whistle', ph - 9); if (ph >= 28 && ph < 50) pose(sim, h, 'fire', 'fire', ph - 27);
    if (ph === 28 || ph === 42) ev(sim, 'enemy_fire', { x: 88, y: 110, dir: 0, n: 1, d: ph === 28 ? 1 : 2, id: h, k: ph === 28 ? 'muzzleL' : 'both' });
    if (ph === 15 || ph === 16) for (let k = 0; k < 6; k++) { const y = 80 + k; ev(sim, 'shield', { x: 106, y, dir: rng.range(-PI, PI), id: b, k: k ? 'pellet' : 'swing' }); ev(sim, 'shot_end', { x: 106, y, n: 6, k: 'pellet' }); }
    if (ph === 20) ev(sim, 'vault', { x: 80, y: 120, dir: face, n: 80 + dcos(face) * 40, d: 120 + dsin(face) * 40, r: 40, id: h });
    if (t % 7 === 0) { const g = sim.grid, i = rng.int(0, g.cw * g.ch - 1); if (g.state[i] === 0) g.state[i] = 4; }
    if (t % 11 === 0) shot(sim, 'hard', rng.range(60, 160), rng.range(60, 140), rng.range(-PI, PI), 1.7).life = 120;
    fx.consume(sim); G.begin(0, 0); F.begin(0, 0); const out = fx.draw(null, sim, { ground: G, fx: F }, 1); onTick(t, fx, out, G, F, sim);
  }
}
function checkRanksDeterminism(fault) {
  const hs = [0, 1].map(() => { let hh = 0x811c9dc5; ranksBusy(fault, (t, fx, out, G, F) => { hh = fnv(hh, G.ramp); hh = fnv(hh, F.ramp); hh = fnv(hh, F.step); }); return hh; });
  if (hs[0] !== hs[1]) throw new Error(`two ranks runs differ: ${hs[0].toString(16)} vs ${hs[1].toString(16)}`);
  return `two 700-tick ranks runs hash ${hs[0].toString(16)}`;
}
function checkRanksAlloc(fault) {
  let before, after; ranksBusy(fault, (t, fx) => { if (t === 99) before = census(fx); if (t === 699) after = census(fx); });
  const bad = grown(before, after); if (bad.length) throw new Error('grew over the ranks run: ' + bad.slice(0, 4).join(', '));
  return 'the ranks pools are steady over 600 ticks';
}
/** Bram stands in the middle of every ranks effect: smoke, dust and clods never cover his body box on the fx layer, and a hostile shot drawn
 *  over a ranks effect is never overdrawn (hostile shots draw last) */
function checkRanksCover(fault) {
  let worst = 0, at = '', lost = 0;
  ranksBusy(fault, (t, fx, out, G, F, sim) => {
    const c = cover(F, sim.player); if (c > worst) { worst = c; at = `t${t}`; }
    for (const s of sim.shots) { const x = Math.round(s.x), y = Math.round(s.y); if (s.alive && !s.friendly && x > 6 && y > 6 && x < F.w - 6 && y < F.h - 6 && F.at(x, y) !== R.danger) lost++; }
  });
  if (worst > 0.02) throw new Error(`ranks effects cover ${Math.round(worst * 100)}% of Bram's body box (${at}); 2% at most`);
  if (lost) throw new Error(`a hostile shot's heart was overdrawn ${lost} times`);
  return `ranks effects cover at most ${(worst * 100).toFixed(1)}% of Bram's body box (${at || 'never'}); hostile shots never overdrawn`;
}
const RANKS_TESTS = [['event coverage', checkCoverage, 'uncovered'], ['ranks pieces', checkRankPieces, 'speck'], ['ranks determinism', checkRanksDeterminism, 'random'], ['ranks no growth', checkRanksAlloc, 'grow'], ['ranks hero cover', checkRanksCover, 'cover'], ['slam is open', checkSlamOpen, 'wedge'], ['slam strokes in a bed', checkSlamRim, 'norim'], ['blast cut-out', checkCutOut, 'noink']];
// ------------------------------------------------------------------ r5-ranks end
// ------------------------------------------------------------------ r5-gun: the blunderbuss (round 5, src/fx/gun.js, cels-gun.js). One block; every check has a planted fault
const GUN = (() => { // r5-gun
  const step = (sim, fx, G, F, f) => { sim.tick++; sim.worldSteps++; sim.events.length = 0; simStep(sim); if (f) f(); fx.consume(sim); G.begin(0, 0); F.begin(0, 0); fx.draw(null, sim, { ground: G, fx: F }, 1); };
  /** tick 0 of a shot: 90 px or more of near-white (glim 7, flame 7) in each of 16 directions; nothing of the flash left by tick 6 */
  function flash(fault) {
    let low = 1e9, lowAt = '', late = 0, lateAt = '';
    for (let a = 0; a < 16; a++) {
      const sim = fakeSim(), fx = createFx({ seed: 40 + a, fault }), G = new Overlay(256, 200), F = new Overlay(256, 200);
      for (let t = 0; t < 8; t++) {
        step(sim, fx, G, F, t === 0 ? () => ev(sim, 'fire', { x: 128, y: 100, dir: a * PI / 8, n: 3, d: 7 }) : null);
        let w = 0, hot = 0; for (let i = 0; i < F.ramp.length; i++) { const r = F.ramp[i]; if ((r === R.glim || r === R.flame) && F.step[i] === 7) w++; if (r === R.flame) hot++; }
        if (t === 0 && w < low) { low = w; lowAt = `dir ${a * 22.5}`; }
        if (t >= 6 && hot) { late = Math.max(late, t); lateAt = `dir ${a * 22.5} t${t}`; }
      }
    }
    if (low < 90) throw new Error(`the flash's first tick has only ${low} px of near-white (${lowAt}); 90 at least`);
    if (late) throw new Error(`the flash is still there at ${lateAt}; gone by tick 6`);
    return `the flash's first tick has ${low}+ px of near-white in every direction and is gone by tick 6`;
  }
  /** the hanging cloud: its puffs cover at most 35% of the zone's disc, are 6 to 10 apart, and none is drawn on Bram's body box */
  function cloud(fault) {
    let worst = 0, at = '', fewest = 99, most = 0, onBram = 0, pAt = 0;
    for (const [r0, r1, life] of [[16, 22, 150], [12, 12, 120]]) for (let k = 0; k < 6; k++) {
      const sim = fakeSim(), fx = createFx({ seed: 60 + k, fault }), G = new Overlay(256, 200), F = new Overlay(256, 200), cx = 128, cy = 100;
      sim.serial = k * 7; if (k >= 3) { sim.player.x = cx + (k - 4) * 8; sim.player.y = cy + 14; }
      for (let t = 0; t < life + 2; t++) {
        step(sim, fx, G, F, t === 0 ? () => zone(sim, cx, cy, r0, r1, 30, life) : null);
        const z = sim.zones[0]; if (!z.alive) break; const r = z.r; let n = 0;
        const m = new Uint8Array(256 * 200); for (let i = 0; i < G.ramp.length; i++) if (G.ramp[i] === R.smoke) { m[i] = 1; n++; }
        const c = n / (PI * r * r); if (c > worst) { worst = c; at = `r ${r.toFixed(0)} seed ${60 + k} t${t}`; }
        if (k >= 3) { const bx = Math.round(sim.player.x), by = Math.round(sim.player.y); for (let y = by - 33; y <= by; y++) for (let x = bx - 10; x <= bx + 9; x++) if (m[y * 256 + x]) onBram++; }
        if (t === 60 && k < 3) { let pieces = 0; const seen = new Uint8Array(m.length), st = [];
          for (let i = 0; i < m.length; i++) { if (!m[i] || seen[i]) continue; pieces++; seen[i] = 1; st.push(i); while (st.length) { const q = st.pop(), x = q % 256, y = (q / 256) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (y + dy) * 256 + x + dx; if (m[j] && !seen[j]) { seen[j] = 1; st.push(j); } } } }
          if (pieces < fewest) pAt = 60 + k; fewest = Math.min(fewest, pieces); most = Math.max(most, pieces); }
      }
    }
    if (worst > 0.35) throw new Error(`the cloud's puffs cover ${Math.round(worst * 100)}% of its disc (${at}); 35% at most`);
    if (onBram) throw new Error(`cloud puffs drawn on Bram's body box (${onBram} px)`);
    if (fewest < 6 || most > 10) throw new Error(`the cloud is ${fewest}..${most} separate pieces (seed ${pAt}); 6 to 10`);
    return `the cloud's puffs cover at most ${Math.round(worst * 100)}% of its disc (${at}), ${fewest}..${most} separate pieces, none on Bram`;
  }
  /** seven pellets hitting at once spawn no more than the shot's cap of stars and sparks */
  function impact(fault) {
    const sim = fakeSim(), fx = createFx({ seed: 5, fault }), G = new Overlay(256, 200), F = new Overlay(256, 200);
    step(sim, fx, G, F, () => ev(sim, 'fire', { x: 100, y: 100, dir: 0, n: 3, d: 7 }));
    step(sim, fx, G, F, () => { for (let j = 0; j < 7; j++) ev(sim, 'pellet_hit', { x: 140, y: 96 + j, dir: 0, id: -1, n: 5, d: 1 }); });
    const g = fx.gun, s = g.stars.count(), k = g.sparks.count();
    if (s > 4 || k > 9) throw new Error(`one shot's seven hits spawned ${s} stars and ${k} sparks; 4 and 9 at most`);
    return `one shot's seven hits spawn ${s} stars and ${k} sparks (cap 4 and 9)`;
  }
  /** the gun's smoke: gone by tick 30 */
  function smoke(fault) {
    let last = 0;
    for (let a = 0; a < 8; a++) { const sim = fakeSim(), fx = createFx({ seed: 70 + a, fault }), G = new Overlay(256, 200), F = new Overlay(256, 200);
      for (let t = 0; t < 70; t++) { step(sim, fx, G, F, t === 0 ? () => ev(sim, 'fire', { x: 128, y: 100, dir: a * PI / 4, n: 3, d: 7 }) : null); for (let i = 0; i < F.ramp.length; i++) if (F.ramp[i] === R.smoke) { last = Math.max(last, t); break; } } }
    if (last > 30) throw new Error(`a shot's smoke is still there at tick ${last}; gone by 30`);
    return `a shot's smoke is gone by tick ${last}`;
  }
  /** casings stay on the floor: 120 shots leave the newest 96 lying, drawn 300 ticks later; a room change clears them */
  function casings(fault) {
    const sim = fakeSim(), fx = createFx({ seed: 9, fault }), G = new Overlay(256, 200), F = new Overlay(256, 200);
    for (let t = 0; t < 120 * 4 + 300; t++) step(sim, fx, G, F, t % 4 === 0 && t < 480 ? () => ev(sim, 'fire', { x: 40 + (t % 160), y: 40 + ((t * 7) % 120), dir: t * 0.1, n: 3, d: 7 }) : null);
    let n = 0; for (let i = 0; i < G.ramp.length; i++) if (G.ramp[i] === R.brass) n++;
    if (fx.gun.keepN !== 96 || n < 96 * 3) throw new Error(`after 120 shots ${fx.gun.keepN} casings lie on the floor (${n} brass px); 96 kept`);
    const kept = fx.gun.keepN; fx.reset(); if (fx.gun.keepN) throw new Error('casings survive a room change');
    return `after 120 shots the newest ${kept} casings lie on the floor (${n} brass px), cleared on a room change`;
  }
  return [['gun flash', flash, 'dim'], ['gun cloud', cloud, 'coin'], ['gun impact cap', impact, 'flood'], ['gun smoke', smoke, 'linger'], ['gun casings', casings, 'sweep']];
})(); // r5-gun

async function main() {
  if (CHECK) {
    const tests = [['determinism', checkDeterminism, 'random'], ['no growth', checkAlloc, 'grow'], ['reserved ramps', checkRamps, 'ramp'], ['output shapes', checkOutputs, 'lightkind'],
      ['detonation not round', checkRound, 'disc'], ['detonation not flat', checkFlat, 'flat'], ['ring never filled', checkRing, 'ringfill'], ['fire edge', checkFireEdge, 'cells'], ['fire tone', checkFireTone, 'checker'], ['fire height', checkFireHeight, 'tall'], ['fire is open', checkFireOpen, 'wall'], ['fire under bodies', checkFireBodies, 'firecover'],
      ['hero box cover', checkCover, 'cover'], ['scorch is ground', checkScorch, 'scatter'], ['smoke budget', checkSmokeBudget, 'linger'], ['number clear of smoke', checkNumber, 'numfog'],
      ['blast white first', checkBoomWhite, 'whitelong'], ['blast ends as smoke', checkBoomEnd, 'hotend'], ['smoke ends as lumps', checkSmokeLumps, 'smokeloop'], ['kill pieces', checkKillPieces, 'nopieces'], ['kill pop by rank', checkKillPieces, 'smallpop'], ['ring ends at reach', checkBoomReach, 'ringshort'], ['blast lamp', checkBoomLamp, 'lamp'], ['floor keeps it', checkBoomKeep, 'forget'],
      ['contact is one piece', checkContactPiece, 'twinkle'], ['contact stroke', checkContactStroke, 'hair'], ['contact rim', checkContactRim, 'bare'], ['rings are strokes', checkRingStroke, 'hairring'], ['steel casts no light', checkSteelDark, 'steellamp']].concat(RANKS_TESTS); // r5-boom, r5-ranks
    tests.push(...GUN); // r5-gun
    const only = argv.includes('--new') ? 10 : 0;
    let fail = 0;
    for (const [name, f, fault] of tests.slice(only)) {
      try { console.log('ok   ' + name + ': ' + f(null)); } catch (e) { fail++; console.log('FAIL ' + name + ': ' + (process.env.FXDBG ? e.stack : e.message)); }
      try { f(fault); fail++; console.log('FAIL ' + name + ': the planted fault "' + fault + '" was not caught'); } catch (e) { console.log('ok   ' + name + ' catches the planted fault "' + fault + '": ' + e.message.slice(0, 90)); }
    }
    if (!only) try { console.log('ok   real sim: ' + await checkRealSim()); } catch (e) { fail++; console.log('FAIL real sim: ' + e.stack); }
    process.exit(fail ? 1 : 0);
  }
  if (!OUT) { console.log('usage: node tools/fx-sheet.mjs <outdir> [--only name] | --check'); process.exit(2); }
  for (const row of ROWS) { if (ONLY && row.name !== ONLY) continue; console.log(sheet(row, runRow(row), path.join(OUT, row.name + '.png'))); }
  if (!ONLY || ONLY === 'muzzle-dirs') console.log(muzzleDirs(path.join(OUT, 'muzzle-dirs.png')));
  if (!ONLY || ONLY === 'smoke-cels') console.log(smokeCels(path.join(OUT, 'smoke-cels.png')));
}
main();
export { oklch, TAU };
