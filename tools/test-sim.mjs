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
const I = (sim, o = {}) => ({ ...NO_INPUT, ax: sim.player.x + 100, ay: sim.player.y - LIFT, ...o });
function steps(sim, n, f) { const log = []; for (let k = 0; k < n; k++) { const ev = sim.step(f ? f(sim, k) : I(sim)); for (const e of ev) log.push({ ...e, ws: sim.worldSteps }); } return log; }
const first = (log, type, pred) => log.find((e) => e.type === type && (!pred || pred(e)));
const all = (log, type) => log.filter((e) => e.type === type);
/** a stationary hostile shot at (x, y), present from now on */
function shotAt(sim, kind, x, y, r = 4) { const s = spawnShot(sim, kind, x, y, 0, 0, r, false, -1); need(s, 'test could not place a shot'); s.vx = s.vy = 0; s.warn = 99; return s; }
const kill = (sim, s) => { if (s.alive) { s.alive = false; sim.hostileN--; } };
/** a room of open turf with no props, for clean geometry */
function openRoom(tw = 34, th = 20) { const r = makeRoom('open', tw, th); fillTiles(r, 0, 0, tw, 1, SOLID.WALL); fillTiles(r, 0, th - 1, tw, 1, SOLID.WALL); fillTiles(r, 0, 0, 1, th, SOLID.WALL); fillTiles(r, tw - 1, 0, 1, th, SOLID.WALL); r.spawn = { x: 150, y: 200 }; return r; }
const ref = DEFAULTS; // the data the sim must obey; controls perturb what the sim runs, never this
const LIFT = ref.bram.chestLift; // the height everything fights at: swings, aims and shots (never a literal here)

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

// 2. content shape: the clip names the glue asks for, and every fixed clip's length against the move's numbers
const CLIP_NAMES = { bram: ['idle', 'run', 'roll', 'swing1', 'swing2', 'swing3', 'shove', 'die'], surveyor: ['idle', 'walk', 'plant', 'aim', 'fire', 'rest', 'stun', 'die'], dummy: ['idle'] };
function shapeCheck(C) {
  const bramClips = Object.keys(C.bram.clips).concat(C.hedge_cleaver.swings.map((s) => s.clip)).sort();
  eq(bramClips.join(), CLIP_NAMES.bram.slice().sort().join(), 'Bram clip names');
  eq(Object.keys(C.surveyor.clips).sort().join(), CLIP_NAMES.surveyor.slice().sort().join(), 'Surveyor clip names');
  for (const [id, clips] of [['bram', C.bram.clips], ['surveyor', C.surveyor.clips]]) for (const [name, c] of Object.entries(clips)) need(c.loop ? c.ticks === undefined : c.ticks > 0, `${id}.${name}: a clip is a loop or has ticks`);
  eq(C.bram.clips.roll.ticks, C.bram.roll.ticks, 'roll clip vs roll ticks'); eq(C.bram.clips.shove.ticks, C.bram.shove.ticks, 'shove clip vs shove ticks');
  const K = C.surveyor; eq(K.clips.plant.ticks, K.plant, 'plant'); eq(K.clips.aim.ticks, K.aim, 'aim'); eq(K.clips.fire.ticks, K.fireTicks, 'fire'); eq(K.clips.rest.ticks, K.rest, 'rest'); eq(K.clips.stun.ticks, K.stun, 'stun'); eq(K.clips.die.ticks, K.dieTicks, 'die');
  // the fixed lengths the art is drawn to (the lead's list): roll 16, swings 18/18/26, shove 10, plant 12, aim 39, fire 8, rest 50, stun 60, die 30
  eq(C.hedge_cleaver.swings.map((s) => s.wind + s.active + s.recover).join(), '18,18,26', 'swing lengths');
  eq([C.bram.roll.ticks, C.bram.shove.ticks, K.plant, K.aim, K.fireTicks, K.rest, K.stun, K.dieTicks].join(), '16,10,12,39,8,50,60,30', 'fixed clip lengths');
  eq(C.bram.run.stepAt.every((k) => k >= 1 && k <= C.bram.run.cycle), true, 'stepAt inside the run cycle');
  need(C.fire.playerGrace < C.fire.burnMax, `fire grace ${C.fire.playerGrace} >= the longest burn ${C.fire.burnMax}: standing in fire could never hurt`);
  return `${bramClips.length} Bram clips, ${Object.keys(K.clips).length} Surveyor clips`;
}
group('content shape', (fault) => shapeCheck(makeContent(fault)), [
  { name: 'a fire clip comes back on Bram', fault: (c) => { c.bram.clips.fire = { ticks: 8 }; } },
  { name: 'roll 17 but its clip says 16', fault: (c) => { c.bram.roll.ticks = 17; } },
  { name: 'aim retimed without its clip', fault: (c) => { c.surveyor.aim = 40; } },
  { name: 'swing 3 clip renamed', fault: (c) => { c.hedge_cleaver.swings[2].clip = 'swingC'; } },
  { name: 'fire grace outlasts every cell (150)', fault: { fire: { playerGrace: 150 } } },
]);

