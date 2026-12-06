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
    player: { x: 128, y: 96 }, grid: { cw, ch, cell: 4, mat: new Uint8Array(cw * ch).fill(1), state: new Uint8Array(cw * ch), burnT: new Uint16Array(cw * ch), burning: 0 }, room: null, fx: { trauma: 0 }, serial: 0,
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
function zone(sim, x, y, r0, r1, grow, life) { const i = sim.zones.findIndex((z) => !z.alive); Object.assign(sim.zones[i], makeZone(), { alive: true, x, y, r: r0, r0, r1, grow, life, gen: ++sim.serial }); ev(sim, 'cloud', { x, y, r: r0, n: life, id: i }); return i; }
/** what the sim itself does each tick that fx reads: shots fly, zones grow, burning cells burn down */
function simStep(sim) {
  for (const s of sim.shots) if (s.alive) { if (s.stop > 0) { s.stop--; continue; } s.x += s.vx; s.y += s.vy; if (--s.life <= 0) { s.alive = false; ev(sim, 'shot_end', { x: s.x, y: s.y, n: 0, k: s.kind, id: sim.shots.indexOf(s) }); } }
  for (const z of sim.zones) if (z.alive) { z.t++; z.life--; z.r = z.grow > 0 && z.t < z.grow ? z.r0 + (z.r1 - z.r0) * (z.t / z.grow) : z.r1; if (z.life <= 0) z.alive = false; }
  const g = sim.grid; let out = 0, f0 = -1;
  for (let i = 0; i < g.state.length; i++) if (g.state[i] >= 16) { if (--g.burnT[i] <= 0) { g.state[i] = 2; g.burning--; out++; if (f0 < 0) f0 = i; } else g.state[i] = 16 + ((g.burnT[i] + 1) >> 1); }
  if (out) ev(sim, 'burnout', { x: (f0 % g.cw) * 4 + 2, y: ((f0 / g.cw) | 0) * 4 + 2, n: out });
}
function burnDisc(sim, x, y, r, rng, lo = 40, hi = 150) {
  const g = sim.grid; let first = -1, n = 0;
  for (let cy = 0; cy < g.ch; cy++) for (let cx = 0; cx < g.cw; cx++) { const dx = cx * 4 + 2 - x, dy = cy * 4 + 2 - y; if (dx * dx + dy * dy > r * r) continue; const i = cy * g.cw + cx; if (g.state[i] >= 16) continue; g.burnT[i] = rng.int(lo, hi); g.state[i] = 16 + (g.burnT[i] >> 1); g.burning++; n++; if (first < 0) first = i; }
  if (n) ev(sim, 'ignite', { x: (first % g.cw) * 4 + 2, y: ((first / g.cw) | 0) * 4 + 2, n });
}

