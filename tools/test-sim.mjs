// Sim unit tests. node tools/test-sim.mjs [--only name] [--quiet]   exits 1 on any failure.
// Every group is a check(fault) that runs the real sim; each group carries planted-fault controls that rerun the same check with
// one rule flipped (a content override, a patched function or a broken input) and must FAIL. A check whose control passes is broken.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSim, NO_INPUT, EVENTS } from '../src/game/index.js';
import { DEFAULTS, makeContent } from '../src/content/index.js';
import { greybox, makeRoom, fillMat, fillTiles, MAT, SOLID } from '../src/world/room.js';
import { spawnShot } from '../src/game/shots.js';
import { applyStop } from '../src/game/combat.js';
import { lightDisc, CS } from '../src/game/grid.js';
import { DEG, dcos, dsin } from '../src/core/math.js';
import { Rng } from '../src/core/rng.js';
import { clipLength } from '../src/game/anim.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k) => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : process.argv[i + 1]; };
const ONLY = arg('only'), QUIET = process.argv.includes('--quiet');

// --- harness ---
class Fail extends Error {}
const need = (c, msg) => { if (!c) throw new Fail(msg); };
const eq = (a, b, msg) => need(a === b, `${msg}: got ${a}, want ${b}`);
const near = (a, b, tol, msg) => need(Math.abs(a - b) <= tol, `${msg}: got ${a}, want ${b} +- ${tol}`);
const groups = [];
/** check(fault) must pass with fault = null; every control's fault must make it fail */
function group(name, check, controls) { groups.push({ name, check, controls }); }

/** a sim in the grey-box yard with no props unless asked; over = content override */
function mk(over, opts = {}) { return createSim({ seed: opts.seed ?? 1, room: opts.room || greybox(), content: over, props: opts.props || { dummy: false, pitcher: false }, loadout: opts.loadout }); }
const I = (sim, o = {}) => ({ ...NO_INPUT, ax: sim.player.x + 100, ay: sim.player.y - 10, ...o });
function steps(sim, n, f) { const log = []; for (let k = 0; k < n; k++) { const ev = sim.step(f ? f(sim, k) : I(sim)); for (const e of ev) log.push({ ...e, ws: sim.worldSteps }); } return log; }
const first = (log, type, pred) => log.find((e) => e.type === type && (!pred || pred(e)));
const all = (log, type) => log.filter((e) => e.type === type);
/** a stationary hostile shot at (x, y), present from now on */
function shotAt(sim, kind, x, y, r = 4) { const s = spawnShot(sim, kind, x, y, 0, 0, r, false, -1); need(s, 'test could not place a shot'); s.vx = s.vy = 0; s.warn = 99; return s; }
const kill = (sim, s) => { if (s.alive) { s.alive = false; sim.hostileN--; } };
/** a room of open turf with no props, for clean geometry */
function openRoom(tw = 34, th = 20) { const r = makeRoom('open', tw, th); fillTiles(r, 0, 0, tw, 1, SOLID.WALL); fillTiles(r, 0, th - 1, tw, 1, SOLID.WALL); fillTiles(r, 0, 0, 1, th, SOLID.WALL); fillTiles(r, tw - 1, 0, 1, th, SOLID.WALL); r.spawn = { x: 150, y: 200 }; return r; }
const ref = DEFAULTS; // the data the sim must obey; controls perturb what the sim runs, never this

// =====================================================================================================================
// 1. lint: no nondeterministic maths or clocks in sim, world or content code
const BANNED = ['Math.random', 'Math.sin', 'Math.cos', 'Math.atan2', 'Math.pow', 'Math.hypot', 'Math.exp', 'Date.now', 'performance.now'];
function lintText(text) { const hits = []; for (const b of BANNED) if (text.includes(b)) hits.push(b); return hits; }
function lintTree(extra) {
  const bad = [];
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith('.js')) { const h = lintText(fs.readFileSync(p, 'utf8')); if (h.length) bad.push(path.relative(ROOT, p) + ': ' + h.join(', ')); } } };
  for (const d of ['src/game', 'src/world', 'src/content']) if (fs.existsSync(path.join(ROOT, d))) walk(path.join(ROOT, d));
  if (extra) { const h = lintText(extra); if (h.length) bad.push('(planted): ' + h.join(', ')); }
  return bad;
}
group('lint', (fault) => { const bad = lintTree(fault && fault.text); need(bad.length === 0, 'banned calls: ' + bad.join('; ')); return `${BANNED.length} patterns, src/game src/world src/content clean`; }, [
  { name: 'a file that rolls dice', fault: { text: 'const x = Math.' + 'random();' } },
  { name: 'a file that reads the clock', fault: { text: 'let t = performance.' + 'now();' } },
  { name: 'float trig', fault: { text: 'y = Math.' + 'cos(a)' } },
]);

// 2. content shape: every move's cels add up to its phases, and the phases to the move's numbers
function shapeCheck(C) {
  let n = 0;
  for (const [id, clips] of [['bram', C.bram.clips], ['surveyor', C.surveyor.clips]]) for (const [name, c] of Object.entries(clips)) {
    if (c.loop) continue; n++;
    eq(clipLength(c), c.phases.length, `${id}.${name}: cel holds vs phases`);
  }
  for (const s of C.hedge_cleaver.swings) {
    n++;
    eq(clipLength(s), s.wind + s.active + s.recover, `swing ${s.n}: cel holds vs wind+active+recover`);
    eq(s.phases, 'w'.repeat(s.wind) + 'a'.repeat(s.active) + 'r'.repeat(s.recover), `swing ${s.n}: phases`);
  }
  eq(C.bram.clips.roll.phases.length, C.bram.roll.ticks, 'roll clip length vs roll ticks');
  eq(C.bram.clips.roll.phases.indexOf('r'), C.bram.roll.immune, 'roll clip immune phase vs roll.immune');
  eq(C.bram.clips.shove.phases.length, C.bram.shove.ticks, 'shove clip vs shove ticks');
  eq(C.bram.clips.fire.phases.length, C.blunderbuss.clipTicks, 'fire clip vs clipTicks');
  const K = C.surveyor; eq(clipLength(K.clips.plant), K.plant, 'plant'); eq(clipLength(K.clips.aim), K.aim, 'aim'); eq(K.clips.aim.phases.indexOf('L'), K.lockAt, 'aim lock phase vs lockAt'); eq(clipLength(K.clips.rest), K.rest, 'rest'); eq(clipLength(K.clips.fire), K.fireTicks, 'fire'); eq(clipLength(K.clips.die), K.dieTicks, 'die'); eq(clipLength(K.clips.stun), K.stun, 'stun');
  return `${n} moves`;
}
group('content shape', (fault) => shapeCheck(makeContent(fault)), [
  { name: 'swing 1 cel hold +1', fault: (c) => { c.hedge_cleaver.swings[0].cels[2][2] = 3; } },
  { name: 'roll immune 12 but clip says 11', fault: (c) => { c.bram.roll.immune = 12; } },
  { name: 'aim retimed without its clip', fault: (c) => { c.surveyor.aim = 40; } },
]);

