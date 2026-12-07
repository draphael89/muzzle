// The game scene: the sim, shown. One fixed step asks the sim for a tick and turns what it then holds into the scene the shell draws.
// DOM-free, deterministic in (seed, inputs). Nothing here is a rule of MUZZLE: rules live in src/game and src/content.
//   const S = createGame({ seed, room, painted, fx?, audio?, foes?, cast? });   foes: a count of Surveyors; cast: kinds by name   S.step(input)   then the shell draws S:
//   S.pose() before it asks the actors for their frames, S.paint(layers, alpha) once the overlays are open, S.ui(overlay) for the HUD
import { createSim } from '../game/index.js';
import { installActors, celAt, BRAM, ART } from './actors.js';
import { createHud } from '../ui/hud.js';
import { createAmbient } from './ambient.js';

const DEG = 180 / Math.PI;
const KICK = [3, 3, 2, 2, 1, 1]; // gun recoil in px on the ticks after a shot
const BLOB = { bram: { rx: 7, ry: 3 }, surveyor: { rx: 9, ry: 3 }, bulwark: { rx: 12, ry: 4 }, intern: { rx: 6, ry: 2 }, bailiff: { rx: 7, ry: 3 }, dummy: { rx: 8, ry: 3 }, pitcher: { rx: 10, ry: 3 } };
const LIES = { bulwark: 1, intern: 1, bailiff: 1 }; // an animal's body lies where it fell, then breaks up; the Surveyor is a machine and dissolves as it drops
const BODY_TINT = ['own', 1, 0.5]; /* a body on the ground keeps its colours but sits half way down to step 1: both blind reads took a lying body for a live enemy */
const BODIES = 16, LIE = 7200, BREAK = 40; // the floor keeps the fight: a body lies two minutes, or until sixteen later ones have fallen // bodies kept at once; ticks one lies; the last of them it breaks up over
const E_CLIP = { move: 'walk', plant: 'plant', aim: 'aim', fire: 'fire', rest: 'rest', stun: 'stun', die: 'die', idle: 'idle' };
const deg = (a) => ((a * DEG) % 360 + 360) % 360;