// ------------------------------------------------------------------ the scripted rows (one PNG each). allow = reserved ramps this effect may draw
const ROWS = [
  { name: 'shots', allow: ['danger', 'gold'], ticks: 24, every: 3, w: 40, h: 40, grounds: ['floor', 'dark', 'light'], luma: true,
    setup(s) { shot(s, 'hard', 100, 80, 0, 1.7); shot(s, 'gold', 100, 100, 0, 1.7); },
    cam: (s, t) => [96 + t * 1.7, 94] },
  { name: 'shots-volley', allow: ['danger', 'gold'], ticks: 30, every: 3, w: 96, h: 64, grounds: ['floor', 'dark'], luma: true,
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
  { name: 'detonation', allow: ['flame'], ticks: 40, every: 2, w: 128, h: 96, grounds: ['floor', 'dark'],
    setup(s) { s.e = enemy(s, 'surveyor', 120, 100); s.enemies[s.e].powder = 2; },
    tick(s, t) {
      if (t === 2) { ev(s, 'detonate', { x: 120, y: 100, n: 2, r: 38, d: 1, id: s.e }); ev(s, 'powder', { x: 120, y: 100, n: 0, d: -2, id: s.e }); s.enemies[s.e].powder = 0; ev(s, 'enemy_hurt', { id: s.e, k: 'detonation', x: 120, y: 90 }); }
      if (t === 8) ev(s, 'cloud_blast', { x: 150, y: 80, r: 30, d: 2, id: 0 });
      if (t === 14) ev(s, 'detonate', { x: 96, y: 118, n: 1, r: 32, d: 3, id: -1 });
    }, cam: () => [124, 98] },
  { name: 'fire', allow: ['flame'], ticks: 64, every: 4, w: 96, h: 72, grounds: ['floor', 'dark'],
    setup(s) { s.rng = new Rng(5, 'fire'); burnDisc(s, 120, 100, 18, s.rng); },
    tick(s, t) { if (t === 20) burnDisc(s, 142, 106, 10, s.rng, 30, 90); if (t === 36) burnDisc(s, 100, 88, 6, s.rng, 20, 50); }, cam: () => [120, 92] },
  { name: 'fire-burnout', allow: ['flame'], ticks: 48, every: 3, w: 64, h: 48, grounds: ['floor'],
    setup(s) { s.rng = new Rng(9, 'fire'); burnDisc(s, 120, 100, 9, s.rng, 8, 40); }, cam: () => [120, 94] },
  { name: 'smoke', allow: [], ticks: 160, every: 8, w: 72, h: 56, grounds: ['floor', 'dark'],
    setup(s) { zone(s, 120, 90, 16, 22, 30, 150); }, cam: () => [120, 92] },
  { name: 'melee', allow: ['glim'], ticks: 24, every: 1, w: 72, h: 48, grounds: ['floor', 'dark'],
    setup(s) { s.e = enemy(s, 'surveyor', 124, 100); },
    tick(s, t) {
      if (t === 1) { ev(s, 'swing_hit', { x: 120, y: 90, dir: 0.2, id: s.e, n: 12, k: 'light' }); ev(s, 'enemy_hurt', { x: 120, y: 90, id: s.e, k: 'light' }); ev(s, 'mow', { x: 104, y: 92, dir: 0.2, n: 6 }); ev(s, 'spark', { x: 120, y: 90, id: s.e, k: 'swing' }); }
      if (t === 12) { ev(s, 'swing_hit', { x: 122, y: 88, dir: -0.3, id: s.e, n: 20, k: 'third' }); ev(s, 'mote', { x: 104, y: 90, dir: -0.3 }); shot(s, 'mote', 106, 90, -0.3, 3.5, true).life = 8; }
    }, cam: () => [118, 90] },
  { name: 'shove', allow: ['glim'], ticks: 22, every: 1, w: 80, h: 48, grounds: ['floor'],
    tick(s, t) { if (t === 1) ev(s, 'shove', { x: 100, y: 100, dir: 0 }); if (t === 5) ev(s, 'shove_hit', { x: 126, y: 90, dir: 0, id: 0, d: 1 }); }, cam: () => [114, 92] },
  { name: 'tell', allow: ['danger', 'gold'], ticks: 44, every: 2, w: 140, h: 56, grounds: ['floor', 'dark'],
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
  { name: 'bram', allow: ['glim', 'jade'], ticks: 60, every: 3, w: 128, h: 72, grounds: ['floor'], ring: true,
    tick(s, t) {
      if (t % 10 === 1 && t < 40) ev(s, 'step', { x: 70 + t, y: 110, n: (t / 10) & 1, k: ['grass', 'dirt', 'turf', 'water'][(t / 10) | 0] });
      if (t === 4) ev(s, 'roll', { x: 100, y: 112, dir: 0 }); if (t === 14) ev(s, 'player_hurt', { x: 116, y: 112, dir: PI, n: 1, k: 'shot' });
      if (t === 24) ev(s, 'clear', { x: 150, y: 110 });
    }, cam: () => [130, 98] },
];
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
    if (t % row.every || t < (row.from || 0)) continue;
    const [cx, cy] = row.cam(sim, t); G.begin(Math.round(cx - row.w / 2), Math.round(cy - row.h / 2)); F.begin(Math.round(cx - row.w / 2), Math.round(cy - row.h / 2));
    const out = fx.draw(null, sim, { ground: G, fx: F }, 1), P = out.particles;
    frames.push({ t, g: snap(G), f: snap(F), p: { n: P.n, x: P.x.slice(0, P.n), y: P.y.slice(0, P.n), z: P.z.slice(0, P.n), ramp: P.ramp.slice(0, P.n), step: P.step.slice(0, P.n) }, cx: G.cx, cy: G.cy, ring: out.bloomRing ? { ...out.bloomRing } : null, lights: out.lights.length, shake: { ...out.shake } });
  }
  return frames;
}
const snap = (o) => ({ w: o.w, h: o.h, ramp: o.ramp.slice(), step: o.step.slice() });