// 3. timing of every move against the content data
function timingCheck(fault) {
  const out = [];
  // the string: three swings pressed as early as allowed, then a lapse
  for (let n = 1; n <= 3; n++) {
    const sim = mk(fault); const S = ref.hedge_cleaver.swings[n - 1];
    let started = 0; const presses = [];
    // press until we reach swing n, each press at the earliest chain tick of the previous swing
    let S0 = 1; const log = [];
    const wantPress = (k) => k === 0 || presses.includes(k);
    for (let m = 1; m < n; m++) { const P = ref.hedge_cleaver.swings[m - 1], el = S0 + P.wind + P.active + P.nextFrom - 1; presses.push(el - 1); S0 = el; }
    for (let k = 0; k < 120; k++) { const ev = sim.step(I(sim, { swing: wantPress(k) })); for (const e of ev) log.push({ ...e }); }
    const sw = all(log, 'swing'); need(sw.length >= n, `swing ${n}: only ${sw.length} swings started`);
    const s = sw[n - 1]; eq(s.n, n, `swing ${n}: string count`); started = s.tick;
    if (n > 1) eq(s.tick, presses[n - 2] + 1, `swing ${n}: chained from recover tick ${ref.hedge_cleaver.swings[n - 2].nextFrom}`);
    const act = all(log, 'swing_active')[n - 1]; eq(act.tick - started, S.wind, `swing ${n}: wind ticks`);
    eq(s.r, S.reach, `swing ${n}: reach`); near(s.d, S.half * DEG, 1e-9, `swing ${n}: half`);
    // when does it end: the state goes free at started + total - 1
    const sim2 = mk(fault); let end = -1; const T = S.wind + S.active + S.recover;
    for (let k = 0; k < 200 && end < 0; k++) { sim2.step(I(sim2, { swing: wantPress(k) })); if (sim2.tick > started && sim2.player.state === 'free') end = sim2.tick; }
    eq(end - started, T - 1, `swing ${n}: total ticks`);
    out.push(`s${n} ${S.wind}/${S.active}/${S.recover}`);
  }
  { // lapse: a press lapse+1 ticks after a swing ends starts swing 1 again; lapse ticks after continues the string
    const S = ref.hedge_cleaver.swings[0], T = S.wind + S.active + S.recover, L = ref.hedge_cleaver.lapse;
    for (const [gap, want] of [[L, 2], [L + 1, 1]]) {
      const sim = mk(fault); const log = steps(sim, T + gap + 5, (s, k) => I(s, { swing: k === 0 || k === T - 1 + gap }));
      eq(all(log, 'swing')[1].n, want, `string after ${gap} ticks idle`);
    }
  }
  { // roll: 16 ticks, a swing buffered during the roll begins on roll tick 12, not before; a press that expires does nothing
    const R = ref.bram.roll, B = ref.bram.buffer;
    const sim = mk(fault); let end = -1; for (let k = 0; k < 40 && end < 0; k++) { sim.step(I(sim, { roll: k === 0, mx: 1 })); if (sim.player.state === 'free') end = sim.tick; }
    eq(end, R.ticks, 'roll length');
    const pressAt = R.cancelFrom - B + 1; // the earliest press still held on tick 12
    let s2 = mk(fault), log = steps(s2, 30, (s, k) => I(s, { roll: k === 0, mx: 1, swing: k + 1 === pressAt }));
    eq(first(log, 'swing').tick, R.cancelFrom, 'swing buffered in a roll starts on roll tick 12');
    s2 = mk(fault); log = steps(s2, 30, (s, k) => I(s, { roll: k === 0, mx: 1, swing: k + 1 === pressAt - 1 }));
    eq(first(log, 'swing'), undefined, 'a press that expired before roll tick 12 starts nothing');
    // distance: 11 ticks at speed, then easing down
    const s3 = mk(fault), x0 = s3.player.x; steps(s3, R.immune, (s, k) => I(s, { roll: k === 0, mx: 1 })); near(s3.player.x - x0, R.speed * R.immune, 1e-6, 'roll distance over the immune ticks');
    out.push(`roll ${R.ticks}`);
  }
  { // move: full speed after accelTicks of input, stopped stopTicks after release
    const M = ref.bram.move, sim = mk(fault); steps(sim, M.accelTicks, (s) => I(s, { mx: 1 })); near(sim.player.vx, M.speed, 1e-9, 'speed after accelTicks');
    const s2 = mk(fault); steps(s2, M.accelTicks - 1, (s) => I(s, { mx: 1 })); need(s2.player.vx < M.speed - 1e-9, 'full speed came early');
    steps(sim, M.stopTicks, (s) => I(s)); eq(sim.player.vx, 0, 'stopped after stopTicks');
    out.push(`move ${M.speed}`);
  }
  { // fire: one shell, 7 pellets alive 18 ticks, 22 ticks between shots, a cloud alive 150, recoil 8 px
    const W = ref.blunderbuss, sim = mk(fault), x0 = sim.player.x;
    const log = steps(sim, 60, (s, k) => I(s, { fire: k === 0 || k === 5 || k === W.cooldown - 1 || k === W.cooldown }));
    const fires = all(log, 'fire'); eq(fires.length, 2, 'shots fired (one refused by the cooldown)'); eq(fires[1].tick - fires[0].tick, W.cooldown, 'ticks between shots');
    eq(sim.player.ammo, (W.shells - 2) * 3, 'shells after two shots');
    const s2 = mk(fault); s2.step(I(s2, { fire: true })); eq(s2.shots.filter((s) => s.alive && s.kind === 'pellet').length, W.pellets, 'pellets');
    near(s2.player.x - x0, -W.recoil.dist * ((W.recoil.ticks - 0) ** 2 - (W.recoil.ticks - 1) ** 2) / W.recoil.ticks ** 2, 1e-6, 'recoil on the first tick');
    let life = 0; while (s2.shots.some((s) => s.alive && s.kind === 'pellet') && life < 100) { s2.step(I(s2)); life++; } eq(life, W.life - 1, 'pellet life (ticks after the firing tick)');
    const s3 = mk(fault); const l3 = steps(s3, W.cloud.life + 5, (s, k) => I(s, { fire: k === 0 })); const c = first(l3, 'cloud'), ce = first(l3, 'cloud_end'); eq(ce.tick - c.tick + 1, W.cloud.life, 'cloud life (ticks alive, its first included)');
    eq(c.r, W.cloud.r0, 'cloud starts at r0');
    out.push(`fire cd ${W.cooldown}`);
  }
  { // shove: 10 ticks, 44 px in the open, cooldown 270
    const S = ref.bram.shove, sim = mk(fault), x0 = sim.player.x; let end = -1;
    for (let k = 0; k < 30 && end < 0; k++) { sim.step(I(sim, { shove: k === 0 })); if (sim.player.state === 'free') end = sim.tick; }
    eq(end, S.ticks, 'shove length'); near(sim.player.x - x0, S.dist, 1e-6, 'shove distance');
    const log = steps(sim, S.cooldown + 5, (s, k) => I(s, { shove: k === S.cooldown - S.ticks - 1 || k === S.cooldown - S.ticks }));
    eq(all(log, 'shove').length, 1, 'shove cooldown (one press refused, one accepted)'); eq(first(log, 'shove').tick, S.cooldown + 1, 'shove ready after cooldown');
  }
  return out.join(', ');
}
group('timing', timingCheck, [
  { name: 'swing 1 active 6 in the sim', fault: (c) => { c.hedge_cleaver.swings[0].active = 6; } },
  { name: 'roll 17 ticks', fault: (c) => { c.bram.roll.ticks = 17; } },
  { name: 'fire cooldown 21', fault: { blunderbuss: { cooldown: 21 } } },
  { name: 'string lapses at 23', fault: { hedge_cleaver: { lapse: 23 } } },
  { name: 'roll cancel from tick 11', fault: { bram: { roll: { cancelFrom: 11 } } } },
]);

