// The game scene: the sim, shown. One fixed step asks the sim for a tick and turns what it then holds into the scene the shell draws.
// DOM-free, deterministic in (seed, inputs). Nothing here is a rule of MUZZLE: rules live in src/game and src/content.
//   const S = createGame({ seed, room, painted, fx?, audio?, foes? });   S.step(input)   then the shell draws S
import { createSim } from '../game/index.js';
import { installActors, celAt, BRAM, ART } from './actors.js';
import { createHud } from '../ui/hud.js';

const DEG = 180 / Math.PI;
const KICK = [3, 3, 2, 2, 1, 1]; // gun recoil in px on the ticks after a shot
const BLOB = { bram: { rx: 7, ry: 3 }, surveyor: { rx: 9, ry: 3 }, dummy: { rx: 8, ry: 3 }, pitcher: { rx: 10, ry: 3 } };
const E_CLIP = { move: 'walk', plant: 'plant', aim: 'aim', fire: 'fire', rest: 'rest', stun: 'stun', die: 'die', idle: 'idle' };
const deg = (a) => ((a * DEG) % 360 + 360) % 360;

export function createGame({ seed = 1, room, painted, fx = null, audio = null, foes = 0, props = undefined } = {}) {
  installActors();
  const sim = createSim({ seed, room, props });
  const p = sim.player, hud = createHud();
  const hero = { kind: 'bram', x: p.x, y: p.y, px: p.x, py: p.y, z: 0, facing: 0, clip: 'idle', cel: 0, flash: 0, dissolve: 0, slot: 'hero', cast: true, blob: BLOB.bram, see: true };
  const foe = sim.enemies.map((_, i) => ({ kind: '', x: 0, y: 0, px: 0, py: 0, z: 0, facing: 0, clip: 'idle', cel: 0, flash: 0, dissolve: 0, slot: 'e' + i, cast: true, blob: null, on: false, hurtT: 0, gen: -1 }));
  const pitcher = sim.pitcher ? { kind: 'pitcher', x: sim.pitcher.x, y: sim.pitcher.y, z: 0, facing: 0, clip: 'off', cel: 0, flash: 0, dissolve: 0, slot: 'pitcher', cast: true, blob: BLOB.pitcher, throwT: 0 } : null;
  const actors = [], gridView = { cw: sim.grid.cw, ch: sim.grid.ch, mat: sim.grid.mat, state: sim.grid.state, dirty: { x0: 0, y0: 0, x1: sim.grid.cw, y1: sim.grid.ch } };
  const inp = { mx: 0, my: 0, ax: null, ay: null, fire: false, swing: false, roll: false, shove: false, interact: false, fireHeld: false, swingHeld: false };
  let kickT = 99, hurtT = 99, idleT = 0;

  const S = {
    room, painted, grid: gridView, actors, shots: [], zones: [], lights: [], cam: { x: 0, y: 0 }, post: { vignette: 0, danger: 0, flash: 0, freezeTint: 0 }, t: 0, mood: null, bloomRing: null, particles: null, labels: null,
    hero, sim, seed, fx, audio, hud, aim: { x: p.x, y: p.y }, shake: { trauma: 0, kickX: 0, kickY: 0 },
    spawn: (kind, x, y) => sim.spawn(kind, x, y),
  };

  /** the sim's dirty cells, in the renderer's half-open rect (which the renderer empties in place once it has uploaded them) */
  function dirt() {
    const d = sim.grid.dirty, v = gridView.dirty; if (!d) return;
    const open = sim.grid.clean === undefined || d.open === true; // round 2: the sim keeps the renderer's half-open rect itself
    const x1 = open ? d.x1 : d.x1 + 1, y1 = open ? d.y1 : d.y1 + 1; if (x1 <= d.x0 || y1 <= d.y0) return;
    if (d.x0 < v.x0) v.x0 = d.x0; if (d.y0 < v.y0) v.y0 = d.y0; if (x1 > v.x1) v.x1 = x1; if (y1 > v.y1) v.y1 = y1;
    if (sim.grid.clean) sim.grid.clean(); else { d.x0 = sim.grid.cw; d.y0 = sim.grid.ch; d.x1 = 0; d.y1 = 0; }
  }

  function showBram() {
    const h = hero; h.x = p.x; h.y = p.y;
    let clip = 'idle', t = 1, aim = deg(p.aim);
    if (p.dead) { clip = 'die'; t = p.t; }
    else if (p.state === 'roll') { clip = 'roll'; t = p.t; aim = deg(Math.atan2(p.rollY, p.rollX)); }
    else if (p.state === 'swing' && p.swing) { clip = 'swing' + p.swingN; t = p.t; aim = deg(p.swing.angle); }
    else if (p.state === 'shove') { clip = 'shove'; t = p.t; aim = deg(Math.atan2(p.shoveY, p.shoveX)); }
    else if (hurtT < 10) { clip = 'hurt'; t = hurtT + 1; }
    else { const moving = p.vx * p.vx + p.vy * p.vy > 0.04, name = moving ? 'run' : 'idle'; if (h.clip !== name) idleT = 0; idleT++; clip = name; t = idleT; }
    h.clip = clip; h.cel = celAt(ART.bram.clips[clip], t < 1 ? 1 : t); h.facing = ART.bram.facingOf(aim);
    h.aim = aim; h.kick = kickT < KICK.length && clip !== 'roll' ? KICK[kickT] : 0;
    h.flash = p.flash > 0 ? 1 : p.immune > 0 && !p.dead && ((sim.tick >> 2) & 1) ? 0.45 : 0;
  }

  function showFoes() {
    for (let i = 0; i < foe.length; i++) {
      const e = sim.enemies[i], a = foe[i];
      if (!e.alive) { a.on = false; continue; }
      if (!a.on || a.gen !== e.gen) { a.on = true; a.gen = e.gen; a.kind = e.kind; a.px = e.x; a.py = e.y; a.blob = BLOB[e.kind] || BLOB.surveyor; a.hurtT = 99; a.dissolve = 0; }
      a.x = e.x; a.y = e.y; a.facing = e.kind === 'surveyor' ? e.facing : 0; a.flash = e.flash > 0 ? 1 : 0;
      const clips = ART[e.kind].clips; let clip = E_CLIP[e.state] || 'idle', t = e.anim && e.anim.t > 0 ? e.anim.t : e.t;
      if (e.kind === 'dummy') { clip = a.hurtT < 15 ? (a.big ? 'blast' : 'hit') : 'idle'; t = a.hurtT < 15 ? a.hurtT + 1 : sim.tick; }
      else if (a.hurtT < 10 && (e.state === 'move' || e.state === 'rest' || e.state === 'idle') && clips.hurt) { clip = 'hurt'; t = a.hurtT + 1; }
      if (!clips[clip]) clip = 'idle';
      a.clip = clip; a.cel = celAt(clips[clip], t < 1 ? 1 : t);
      a.dissolve = e.state === 'die' ? Math.min(1, Math.max(0, (e.t - 18) / 12)) : 0;
    }
  }

  function listen() {
    const ev = sim.events;
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      if (e.type === 'fire') kickT = 0;
      else if (e.type === 'player_hurt') hurtT = 0;
      else if (e.type === 'enemy_hurt' && e.id >= 0) { foe[e.id].hurtT = 0; foe[e.id].big = false; }
      else if (e.type === 'detonate' && e.id >= 0) { foe[e.id].hurtT = 0; foe[e.id].big = true; }
      else if (e.type === 'pitch' && pitcher) pitcher.throwT = 0;
      else if (e.type === 'dry') hud.dry(sim.tick);
    }
  }

  function collect() {
    let n = 0; actors[n++] = hero;
    for (let i = 0; i < foe.length; i++) if (foe[i].on) actors[n++] = foe[i];
    if (pitcher) {
      const P = sim.pitcher, C = ART.pitcher.clips; let clip = P.on ? 'on' : 'off', t = sim.tick;
      if (pitcher.throwT < 8) { clip = 'throw'; t = pitcher.throwT + 1; } else if (P.on && P.every - P.t <= 24) { clip = 'wind'; t = 24 - (P.every - P.t) + 1; }
      pitcher.clip = clip; pitcher.cel = celAt(C[clip], t < 1 ? 1 : t); actors[n++] = pitcher;
    }
    actors.length = n;
  }

  /** one fixed step. I: the shell's input for this step { mx, my, ax, ay, fire, swing, roll, shove, interact, fireHeld, swingHeld } */
  S.step = function step(I) {
    hero.px = hero.x; hero.py = hero.y; for (let i = 0; i < foe.length; i++) { const a = foe[i]; if (a.on) { a.px = a.x; a.py = a.y; } }
    inp.mx = I.mx || 0; inp.my = I.my || 0; inp.ax = I.ax === undefined ? null : I.ax; inp.ay = I.ay === undefined ? null : I.ay;
    inp.fire = !!I.fire; inp.swing = !!I.swing; inp.roll = !!I.roll; inp.shove = !!I.shove; inp.interact = !!I.interact; inp.fireHeld = !!I.fireHeld; inp.swingHeld = !!I.swingHeld;
    sim.step(inp); S.t = sim.tick;
    kickT++; hurtT++; for (let i = 0; i < foe.length; i++) foe[i].hurtT++; if (pitcher) pitcher.throwT++;
    listen(); showBram(); showFoes(); collect(); dirt();
    if (inp.ax !== null) { S.aim.x = inp.ax; S.aim.y = inp.ay; }
    S.shake.trauma = sim.fx.trauma;
    if (fx) fx.consume(sim);
    if (audio) audio.consume(sim);
    S.post.vignette = p.hp <= 2 && !p.dead ? 6 + (3 - p.hp) * 4 : 0;
  };
  /** before the shell draws: Bram's aim and recoil reach his art module */
  S.pose = function pose() { BRAM.aim = hero.aim === undefined ? 90 : hero.aim; BRAM.kick = hero.kick || 0; };
  /** the HUD, into the shell's ui overlay */
  S.ui = function ui(ov) { hud.draw(ov, { hp: p.hp, hpMax: sim.C.bram.hp, ammo: p.ammo, ammoMax: sim.C.blunderbuss.shells * 3, shoveCd: p.shoveCd, shoveMax: sim.C.bram.shove.cooldown, tick: sim.tick }); };

  for (let i = 0; i < foes; i++) sim.spawn('surveyor', room.spawn.x + 150 + i * 30, room.spawn.y - 40 + i * 50);
  showBram(); showFoes(); collect(); S.pose();
  return S;
}