// 2b. anim: the clip each state reports, t counts ticks inside it (loops unwrapped), and footsteps fall on bram.run.stepAt
function animCheck(fault) {
  const f = typeof fault === 'object' && fault ? fault : {}, over = fault, Rn = ref.bram.run;
  { // run for 100 ticks: run clip, t unwrapped, a step on each stepAt tick of each cycle, feet alternating
    const sim = mk(typeof over === 'function' ? over : undefined, { room: openRoom() }); let started = -1; const steps_ = [], ts = [];
    for (let k = 0; k < 100; k++) { const ev = sim.step(I(sim, { mx: 1 })); if (f.patchStep) f.patchStep(sim, ev); if (sim.player.anim.clip === 'run' && started < 0) started = sim.tick; if (started > 0) ts.push(sim.player.anim.t); for (const e of ev) if (e.type === 'step') steps_.push({ tick: e.tick, n: e.n }); }
    need(started > 0, 'never ran'); eq(ts.every((t, j) => t === j + 1), true, 'run t counts ticks since the clip began, unwrapped');
    const want = []; for (let t = 1; t <= ts.length; t++) if (Rn.stepAt.includes(((t - 1) % Rn.cycle) + 1)) want.push(started + t - 1);
    eq(steps_.map((e) => e.tick).join(), want.join(), 'step ticks'); eq(steps_.every((e, j) => j === 0 || e.n !== steps_[j - 1].n), true, 'feet alternate');
  }
  { // firing keeps idle; swing, roll and shove report their own clips with t = the state tick
    const sim = mk(typeof over === 'function' ? over : undefined, { room: openRoom() }); sim.step(I(sim)); sim.step(I(sim, { fire: true })); eq(sim.player.anim.clip, 'idle', 'firing keeps the idle clip');
    for (const [verb, clip, n] of [['swing', 'swing1', 18], ['roll', 'roll', 16], ['shove', 'shove', 10]]) {
      const s2 = mk(typeof over === 'function' ? over : undefined, { room: openRoom() }); s2.step(I(s2));
      for (let k = 1; k <= n; k++) { s2.step(I(s2, { [verb]: k === 1, mx: verb === 'roll' ? 1 : 0 })); eq(s2.player.anim.clip, clip, `${verb} clip on its tick ${k}`); eq(s2.player.anim.t, k, `${verb} t on its tick ${k}`); }
      s2.step(I(s2)); need(['idle', 'run'].includes(s2.player.anim.clip), `after the ${verb}: idle or run, got ${s2.player.anim.clip}`); eq(s2.player.anim.t, 1, `after the ${verb}: the loop starts at t 1`);
    }
  }
  { // the Surveyor: plant/aim/fire/rest report t = the state tick
    const sim = mk(typeof over === 'function' ? over : undefined, { room: openRoom() }); const ei = sim.spawn('surveyor', 260, 190), e = sim.enemies[ei]; let seen = {};
    for (let k = 0; k < 300; k++) { sim.step(I(sim, { ax: 0, ay: 0 })); if (e.state !== 'move' && e.t >= 1) { eq(e.anim.clip, e.state, 'surveyor clip = state'); eq(e.anim.t, e.t, `surveyor ${e.state} t`); seen[e.state] = 1; } else if (e.state === 'move' && e.t >= 1) need(e.anim.clip === 'walk' || e.anim.clip === 'idle', 'move shows walk or idle'); }
    need(seen.plant && seen.aim && seen.fire && seen.rest, 'surveyor states seen: ' + Object.keys(seen));
  }
  return `step at ${Rn.stepAt} of ${Rn.cycle}`;
}
group('anim', animCheck, [
  { name: 'step on ticks 1 and 12 of the cycle', fault: (c) => { c.bram.run.stepAt = [1, 12]; } },
  { name: 'cycle 20', fault: (c) => { c.bram.run.cycle = 20; } },
  { name: 'both feet the same', fault: { patchStep: (sim, ev) => { for (const e of ev) if (e.type === 'step') e.n = 0; } } },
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
    for (let t = 1; t <= k; t++) { if (t === k) { const p = sim.player; s = shotAt(sim, 'hard', p.x, p.y - LIFT); } sim.step(I(sim, { roll: t === 1, mx: 1 })); }
    kill(sim, s); sim.step(I(sim));
    eq(sim.player.hp < ref.bram.hp, k > R.immune, `roll tick ${k}: hurt`);
  }
  const H = ref.bram.hurt.immune;
  for (const [gap, want] of [[H - 1, false], [H + 1, true]]) { // world freeze of 7 holds the clock: count world steps
    const sim = mk(fault); let s = shotAt(sim, 'hard', sim.player.x, sim.player.y - LIFT); sim.step(I(sim)); eq(sim.player.hp, ref.bram.hp - 1, 'first hit');
    let n = 0; while (n < gap) { const w = sim.worldSteps; sim.step(I(sim)); if (sim.worldSteps > w) n++; }
    s = shotAt(sim, 'hard', sim.player.x, sim.player.y - LIFT); sim.step(I(sim)); kill(sim, s);
    eq(sim.player.hp === ref.bram.hp - 2, want, `second hit ${gap} world steps later`);
  }
  for (let k = 1; k <= ref.bram.shove.ticks + 1; k++) {
    const sim = mk(fault); let s = null;
    for (let t = 1; t <= k; t++) { if (t === k) s = shotAt(sim, 'hard', sim.player.x, sim.player.y - LIFT); sim.step(I(sim, { shove: t === 1 })); }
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

// 5. parry geometry and timing: the outer band is a perfect parry, nearer inside the arc is a scuffed block
function parryCheck(fault) {
  const S = ref.hedge_cleaver.swings[0], P = ref.hedge_cleaver.parry, R = S.reach + P.reachPad, half = (S.half + P.halfPad) * DEG, band = R - P.sweet / 2;
  /** a stationary orb present only during the swing's tick t, at polar (d, a) from the chest: 'parry', 'scuff' or '' */
  function tryAt(t, d, a, kind = 'gold') {
    const sim = mk(fault, { room: openRoom() }); let s = null, got = '';
    for (let k = 1; k <= 30; k++) {
      if (k === t) { const p = sim.player; s = shotAt(sim, kind, p.x + dcos(a) * d, p.y - LIFT + dsin(a) * d); }
      const ev = sim.step(I(sim, { swing: k === 1 }));
      for (const e of ev) if (e.type === 'parry' || e.type === 'scuff') got = got || e.type;
      if (k === t && s && s.alive && !s.friendly) kill(sim, s);
    }
    return got;
  }
  const W = S.wind, A = S.active, late = W + 4; // active tick 4: the step is done
  eq(tryAt(late, R - 1, 0), 'parry', 'inside reach');
  eq(tryAt(late, R + 1, 0), '', 'just past reach + pad');
  eq(tryAt(late, R - P.sweet + 0.5, 0), 'parry', 'just inside the sweet band');
  eq(tryAt(late, R - P.sweet - 0.5, 0), 'scuff', 'just nearer than the band: scuffed');
  eq(tryAt(late, 8, 0), 'scuff', 'at the hurt circle: still blocked');
  eq(tryAt(late, band, half - 1 * DEG), 'parry', 'inside half + pad');
  eq(tryAt(late, band, -half + 1 * DEG), 'parry', 'inside half + pad, the other side');
  eq(tryAt(late, band, half + 1 * DEG), '', 'just outside half + pad');
  eq(tryAt(W - P.windTicks, band, 0), '', 'too early: wind tick before the window');
  eq(tryAt(W - P.windTicks + 1, band, 0), 'parry', 'first window tick (late wind)');
  eq(tryAt(W + A, band, 0), 'parry', 'last active tick');
  eq(tryAt(W + A + 1, band, 0), '', 'too late: first recover tick');
  eq(tryAt(late, band, 0, 'hard'), '', 'a hard shot cannot be struck');
  eq(tryAt(late, 12, 0, 'hard'), '', 'a hard shot cannot be scuffed');
  { // the slug: speed x2.2 (at least 4), aimed at the enemy that fired it, makes one shell, cuts the shove cooldown
    const sim = mk(fault, { room: openRoom() }); const ei = sim.spawn('surveyor', 300, 200); sim.player.ammo = 0; sim.player.shoveCd = 200;
    const s = spawnShot(sim, 'gold', sim.player.x + 34, sim.player.y - LIFT, Math.PI, 1.7, 4, false, ei);
    let log = []; for (let k = 0; k < 8; k++) for (const e of sim.step(I(sim, { swing: k === 0 }))) log.push({ ...e });
    const pr = first(log, 'parry'); need(pr, 'orb from a surveyor not parried'); eq(pr.d, ei, 'slug seeks the enemy that fired it');
    near(Math.sqrt(s.vx * s.vx + s.vy * s.vy), Math.max(P.minSpeed, 1.7 * P.speedMul), 1e-9, 'slug speed');
    eq(sim.player.ammo, P.shellThirds, 'shells from a parry'); need(sim.player.shoveCd <= 200 - ref.bram.shove.parryCut, 'parry cuts the shove cooldown');
    eq(s.stop > 0 || log.some((e) => e.type === 'freeze' && e.k === 'parry'), true, 'parry holds the shot and the world');
    eq(sim.stats.parries, 1, 'counted as a parry');
  }
  { // the scuff: orb gone, Bram unhurt, and nothing more: no slug, no shells, no stun, no freeze, a stop of at most scuffStop
    const sim = mk(fault, { room: openRoom() }); const ei = sim.spawn('surveyor', 300, 200); sim.player.ammo = 0; sim.player.shoveCd = 200;
    const o = spawnShot(sim, 'gold', sim.player.x + 12, sim.player.y - LIFT, Math.PI, 1.7, 4, false, ei); const serial = o.id;
    let log = [], maxStop = 0; for (let k = 0; k < 20; k++) { for (const e of sim.step(I(sim, { swing: k === 0, ax: sim.player.x + 100 }))) log.push({ ...e }); if (sim.player.stop > maxStop) maxStop = sim.player.stop; }
    const sc = first(log, 'scuff'); need(sc, 'no scuff'); eq(sc.n, serial, 'scuff carries the shot serial'); need(first(log, 'shot_end', (e) => e.n === 5), 'shot_end reason 5');
    eq(first(log, 'parry'), undefined, 'no parry'); eq(sim.shots.some((s) => s.alive && s.kind === 'slug'), false, 'no slug'); eq(sim.player.ammo, 0, 'no shells');
    eq(first(log, 'enemy_stun'), undefined, 'no stun'); eq(first(log, 'freeze'), undefined, 'no world freeze'); eq(sim.player.hp, ref.bram.hp, 'Bram unhurt');
    need(maxStop <= P.scuffStop, `stop ${maxStop} > ${P.scuffStop}`); eq(sim.stats.scuffs, 1, 'counted as a scuff'); eq(sim.stats.parries, 0, 'not counted as a parry');
    eq(sim.player.shoveCd >= 200 - 20, true, 'no shove cooldown cut');
  }
  { // the shove through a gold orb is still a perfect parry
    const sim = mk(fault, { room: openRoom() }); spawnShot(sim, 'gold', sim.player.x + 10, sim.player.y - LIFT, Math.PI, 1.7, 4, false, -1);
    const log = steps(sim, 6, (s, k) => I(s, { shove: k === 0 })); need(first(log, 'parry', (e) => e.k === 'shove'), 'shove parry'); eq(first(log, 'scuff'), undefined, 'a shove never scuffs');
  }
  return `reach ${R}, sweet band ${R - P.sweet}..${R}, half ${(S.half + P.halfPad)} deg, window wind ${W - P.windTicks + 1}..active ${W + A}`;
}
group('parry', parryCheck, [
  { name: 'reach pad 8', fault: { hedge_cleaver: { parry: { reachPad: 8 } } } },
  { name: 'half pad 12', fault: { hedge_cleaver: { parry: { halfPad: 12 } } } },
  { name: 'window opens 3 wind ticks early', fault: { hedge_cleaver: { parry: { windTicks: 3 } } } },
  { name: 'parry makes 2 thirds', fault: { hedge_cleaver: { parry: { shellThirds: 2 } } } },
  { name: 'sweet band 2 px deeper', fault: (c) => { c.hedge_cleaver.parry.sweet += 2; } },
  { name: 'no sweet spot (every block perfect)', fault: { hedge_cleaver: { parry: { sweet: 99 } } } },
  { name: 'scuff stops Bram 4 ticks', fault: { hedge_cleaver: { parry: { scuffStop: 4 } } } },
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
  { // spread: a lone lit cell's 4 neighbours catch between spreadMin and spreadMax ticks after it, and both ends occur (wheel not clamping)
    const seen = new Set();
    for (let seed = 1; seed <= 25; seed++) {
      const sim = mk(fault, { seed, room: fireRoom(null) }), g = sim.grid, i = 20 * g.cw + 30; if (fault && fault.spreadPatch) fault.spreadPatch(sim); lightDisc(sim, 30 * 4 + 2, 20 * 4 + 2, 1);
      let lit = -1; const nb = [i - 1, i + 1, i - g.cw, i + g.cw], at = [-1, -1, -1, -1];
      for (let k = 0; k < 30; k++) { sim.step(I(sim)); if (lit < 0 && g.state[i] >= CS.BURN) lit = sim.tick; nb.forEach((j, q) => { if (at[q] < 0 && g.state[j] >= CS.BURN) at[q] = sim.tick; }); }
      for (const t of at) { need(t > 0, 'a neighbour never caught'); const dly = t - lit; seen.add(dly); need(dly >= F.spreadMin && dly <= F.spreadMax, `spread delay ${dly} outside ${F.spreadMin}-${F.spreadMax}`); }
    }
    need(seen.has(F.spreadMin) && seen.has(F.spreadMax), `spread delays seen ${[...seen].sort()} miss an end of ${F.spreadMin}-${F.spreadMax}`);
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
  { name: 'spread 7-15', fault: { fire: { spreadMin: 7 } } },
  { name: 'spread 8-14', fault: { fire: { spreadMax: 14 } } },
  { name: 'the wheel silently clamps the longest delay (15 -> 14), as the 8-slot wheel did in round 2', fault: { spreadPatch: (sim) => { sim.grid.maxDelay = 14; } } },
  { name: 'a wheel too small for spreadMax (makeGrid must refuse it)', fault: (c) => { c.fire.spreadMax = 16; } },
  { name: 'barrier made of grass (a check that cannot see a breach fails here)', fault: { barrierGrass: true }, custom: (fault) => { const r = burnStrip(null, 7, null), g2 = r.sim.grid; let right = 0; for (let cy = 16; cy < 24; cy++) for (let cx = 38; cx < 56; cx++) if (g2.state[cy * g2.cw + cx] === CS.ASH) right++; eq(right, 0, 'grass column stops the fire'); } },
]);

// 10b. the grid as the renderer reads it: src/render/grid.js's state bytes and rect contract, against the sim's grid
import * as RENDER_GRID from '../src/render/grid.js';
/** the renderer's emptying, as src/render/renderer.js does it after an upload */
const rendererEmpty = (d, g) => { d.x0 = g.cw; d.y0 = g.ch; d.x1 = -1; d.y1 = -1; };
function gridContractCheck(fault) {
  const f = fault || {}, RG = { ...RENDER_GRID, ...(f.render || {}) };
  // state bytes
  for (const k of Object.keys(RG.STATE)) eq(CS[k], RG.STATE[k], `state ${k}`);
  for (const k of Object.keys(CS)) eq(RG.STATE[k], CS[k], `state ${k} (render side)`);
  // burning bytes from a real burn: every tick, every burning cell's byte is burnState(ticks left) and burnLeft reads it back (within the halving)
  { const sim = mk(null, { room: fireRoom(null) }); lightDisc(sim, 70, 80, 6); let checked = 0;
    for (let k = 0; k < 200; k++) { sim.step(I(sim, { ax: 0, ay: 0 })); const g = sim.grid; for (let i = 0; i < g.state.length; i++) { const v = g.state[i]; if (v < CS.BURN) continue; checked++; eq(v, RG.burnState(g.burnT[i]), 'burning byte = burnState(ticks left)'); const back = RG.burnLeft(v); need(back >= g.burnT[i] && back - g.burnT[i] <= 1, `burnLeft ${back} vs ticks left ${g.burnT[i]}`); } }
    need(checked > 1000, 'too few burning cells checked: ' + checked); }
  // the rect: inclusive, a new grid all dirty, emptied in place to (cw, ch, -1, -1), and a change after an emptying inside the next rect
  const sim = mk(null, { room: fireRoom(null) }), g = sim.grid, d = g.dirty, rg = RG.makeGrid(g.cw, g.ch, g.mat);
  eq([d.x0, d.y0, d.x1, d.y1].join(), [0, 0, g.cw - 1, g.ch - 1].join(), 'a new sim grid is all dirty (inclusive)');
  eq([rg.dirty.x0, rg.dirty.y0, rg.dirty.x1, rg.dirty.y1].join(), [d.x0, d.y0, d.x1, d.y1].join(), 'render makeGrid and the sim agree on a new rect');
  (f.clean || ((gg) => gg.clean()))(g); const c1 = [d.x0, d.y0, d.x1, d.y1].join(); rendererEmpty(d, g);
  eq(c1, [d.x0, d.y0, d.x1, d.y1].join(), "the sim's clean() empties as the renderer does");
  need(d.x1 < d.x0, 'empty means x1 < x0');
  lightDisc(sim, 70, 80, 6); let prev = g.state.slice(), changes = 0;
  for (let k = 0; k < 160; k++) {
    sim.step(I(sim, { ax: 0, ay: 0 })); if (f.tamper) f.tamper(g);
    rendererEmpty(rg.dirty, rg); // mirror on the render side with its own markDirty
    for (let i = 0; i < g.state.length; i++) if (g.state[i] !== prev[i]) {
      const cx = i % g.cw, cy = (i / g.cw) | 0; changes++; RG.markDirty(rg, cx, cy);
      need(cx >= d.x0 && cx <= d.x1 && cy >= d.y0 && cy <= d.y1, `cell ${cx},${cy} changed on tick ${sim.tick} outside the rect ${d.x0},${d.y0}..${d.x1},${d.y1}`);
    }
    if (rg.dirty.x1 >= rg.dirty.x0) eq([rg.dirty.x0, rg.dirty.y0, rg.dirty.x1, rg.dirty.y1].join(), [d.x0, d.y0, d.x1, d.y1].join(), `tick ${sim.tick}: render markDirty and the sim grow the same rect`);
    prev = g.state.slice(); rendererEmpty(d, g);
  }
  need(changes > 100, 'too few changes seen');
  return `${Object.keys(CS).length} state values, burnState/burnLeft, inclusive rect emptied to (cw, ch, -1, -1), ${changes} changes`;
}
group('grid contract', gridContractCheck, [
  { name: 'render ASH is 3', fault: { render: { STATE: { ...RENDER_GRID.STATE, ASH: 3 } } } },
  { name: 'render burnState floors the half', fault: { render: { burnState: (t) => 16 + Math.floor(t / 2) } } },
  { name: 'render burnLeft reads ticks / 3', fault: { render: { burnLeft: (v) => (v >= 16 ? (v - 16) * 3 : 0) } } },
  { name: 'render makeGrid half open', fault: { render: { makeGrid: (cw, ch, mat) => ({ ...RENDER_GRID.makeGrid(cw, ch, mat), dirty: { x0: 0, y0: 0, x1: cw, y1: ch } }) } } },
  { name: 'clean() empties to 0, 0, 0, 0', fault: { clean: (g) => { g.dirty.x0 = g.dirty.y0 = g.dirty.x1 = g.dirty.y1 = 0; } } },
  { name: 'the sim grows a half-open rect (one short at the far edge)', fault: { tamper: (g) => { if (g.dirty.x1 >= g.dirty.x0) { g.dirty.x1--; g.dirty.y1--; } } } },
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
  let most = 0, aims = 0, lastFire = -1, minGap = 1e9;
  for (let k = 0; k < 1500; k++) {
    s2.step(I(s2, { ax: 0, ay: 0 })); const n = s2.enemies.filter((e) => e.alive && (e.state === 'aim' || e.state === 'plant')).length; if (n > most) most = n; if (s2.events.some((e) => e.type === 'enemy_tell')) aims++;
    for (const e of s2.events) { if (e.type === 'enemy_fire') lastFire = s2.worldSteps; if (e.type === 'enemy_state' && e.k === 'plant' && lastFire > 0) { minGap = Math.min(minGap, s2.worldSteps - lastFire); lastFire = -1; } }
  }
  eq(most, ref.sim.tokens.aim, 'most Surveyors planting or aiming at once'); need(aims >= 6, `only ${aims} aims in 1500 ticks`);
  // tokenHold counts the volley tick: the token frees on its tokenHold-th tick, so the next plant comes tokenHold - 1 world steps after the volley
  if (ref.surveyor.tokenHold > 0) eq(minGap, ref.surveyor.tokenHold - 1, `next plant after a volley (world steps), tokenHold ${ref.surveyor.tokenHold}`);
  // its own orb, struck back, stuns it
  const s3 = mk(fault, { room: openRoom() }); const e3 = s3.spawn('surveyor', 300, 190); const o = spawnShot(s3, 'gold', s3.player.x + 34, s3.player.y - LIFT, Math.PI, 1.7, 4, false, e3);
  const l3 = steps(s3, 120, (s, k) => I(s, { swing: k === 0 })); const st = first(l3, 'enemy_stun'); need(st, 'no stun'); eq(st.n, K.stun, 'stun ticks');
  // crowded (round 3): Bram held inside keepMin; it backs away while it waits, then plants where it stands after `crowd` move ticks in a
  // row and runs its normal volley; the orbs start no nearer than lensNear to his chest
  { const s4 = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), e4i = s4.spawn('surveyor', 200, 200), e4 = s4.enemies[e4i]; let firstIn = -1, plantAt = -1, backing = 0, waited = 0, orbs = [];
    for (let k = 0; k < 400 && orbs.length < K.orbs.n; k++) {
      const p = s4.player, dx = e4.x - p.x, dy = e4.y - p.y, d = Math.sqrt(dx * dx + dy * dy), chase = d > 30 && e4.state === 'move';
      const x0 = e4.x, y0 = e4.y, ev = s4.step(I(s4, { mx: chase ? Math.sign(Math.round(dx / d * 2)) : 0, my: chase ? Math.sign(Math.round(dy / d * 2)) : 0, ax: e4.x, ay: e4.y - LIFT }));
      if (e4.state === 'move' && e4.t > 1) { waited++; const nd = Math.sqrt((e4.x - p.x) ** 2 + (e4.y - p.y) ** 2), od = Math.sqrt((x0 - p.x) ** 2 + (y0 - p.y) ** 2); if (nd > od) backing++; }
      if (firstIn < 0 && e4.state === 'move' && e4.crowd === 1) firstIn = s4.worldSteps;
      for (const q of ev) { if (q.type === 'enemy_state' && q.id === e4i && q.k === 'plant' && plantAt < 0) plantAt = s4.worldSteps; if (q.type === 'shot') { const sh = s4.shots[q.id]; orbs.push({ k: q.k, d: Math.sqrt((sh.x - sh.vx - p.x) ** 2 + (sh.y - sh.vy - (p.y - LIFT)) ** 2) }); } }
    }
    need(plantAt > 0, 'a crowded Surveyor never planted'); eq(plantAt - firstIn, K.crowd - 1, 'plants on its crowd-th move tick in a row with Bram inside keepMin');
    need(e4.crowded, 'the plant is marked crowded'); need(backing >= waited * 0.8, `it backs away while it waits (${backing} of ${waited} ticks)`);
    eq(orbs.length, K.orbs.n, 'a full volley from a crowded plant'); eq(orbs[1].k, 'gold', 'the centre one is gold');
    for (const o of orbs) need(o.d >= K.lensNear - 1e-6, `an orb started ${o.d.toFixed(1)} px from Bram's chest, nearer than lensNear ${K.lensNear}`); }
  return `plant ${K.plant} aim ${K.aim} (lock ${K.lockAt}) rest ${K.rest}, token ${ref.sim.tokens.aim} held ${K.tokenHold}, crowd ${K.crowd}, lens near ${K.lensNear}`;
}
group('surveyor', surveyorCheck, [
  { name: 'two tokens', fault: { sim: { tokens: { aim: 2 } } } },
  { name: 'aim 40 in the sim', fault: (c) => { c.surveyor.aim = 40; } },
  { name: 'all orbs gold', fault: { surveyor: { orbs: { gold: [0, 1, 2] } } } },
  { name: 'stun 50', fault: { surveyor: { stun: 50 } } },
  { name: 'token released on firing (tokenHold 0)', fault: { surveyor: { tokenHold: 0 } } },
  { name: 'token held 30', fault: { surveyor: { tokenHold: 30 } } },
  { name: 'token released when the rest ends (a hold capped at fireTicks + rest)', fault: (c) => { c.surveyor.tokenHold = c.surveyor.fireTicks + c.surveyor.rest; } },
  { name: 'never plants crowded (crowd 0)', fault: { surveyor: { crowd: 0 } } },
  { name: 'crowd 30', fault: { surveyor: { crowd: 30 } } },
  { name: 'orbs start at the lens however close Bram is (lensNear 0)', fault: { surveyor: { lensNear: 0 } } },
]);

// 11b. the crowded volley at close range can be struck: a melee bot that swings CLOSE_N ticks after enemy_lock, standing 20, 30 or 45 px
// off, meets the gold orb (perfect or scuffed, never hit by it) in at least 90% of volleys, and a perfect parry is possible at every range
// (round 3). CLOSE_N was chosen on these seeds (tune); the proof (section CP) sweeps N on held-out seeds.
import { closeVolley } from './bots/index.mjs';
const CLOSE_N = 16;
function closeCheck(fault) {
  const out = [];
  for (const range of [20, 30, 45]) {
    const c = { perfect: 0, scuff: 0, hit: 0, miss: 0, none: 0 };
    for (let s = 0; s < 30; s++) c[closeVolley({ seed: 1000 + s, range, N: CLOSE_N, content: fault }).out]++;
    const met = c.perfect + c.scuff;
    need(met >= 27, `range ${range}: met ${met} of 30 gold orbs at N ${CLOSE_N} (perfect ${c.perfect}, scuffed ${c.scuff}, hit ${c.hit}, flew past ${c.miss}, no volley ${c.none})`);
    let can = c.perfect > 0; for (let N = 8; N <= 24 && !can; N++) can = closeVolley({ seed: 1000, range, N, content: fault }).out === 'perfect';
    need(can, `range ${range}: no N from 8 to 24 lands a perfect parry`);
    out.push(`${range} px ${met}/30 (${c.perfect} perfect)`);
  }
  return `N ${CLOSE_N}: ` + out.join(', ');
}
group('close parry', closeCheck, [
  { name: 'orbs start at the lens (lensNear 0): no perfect at 20 or 30 px', fault: { surveyor: { lensNear: 0 } } },
  { name: 'lensNear 20: still past the band', fault: { surveyor: { lensNear: 20 } } },
  { name: 'a crowded Surveyor never plants (crowd 0)', fault: { surveyor: { crowd: 0 } } },
]);

// 11c. the yard and the room (round 3): interact near a prop, the pitcher switches itself, exits, the safe room, sim.alive
function yardRoom() { const r = openRoom(); r.props.push({ type: 'barrel', x: 100, y: 120 }, { type: 'pitcher', x: 300, y: 200 }, { type: 'dummy', x: 420, y: 120 }); r.exits.push({ x: 480, y: 250, w: 40, h: 40, to: 'timberline' }); return r; }
function yardCheck(fault) {
  const f = typeof fault === 'object' && fault && !fault.sim && !fault.surveyor ? fault : {}, over = f.over;
  const R = ref.sim.interactR;
  { // interact: the nearest prop within interactR of the feet answers; id = room.props index, k = type; the pitcher switches itself
    const room = yardRoom(), sim = createSim({ seed: 1, room, content: over, props: { dummy: true } }); // the pitcher has a body, switched off
    if (f.patch) f.patch(sim);
    need(sim.pitcher && sim.pitcher.prop === 1, 'the pitcher knows its prop index');
    const pr = room.props[1]; sim.player.x = pr.x + R - 1; sim.player.y = pr.y;
    let ev = sim.step(I(sim, { interact: true })); if (f.after) f.after(sim, ev);
    const it = ev.find((e) => e.type === 'interact'); need(it, 'no interact event at ' + (R - 1) + ' px'); eq(it.id, 1, 'interact id = room.props index'); eq(it.k, 'pitcher', 'interact k = prop type');
    eq(sim.pitcher.on, true, 'the pitcher switched itself on'); ev = sim.step(I(sim, { interact: true })); if (f.after) f.after(sim, ev); eq(sim.pitcher.on, false, 'and off again');
    sim.player.x = pr.x + R + 2; ev = sim.step(I(sim, { interact: true })); eq(ev.some((e) => e.type === 'interact'), false, `no interact at ${R + 2} px`);
    sim.player.x = room.props[0].x + 5; sim.player.y = room.props[0].y; ev = sim.step(I(sim, { interact: true })); const b = ev.find((e) => e.type === 'interact'); need(b && b.id === 0 && b.k === 'barrel', 'a barrel answers too'); eq(sim.pitcher.on, false, 'the barrel does not switch the pitcher');
    // a press on a held world is not lost
    sim.player.x = pr.x; sim.player.y = pr.y + 10; sim.fx.freeze = 5; ev = sim.step(I(sim, { interact: true })); need(ev.some((e) => e.type === 'interact'), 'interact pressed during a world freeze was lost'); eq(sim.pitcher.on, true, 'the pitcher switched during the freeze');
  }
  { // exit: once when the feet enter while canLeave; not while locked; again after stepping out and in; the sim opens a fight room on clear
    const room = yardRoom(), sim = createSim({ seed: 1, room, content: over, props: { dummy: false, pitcher: false } }); if (f.patch) f.patch(sim);
    const X = room.exits[0], at = (x, y) => { sim.player.x = x; sim.player.y = y; return sim.step(I(sim)).filter((e) => e.type === 'exit'); };
    eq(sim.canLeave, true, 'canLeave by default');
    eq(at(X.x - 3, X.y + 10).length, 0, 'no exit outside the rect');
    let ex = at(X.x + 2, X.y + 10); eq(ex.length, 1, 'an exit when the feet enter'); eq(ex[0].k, 'timberline', 'exit k = to'); eq(ex[0].id, 0, 'exit id = room.exits index');
    eq(at(X.x + 6, X.y + 12).length, 0, 'once, not every tick'); eq(at(X.x - 3, X.y + 10).length, 0, 'stepping out'); eq(at(X.x + 2, X.y + 10).length, 1, 'again after stepping out and in');
    at(X.x - 3, X.y + 10); sim.canLeave = false; const ei = sim.spawn('surveyor', 200, 100); eq(at(X.x + 2, X.y + 10).length, 0, 'no exit while the room is locked');
    sim.hit(ei, 999, 'pellet'); let seen = 0; for (let k = 0; k < 20; k++) seen += at(X.x + 2, X.y + 10).length;
    eq(sim.over, 'clear', 'the fight cleared'); eq(sim.canLeave, true, 'the sim opens the room on clear'); eq(seen, 1, 'the exit answers once when the room opens');
  }
  { // the safe room: a hit at 1 health plays out in full (event, freeze, immunity) and takes nothing; at 2 health a hit still costs 1
    const room = openRoom(); room.safe = true; const sim = createSim({ seed: 1, room, content: over, props: { dummy: false, pitcher: false }, loadout: { hp: 2 } }); if (f.patch) f.patch(sim);
    const hitNow = () => { const s = spawnShot(sim, 'hard', sim.player.x, sim.player.y - LIFT, 0, 0, 4, false, -1); s.vx = s.vy = 0; s.warn = 99; const ev = []; for (let k = 0; k < 12; k++) for (const e of sim.step(I(sim))) ev.push({ ...e }); return ev; };
    let ev = hitNow(); let h = ev.find((e) => e.type === 'player_hurt'); need(h, 'no hurt at 2'); eq(h.n, 1, 'a hit at 2 health costs 1'); eq(sim.player.hp, 1, 'health 1');
    sim.player.immune = 0; ev = hitNow(); h = ev.find((e) => e.type === 'player_hurt'); need(h, 'the hit at 1 health still plays out (player_hurt)'); eq(h.n, 0, 'n = 0 at 1 health'); eq(sim.player.hp, 1, 'never the last pip'); eq(sim.over, null, 'not dead');
    need(ev.some((e) => e.type === 'freeze' && e.k === 'hurt'), 'the hurt freeze plays'); need(sim.player.immune > 0, 'immunity after the hit');
    const r2 = openRoom(), s2 = createSim({ seed: 1, room: r2, content: over, props: { dummy: false, pitcher: false }, loadout: { hp: 1 } }); const sh = spawnShot(s2, 'hard', s2.player.x, s2.player.y - LIFT, 0, 0, 4, false, -1); sh.vx = sh.vy = 0; sh.warn = 99; s2.step(I(s2)); eq(s2.over, 'dead', 'outside a safe room the last pip goes');
  }
  { // sim.alive: live hostile enemies, not the dummy, not one in die
    const sim = createSim({ seed: 1, room: yardRoom(), content: over, props: { dummy: true, pitcher: false } }); if (f.patch) f.patch(sim);
    eq(sim.alive, 0, 'the dummy is not counted'); const a = sim.spawn('surveyor', 200, 100); sim.spawn('surveyor', 250, 100); eq(sim.alive, 2, 'two Surveyors');
    sim.hit(a, 999, 'pellet'); sim.step(I(sim)); eq(sim.enemies[a].state, 'die', 'dying'); eq(sim.enemies[a].alive, true, 'still in the pool while it dies'); eq(sim.alive, 1, 'a dying Surveyor is not counted');
  }
  return `interact r ${R}, exits once per entry, safe room keeps the last pip, alive`;
}
group('yard', yardCheck, [
  { name: 'interact reaches 4 px further', fault: { over: { sim: { interactR: ref.sim.interactR + 4 } } } },
  { name: 'the glue switches the pitcher too (E becomes a no-op)', fault: { after: (sim, ev) => { if (ev.some((e) => e.type === 'interact' && e.k === 'pitcher')) sim.setPitcher(!sim.pitcher.on); } } },
  { name: 'the room forgets it is safe', fault: { patch: (sim) => { if (sim.room.safe) sim.room = { ...sim.room, safe: false }; } } },
  { name: 'sim.alive counts the dummy', fault: { patch: (sim) => { if (sim.dummy) sim.alive++; } } },
  { name: 'exit fires on every tick the feet are inside (no latch)', fault: { patch: (sim) => { const st = sim.step; sim.step = (i) => { sim.exitIn = -1; return st(i); }; } } },
  { name: 'the room stays locked after the clear', fault: { patch: (sim) => { let v = true; Object.defineProperty(sim, 'canLeave', { get: () => v, set: (x) => { if (!sim.over) v = x; } }); } } },
]);

// 11d. powder taken off a body by anything but a detonation: powder_clear (id, x, y, n = stacks lost) on death and on the room's clear
function powderClearCheck(fault) {
  const f = fault || {};
  { // a powdered Surveyor killed by a hit with no spark: powder_clear n = its stacks; a detonation never says powder_clear
    const sim = mk(f.over, { room: openRoom() }), ei = sim.spawn('surveyor', 260, 190), e = sim.enemies[ei]; e.powder = 2;
    sim.hit(ei, 999, 'pellet'); const log = []; for (let k = 0; k < 20; k++) { if (f.tamper) f.tamper(sim); for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) log.push({ ...q }); }
    const pc = all(log, 'powder_clear'); eq(pc.length, 1, 'powder_clear on death'); eq(pc[0].id, ei, 'id'); eq(pc[0].n, 2, 'n = stacks lost'); eq(e.powder, 0, 'stacks gone');
    const s2 = mk(f.over, { props: { dummy: true }, room: dummyRoom([[300, 150]]) }), d = s2.enemies[s2.dummy.enemy]; d.powder = 3; s2.spark(d.x, d.y - d.lift, s2.dummy.enemy);
    const l2 = steps(s2, 6, (s) => I(s, { ax: 0, ay: 0 })); if (f.inject) f.inject(l2); need(first(l2, 'detonate'), 'the detonation'); eq(all(l2, 'powder_clear').length, 0, 'a detonation is not a powder_clear');
  }
  { // the room is cleared: powder left on the dummy goes, with powder_clear
    const sim = mk(f.over, { props: { dummy: true }, room: dummyRoom([[420, 120]]) }), d = sim.enemies[sim.dummy.enemy], ei = sim.spawn('surveyor', 260, 190); d.powder = 1;
    sim.hit(ei, 999, 'pellet'); if (f.clearTamper) f.clearTamper(sim); const log = steps(sim, 4, (s) => I(s, { ax: 0, ay: 0 })); eq(sim.over, 'clear', 'cleared');
    const pc = all(log, 'powder_clear').find((q) => q.id === sim.dummy.enemy); need(pc, 'no powder_clear for the dummy on the clear'); eq(pc.n, 1, 'n'); eq(d.powder, 0, 'the dummy is clean');
  }
  return 'death and clear';
}
group('powder clear', powderClearCheck, [
  { name: 'death wipes the stacks silently (round 2)', fault: { tamper: (sim) => { for (const e of sim.enemies) if (e.alive && e.state === 'die' && e.t === 0) e.powder = 0; } } },
  { name: 'the clear takes the dummy\'s powder silently', fault: { clearTamper: (sim) => { const d = sim.enemies[sim.dummy.enemy]; d.powder = 0; } } },
  { name: 'a detonation also says powder_clear', fault: { inject: (log) => { const d = log.find((e) => e.type === 'detonate'); if (d) log.push({ ...d, type: 'powder_clear' }); } } },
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
/** the fault plus cells that burn past the grace, so the grace (not a cell's burn length) decides when fire hurts */
const longBurn = (fault) => (c) => { if (typeof fault === 'function') fault(c); else if (fault) { const m = makeContent(fault); c.fire = m.fire; c.sim = m.sim; } c.fire.burnMin = c.fire.burnMax = c.fire.playerGrace + 100; };
function fairCheck(fault) {
  { // a shot that appears on top of Bram is unfair; one that flies 100 px is not
    const s1 = mk(fault, { room: openRoom() }); shotAt(s1, 'hard', s1.player.x, s1.player.y - LIFT).warn = 0; s1.step(I(s1)); eq(s1.fair.unfair, 1, 'a shot seen for 0 ticks');
    const s2 = mk(fault, { room: openRoom() }); const s = spawnShot(s2, 'hard', s2.player.x + 100, s2.player.y - LIFT, Math.PI, 1.7, 4, false, -1); s.warn = 0;
    for (let k = 0; k < 90 && s2.player.hp === ref.bram.hp; k++) s2.step(I(s2)); eq(s2.player.hp, ref.bram.hp - 1, 'the far shot lands'); eq(s2.fair.unfair, 0, 'a shot seen for ~55 ticks is fair');
  }
  { // trapped: Bram in the middle of a burning field
    const r = openRoom(); fillMat(r, 32, 32, 480, 256, MAT.GRASS); const sim = mk(longBurn(fault), { room: r }); lightDisc(sim, 150, 200, 120);
    for (let k = 0; k < ref.fire.playerGrace + 60 && sim.player.hp === ref.bram.hp; k++) sim.step(I(sim)); need(sim.player.hp < ref.bram.hp, 'fire hurt him'); eq(sim.fair.trapped, 1, 'trapped counted');
    const r2 = openRoom(); fillMat(r2, 140, 190, 20, 20, MAT.GRASS); const s2 = mk(longBurn(fault), { room: r2 }); lightDisc(s2, 150, 200, 14);
    for (let k = 0; k < ref.fire.playerGrace + 60 && s2.player.hp === ref.bram.hp; k++) s2.step(I(s2)); need(s2.player.hp < ref.bram.hp, 'small fire hurt him'); eq(s2.fair.trapped, 0, 'open ground near: not trapped');
    // grace: the first hit from fire comes after playerGrace ticks standing in it
    const r3 = openRoom(); fillMat(r3, 140, 190, 20, 20, MAT.GRASS); const s3 = mk(longBurn(fault), { room: r3 }); lightDisc(s3, 150, 200, 14); s3.step(I(s3)); s3.step(I(s3)); let n = 0;
    while (s3.player.hp === ref.bram.hp && n < 400) { s3.step(I(s3)); n++; } eq(n + 2, ref.fire.playerGrace + 1, 'hurt on the tick after playerGrace ticks in fire');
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
  const want = ['interact', 'exit', 'powder_clear', 'swing', 'swing_hit', 'mow', 'fire', 'shell', 'pellet_hit', 'powder', 'cloud', 'spark', 'detonate', 'cloud_blast', 'ignite', 'burnout', 'shot', 'shot_end', 'parry', 'slug_hit', 'roll', 'shove', 'shove_hit', 'step', 'enemy_state', 'enemy_tell', 'enemy_lock', 'enemy_fire', 'enemy_hurt', 'enemy_stun', 'enemy_die', 'player_hurt', 'player_die', 'freeze', 'prop_hit'];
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

// 17. heap: a busy fight stepped 5,000 ticks after warm-up must not allocate per tick. Runs in a child `node --expose-gc` so other groups'
// garbage stays out. The child measures 10 chunks of 500 ticks: gc(), heap used, step, heap used. A chunk's growth is what it allocated
// (500 ticks allocate far less than a young-generation scavenge needs). It also reports the retained growth after a final gc().
import { execFileSync } from 'node:child_process';
// Bounds, from the clean figures (Node 24, this fight, 10 runs): allocation 2.1-2.2 KB a tick, retained 23-77 KB.
// The allocation is not objects: a sampling heap profile puts it all on doubles boxed where a function returns one (datan2, dsin,
// Math.sqrt, the Surveyor's and Bram's per-tick maths). They die young and the sim keeps none. So the probe holds two lines:
//  - retained after a full gc over 5,000 ticks <= 150 KB. One 4-slot array kept per tick is about 2x that bound (measured below).
//  - allocation <= 2,600 B a tick (median chunk): a ceiling ~20% over today's figure, so a new per-tick array of 256 slots (~2 KB)
//    fails it. One small garbage object a tick (~32 B) is below this probe's resolution: the boxed doubles hide it.
const HEAP_BOUND = 2600, HEAP_RETAIN = 150 * 1024;
function heapChild(mode) {
  const sim = createSim({ seed: 4242, room: greybox(), content: { bram: { hp: 100000 }, surveyor: { hp: 1e9, tokenHold: 0 } }, props: { dummy: true, pitcher: true } });
  sim.setPitcher(true); for (const [x, y] of [[300, 80], [420, 230], [140, 250]]) sim.spawn('surveyor', x, y);
  lightDisc(sim, 232, 80, 40); lightDisc(sim, 392, 216, 50);
  const inp = { ...NO_INPUT, ax: 0, ay: 0 }, leak = [], gc = globalThis.gc; let junk = null, junkSum = 0;
  const drive = (k) => { // a scripted player: circles, swings, fires, rolls and shoves on fixed beats, aims round the clock
    const ph = k % 240; inp.mx = ph < 60 ? 1 : ph < 120 ? 0 : ph < 180 ? -1 : 0; inp.my = ph < 60 ? 0 : ph < 120 ? 1 : ph < 180 ? 0 : -1;
    inp.ax = sim.player.x + ((k * 7) % 160) - 80; inp.ay = sim.player.y - LIFT + ((k * 13) % 160) - 80;
    inp.swing = k % 9 === 0; inp.fire = k % 41 === 0; inp.roll = k % 97 === 0; inp.shove = k % 301 === 0;
    sim.step(inp);
    if (mode === 'garbage') { junk = new Array(256).fill(k); junkSum += junk[k & 255]; } else if (mode === 'leak') leak.push([k, k + 1, k + 2, k + 3]);
    if (sim.tick % 600 === 0) { lightDisc(sim, 232, 80, 40); lightDisc(sim, 392, 216, 50); } // keep the floor burning
  };
  let k = 0; for (; k < 3000; k++) drive(k); // warm-up: the JIT settles, the event pool reaches its size
  gc(); const base = process.memoryUsage().heapUsed, per = [];
  for (let c = 0; c < 10; c++) { gc(); const h0 = process.memoryUsage().heapUsed; for (let j = 0; j < 500; j++) drive(k++); per.push((process.memoryUsage().heapUsed - h0) / 500); }
  gc(); const retained = process.memoryUsage().heapUsed - base; per.sort((x, y) => x - y);
  console.log(JSON.stringify({ median: per[5], max: per[9], retained, shots: sim.stats.shots, volleys: sim.stats.volleys, parries: sim.stats.parries, ignited: sim.grid.ignitedTotal, junk: junk ? junkSum % 7 : 0, leak: leak.length }));
}
if (process.argv.includes('--heap-child')) { heapChild(arg('heap-child')); process.exit(0); }
function heapCheck(fault) {
  const out = execFileSync(process.execPath, ['--expose-gc', fileURLToPath(import.meta.url), '--heap-child', (fault && fault.mode) || 'clean'], { encoding: 'utf8' });
  const r = JSON.parse(out.trim().split('\n').pop());
  need(r.volleys >= 20 && r.shots >= 10 && r.parries >= 10 && r.ignited > 500, 'the probe fight is not busy: ' + out);
  need(r.median <= HEAP_BOUND, `heap grew ${r.median.toFixed(1)} bytes a tick (median chunk), bound ${HEAP_BOUND}`);
  need(r.retained <= HEAP_RETAIN, `retained ${r.retained} bytes over 5000 ticks, bound ${HEAP_RETAIN}`);
  return `${r.median.toFixed(1)} B/tick median (max ${r.max.toFixed(1)}), retained ${r.retained} B over 5000 ticks; ${r.volleys} volleys, ${r.shots} shots, ${r.ignited} cells lit`;
}
group('heap', heapCheck, [
  { name: 'a 256-slot array allocated per tick (garbage)', fault: { mode: 'garbage' } },
  { name: 'one 4-slot array kept per tick (a leak)', fault: { mode: 'leak' } },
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