// 4. immunity windows: roll ticks 1-11, 60 ticks after a hit, the shove while it moves
function immunityCheck(fault) {
  const R = ref.bram.roll;
  for (let k = 1; k <= R.ticks; k++) {
    const sim = mk(fault); let s = null;
    for (let t = 1; t <= k; t++) { if (t === k) { const p = sim.player; s = shotAt(sim, 'hard', p.x, p.y - 10); } sim.step(I(sim, { roll: t === 1, mx: 1 })); }
    kill(sim, s); sim.step(I(sim));
    eq(sim.player.hp < ref.bram.hp, k > R.immune, `roll tick ${k}: hurt`);
  }
  const H = ref.bram.hurt.immune;
  for (const [gap, want] of [[H - 1, false], [H + 1, true]]) { // world freeze of 7 holds the clock: count world steps
    const sim = mk(fault); let s = shotAt(sim, 'hard', sim.player.x, sim.player.y - 10); sim.step(I(sim)); eq(sim.player.hp, ref.bram.hp - 1, 'first hit');
    let n = 0; while (n < gap) { const w = sim.worldSteps; sim.step(I(sim)); if (sim.worldSteps > w) n++; }
    s = shotAt(sim, 'hard', sim.player.x, sim.player.y - 10); sim.step(I(sim)); kill(sim, s);
    eq(sim.player.hp === ref.bram.hp - 2, want, `second hit ${gap} world steps later`);
  }
  for (let k = 1; k <= ref.bram.shove.ticks + 1; k++) {
    const sim = mk(fault); let s = null;
    for (let t = 1; t <= k; t++) { if (t === k) s = shotAt(sim, 'hard', sim.player.x, sim.player.y - 10); sim.step(I(sim, { shove: t === 1 })); }
    kill(sim, s); sim.step(I(sim));
    eq(sim.player.hp < ref.bram.hp, k > ref.bram.shove.ticks, `shove tick ${k}: hurt`);
  }
  return `roll 1-${R.immune}, after a hit ${H}, shove 1-${ref.bram.shove.ticks}`;
}
group('immunity', immunityCheck, [
  { name: 'roll immune through tick 12', fault: { bram: { roll: { immune: 12 } } } },
  { name: 'hurt immunity 62', fault: { bram: { hurt: { immune: 62 } } } },
  { name: 'shove immune one tick short', fault: (c) => { c.bram.shove.ticks = 9; } },
]);