function paint(img, fr, ox, oy, k, bg, grey) {
  const put = (x, y, c) => { if (grey) { const l = Math.round(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]); c = [l, l, l]; } img.rect(ox + x * k, oy + y * k, k, k, c); };
  const w = fr.g.w, h = fr.g.h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(x, y, bg);
  for (let i = 0; i < w * h; i++) if (fr.g.ramp[i]) put(i % w, (i / w) | 0, RAMP_RGB[fr.g.ramp[i]][fr.g.step[i]]);
  const P = fr.p; for (let i = 0; i < P.n; i++) { const x = P.x[i] - fr.cx, y = P.y[i] - P.z[i] - fr.cy; if (x >= 0 && y >= 0 && x < w && y < h) put(x, y, RAMP_RGB[P.ramp[i]][P.step[i]]); }
  if (fr.ring) { const c = RAMP_RGB[R.jade][3]; for (let a = 0; a < 360; a += 2) { const x = Math.round(fr.ring.x + Math.cos(a * DEG) * fr.ring.r) - fr.cx, y = Math.round(fr.ring.y + Math.sin(a * DEG) * fr.ring.r) - fr.cy; if (x >= 0 && y >= 0 && x < w && y < h) put(x, y, c); } }
  for (let i = 0; i < w * h; i++) if (fr.f.ramp[i]) put(i % w, (i / w) | 0, RAMP_RGB[fr.f.ramp[i]][fr.f.step[i]]);
}
function sheet(row, frames, file) {
  const k = 3, gap = 4, per = row.per || 8, groups = [], bands = row.grounds.map((g) => [g, false]).concat(row.luma ? [['floor', true]] : []);
  for (let i = 0; i < frames.length; i += per) groups.push(frames.slice(i, i + per));
  const cols = Math.min(per, frames.length), bandH = bands.length * (row.h * k + gap) + gap * 2;
  const W = cols * (row.w * k + gap) + gap, H = groups.length * bandH + row.h + gap * 2;
  const img = new Img(W, H, [24, 22, 28]);
  groups.forEach((fs, gi) => bands.forEach(([g, grey], r) => fs.forEach((fr, c) => paint(img, fr, gap + c * (row.w * k + gap), gi * bandH + gap + r * (row.h * k + gap), k, GR[g], grey))));
  frames.forEach((fr, c) => { const x = gap + c * (row.w + 2); if (x + row.w < W) paint(img, fr, x, H - row.h - gap, 1, GR.floor, false); }); // 1x along the bottom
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
}
async function checkRealSim() {
  const { createSim, NO_INPUT } = await import('../src/game/index.js'); const { greybox } = await import('../src/world/room.js');
  const sim = createSim({ seed: 3, room: greybox(), props: { dummy: true, pitcher: true } }); sim.setPitcher(true); sim.spawn('surveyor', sim.player.x + 110, sim.player.y - 20); sim.spawn('surveyor', sim.player.x - 100, sim.player.y + 30);
  const fx = createFx({ seed: 3 }), G = new Overlay(484, 274), F = new Overlay(484, 274); let types = new Set(), before = null;
  for (let t = 0; t < 900; t++) {
    const p = sim.player; const evs = sim.step({ ...NO_INPUT, mx: t % 200 < 100 ? 1 : -1, ax: p.x + 80, ay: p.y - 5, fire: t % 45 === 0, swing: t % 17 === 0, roll: t % 120 === 60, shove: t % 300 === 150 });
    for (const e of evs) types.add(e.type); fx.consume(sim); G.begin(p.x - 240, p.y - 135); F.begin(p.x - 240, p.y - 135); fx.draw({}, sim, { ground: G, fx: F }, 0.5);
    if (t === 99) before = census(fx);
  }
  const bad = grown(before, census(fx)); if (bad.length) throw new Error('the real sim run grew: ' + bad.slice(0, 4).join(', '));
  return `900 ticks of the real sim (${types.size} event types) consumed and drawn`;
}

async function main() {
  if (CHECK) {
    const tests = [['determinism', checkDeterminism, 'random'], ['no growth', checkAlloc, 'grow'], ['reserved ramps', checkRamps, 'ramp'], ['output shapes', checkOutputs, 'lightkind']];
    let fail = 0;
    for (const [name, f, fault] of tests) {
      try { console.log('ok   ' + name + ': ' + f(null)); } catch (e) { fail++; console.log('FAIL ' + name + ': ' + e.message); }
      try { f(fault); fail++; console.log('FAIL ' + name + ': the planted fault "' + fault + '" was not caught'); } catch (e) { console.log('ok   ' + name + ' catches the planted fault "' + fault + '": ' + e.message.slice(0, 90)); }
    }
    try { console.log('ok   real sim: ' + await checkRealSim()); } catch (e) { fail++; console.log('FAIL real sim: ' + e.stack); }
    process.exit(fail ? 1 : 0);
  }
  if (!OUT) { console.log('usage: node tools/fx-sheet.mjs <outdir> [--only name] | --check'); process.exit(2); }
  for (const row of ROWS) { if (ONLY && row.name !== ONLY) continue; console.log(sheet(row, runRow(row), path.join(OUT, row.name + '.png'))); }
  if (!ONLY || ONLY === 'muzzle-dirs') console.log(muzzleDirs(path.join(OUT, 'muzzle-dirs.png')));
}
main();
export { oklch, TAU };