export function createGame({ seed = 1, room, painted, fx = null, audio = null, foes = 0, cast = null, props = undefined } = {}) {
  installActors();
  const sim = createSim({ seed, room, props });
  const p = sim.player, hud = createHud();
  const hero = { kind: 'bram', x: p.x, y: p.y, px: p.x, py: p.y, z: 0, facing: 0, clip: 'idle', cel: 0, flash: 0, dissolve: 0, slot: 'hero', cast: true, blob: BLOB.bram, see: true };
  const foe = sim.enemies.map((_, i) => ({ kind: '', x: 0, y: 0, px: 0, py: 0, z: 0, facing: 0, clip: 'idle', cel: 0, flash: 0, dissolve: 0, slot: 'e' + i, cast: true, blob: null, on: false, hurtT: 0, gen: -1, tint: null }));
  const body = []; for (let i = 0; i < BODIES; i++) body.push({ kind: '', x: 0, y: 0, px: 0, py: 0, z: 0, facing: 0, clip: 'die', cel: 0, flash: 0, dissolve: 0, slot: 'k' + i, cast: false, blob: null, on: false, age: 0, tint: BODY_TINT });
  let bodyN = 0;
  const pitcher = sim.pitcher ? { kind: 'pitcher', x: sim.pitcher.x, y: sim.pitcher.y, z: 0, facing: 0, clip: 'off', cel: 0, flash: 0, dissolve: 0, slot: 'pitcher', cast: true, blob: BLOB.pitcher, throwT: 0 } : null;
  const actors = [];
  const inp = { mx: 0, my: 0, ax: null, ay: null, fire: false, swing: false, roll: false, shove: false, interact: false, fireHeld: false, swingHeld: false };
  const animated = (painted && painted.animated) || [], fringe = painted && painted.sprites ? painted.sprites.filter((r) => r.cells && r.cells.length) : [];
  const gate = painted && painted.sprites ? painted.sprites.find((r) => r.states) || null : null; // the Authority's barricade: shut, its notice torn, broken open
  const ambient = painted && painted.emitters && painted.emitters.length ? createAmbient({ seed, emitters: painted.emitters }).warm() : null;
  let kickT = 99, hurtT = 99, idleT = 0, parrySwing = -1;

  const S = {
    room, painted, grid: sim.grid, actors, shots: [], zones: [], lights: [], cam: { x: 0, y: 0 }, post: { vignette: 0, danger: 0, flash: 0, freezeTint: 0 }, t: 0, mood: null, bloomRing: null, particles: null, labels: null,
    hero, sim, seed, fx, audio, hud, ambient, auto: null, lesson: null, ownFire: !!fx, aim: { x: p.x, y: p.y }, shake: { trauma: 0, kickX: 0, kickY: 0 },
    spawn: (kind, x, y) => sim.spawn(kind, x, y),
  };

  /** the room's own moving things, on the sim's clock: reeds, the hearth's flame, the stake's ribbon; and grass fringes that are gone */
  function showRoom() {
    for (let i = 0; i < animated.length; i++) { const r = animated[i]; r.buf = r.anim.bufs[celAt(r.anim, sim.tick + 1 + i * 7)]; }
    if (gate) gate.buf = sim.canLeave ? gate.states.open : sim.fight.on ? gate.states.torn : gate.states.shut; // the notice comes down with the fight; the planks when it is won
    if ((sim.tick & 3) === 0) { // a fringe stands while any of its grass does (the renderer hides a record whose one `cell` is cut, ash or alight)
      const st = sim.grid.state;
      for (let i = 0; i < fringe.length; i++) { const r = fringe[i], c = r.cells; let live = -1; for (let k = 0; k < c.length; k++) if (st[c[k]] === 0 || st[c[k]] === 3) { live = c[k]; break; } r.cell = live >= 0 ? live : c[0]; }
    }
  }

  function showBram() {
    const h = hero; h.x = p.x; h.y = p.y;
    let clip = 'idle', t = 1, aim = deg(p.aim);
    if (p.dead) { clip = 'die'; t = p.t; }
    else if (p.state === 'roll') { clip = 'roll'; t = p.t; aim = deg(Math.atan2(p.rollY, p.rollX)); }
    else if (p.state === 'swing' && p.swing) {
      clip = 'swing' + p.swingN; t = p.t; aim = deg(p.swing.angle);
      if (parrySwing === p.swingSerial) { const w = sim.C.hedge_cleaver.swings[p.swingN - 1].wind; if (t <= w) t = w + 1; } // a ball struck back in the wind-up: the stop holds him in the contact drawing, not in the wind-up
    }
    else if (p.state === 'shove') { clip = 'shove'; t = p.t; aim = deg(Math.atan2(p.shoveY, p.shoveX)); }
    else if (hurtT < 10) { clip = 'hurt'; t = hurtT + 1; }
    else { const moving = p.vx * p.vx + p.vy * p.vy > 0.04, name = moving ? 'run' : 'idle'; if (h.clip !== name) idleT = 0; idleT++; clip = name; t = idleT; }
    h.clip = clip; h.cel = celAt(ART.bram.clips[clip], t < 1 ? 1 : t); h.facing = ART.bram.facingOf(aim);
    h.aim = aim; h.kick = kickT < KICK.length && clip !== 'roll' ? KICK[kickT] : 0;
    // one real tick flat white, then two in two tones that keep his stripes and his aim (this line held him flat white for three and so
    // overrode the fx's own 1 + 2: the "fused with the blow that hit him" of two blind reads was never mended on screen), then he blinks
    // three ticks on, three off, for as long as he
    // cannot be hurt. The blink is a lift of 0.6, which keeps his colours and his pose: at 0.85 it is the white of a hit, and a blind
    // read saw him "hit ten times in a row" with his aim gone. (At 0.6 on every second tick two reads saw no blink; a third saw it.)
    h.flash = hurtT < 1 ? 1 : hurtT < 3 ? 0.9 : p.immune > 0 && !p.dead && (((sim.tick / 3) | 0) & 1) ? 0.6 : 0;
  }

  function showFoes() {
    for (let i = 0; i < foe.length; i++) {
      const e = sim.enemies[i], a = foe[i];
      if (a.on && (!e.alive || a.gen !== e.gen) && LIES[a.kind] && a.clip === 'die') lay(a);
      if (!e.alive) { a.on = false; continue; }
      if (!a.on || a.gen !== e.gen) { a.on = true; a.gen = e.gen; a.kind = e.kind; a.px = e.x; a.py = e.y; a.blob = BLOB[e.kind] || BLOB.surveyor; a.hurtT = 99; a.dissolve = 0; }
      a.x = e.x + (e.stop > 0 ? ((sim.tick & 1) ? 1 : -1) : 0); a.y = e.y; a.facing = e.kind === 'dummy' ? 0 : e.facing; a.flash = e.flash > 0 ? (fx ? fx.flashTone : 1) : 0; /* the first tick of a blow is the flat white, from the fx (below) */ // held by a blow, he shudders a pixel each way (draw only): two outside reads saw a struck enemy stand stiff
      const clips = ART[e.kind].clips; let clip = E_CLIP[e.state] || 'idle', t = e.anim && e.anim.t > 0 ? e.anim.t : e.t;
      if (LIES[e.kind]) { clip = e.anim.clip; t = e.anim.t; } // the animals: the sim names the clip (hurt and stun are its states), the art has every one
      else if (e.kind === 'dummy') { clip = a.hurtT < 15 ? (a.big ? 'blast' : 'hit') : 'idle'; t = a.hurtT < 15 ? a.hurtT + 1 : sim.tick; }
      else if (a.hurtT < 10 && (e.state === 'move' || e.state === 'rest' || e.state === 'idle') && clips.hurt) { clip = 'hurt'; t = a.hurtT + 1; }
      if (!clips[clip]) clip = 'idle';
      a.clip = clip; a.cel = celAt(clips[clip], t < 1 ? 1 : t);
      a.dissolve = e.state === 'die' && !LIES[e.kind] ? Math.min(1, Math.max(0, (e.t - 18) / 12)) : 0;
      // dead from its first tick: after the white of the blow a dying body is drawn in the dark of a lying one (it stood in its
      // live colours for 8 ticks and more, and a blind read kept aiming at it)
      a.tint = e.state === 'die' ? BODY_TINT : null;
    }
    for (let i = 0; i < BODIES; i++) { const b = body[i]; if (!b.on) continue; b.age++; if (b.age >= LIE) b.on = false; else b.dissolve = b.age > LIE - BREAK ? (b.age - (LIE - BREAK)) / BREAK : 0; }
  }
  /** an animal has left the sim: its last drawing stays on the ground (the oldest body gives way when all are taken) */
  function lay(a) {
    const b = body[bodyN]; bodyN = (bodyN + 1) % BODIES;
    b.kind = a.kind; b.x = b.px = a.x; b.y = b.py = a.y; b.facing = a.facing; b.cel = ART[a.kind].clips.die.cels.length - 1; b.blob = a.blob; b.age = 0; b.dissolve = 0; b.on = true;
  }

  function listen() {
    const ev = sim.events;
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      if (e.type === 'fire') kickT = 0;
      else if (e.type === 'player_hurt') hurtT = 0;
      else if (e.type === 'parry') parrySwing = p.swingSerial;
      else if (e.type === 'enemy_hurt' && e.id >= 0) { foe[e.id].hurtT = 0; foe[e.id].big = false; }
      else if (e.type === 'detonate' && e.id >= 0) { foe[e.id].hurtT = 0; foe[e.id].big = true; }
      else if (e.type === 'pitch' && pitcher) pitcher.throwT = 0;
      else if (e.type === 'dry') hud.dry(sim.tick);
    }
  }

  function collect() {
    let n = 0; actors[n++] = hero;
    for (let i = 0; i < BODIES; i++) if (body[i].on) actors[n++] = body[i];
    for (let i = 0; i < foe.length; i++) if (foe[i].on) actors[n++] = foe[i];
    if (pitcher && !sim.pitcher.gone) { // gone: the fight took it out of the yard (prop_leave)
      const P = sim.pitcher, C = ART.pitcher.clips; let clip = P.on ? 'on' : 'off', t = sim.tick;
      if (pitcher.throwT < 8) { clip = 'throw'; t = pitcher.throwT + 1; } else if (P.on && P.every - P.t <= 24) { clip = 'wind'; t = 24 - (P.every - P.t) + 1; }
      pitcher.clip = clip; pitcher.cel = celAt(C[clip], t < 1 ? 1 : t); actors[n++] = pitcher;
    }
    actors.length = n;
  }

  /** one fixed step. I: the shell's input for this step { mx, my, ax, ay, fire, swing, roll, shove, interact, fireHeld, swingHeld } */
  S.step = function step(I) {
    hero.px = hero.x; hero.py = hero.y; for (let i = 0; i < foe.length; i++) { const a = foe[i]; if (a.on) { a.px = a.x; a.py = a.y; } }
    if (S.auto) I = S.auto(sim, I) || I; // a bot or an attract mode plays through the same input a person does
    inp.mx = I.mx || 0; inp.my = I.my || 0; inp.ax = I.ax === undefined ? null : I.ax; inp.ay = I.ay === undefined ? null : I.ay;
    if (I.pointer === false) { if (inp.mx || inp.my) { inp.ax = p.x + inp.mx * 60; inp.ay = p.y - sim.C.bram.chestLift + inp.my * 60; } else inp.ax = inp.ay = null; } // keys only: he faces the way he walks
    inp.fire = !!I.fire; inp.swing = !!I.swing; inp.roll = !!I.roll; inp.shove = !!I.shove; inp.interact = !!I.interact; inp.fireHeld = !!I.fireHeld; inp.swingHeld = !!I.swingHeld;
    sim.step(inp); S.t = sim.tick;
    kickT++; hurtT++; for (let i = 0; i < foe.length; i++) foe[i].hurtT++; if (pitcher) pitcher.throwT++;
    listen(); showBram(); showFoes(); collect(); if (S.lesson) S.lesson.step(inp);
    if (inp.ax !== null) { S.aim.x = inp.ax; S.aim.y = inp.ay; }
    showRoom(); if (ambient) ambient.step();
    if (fx) {
      fx.consume(sim); const O = fx.out; // fx owns the feedback: the shake (whole px), the white flashes, the lights, the post
      S.shake.trauma = 0; S.shake.kickX = O.shake.x; S.shake.kickY = O.shake.y; S.lights = O.lights; S.post = O.post; S.bloomRing = O.bloomRing;
      if (O.flashBram > hero.flash) hero.flash = O.flashBram;
      for (let i = 0; i < foe.length; i++) if (foe[i].on && O.flash[i] > foe[i].flash) foe[i].flash = O.flash[i];
      // inside a blast's white mass a body it killed is cut out dark, above the fire (white on the white mass it was no shape at all, and
      // three blind strips could not say who had died), and Bram is for the two ticks of the core, with his scarf and his stripes. Only
      // the dying: when every struck body in the mass went dark, a reader could not tell the one that died from the one that was hurt
      if (O.inkBram) hero.flash = -1;
      for (let i = 0; i < foe.length; i++) if (foe[i].on && O.ink[i] && foe[i].flash > 0.7 && sim.enemies[i].state === 'die') foe[i].flash = -1;
      if (p.hp <= 2 && !p.dead) { const low = 5 + (3 - p.hp) * 3; if (O.post.vignette < low) O.post.vignette = low; } // one or two hips left: the edges close in
    } else { S.shake.trauma = sim.fx.trauma; S.post.vignette = p.hp <= 2 && !p.dead ? 5 + (3 - p.hp) * 3 : 0; }
    if (audio) audio.consume(sim);
  };
  /** before the shell draws: Bram's aim and recoil reach his art module */
  S.pose = function pose() { BRAM.aim = hero.aim === undefined ? 90 : hero.aim; BRAM.kick = hero.kick || 0; };
  /** once the shell's overlays are open: the effects paint themselves (ground and fx layers) and the air fills with motes */
  S.paint = function paint(layers, alpha = 1) {
    let P = null; if (fx) { fx.draw(S, sim, layers, alpha); P = fx.out.particles; }
    if (ambient) S.particles = ambient.write(P);
  };
  /** the HUD, into the shell's ui overlay */
  S.ui = function ui(ov) { if (S.lesson) S.lesson.ui(ov, S.cam); hud.draw(ov, { hp: p.hp, hpMax: sim.C.bram.hp, ammo: p.ammo, ammoMax: sim.C.blunderbuss.shells * 3, shoveCd: p.shoveCd, shoveMax: sim.C.bram.shove.cooldown, tick: sim.tick }); };

  for (let i = 0; i < foes; i++) sim.spawn('surveyor', room.spawn.x + 150 + i * 30, room.spawn.y - 40 + i * 50);
  if (cast) for (let i = 0; i < cast.length; i++) if (LIES[cast[i]] || cast[i] === 'surveyor') sim.spawn(cast[i], room.spawn.x + 120 + ((i * 37) % 90), room.spawn.y - 60 + ((i * 53) % 130)); // a named cast: kinds in order, spread east of him
  showRoom(); showBram(); showFoes(); collect(); S.pose(); // a paused boot draws before any step: everything has its first drawing now
  return S;
}