// 5. parry geometry and timing
function parryCheck(fault) {
  const S = ref.hedge_cleaver.swings[0], P = ref.hedge_cleaver.parry, R = S.reach + P.reachPad, half = (S.half + P.halfPad) * DEG;
  /** a stationary gold orb present only during the swing's tick t, at polar (d, a) from the chest; was it parried? */
  function tryAt(t, d, a, kind = 'gold') {
    const sim = mk(fault, { room: openRoom() }); let s = null, got = false;
    for (let k = 1; k <= 30; k++) {
      if (k === t) { const p = sim.player; s = shotAt(sim, kind, p.x + dcos(a) * d, p.y - 10 + dsin(a) * d); }
      const ev = sim.step(I(sim, { swing: k === 1 }));
      if (ev.some((e) => e.type === 'parry')) got = true;
      if (k === t && s && !s.friendly) kill(sim, s);
    }
    return got;
  }
  const W = S.wind, A = S.active, late = W + 4; // active tick 4: the step is done
  eq(tryAt(late, R - 1, 0), true, 'inside reach');
  eq(tryAt(late, R + 1, 0), false, 'just past reach + pad');
  eq(tryAt(late, 20, half - 1 * DEG), true, 'inside half + pad');
  eq(tryAt(late, 20, -half + 1 * DEG), true, 'inside half + pad, the other side');
  eq(tryAt(late, 20, half + 1 * DEG), false, 'just outside half + pad');
  eq(tryAt(W - P.windTicks, 20, 0), false, 'too early: wind tick before the window');
  eq(tryAt(W - P.windTicks + 1, 20, 0), true, 'first window tick (late wind)');
  eq(tryAt(W + A, 20, 0), true, 'last active tick');
  eq(tryAt(W + A + 1, 20, 0), false, 'too late: first recover tick');
  eq(tryAt(late, 20, 0, 'hard'), false, 'a hard shot cannot be struck');
  { // the slug: speed x2.2 (at least 4), aimed at the enemy that fired it, makes one shell, cuts the shove cooldown
    const sim = mk(fault, { room: openRoom() }); const ei = sim.spawn('surveyor', 300, 200); sim.player.ammo = 0; sim.player.shoveCd = 200;
    const s = spawnShot(sim, 'gold', sim.player.x + 20, sim.player.y - 10, Math.PI, 1.7, 4, false, ei);
    let log = []; for (let k = 0; k < 8; k++) for (const e of sim.step(I(sim, { swing: k === 0 }))) log.push({ ...e });
    const pr = first(log, 'parry'); need(pr, 'orb from a surveyor not parried'); eq(pr.d, ei, 'slug seeks the enemy that fired it');
    near(Math.sqrt(s.vx * s.vx + s.vy * s.vy), Math.max(P.minSpeed, 1.7 * P.speedMul), 1e-9, 'slug speed');
    eq(sim.player.ammo, P.shellThirds, 'shells from a parry'); need(sim.player.shoveCd <= 200 - ref.bram.shove.parryCut, 'parry cuts the shove cooldown');
    eq(s.stop > 0 || log.some((e) => e.type === 'freeze' && e.k === 'parry'), true, 'parry holds the shot and the world');
  }
  return `reach ${R}, half ${(S.half + P.halfPad)} deg, window wind ${W - P.windTicks + 1}..active ${W + A}`;
}
group('parry', parryCheck, [
  { name: 'reach pad 8', fault: { hedge_cleaver: { parry: { reachPad: 8 } } } },
  { name: 'half pad 12', fault: { hedge_cleaver: { parry: { halfPad: 12 } } } },
  { name: 'window opens 3 wind ticks early', fault: { hedge_cleaver: { parry: { windTicks: 3 } } } },
  { name: 'parry makes 2 thirds', fault: { hedge_cleaver: { parry: { shellThirds: 2 } } } },
]);

// 6. shell economy arithmetic
function shellCheck(fault) {
  const W = ref.blunderbuss, cap = W.shells * 3, H = ref.hedge_cleaver;
  const sim = mk(fault, { props: { dummy: true }, room: (() => { const r = openRoom(); r.props.push({ type: 'dummy', x: 180, y: 200 }); return r; })() });
  eq(sim.player.ammo, cap, 'starts full');
  steps(sim, 1, (s) => I(s, { fire: true, ax: 150, ay: 0 })); eq(sim.player.ammo, cap - 3, 'a shot costs one shell');
  steps(sim, 30, (s, k) => I(s, { swing: k === 0, ax: 180, ay: 190 })); eq(sim.player.ammo, cap - 3 + H.shellThirdsPerHit, 'a swing hit makes a third');
  sim.player.ammo = cap; steps(sim, 30, (s, k) => I(s, { swing: k === 0, ax: 180, ay: 190 })); eq(sim.player.ammo, cap, 'capped at the capacity');
  sim.player.ammo = 2; const log = steps(sim, 2, (s, k) => I(s, { fire: k === 0, ax: 400 }));
  eq(all(log, 'fire').length, 0, 'no shot below one shell'); eq(all(log, 'dry').length, 1, 'a dry click instead'); eq(sim.player.ammo, 2, 'a dry click costs nothing');
  near(sim.player.shells, 2 / 3, 1e-12, 'shells carries the fraction');
  return `cap ${cap / 3}, hit +1/3, parry +${H.parry.shellThirds}/3`;
}
group('shells', shellCheck, [
  { name: 'a hit makes 2 thirds', fault: { hedge_cleaver: { shellThirdsPerHit: 2 } } },
  { name: 'five shells', fault: { blunderbuss: { shells: 5 } } },
]);

// 7. powder stacking caps
function dummyRoom(spots) { const r = openRoom(); for (const [x, y] of spots) r.props.push({ type: 'dummy', x, y }); return r; }
function powderCheck(fault) {
  const sim = mk(fault, { props: { dummy: true }, room: dummyRoom([[185, 200]]) }), d = sim.enemies[sim.dummy.enemy];
  const shoot = () => { steps(sim, ref.blunderbuss.cooldown + 1, (s, k) => I(s, { fire: k === 0, ax: 185, ay: 190 })); };
  shoot(); eq(d.powder, ref.blunderbuss.powderPerBlast, 'one point-blank blast adds powderPerBlast');
  shoot(); eq(d.powder, ref.powder.maxStacks, 'a second blast fills to the cap');
  shoot(); eq(d.powder, ref.powder.maxStacks, 'stays at the cap');
  return `${ref.blunderbuss.powderPerBlast} per blast, ${ref.powder.maxStacks} on a body`;
}
group('powder', powderCheck, [
  { name: '3 per blast', fault: { blunderbuss: { powderPerBlast: 3 } } },
  { name: 'cap 4', fault: { powder: { maxStacks: 4 } } },
]);

// 8. detonation damage and the 4-tick delayed chain
function detCheck(fault) {
  const D = ref.powder.det, sim = mk(fault, { props: { dummy: true }, room: dummyRoom([[300, 150], [300 + 40, 150], [300 + 80, 150]]) });
  const ds = sim.enemies.filter((e) => e.alive && e.kind === 'dummy'); eq(ds.length, 3, 'three dummies');
  ds[0].powder = 3; ds[1].powder = 1; ds[2].powder = 0;
  const hp0 = ds.map((e) => e.hp);
  sim.spark(ds[0].x, ds[0].y - ds[0].lift, 0);
  let log = steps(sim, 12, (s) => I(s, { ax: 0, ay: 0 }));
  const dets = all(log, 'detonate'); eq(dets.length, 2, 'detonations'); eq(dets[0].n, 3, 'first blast stacks'); eq(dets[0].r, D.r0 + D.rPerStack * 3, 'blast radius');
  eq(dets[1].tick - dets[0].tick, ref.powder.chainDelay, 'chain delay'); eq(dets[1].d, 2, 'chained blast depth');
  eq(hp0[0] - ds[0].hp, D.dmgPerStack * 3 + D.splashPerStack * 1, 'powdered body: its own blast plus the neighbour\'s splash');
  eq(hp0[1] - ds[1].hp, D.splashPerStack * 3 + D.dmgPerStack * 1, 'neighbour: splash then its own detonation');
  need(ds[1].powder === 0 && ds[0].powder === 0, 'stacks cleared');
  // a cloud: a spark inside goes off for 18, a powdered body in reach chains 4 ticks later; Bram is never hurt by his own powder
  const s2 = mk(fault, { props: { dummy: true }, room: dummyRoom([[200, 200]]) }), dd = s2.enemies[s2.dummy.enemy]; dd.powder = 2;
  s2.player.x = 200; s2.player.y = 215;
  const z = s2.zones[0]; Object.assign(z, { alive: true, x: 200, y: 180, r: 16, r0: 16, r1: 16, grow: 0, t: 0, life: 99, gen: 1, src: 'test' }); s2.zoneN = 1;
  s2.spark(200, 180, -1); log = steps(s2, 8, (s) => I(s, { ax: 0, ay: 0 }));
  const cb = first(log, 'cloud_blast'), d2 = first(log, 'detonate'); need(cb && d2, 'cloud blast then the body');
  eq(d2.tick - cb.tick, ref.powder.chainDelay, 'cloud to body delay'); eq(s2.player.hp, ref.bram.hp, 'own powder never hurts Bram');
  eq(hp0[0] - dd.hp, ref.powder.cloudBlast.dmg + D.dmgPerStack * 2, 'cloud blast damage then detonation');
  return `${D.dmgPerStack}/stack, splash ${D.splashPerStack}/stack, delay ${ref.powder.chainDelay}`;
}
group('detonation', detCheck, [
  { name: 'chain delay 3', fault: { powder: { chainDelay: 3 } } },
  { name: 'two less per stack', fault: (c) => { c.powder.det.dmgPerStack -= 2; } },
  { name: 'radius per stack 4', fault: { powder: { det: { rPerStack: 4 } } } },
  { name: 'cloud blast 17', fault: { powder: { cloudBlast: { dmg: 17 } } } },
]);

// 9. chain caps: depth and blasts per tick
function capCheck(fault) {
  const C = makeContent(fault), maxD = ref.powder.maxDepth;
  { // a line of 12 powdered dummies 30 px apart: the chain stops at depth maxDepth
    const spots = []; for (let i = 0; i < 12; i++) spots.push([60 + i * 30, 100]);
    const sim = mk(fault, { props: { dummy: true }, room: dummyRoom(spots) }); for (const e of sim.enemies) if (e.alive) e.powder = 1;
    const e0 = sim.enemies.find((e) => e.alive && e.x === 60); sim.spark(e0.x, e0.y - e0.lift, sim.enemies.indexOf(e0));
    const log = steps(sim, 60, (s) => I(s, { ax: 0, ay: 0 })); const dets = all(log, 'detonate');
    eq(Math.max(...dets.map((d) => d.d)), maxD, 'deepest blast'); eq(dets.length, maxD, 'blasts in the line');
  }
  { // 80 powdered dummies packed in a ring round one: one spark, then 79 blasts due on one tick: 64 resolve, the rest are dropped and counted
    const spots = [[272, 160]]; for (let i = 0; i < 79; i++) { const a = (i / 79) * Math.PI * 2; spots.push([272 + Math.round(dcos(a) * 20), 160 + Math.round(dsin(a) * 20)]); }
    const over = typeof fault === 'function' ? (c) => { fault(c); c.sim.pools.enemies = 100; } : { ...(fault || {}), sim: { pools: { enemies: 100 } } };
    const sim = mk(over, { props: { dummy: true }, room: dummyRoom(spots) }); for (const e of sim.enemies) if (e.alive) e.powder = 1;
    eq(sim.enemies.filter((e) => e.alive).length, 80, 'dummies placed');
    sim.spark(272, 150, 0); steps(sim, 20, (s) => I(s, { ax: 0, ay: 0 }));
    eq(sim.stats.maxBlastsTick, ref.powder.maxBlastsPerTick, 'most blasts in a tick'); eq(sim.stats.blastDrop, 79 - ref.powder.maxBlastsPerTick, 'dropped and counted');
  }
  return `depth ${maxD}, ${ref.powder.maxBlastsPerTick} a tick`;
}
group('chain caps', capCheck, [
  { name: 'depth 7', fault: { powder: { maxDepth: 7 } } },
  { name: '65 a tick', fault: { powder: { maxBlastsPerTick: 65 } } },
]);

// 10. fire: deterministic spread, burnout to ash, water and cut cells stop it
function fireRoom(barrier) { // a 40x8 cell strip of tall grass with a 2-cell barrier column at cells 20-21
  const r = openRoom(); fillMat(r, 64, 64, 160, 32, MAT.GRASS); if (barrier === 'water') fillMat(r, 144, 64, 8, 32, MAT.WATER); r.spawn = { x: 400, y: 250 }; return r;
}
function burnStrip(fault, seed, barrier, patch) {
  const sim = mk(fault, { seed, room: fireRoom(barrier) });
  if (barrier === 'cut') for (let cy = 16; cy < 24; cy++) for (const cx of [36, 37]) sim.grid.state[cy * sim.grid.cw + cx] = CS.CUT;
  if (patch) patch(sim);
  lightDisc(sim, 70, 80, 3);
  const trace = []; let maxT = 0;
  for (let k = 0; k < 600; k++) { sim.step(I(sim, { ax: 0, ay: 0 })); if (k % 20 === 0) trace.push(sim.hash()); if (sim.grid.burning) maxT = k; }
  return { sim, trace };
}
function fireCheck(fault) {
  const F = ref.fire, a = burnStrip(fault, 7, null, fault && fault.patch), b = burnStrip(fault, 7, null), c = burnStrip(fault, 8, null);
  eq(a.trace.join(), b.trace.join(), 'same seed burns the same way');
  need(a.trace.join() !== c.trace.join(), 'another seed burns another way');
  const g = a.sim.grid; let ash = 0, grass = 0; for (let i = 0; i < g.state.length; i++) if (g.mat[i] === MAT.GRASS) { grass++; if (g.state[i] === CS.ASH) ash++; }
  eq(ash, grass, 'every grass cell burnt to ash'); eq(g.burning, 0, 'nothing still burning');
  { // the state byte and the burn length of one cell
    const sim = mk(fault, { room: fireRoom(null) }), i = 20 * sim.grid.cw + 18; lightDisc(sim, 18 * 4 + 2, 20 * 4 + 2, 1); sim.step(I(sim)); sim.step(I(sim));
    need(sim.grid.state[i] >= CS.BURN, 'lit cell is burning'); eq(sim.grid.state[i], CS.BURN + Math.ceil(sim.grid.burnT[i] / 2), 'state byte = 16 + ticks left / 2');
    let n = 0; while (sim.grid.state[i] >= CS.BURN && n < 400) { sim.step(I(sim)); n++; } need(n + 2 >= F.burnMin && n + 2 <= F.burnMax, `burn length ${n + 2} outside ${F.burnMin}-${F.burnMax}`);
  }
  for (const bar of ['water', 'cut']) {
    const r = burnStrip(fault, 7, bar), g2 = r.sim.grid; let right = 0;
    for (let cy = 16; cy < 24; cy++) for (let cx = 38; cx < 56; cx++) if (g2.state[cy * g2.cw + cx] === CS.ASH || g2.state[cy * g2.cw + cx] >= CS.BURN) right++;
    eq(right, 0, `${bar} column stops the fire`);
  }
  return `burn ${F.burnMin}-${F.burnMax}, spread ${F.spreadMin}-${F.spreadMax}`;
}
group('fire', fireCheck, [
  { name: 'spread draws from another source now and then (patched rng)', fault: { patch: (sim) => { const r = new Rng(99, 'x'); let n = 0; const o = sim.rng.grid.int.bind(sim.rng.grid); sim.rng.grid.int = (a, b) => (++n % 50 === 0 ? r.int(a, b) : o(a, b)); } } },
  { name: 'burns too long (151-200)', fault: { fire: { burnMin: 151, burnMax: 200 } } },
  { name: 'barrier made of grass (a check that cannot see a breach fails here)', fault: { barrierGrass: true }, custom: (fault) => { const r = burnStrip(null, 7, null), g2 = r.sim.grid; let right = 0; for (let cy = 16; cy < 24; cy++) for (let cx = 38; cx < 56; cx++) if (g2.state[cy * g2.cw + cx] === CS.ASH) right++; eq(right, 0, 'grass column stops the fire'); } },
]);

// 11. the Surveyor: its loop and the attack token
function surveyorCheck(fault) {
  const K = ref.surveyor;
  const sim = mk(fault, { room: openRoom() }); const ei = sim.spawn('surveyor', 260, 190);
  const log = steps(sim, 400, (s) => I(s, { ax: 0, ay: 0 })); const ev = (k, n = 0) => all(log, 'enemy_state').filter((e) => e.id === ei && e.k === k)[n];
  const pl = ev('plant'), am = ev('aim'), fi = ev('fire'), re = ev('rest'), mv = ev('move');
  need(pl && am && fi && re && mv, 'states: ' + all(log, 'enemy_state').map((e) => e.k).join(','));
  eq(am.ws - pl.ws, K.plant, 'plant ticks'); eq(fi.ws - am.ws, K.aim, 'aim ticks'); eq(re.ws - fi.ws, K.fireTicks, 'fire ticks'); eq(mv.ws - re.ws, K.rest, 'rest ticks (world steps: a hit on Bram freezes the world)');
  const lock = first(log, 'enemy_lock'), tell = first(log, 'enemy_tell'); eq(lock.tick - am.tick, K.lockAt, 'lock on aim tick lockAt'); eq(tell.d, lock.tick, 'the tell says when it locks');
  const shots = all(log, 'shot').filter((e) => e.tick === fi.tick + 1);
  eq(shots.length, K.orbs.n, 'orbs per volley'); eq(shots.filter((s) => s.k === 'gold').length, K.orbs.gold.length, 'gold orbs'); eq(shots[1].k, 'gold', 'the centre one is gold');
  near(Math.abs(shots[2].dir - shots[0].dir), 2 * K.orbs.spread * DEG, 1e-9, 'orb spread');
  const cl = all(log, 'cloud').find((e) => e.k === 'surveyor'); eq(cl.r, K.cloud.r, 'lens cloud radius'); eq(cl.n, K.cloud.life, 'lens cloud life');
  // tokens: three Surveyors in the band; never two in plant or aim
  const s2 = mk(fault, { room: openRoom(), loadout: { hp: 999 } }); for (const [x, y] of [[260, 190], [150, 80], [230, 290]]) s2.spawn('surveyor', x, y);
  let most = 0, aims = 0; for (let k = 0; k < 1500; k++) { s2.step(I(s2, { ax: 0, ay: 0 })); const n = s2.enemies.filter((e) => e.alive && (e.state === 'aim' || e.state === 'plant')).length; if (n > most) most = n; if (s2.events.some((e) => e.type === 'enemy_tell')) aims++; }
  eq(most, ref.sim.tokens.aim, 'most Surveyors planting or aiming at once'); need(aims >= 6, `only ${aims} aims in 1500 ticks`);
  // its own orb, struck back, stuns it
  const s3 = mk(fault, { room: openRoom() }); const e3 = s3.spawn('surveyor', 300, 190); const o = spawnShot(s3, 'gold', s3.player.x + 20, s3.player.y - 10, Math.PI, 1.7, 4, false, e3);
  const l3 = steps(s3, 120, (s, k) => I(s, { swing: k === 0 })); const st = first(l3, 'enemy_stun'); need(st, 'no stun'); eq(st.n, K.stun, 'stun ticks');
  return `plant ${K.plant} aim ${K.aim} (lock ${K.lockAt}) rest ${K.rest}, token ${ref.sim.tokens.aim}`;
}
group('surveyor', surveyorCheck, [
  { name: 'two tokens', fault: { sim: { tokens: { aim: 2 } } } },
  { name: 'aim 40 in the sim', fault: (c) => { c.surveyor.aim = 40; } },
  { name: 'all orbs gold', fault: { surveyor: { orbs: { gold: [0, 1, 2] } } } },
  { name: 'stun 50', fault: { surveyor: { stun: 50 } } },
]);

// 12. hit-stop: longest wins, never adds, at most one new stop per 4 ticks, knockback after the stop, only his own blows stop Bram
function stopCheck(fault) {
  const C = makeContent(fault), gap = C.feel.stopGap, fake = { tick: 0, C };
  const o = { stop: 0, stopAt: -99 };
  fake.tick = 10; applyStop(fake, o, 2); eq(o.stop, 2, 'a stop begins');
  fake.tick = 11; applyStop(fake, o, 4); eq(o.stop, 4, 'the longer wins'); applyStop(fake, o, 3); eq(o.stop, 4, 'never adds, never shortens');
  o.stop = 0; fake.tick = 10 + ref.feel.stopGap - 1; applyStop(fake, o, 2); eq(o.stop, 0, 'no new stop within the gap');
  fake.tick = 10 + ref.feel.stopGap; applyStop(fake, o, 2); eq(o.stop, 2, 'a new stop after the gap');
  { // through the sim: two hits on one tick on a dummy -> the longest, not the sum
    const sim = mk(fault, { props: { dummy: true }, room: dummyRoom([[300, 200]]) }), d = sim.enemies[sim.dummy.enemy];
    sim.hit(sim.dummy.enemy, 1, 'third'); sim.hit(sim.dummy.enemy, 1, 'light'); sim.step(I(sim)); eq(d.stop, ref.feel.hits.third.stop, 'two hits in one tick: the longest');
  }
  { // knockback starts after the stop: a surveyor struck by the third swing holds still for the stop, then moves
    const sim = mk(fault, { room: openRoom() }); const ei = sim.spawn('surveyor', 175, 200), e = sim.enemies[ei];
    sim.hit(ei, 1, 'third'); sim.step(I(sim, { ax: 0, ay: 0 })); const x0 = e.x, y0 = e.y; const st = e.stop; eq(st, ref.feel.hits.third.stop, 'stop on the victim');
    for (let k = 0; k < st; k++) { sim.step(I(sim, { ax: 0, ay: 0 })); } eq(e.x === x0 && e.y === y0, true, 'no knockback during the stop');
    sim.step(I(sim, { ax: 0, ay: 0 })); need(e.x !== x0 || e.y !== y0, 'knockback after the stop');
  }
  { // pellets never stop Bram; his swing does
    const sim = mk(fault, { props: { dummy: true }, room: dummyRoom([[185, 200]]) });
    sim.step(I(sim, { fire: true, ax: 185, ay: 190 })); sim.step(I(sim, { ax: 185, ay: 190 })); eq(sim.player.stop, 0, 'pellets do not stop Bram');
    const s2 = mk(fault, { props: { dummy: true }, room: dummyRoom([[180, 200]]) }); let seen = 0;
    for (let k = 0; k < 12; k++) { s2.step(I(s2, { swing: k === 0, ax: 180, ay: 190 })); if (s2.player.stop > seen) seen = s2.player.stop; }
    eq(seen, ref.feel.hits.light.stop, 'his own swing stops him');
  }
  return `gap ${ref.feel.stopGap}`;
}
group('hit-stop', stopCheck, [
  { name: 'gap 0', fault: { feel: { stopGap: 0 } } },
  { name: 'third swing stop 6', fault: (c) => { c.feel.hits.third.stop = 6; } },
  { name: 'light swing stop 3', fault: { feel: { hits: { light: { stop: 3 } } } } },
]);

// 13. fairness counters
function fairCheck(fault) {
  { // a shot that appears on top of Bram is unfair; one that flies 100 px is not
    const s1 = mk(fault, { room: openRoom() }); shotAt(s1, 'hard', s1.player.x, s1.player.y - 10).warn = 0; s1.step(I(s1)); eq(s1.fair.unfair, 1, 'a shot seen for 0 ticks');
    const s2 = mk(fault, { room: openRoom() }); const s = spawnShot(s2, 'hard', s2.player.x + 100, s2.player.y - 10, Math.PI, 1.7, 4, false, -1); s.warn = 0;
    for (let k = 0; k < 90 && s2.player.hp === ref.bram.hp; k++) s2.step(I(s2)); eq(s2.player.hp, ref.bram.hp - 1, 'the far shot lands'); eq(s2.fair.unfair, 0, 'a shot seen for ~55 ticks is fair');
  }
  { // trapped: Bram in the middle of a burning field
    const r = openRoom(); fillMat(r, 32, 32, 480, 256, MAT.GRASS); const sim = mk(fault, { room: r }); lightDisc(sim, 150, 200, 120);
    for (let k = 0; k < 120 && sim.player.hp === ref.bram.hp; k++) sim.step(I(sim)); need(sim.player.hp < ref.bram.hp, 'fire hurt him'); eq(sim.fair.trapped, 1, 'trapped counted');
    const r2 = openRoom(); fillMat(r2, 140, 190, 20, 20, MAT.GRASS); const s2 = mk(fault, { room: r2 }); lightDisc(s2, 150, 200, 14);
    for (let k = 0; k < 120 && s2.player.hp === ref.bram.hp; k++) s2.step(I(s2)); need(s2.player.hp < ref.bram.hp, 'small fire hurt him'); eq(s2.fair.trapped, 0, 'open ground near: not trapped');
    // grace: the first hit from fire comes after playerGrace ticks standing in it
    const r3 = openRoom(); fillMat(r3, 140, 190, 20, 20, MAT.GRASS); const s3 = mk(fault, { room: r3 }); lightDisc(s3, 150, 200, 14); s3.step(I(s3)); s3.step(I(s3)); let n = 0;
    while (s3.player.hp === ref.bram.hp && n < 200) { s3.step(I(s3)); n++; } eq(n + 2, ref.fire.playerGrace + 1, 'hurt on the tick after playerGrace ticks in fire');
  }
  return `warn ${ref.sim.unfairWarn}, trapped r ${ref.fire.trappedR}`;
}
group('fairness', fairCheck, [
  { name: 'unfair threshold 0', fault: { sim: { unfairWarn: 0 } } },
  { name: 'trapped radius 0', fault: { fire: { trappedR: 0 } } },
  { name: 'grace one tick shorter', fault: (c) => { c.fire.playerGrace -= 1; } },
]);

// 14. determinism: six seeded games twice; rolling trace every 20 ticks; consuming events changes nothing
import { BOTS, playFight } from './bots/index.mjs';
function game(seed, k, opts = {}) {
  const res = playFight({ seed, bot: Object.keys(BOTS)[k % Object.keys(BOTS).length], foes: 1 + (k % 3), ticks: 2400, trace: 20, content: opts.content, consume: opts.consume, tamper: opts.tamper, fire: true });
  return res.trace;
}
function detmCheck(fault) {
  const f = fault || {};
  for (let k = 0; k < 6; k++) {
    const seed = 1000 + k * 7, a = game(seed, k), b = game(seed, k, { tamper: f.tamper, consume: f.consume });
    const at = a.findIndex((v, j) => v !== b[j]); need(at < 0 && a.length === b.length, `seed ${seed}: traces part at sample ${at} (tick ${at * 20})`);
    const c = game(seed, k, { consume: (ev) => { const keep = []; for (const e of ev) keep.push({ ...e }); return keep; } }); eq(c.join(), a.join(), `seed ${seed}: reading events changed the game`);
  }
  const a = game(1000, 0), b = game(1007, 0); need(a.join() !== b.join(), 'two seeds play the same game');
  return '6 seeds x2, trace every 20 ticks';
}
group('determinism', detmCheck, [
  { name: 'one hp of damage from nowhere at tick 300 (the rolling trace sees it)', fault: { tamper: (sim) => { if (sim.tick === 300) { const e = sim.enemies.find((q) => q.alive && q.kind === 'surveyor'); if (e) e.hp -= 1; } } } },
  { name: 'an event reader that writes back', fault: { consume: (ev, sim) => { if (ev.length) sim.fx.trauma = 0; } } },
  { name: 'ai stream disturbed once', fault: { tamper: (sim) => { if (sim.tick === 500) sim.rng.ai.next(); } } },
]);

// 15. the event table: closed, emitted words are listed, the log lists the same words
function eventsCheck(fault) {
  const src = (fault && fault.src) || fs.readdirSync(path.join(ROOT, 'src/game')).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8')).join('\n');
  const used = new Set([...src.matchAll(/emit\(sim, '([a-z_]+)'/g)].map((m) => m[1]));
  for (const u of used) need(u in EVENTS, `emitted but not listed: ${u}`);
  const want = ['swing', 'swing_hit', 'mow', 'fire', 'shell', 'pellet_hit', 'powder', 'cloud', 'spark', 'detonate', 'cloud_blast', 'ignite', 'burnout', 'shot', 'shot_end', 'parry', 'slug_hit', 'roll', 'shove', 'shove_hit', 'step', 'enemy_state', 'enemy_tell', 'enemy_lock', 'enemy_fire', 'enemy_hurt', 'enemy_stun', 'enemy_die', 'player_hurt', 'player_die', 'freeze', 'prop_hit'];
  for (const w of want) need(w in EVENTS, `required event missing: ${w}`);
  for (const k of Object.keys(EVENTS)) need(used.has(k), `listed but never emitted: ${k}`);
  let threw = false; try { await_emit(mk()); } catch { threw = true; } need(threw, 'emit accepted an unknown type');
  const doc = path.join(ROOT, 'docs/agents/sim.md');
  const docText = fault && fault.doc ? fault.doc(fs.readFileSync(doc, 'utf8')) : fs.existsSync(doc) ? fs.readFileSync(doc, 'utf8') : null;
  need(docText !== null && /<!-- events -->/.test(docText), 'docs/agents/sim.md has no event table between the markers');
  if (docText !== null) { const t = docText, m = t.match(/<!-- events -->([\s\S]*?)<!-- \/events -->/); if (m) { const words = new Set([...m[1].matchAll(/^\| `([a-z_]+)`/gm)].map((x) => x[1])); for (const k of Object.keys(EVENTS)) need(words.has(k), `docs/agents/sim.md does not list ${k}`); for (const w of words) need(w in EVENTS, `docs/agents/sim.md lists ${w}, the code does not`); } }
  return `${Object.keys(EVENTS).length} types`;
}
import { emit as emitRaw } from '../src/game/events.js';
function await_emit(sim) { emitRaw(sim, 'no_such_event', 0, 0); }
group('events', eventsCheck, [
  { name: 'a source that emits an unlisted word', fault: { src: "emit(sim, 'swing', 0); emit(sim, 'teleport', 1)" } },
  { name: 'the doc drops a row', fault: { doc: (t) => t.replace(/^\| `mow` .*\n/m, '') } },
  { name: 'the doc lists a word the code lacks', fault: { doc: (t) => t.replace('<!-- /events -->', '| `teleport` | made up |\n<!-- /events -->') } },
  { name: 'the doc loses its table', fault: { doc: (t) => t.replace('<!-- events -->', '') } },
  { name: 'a listed word nothing emits', fault: { src: Object.keys(EVENTS).filter((k) => k !== 'pitch').map((k) => `emit(sim, '${k}'`).join('\n') } },
]);

// =====================================================================================================================
const rows = []; let failed = 0;
const t0 = Date.now();
for (const g of groups) {
  if (ONLY && !g.name.includes(ONLY)) continue;
  const t = Date.now(); let ok = true, detail = '';
  try { detail = g.check(null) || ''; } catch (e) { ok = false; detail = e instanceof Fail ? e.message : e.stack.split('\n').slice(0, 3).join(' | '); }
  const ctl = []; for (const c of g.controls) {
    let caught = false, why = '';
    try { if (c.custom) c.custom(c.fault); else g.check(c.fault); } catch (e) { caught = true; why = e instanceof Fail ? e.message : 'threw: ' + e.message; }
    ctl.push({ name: c.name, caught, why }); if (!caught) ok = false;
  }
  if (!ok) failed++;
  rows.push({ group: g.name, ok, ms: Date.now() - t, detail, ctl });
}
const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n);
console.log(pad('group', 14) + pad('result', 8) + pad('controls', 10) + pad('ms', 7) + 'detail');
for (const r of rows) {
  console.log(pad(r.group, 14) + pad(r.ok ? 'ok' : 'FAIL', 8) + pad(`${r.ctl.filter((c) => c.caught).length}/${r.ctl.length}`, 10) + pad(String(r.ms), 7) + r.detail);
  for (const c of r.ctl) if (!QUIET || !c.caught) console.log('    ' + (c.caught ? 'caught ' : 'MISSED ') + c.name + (c.caught ? '  <- ' + c.why : '  (the check passed with the fault planted)'));
}
console.log(`${rows.length} groups, ${failed} failed, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
