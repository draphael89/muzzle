// Sim unit tests. node tools/test-sim.mjs [--only name] [--quiet]   exits 1 on any failure.
// Every group is a check(fault) that runs the real sim; each group carries planted-fault controls that rerun the same check with
// one rule flipped (a content override, a patched function or a broken input) and must FAIL. A check whose control passes is broken.
// A group marked { xfail: 'P3' } is a bar a later pass must meet: it runs, and an assertion failure (a Fail, never a crash) is reported
// as xfail. If it passes, the run FAILS until the mark is removed. Its controls wait for the mark to go.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSim, NO_INPUT, EVENTS } from '../src/game/index.js';
import { DEFAULTS, makeContent } from '../src/content/index.js';
import { greybox, makeRoom, fillMat, fillTiles, MAT, SOLID } from '../src/world/room.js';
import { spawnShot } from '../src/game/shots.js';
import { applyStop, killEnemy, stun as stunEnemy } from '../src/game/combat.js';
import { lightDisc, CS } from '../src/game/grid.js';
import { DEG, dcos, dsin, angDiff } from '../src/core/math.js';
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
/** check(fault) must pass with fault = null; every control's fault must make it fail. o.xfail: the pass that will make it pass (see the top) */
function group(name, check, controls, o = {}) { groups.push({ name, check, controls, xfail: o.xfail || '' }); }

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

// 1b. the page's module graph: everything the browser loads, from the app's first module down, is a .js file with no Node import in it.
// (A figure module once imported a helper from the sheet tool, a Node file: every Node check passed and the page could not boot.)
function pageGraph(planted) {
  const seen = new Set(), bad = [], entry = path.join(ROOT, 'src/main.js');
  const scan = (file, text) => {
    for (const m of text.matchAll(/(?:^|[\s;])(?:import|export)\s[^'"\n;]*?from\s*['"]([^'"]+)['"]|(?:^|[\s;])import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/gm)) {
      const spec = m[1] || m[2] || m[3], rel = path.relative(ROOT, file);
      if (spec.startsWith('node:') || !spec.startsWith('.')) { bad.push(`${rel} imports ${spec}`); continue; }
      if (!spec.endsWith('.js')) { bad.push(`${rel} imports ${spec} (not a .js module)`); continue; }
      const to = path.resolve(path.dirname(file), spec); if (!fs.existsSync(to)) { bad.push(`${rel} imports ${spec}, which is not there`); continue; }
      if (!seen.has(to)) { seen.add(to); scan(to, fs.readFileSync(to, 'utf8')); }
    }
  };
  seen.add(entry); scan(entry, fs.readFileSync(entry, 'utf8') + (planted ? '\n' + planted : ''));
  need(bad.length === 0, 'the page would not load: ' + bad.slice(0, 4).join('; '));
  return `${seen.size} modules from src/main.js, all .js, none of Node's`;
}
group('page graph', (fault) => pageGraph(fault && fault.text), [
  { name: 'a page module that imports node:path', fault: { text: "import path from 'node:" + "path';" } },
  { name: 'a page module that imports a tool', fault: { text: "import { flatten } from './art/tools/sheet." + "mjs';" } },
  { name: 'a page module that imports a missing file', fault: { text: "import { x } from './not-" + "there.js';" } },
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
  const want = ['interact', 'exit', 'powder_clear', 'swing', 'swing_hit', 'mow', 'fire', 'shell', 'pellet_hit', 'powder', 'cloud', 'spark', 'detonate', 'cloud_blast', 'ignite', 'burnout', 'shot', 'shot_end', 'parry', 'slug_hit', 'roll', 'shove', 'shove_hit', 'step', 'enemy_state', 'enemy_tell', 'enemy_lock', 'enemy_fire', 'enemy_hurt', 'enemy_stun', 'enemy_die', 'player_hurt', 'player_die', 'freeze', 'prop_hit', 'enemy_warn', 'shield', 'slam', 'oil', 'tank_blast', 'vault'];
  for (const w of want) need(w in EVENTS, `required event missing: ${w}`);
  for (const k of Object.keys(EVENTS)) need(used.has(k), `listed but never emitted: ${k}`);
  let threw = false; try { await_emit(mk()); } catch { threw = true; } need(threw, 'emit accepted an unknown type');
  const doc = path.join(ROOT, 'docs/agents/sim.md');
  const docText = fault && fault.doc ? fault.doc(fs.readFileSync(doc, 'utf8')) : fs.existsSync(doc) ? fs.readFileSync(doc, 'utf8') : null;
  need(docText !== null && /<!-- events -->/.test(docText), 'docs/agents/sim.md has no event table between the markers');
  if (docText !== null) { const t = docText, m = t.match(/<!-- events -->([\s\S]*?)<!-- \/events -->/); if (m) { const words = new Set([...m[1].matchAll(/^\| `([a-z_]+)`/gm)].map((x) => x[1])); for (const k of Object.keys(EVENTS)) need(words.has(k) || DOC_PENDING.includes(k), `docs/agents/sim.md does not list ${k}`); for (const w of words) need(w in EVENTS, `docs/agents/sim.md lists ${w}, the code does not`); for (const k of DOC_PENDING) need(!words.has(k), `docs/agents/sim.md now lists ${k}: take it off DOC_PENDING`); } }
  return `${Object.keys(EVENTS).length} types` + (DOC_PENDING.length ? `; not yet in docs/agents/sim.md (the lead's file): ${DOC_PENDING.join(', ')}` : '');
}
// the loop pass (7 December) added these events; docs/agents/sim.md is the lead's, so they wait here, named, until its table lists them
const DOC_PENDING = [];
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
// Bounds, from the clean figures (Node 24, this fight, 10 runs): allocation 2.1-2.2 KB a tick, retained 23-77 KB (heap used; on the object
// heap below, round 4 measures 1.5 KB a tick and about -20 KB retained for three Surveyors, 1.9 KB and about -15 KB for the roster).
// The allocation is not objects: a sampling heap profile puts it all on doubles boxed where a function returns one (datan2, dsin,
// Math.sqrt, the Surveyor's and Bram's per-tick maths). They die young and the sim keeps none. So the probe holds two lines:
//  - retained after a full gc over 5,000 ticks <= 150 KB. One 4-slot array kept per tick is about 2x that bound (measured below).
//  - allocation <= 2,600 B a tick (median chunk): a ceiling ~20% over today's figure, so a new per-tick array of 256 slots (~2 KB)
//    fails it. One small garbage object a tick (~32 B) is below this probe's resolution: the boxed doubles hide it.
// 7 December: a shot fired out of a roll now ends the roll, so the roster probe's scripted player walks where it rolled on and the fight
// runs differently (159 pistol shots, 951 oil drips where it was 162 and 1005); its clean figure moved from 2.1 to 2.5 KB a tick (more
// boxed doubles in sdSector and shieldBlocks, no new object). The bound moved with it to ~20% over: the planted 256-slot array still adds ~2 KB.
const HEAP_BOUND = 3000, HEAP_RETAIN = 150 * 1024;
// A 16 MB young generation: with the default one a scavenge can land inside a 500-tick chunk and take the garbage out of the reading
// (the planted 256-slot array then read as 700-1,400 B a tick and the control missed it two runs in five)
const HEAP_NODE = ['--expose-gc', '--min-semi-space-size=16', '--max-semi-space-size=32'];
// The object heap: heap used minus V8's code and trusted spaces. Machine code and type feedback are not sim allocation, and they grow as
// the JIT tiers up code that a fresh spawn reaches again (the roster probe respawns an Intern every few seconds: 20,000 more ticks grew
// code + trusted by ~41 KB while the object heap shrank). Counted in, they made the roster probe's retained figure creep with run length.
import { getHeapSpaceStatistics } from 'node:v8';
const objHeap = () => { let n = 0; for (const s of getHeapSpaceStatistics()) if (!/code|trusted|read_only/.test(s.space_name)) n += s.space_used_size; return n; };
function heapChild(mode0) {
  const roster = mode0.startsWith('roster'), mode = roster ? mode0.slice(7) || 'clean' : mode0; // roster-*: the round 4 kinds instead of three Surveyors
  const sim = createSim({ seed: 4242, room: greybox(), content: { bram: { hp: 100000 }, surveyor: { hp: 1e9, tokenHold: 0 }, bulwark: { hp: 1e9 }, bailiff: { hp: 1e9 } }, props: { dummy: true, pitcher: true } });
  sim.setPitcher(true);
  if (roster) { sim.spawn('bulwark', 300, 80); sim.spawn('bailiff', 420, 230); sim.spawn('surveyor', 140, 250); } else for (const [x, y] of [[300, 80], [420, 230], [140, 250]]) sim.spawn('surveyor', x, y);
  lightDisc(sim, 232, 80, 40); lightDisc(sim, 392, 216, 50);
  const inp = { ...NO_INPUT, ax: 0, ay: 0 }, leak = [], gc = globalThis.gc; let junk = null, junkSum = 0;
  const drive = (k) => { // a scripted player: circles, swings, fires, rolls and shoves on fixed beats, aims round the clock
    const ph = k % 240; inp.mx = ph < 60 ? 1 : ph < 120 ? 0 : ph < 180 ? -1 : 0; inp.my = ph < 60 ? 0 : ph < 120 ? 1 : ph < 180 ? 0 : -1;
    inp.ax = sim.player.x + ((k * 7) % 160) - 80; inp.ay = sim.player.y - LIFT + ((k * 13) % 160) - 80;
    // the trigger is held four ticks: one tick in 41 landed between swings by luck, and stopped landing when the hurt freeze changed (juice pass B)
    inp.swing = k % 9 === 0; inp.fire = k % 41 < 4; inp.roll = k % 97 === 0; inp.shove = k % 301 === 0;
    sim.step(inp);
    if (roster && sim.tick % 120 === 0 && !sim.enemies.some((q) => q.alive && q.kind === 'intern')) sim.spawn('intern', k % 2 ? 420 : 160, 60); // a fresh Intern (spawning allocates once, not per tick)
    if (mode === 'garbage') { junk = new Array(256).fill(k); junkSum += junk[k & 255]; } else if (mode === 'leak') leak.push([k, k + 1, k + 2, k + 3]);
    if (sim.tick % 600 === 0) { lightDisc(sim, 232, 80, 40); lightDisc(sim, 392, 216, 50); } // keep the floor burning
  };
  let k = 0; for (; k < 3000; k++) drive(k); // warm-up: the JIT settles, the event pool reaches its size
  gc(); const base = objHeap(), per = [];
  for (let c = 0; c < 10; c++) { gc(); const h0 = objHeap(); for (let j = 0; j < 500; j++) drive(k++); per.push((objHeap() - h0) / 500); }
  gc(); const retained = objHeap() - base; per.sort((x, y) => x - y);
  console.log(JSON.stringify({ median: per[5], max: per[9], retained, shots: sim.stats.shots, volleys: sim.stats.volleys, parries: sim.stats.parries, ignited: sim.grid.ignitedTotal, junk: junk ? junkSum % 7 : 0, leak: leak.length, pistol: sim.stats.pistolShots, tanks: sim.stats.tankBlasts, slams: sim.stats.slams, oil: sim.stats.oilDrips, shield: sim.stats.shieldBlocks }));
}
if (process.argv.includes('--heap-child')) { heapChild(arg('heap-child')); process.exit(0); }
function heapCheck(fault) {
  const out = execFileSync(process.execPath, HEAP_NODE.concat([fileURLToPath(import.meta.url), '--heap-child', (fault && fault.mode) || 'clean']), { encoding: 'utf8' });
  const r = JSON.parse(out.trim().split('\n').pop());
  need(r.volleys >= 20 && r.shots >= 10 && r.parries >= 10 && r.ignited > 500, 'the probe fight is not busy: ' + out);
  need(r.median <= HEAP_BOUND, `heap grew ${r.median.toFixed(1)} bytes a tick (median chunk), bound ${HEAP_BOUND}`);
  need(r.retained <= HEAP_RETAIN, `retained ${r.retained} bytes over 5000 ticks, bound ${HEAP_RETAIN}`);
  return `${r.median.toFixed(1)} B/tick median (max ${r.max.toFixed(1)}), retained ${r.retained} B over 5000 ticks; ${r.volleys} volleys, ${r.shots} shots, ${r.ignited} cells lit`;
}
function heapRosterCheck(fault) {
  const out = execFileSync(process.execPath, HEAP_NODE.concat([fileURLToPath(import.meta.url), '--heap-child', 'roster-' + ((fault && fault.mode) || 'clean')]), { encoding: 'utf8' });
  const r = JSON.parse(out.trim().split('\n').pop());
  need(r.pistol >= 20 && r.tanks >= 10 && r.slams >= 10 && r.oil >= 100 && r.shield >= 10, 'the roster probe is not busy: ' + out);
  need(r.median <= HEAP_BOUND, `heap grew ${r.median.toFixed(1)} bytes a tick (median chunk), bound ${HEAP_BOUND}`);
  need(r.retained <= HEAP_RETAIN, `retained ${r.retained} bytes over 5000 ticks, bound ${HEAP_RETAIN}`);
  return `${r.median.toFixed(1)} B/tick median (max ${r.max.toFixed(1)}), retained ${r.retained} B; ${r.pistol} pistol shots, ${r.tanks} tanks, ${r.slams} slams, ${r.oil} oil drips, ${r.shield} shield blocks`;
}
group('heap roster', heapRosterCheck, [
  { name: 'a 256-slot array allocated per tick (garbage)', fault: { mode: 'garbage' } },
  { name: 'one 4-slot array kept per tick (a leak)', fault: { mode: 'leak' } },
]);
group('heap', heapCheck, [
  { name: 'a 256-slot array allocated per tick (garbage)', fault: { mode: 'garbage' } },
  { name: 'one 4-slot array kept per tick (a leak)', fault: { mode: 'leak' } },
]);

// =====================================================================================================================
// 18. round 4: the Authority's animal ranks (Bulwark, Intern, Bailiff). Spec: docs/design/combat.md "The Authority's ranks".
import { CLIPS as BULWARK_CLIPS } from '../src/content/enemies/bulwark.js';
import { CLIPS as INTERN_CLIPS } from '../src/content/enemies/intern.js';
import { CLIPS as BAILIFF_CLIPS } from '../src/content/enemies/bailiff.js';
const R4 = { bulwark: { title: 'The Eminent Domain Bulwark', clips: BULWARK_CLIPS, loops: ['idle', 'walk'] }, intern: { title: 'The Defoliant Intern', clips: INTERN_CLIPS, loops: ['idle', 'run'] }, bailiff: { title: 'The Cinder Bailiff', clips: BAILIFF_CLIPS, loops: ['idle', 'walk'] } };
const sum = (a) => a.reduce((s, v) => s + v, 0);
/** the clip table under a heading of combat.md: name -> holds */
function specClips(title, text) {
  const t = text || fs.readFileSync(path.join(ROOT, 'docs/design/combat.md'), 'utf8'), a = t.indexOf('### ' + title); need(a >= 0, 'combat.md has no section ' + title);
  const b = t.indexOf('\n### ', a + 5), out = {};
  for (const m of t.slice(a, b < 0 ? undefined : b).matchAll(/^\| `([a-z]+)` \| ([\d, ]+) \|/gm)) out[m[1]] = m[2].split(',').map(Number);
  return out;
}
/** 18a. the clip tables: combat.md = the exported CLIPS = the holds the sim runs; loops; the numbers that sit on a cel boundary */
function rosterShapeCheck(fault) {
  const f = fault || {}, C = makeContent(f.over), out = [];
  for (const [kind, R] of Object.entries(R4)) {
    const spec = specClips(R.title, f.doc), K = C[kind], exp = f.exported && f.exported[kind] ? f.exported[kind] : R.clips;
    eq(Object.keys(spec).sort().join(), Object.keys(exp).sort().join(), `${kind}: exported clip names vs combat.md`);
    for (const [n, h] of Object.entries(spec)) {
      eq(exp[n].join(), h.join(), `${kind}.${n}: exported CLIPS vs combat.md`);
      eq(K.clips[n].holds.join(), h.join(), `${kind}.${n}: the holds the sim runs vs combat.md`);
      eq(!!K.clips[n].loop, R.loops.includes(n), `${kind}.${n}: loop flag`);
    }
    eq(Object.keys(K.clips).length, Object.keys(spec).length, `${kind}: no clip beyond the table`);
    eq(K.stun, sum(spec.stun), `${kind}: stun lasts the stun clip`);
    out.push(`${kind} ${Object.keys(spec).length}`);
  }
  const fire = C.bailiff.clips.fire.holds, at = [1, 1 + fire[0] + fire[1], 1 + fire[0] + fire[1] + fire[2] + fire[3]];
  eq(C.bailiff.shots.at.join(), at.join(), 'the Bailiff\'s shots leave on the first tick of fire cels 0, 2, 4');
  eq(C.bailiff.shots.at[1] - C.bailiff.shots.at[0], 14, 'three shots 14 ticks apart (combat.md)'); eq(C.bailiff.shots.at[2] - C.bailiff.shots.at[1], 14, 'three shots 14 ticks apart (combat.md)');
  const V = C.bailiff.vault, vh = C.bailiff.clips.vault.holds; eq(V.from, 1 + vh[0], 'the vault flies from the first tick of its spring cel'); eq(V.to, vh[0] + vh[1] + vh[2], 'and lands by the last tick of its clear cel');
  eq(C.bulwark.slam.hitAt, 1 + C.bulwark.clips.slam.holds[0], 'the slam lands on the first tick of its "held low" cel');
  return out.join(', ') + ' clips match combat.md';
}
group('roster shape', rosterShapeCheck, [
  { name: 'Bulwark plant drawn 6,7,7,8 in the sim', fault: { over: (c) => { c.bulwark.clips.plant.holds = [6, 7, 7, 8]; } } },
  { name: 'the exported Intern table drifts from the sim (whistle 6x6)', fault: { exported: { intern: { ...INTERN_CLIPS, whistle: [6, 6, 6, 6, 6, 6] } } } },
  { name: 'combat.md\'s old Bailiff fire row (2, 6, 2, 6, 2, 8)', fault: { doc: fs.readFileSync(path.join(ROOT, 'docs/design/combat.md'), 'utf8').replace('| `fire` | 2, 12, 2, 12, 2, 8 |', '| `fire` | 2, 6, 2, 6, 2, 8 |') } },
  { name: 'stun 20 on the Bailiff', fault: { over: { bailiff: { stun: 20 } } } },
  { name: 'shots 13 apart', fault: { over: { bailiff: { shots: { at: [1, 14, 27] } } } } },
  { name: 'the walk is not a loop', fault: { over: (c) => { delete c.bulwark.clips.walk.loop; } } },
]);

/** watch enemy ei for n steps. Off its transition tick, anim.clip is the state (or a loop in move) and anim.t = e.t. Every run of a fixed
 * clip that ends naturally (not cut by stun or death) shows ticks 1..L with L the sum of its holds in combat.md; die runs to its end */
function watchLengths(sim, ei, n, inp, kind, seen, poke) {
  const e = sim.enemies[ei], spec = specClips(R4[kind].title), loops = R4[kind].loops; let clip = e.anim.clip, last = e.anim.t;
  for (let k = 0; k < n && e.alive; k++) {
    if (poke) poke(sim, e, k);
    const ws = sim.worldSteps, held = e.stop > 0; sim.step(inp(sim, k)); if (sim.worldSteps === ws || held) { last = e.anim.t; continue; } // a held world or a hit-stop moves nothing
    if (!e.alive) { eq(last, sum(spec.die), `${kind}: die showed`); seen.die = last; break; }
    const a = e.anim;
    if (a.clip !== clip) { // the run of `clip` ended last tick (the Intern's whistle ends in his blast: die)
      if (!loops.includes(clip) && (a.clip !== 'die' || clip === 'whistle' && kind === 'intern') && a.clip !== 'stun') { eq(last, sum(spec[clip]), `${kind}: ${clip} showed`); seen[clip] = last; }
      if (clip === 'stun' && a.clip !== 'die') { eq(last, sum(spec.stun), `${kind}: stun showed`); seen.stun = last; }
      if (!loops.includes(a.clip)) eq(a.t, 1, `${kind}: ${a.clip} starts at t 1`);
      clip = a.clip;
    } else if (!loops.includes(a.clip)) eq(a.t, last + 1, `${kind}: ${a.clip} counts a tick a step`);
    if (e.state === 'move' && e.t >= 1) need(loops.includes(a.clip), `${kind}: move shows ${a.clip}`);
    else if (e.t >= 1 && e.state !== 'die') { eq(a.clip, e.state, `${kind}: clip in ${e.state}`); eq(a.t, e.t, `${kind}: anim.t in ${e.state}`); }
    last = a.t;
  }
  return seen;
}
function fenceRoom(v = SOLID.LOW) { const r = openRoom(); fillTiles(r, 15, 1, 1, 18, v); return r; }
/** 18b. every state of the three kinds lasts the sum of its clip's holds in the running sim, and anim reports clip and tick */
function rosterLengthsCheck(fault) {
  const out = [], stay = (s) => I(s, { ax: 0, ay: 0 });
  { // Bulwark: walk, plant, slam, rest; then hurt (a heavy hit while he walks), stun, die
    const seen = {}, sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), ei = sim.spawn('bulwark', 260, 200);
    watchLengths(sim, ei, 600, stay, 'bulwark', seen, (s, e, k) => { if (seen.rest && !seen.hurt) { s.player.x = 480; s.player.y = 60; } if (e.state === 'move' && seen.rest && !seen.hurt && e.t > 3) s.hit(ei, 25); if (seen.hurt && !seen.stun && e.state === 'move' && e.t > 3) { const h = s.hit(ei, 1); h.stun = s.C.bulwark.stun; } if (seen.stun && e.state === 'move' && e.t > 3) s.hit(ei, 1e6); });
    need(seen.plant && seen.slam && seen.rest && seen.hurt && seen.stun && seen.die, 'bulwark states seen: ' + Object.keys(seen)); out.push('bulwark ' + Object.keys(seen).length);
  }
  { // Intern: run, hurt, stun, whistle, die (after his blast)
    const seen = {}, sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), ei = sim.spawn('intern', 420, 200);
    watchLengths(sim, ei, 400, stay, 'intern', seen, (s, e, k) => { if (k === 5) s.hit(ei, 12); if (seen.hurt && !seen.stun && e.state === 'move' && e.t > 3) { const h = s.hit(ei, 1); h.stun = s.C.intern.stun; } });
    need(seen.hurt && seen.stun && seen.whistle && seen.die, 'intern states seen: ' + Object.keys(seen)); out.push('intern ' + Object.keys(seen).length);
  }
  { // Bailiff: walk to the fence, vault it, whistle, fire, rest; hurt, stun, die
    const seen = {}, sim = mk(fault, { room: fenceRoom(), loadout: { hp: 999 } }); sim.player.x = 450; const ei = sim.spawn('bailiff', 200, 200);
    watchLengths(sim, ei, 900, stay, 'bailiff', seen, (s, e, k) => { if (seen.rest && !seen.hurt) { s.player.x = 60; s.player.y = 40; } if (seen.rest && !seen.hurt && e.state === 'move' && e.t > 3) s.hit(ei, 12); if (seen.hurt && !seen.stun && e.state === 'move' && e.t > 3) { const h = s.hit(ei, 1); h.stun = s.C.bailiff.stun; } if (seen.stun && e.state === 'move' && e.t > 3) s.hit(ei, 1e6); });
    need(seen.vault && seen.whistle && seen.fire && seen.rest && seen.hurt && seen.stun && seen.die, 'bailiff states seen: ' + Object.keys(seen)); out.push('bailiff ' + Object.keys(seen).length);
  }
  return out.join(', ') + ' states, each = its clip';
}
group('roster lengths', rosterLengthsCheck, [
  { name: 'the Bulwark rests 41 (holds 20, 21)', fault: (c) => { c.bulwark.clips.rest.holds = [20, 21]; } },
  { name: 'the Intern whistles 32', fault: (c) => { c.intern.clips.whistle.holds = [6, 6, 6, 5, 5, 4]; } },
  { name: 'stun 20 on the Bulwark', fault: { bulwark: { stun: 20 } } },
  { name: 'the Bailiff\'s vault 4,5,6,5', fault: (c) => { c.bailiff.clips.vault.holds = [4, 5, 6, 5]; } },
  { name: 'die 31 on the Bailiff', fault: (c) => { c.bailiff.clips.die.holds = [6, 4, 4, 5, 5, 7]; } },
]);

/** 18c. the Bulwark: the shield's front, what gets past it, the plant tell, the slam (and a roll through it), a shove turns him, wall stun */
function bulwarkCheck(fault) {
  const K = ref.bulwark, over = fault;
  const setup = (bx, by, face) => { const sim = mk(over, { room: openRoom(), loadout: { hp: 999 } }); const ei = sim.spawn('bulwark', bx, by), e = sim.enemies[ei]; e.face = face; sim.C.bulwark.turn = 0; sim.C.bulwark.speed = 0; return { sim, ei, e }; };
  { // front: a full blast of pellets from in front does nothing and says so; from behind (and from 80 deg off the front) it lands
    const { sim, ei, e } = setup(220, 200, Math.PI); const log = steps(sim, 20, (s, k) => I(s, { fire: k === 0, ax: e.x, ay: e.y - e.lift }));
    eq(e.hp, K.hp, 'pellets from the front do nothing'); eq(e.powder, 0, 'and leave no powder'); need(all(log, 'shield').length >= 2, 'a shield event per pellet: ' + all(log, 'shield').length);
    need(all(log, 'shot_end').some((q) => q.n === 6), 'a pellet ends with reason 6 (shield)');
    for (const [face, name] of [[0, 'behind'], [Math.PI + 80 * DEG, '80 degrees off his front']]) { const t = setup(220, 200, face); steps(t.sim, 20, (s, k) => I(s, { fire: k === 0, ax: t.e.x, ay: t.e.y - t.e.lift })); need(t.e.hp < K.hp, `pellets from ${name} land`); }
    const t2 = setup(220, 200, Math.PI + 58 * DEG); steps(t2.sim, 20, (s, k) => I(s, { fire: k === 0, ax: t2.e.x, ay: t2.e.y - t2.e.lift })); eq(t2.e.hp, K.hp, 'pellets 58 degrees off his front still meet the shield');
  }
  { // a swing from the front: no damage, no shell, a shield event k swing; from behind it lands
    const { sim, e } = setup(170, 186, Math.PI); sim.player.ammo = 0; const log = steps(sim, 20, (s, k) => I(s, { swing: k === 0, ax: e.x, ay: e.y - e.lift }));
    eq(e.hp, K.hp, 'a front swing does nothing'); eq(sim.player.ammo, 0, 'and makes no shell'); need(first(log, 'shield', (q) => q.k === 'swing'), 'shield event for the swing');
    const t = setup(170, 186, 0); steps(t.sim, 20, (s, k) => I(s, { swing: k === 0, ax: t.e.x, ay: t.e.y - t.e.lift })); need(t.e.hp < K.hp, 'a swing from behind lands');
  }
  { // what gets past the front: a detonation, fire underfoot, the opening during rest
    const { sim, ei, e } = setup(220, 200, Math.PI); e.powder = 2; sim.spark(e.x, e.y - e.lift, ei); steps(sim, 2); eq(e.hp, K.hp - 2 * ref.powder.det.dmgPerStack, 'a detonation on him gets through');
    const r = openRoom(); fillMat(r, 200, 180, 40, 40, MAT.GRASS); const s2 = mk(over, { room: r, loadout: { hp: 999 } }), e2 = s2.enemies[s2.spawn('bulwark', 220, 200)]; s2.C.bulwark.speed = 0; s2.C.bulwark.turn = 0; e2.face = Math.PI; lightDisc(s2, 220, 200, 6); steps(s2, 60); need(e2.hp < K.hp, 'fire underfoot burns him');
    const t = setup(200, 200, Math.PI); t.e.state = 'rest'; t.e.t = 1; steps(t.sim, 12, (s, k) => I(s, { fire: k === 0, ax: t.e.x, ay: t.e.y - t.e.lift })); need(t.e.hp < K.hp, 'pellets land during rest');
  }
  { // the plant and slam: Bram in front inside plantRange; the tell is plant ticks long; the slam lands slam.hitAt ticks in, 1 pip, warn >= 24
    const r = slamRun(over, false);
    need(r.plantT > 0, 'no plant'); need(r.slam, 'no slam'); eq(r.slam.tick, r.plantT + clipSum(ref.bulwark, 'plant') + K.slam.hitAt, 'the slam lands plant + hitAt ticks after the tell'); eq(r.warnD, r.slam.tick, 'the tell says when the slam lands');
    eq(r.hurtT, r.slam.tick, 'Bram standing in front is hit by the slam'); need(r.warnR >= ref.sim.unfairWarn, 'warned ' + r.warnR); eq(r.unfair, 0, 'fair');
    eq(r.slam.r, K.r + K.slam.depth, 'reach'); near(r.slam.d, K.slam.width / 2 * DEG, 1e-9, 'half angle');
    const q = slamRun(over, true); need(q.slam, 'no slam on the roll run'); eq(q.hurtT, -1, 'a roll into him passes through the slam');
  }
  { // the arc: 34 px deep from his front and 100 degrees wide. Bram placed on the slam tick just inside / outside
    for (const [dd, ang, want] of [[K.r + K.slam.depth + ref.bram.hurtR - 1, 0, 1], [K.r + K.slam.depth + ref.bram.hurtR + 2, 0, 0], [30, 44 * DEG, 1], [30, 70 * DEG, 0]]) {
      const sim = mk(over, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, e = sim.enemies[sim.spawn('bulwark', 260, 200)]; e.face = Math.PI; e.state = 'slam'; e.t = K.slam.hitAt - 1; e.teleSeen = 40;
      p.x = e.x + Math.cos(Math.PI + ang) * dd; p.y = e.y + Math.sin(Math.PI + ang) * dd; const hp = p.hp; sim.step(I(sim)); eq(hp - p.hp, want, `slam on Bram ${dd.toFixed(0)} px out at ${(ang / DEG).toFixed(0)} deg`);
    }
  }
  { // a shove turns him (his back to Bram): pellets from Bram's side now land while he turns back at turn degrees a tick
    const sim = mk(over, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, ei = sim.spawn('bulwark', p.x + 50, p.y), e = sim.enemies[ei]; e.face = Math.PI; sim.C.bulwark.speed = 0; sim.C.bulwark.plantRange = 0; // no plant here: he stays in move, where he turns
    steps(sim, 12, (s, k) => I(s, { shove: k === 0, ax: e.x, ay: e.y - e.lift })); let o = Math.abs(angDiff(e.face, Math.atan2(p.y - e.y, p.x - e.x))); need(o > 120 * DEG, `after the shove he faces ${(o / DEG).toFixed(0)} deg off Bram`);
    const hp = e.hp; steps(sim, 24, (s, k) => I(s, { fire: k === 9, ax: e.x, ay: e.y - e.lift })); need(e.hp < hp, 'pellets land on his turned back');
  }
  { // shoved into a wall: stunned stun ticks, and the shield is open while stunned
    const sim = mk(over, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player; p.x = 470; p.y = 200; const ei = sim.spawn('bulwark', 500, 200), e = sim.enemies[ei]; e.face = Math.PI; sim.C.bulwark.speed = 0;
    const log = steps(sim, 30, (s, k) => I(s, { shove: k === 0, ax: e.x, ay: e.y - e.lift })); const st = first(log, 'enemy_stun', (q) => q.id === ei); need(st, 'no stun from the wall'); eq(st.n, K.stun, 'stun ticks');
  }
  return `arc ${K.shieldArc}, slam ${K.slam.depth} px x ${K.slam.width} deg at slam tick ${K.slam.hitAt}, turn ${K.turn}/tick, stun ${K.stun}`;
}
const clipSum = (K, n) => sum(K.clips[n].holds);
/** Bram stands 60 px west of a Bulwark facing him; with roll, he rolls into him (along the aim) so the roll's 7th tick meets the slam */
function slamRun(over, roll) {
  const K = ref.bulwark, sim = mk(over, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, ei = sim.spawn('bulwark', p.x + 60, p.y), e = sim.enemies[ei];
  const r = { plantT: -1, hurtT: -1, warnD: -1, warnR: -1, slam: null, unfair: 0 };
  for (let k = 0; k < 300; k++) {
    const go = roll && r.plantT > 0 && sim.tick + 1 === r.plantT + clipSum(K, 'plant') + K.slam.hitAt - 6;
    for (const q of sim.step(I(sim, { ax: e.x, ay: e.y - e.lift, roll: go }))) {
      if (q.type === 'enemy_warn' && q.id === ei && r.plantT < 0) { r.plantT = q.tick; r.warnD = q.d; eq(q.k, 'plant', 'the tell is the plant'); eq(q.n, clipSum(K, 'plant'), 'tell ticks'); }
      if (q.type === 'slam' && !r.slam) r.slam = { ...q };
      if (q.type === 'player_hurt' && r.hurtT < 0) { r.hurtT = q.tick; r.warnR = q.r; eq(q.k, 'slam', 'hurt by the slam'); eq(q.n, K.slam.dmg, 'pips'); }
    }
    if (r.slam && sim.tick > r.slam.tick + 2) break;
  }
  r.unfair = sim.fair.unfair; return r;
}
group('bulwark', bulwarkCheck, [
  { name: 'shield all round (360)', fault: { bulwark: { shieldArc: 360 } } },
  { name: 'shield 100 wide', fault: { bulwark: { shieldArc: 100 } } },
  { name: 'slam 30 deep', fault: { bulwark: { slam: { depth: 30 } } } },
  { name: 'slam 140 wide', fault: { bulwark: { slam: { width: 140 } } } },
  { name: 'slam lands on slam tick 2', fault: { bulwark: { slam: { hitAt: 2 } } } },
  { name: 'no stun from a wall', fault: { bulwark: { wallStun: false } } },
  { name: 'roll immunity off (the slam catches a roll)', fault: { bram: { roll: { immune: 0 } } } },
  { name: 'turns 180 a tick (the shove never shows his back)', fault: { bulwark: { turn: 180 } } },
]);

/** 18d. the Intern: the sprint and its oil, the whistle (range, a quarter health, the fuse), the blast (Bram 1 pip, others 60, oil lit, the chain), knocked mid-whistle */
function internCheck(fault) {
  const K = ref.intern, F = ref.fire, B = ref.bram;
  { // sprint 1.5 a tick straight at Bram, an oil cell per 6 px, then the whistle at 22 px
    const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, ei = sim.spawn('intern', p.x + 200, p.y), e = sim.enemies[ei]; let x0 = e.x, oil = 0, wAt = -1, wD = -1, run = 0;
    for (let k = 0; k < 200 && wAt < 0; k++) { const bx = e.x; for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) { if (q.type === 'oil') { oil++; eq(sim.grid.state[Math.floor(q.y / 4) * sim.grid.cw + Math.floor(q.x / 4)], CS.OIL, 'the oil event names an oiled cell'); } if (q.type === 'enemy_warn' && q.id === ei) { wAt = q.tick; wD = Math.hypot(e.x - p.x, e.y - p.y); eq(q.k, 'whistle', 'k'); eq(q.n, clipSum(K, 'whistle'), 'the whistle is its clip'); } } if (e.state === 'move' && k > 1 && wAt < 0) { near(bx - e.x, K.speed, 1e-9, 'sprint speed'); run += bx - e.x; } }
    need(wAt > 0, 'no whistle'); need(wD <= K.whistleRange && wD > K.whistleRange - K.speed - 1e-9, `whistled at ${wD.toFixed(2)} px`);
    near(oil, Math.floor((x0 - e.x) / K.drip), 1, `oil cells for ${(x0 - e.x).toFixed(0)} px`); eq(sim.grid.oiled, oil, 'grid.oiled counts them');
  }
  { // under a quarter of his health he whistles where he stands; the fuse: lethal damage leaves him at 1 and whistling, never dead
    const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), ei = sim.spawn('intern', 450, 60), e = sim.enemies[ei]; steps(sim, 3); sim.hit(ei, Math.ceil(K.hp * (1 - K.whistleHp)) + 1, 'pellet'); for (let k = 0; k < 15 && e.state !== 'whistle'; k++) sim.step(I(sim, { ax: 0, ay: 0 })); eq(e.state, 'whistle', 'under a quarter: whistle'); need(Math.hypot(e.x - sim.player.x, e.y - sim.player.y) > 200, 'far from Bram');
    const s2 = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), e2i = s2.spawn('intern', 450, 60), e2 = s2.enemies[e2i]; steps(s2, 3); s2.hit(e2i, 500, 'pellet'); const l2 = steps(s2, 15);
    need(!first(l2, 'enemy_die'), 'lethal damage did not kill him'); eq(e2.hp, 1, 'hp left'); eq(e2.state, 'whistle', 'and he whistles');
  }
  { // the blast at the whistle's end: Bram inside 46 loses 1 pip (warned the whistle's length), a Bulwark (shield up, facing him) loses 60, the intern ends
    const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, ei = sim.spawn('intern', p.x + 30, p.y), e = sim.enemies[ei], bi = sim.spawn('bulwark', p.x + 30, p.y - 40), b = sim.enemies[bi]; sim.C.bulwark.speed = 0; b.face = Math.PI / 2;
    let wAt = -1, blast = null, hurt = null, die = null;
    for (let k = 0; k < 120 && !blast; k++) for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) { if (q.type === 'enemy_warn' && q.id === ei) wAt = q.tick; if (q.type === 'tank_blast') blast = { ...q }; if (q.type === 'player_hurt') hurt = { ...q }; if (q.type === 'enemy_die' && q.id === ei) die = { ...q }; }
    need(blast, 'no blast'); eq(blast.tick - wAt, clipSum(K, 'whistle'), 'the blast comes the whistle\'s length after the tell'); eq(blast.r, K.blast.r, 'radius'); need(die, 'the intern ends');
    steps(sim, 1); need(hurt || sim.player.hp === 999 - K.blast.bramDmg, 'Bram hurt'); eq(999 - sim.player.hp, K.blast.bramDmg, 'Bram loses bramDmg'); eq(b.hp, ref.bulwark.hp - K.blast.dmg, 'the Bulwark loses blast.dmg (the shield does not stop a blast)'); eq(sim.fair.unfair, 0, 'fair');
  }
  { // knocked mid-whistle along the blow (here east, the test hook's direction), even on its last ticks; he goes off where he lands
    for (const at of [5, clipSum(K, 'whistle') - 3]) {
      const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), ei = sim.spawn('intern', 200, 100), e = sim.enemies[ei]; e.hp = 1; let x0 = -1, blast = null;
      for (let k = 0; k < 80 && !blast; k++) { if (e.state === 'whistle' && e.t === at && x0 < 0) { x0 = e.x; sim.hit(ei, 1, 'pellet'); } for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) if (q.type === 'tank_blast') blast = { ...q }; }
      need(blast && x0 > 0, 'no blast'); near(blast.x - x0, K.knockMid, 0.5, `knocked on whistle tick ${at}, blew up at`);
    }
  }
  { // the blast lights the oil, and oil passes fire on in oil.spreadMin..Max ticks; it burns oil.burnMin..Max
    const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, ei = sim.spawn('intern', p.x + 220, p.y), e = sim.enemies[ei]; let blast = null;
    for (let k = 0; k < 300 && !blast; k++) for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) if (q.type === 'tank_blast') blast = { ...q };
    need(blast, 'no blast'); const g = sim.grid; let far = -1; const cy = Math.floor(e.y / 4), c0 = Math.floor(e.x / 4);
    for (let k = 0; k < 160; k++) { sim.step(I(sim, { ax: 0, ay: 0 })); let row = 0; for (let cx = c0; cx < c0 + 60; cx++) if (g.state[cy * g.cw + cx] >= CS.BURN || g.state[cy * g.cw + cx] === CS.ASH) { row = cx; } if (row > far) far = row; }
    need(far - c0 >= 30, `fire ran ${far - c0} cells down the trail in 160 ticks`); // 30+ oiled cells at <= 4 ticks a cell
  }
  { // two oiled cells side by side: the second catches oil.spreadMin..Max ticks after the first, both ends seen over seeds
    const seen = new Set();
    for (let seed = 1; seed <= 20; seed++) {
      const sim = mk(fault, { seed, room: openRoom() }), g = sim.grid, i = 20 * g.cw + 30; g.state[i] = CS.OIL; g.state[i + 1] = CS.OIL; g.oiled = 2; lightDisc(sim, 30 * 4 + 2, 20 * 4 + 2, 1); let a = -1, b = -1, burn = 0;
      for (let k = 0; k < 200; k++) { sim.step(I(sim)); if (a < 0 && g.state[i] >= CS.BURN) a = sim.tick; if (b < 0 && g.state[i + 1] >= CS.BURN) b = sim.tick; if (a > 0 && g.state[i] === CS.ASH && !burn) burn = sim.tick - a; }
      need(a > 0 && b > 0, 'oil did not catch'); seen.add(b - a); need(b - a >= F.oil.spreadMin && b - a <= F.oil.spreadMax, `oil spread ${b - a}`); need(burn >= F.oil.burnMin - 1 && burn <= F.oil.burnMax, `oil burned ${burn} (its ignition tick burns one off)`);
    }
    need(seen.has(F.oil.spreadMin) && seen.has(F.oil.spreadMax), 'oil spread delays seen ' + [...seen].sort());
  }
  { // his blast passes the chain on: a powdered Surveyor in reach detonates chainDelay ticks later at depth 2
    const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), ei = sim.spawn('intern', 300, 100), si = sim.spawn('surveyor', 330, 100); sim.C.surveyor.speed = 0; sim.enemies[si].powder = 2; sim.enemies[si].hp = 999; sim.enemies[ei].hp = 1;
    let blast = null, det = null; for (let k = 0; k < 80 && !det; k++) for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) { if (q.type === 'tank_blast') blast = { ...q }; if (q.type === 'detonate' && q.id === si) det = { ...q }; }
    need(blast && det, 'no chain'); eq(det.tick - blast.tick, ref.powder.chainDelay, 'chain delay'); eq(det.d, 2, 'depth');
  }
  { // a roll through the blast: no harm
    const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, ei = sim.spawn('intern', p.x + 30, p.y), e = sim.enemies[ei]; let warnAt = -1;
    for (let k = 0; k < 120; k++) { const roll = warnAt > 0 && sim.tick + 1 === warnAt + clipSum(K, 'whistle') - 5; sim.step(I(sim, { ax: e.x, ay: e.y - e.lift, roll })); for (const q of sim.events) if (q.type === 'enemy_warn' && q.id === ei) warnAt = q.tick; }
    eq(sim.player.hp, 999, 'rolled through the blast');
  }
  return `speed ${K.speed}, oil every ${K.drip} px, whistle at ${K.whistleRange} px or ${K.whistleHp * 100}%, blast ${K.blast.r} px (${K.blast.dmg} / ${K.blast.bramDmg} pip), knocked ${K.knockMid}`;
}
group('intern', internCheck, [
  { name: 'oil every 7 px', fault: { intern: { drip: 7 } } },
  { name: 'whistles at 30 px', fault: { intern: { whistleRange: 30 } } },
  { name: 'dies to damage (no fuse)', fault: { intern: { fuse: false } } },
  { name: 'blast 40 px', fault: { intern: { blast: { r: 40 } } } },
  { name: 'blast does 50 to others', fault: { intern: { blast: { dmg: 50 } } } },
  { name: 'knocked 40 px mid-whistle', fault: { intern: { knockMid: 40 } } },
  { name: 'oil spreads like grass (8-15)', fault: { fire: { oil: { spreadMin: 8, spreadMax: 15 } } } },
  { name: 'roll immunity off (the blast catches a roll)', fault: { bram: { roll: { immune: 0 } } } },
]);

/** 18e. the Bailiff: range keeping, the whistle and the three shots (14 apart, aimed at each shot, the third gold), the shared token, the vault, stun from his own ball */
function bailiffCheck(fault0) {
  const tokenLeak = !!(fault0 && fault0.tokenLeak), fault = tokenLeak ? null : fault0;
  const K = ref.bailiff, S = K.shots, LIFT_ = ref.bram.hurtLift;
  { // the volley: whistle (the tell) then three shots on fire ticks at[], each aimed where Bram was on the last tick before its lock (P3), hard hard gold, 2.2 a tick
    const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, ei = sim.spawn('bailiff', p.x + 105, p.y), e = sim.enemies[ei]; let wAt = -1, fireAt = -1; const shots = [], at = {};
    for (let k = 0; k < 200 && shots.length < 3; k++) {
      const mv = wAt > 0 ? (k % 40 < 20 ? 1 : -1) : 0; // Bram walks up and down once the whistle starts
      const ev = sim.step(I(sim, { ax: 0, ay: 0, my: mv })); at[sim.tick] = { x: p.x, y: p.y };
      for (const q of ev) {
        if (q.type === 'enemy_warn' && q.id === ei) { wAt = q.tick; eq(q.k, 'whistle', 'tell'); eq(q.n, clipSum(K, 'whistle'), 'tell ticks'); eq(q.d, q.tick + clipSum(K, 'whistle') + S.at[0], 'the tell says when the first shot leaves'); }
        if (q.type === 'enemy_state' && q.id === ei && q.k === 'fire') fireAt = q.tick;
        if (q.type === 'shot') { const s = sim.shots[q.id], b = at[q.tick - K.lock - 1]; const want = Math.atan2(b.y - LIFT_ - (s.y - s.vy), b.x - (s.x - s.vx)); shots.push({ tick: q.tick, k: q.k, dir: q.dir, want, sp: Math.hypot(s.vx, s.vy), r: q.r }); }
      }
    }
    eq(shots.length, 3, 'three shots'); eq(fireAt - wAt, clipSum(K, 'whistle'), 'whistle ticks');
    eq(shots.map((s) => s.tick - fireAt).join(), S.at.join(), 'shots on fire ticks'); eq(shots.map((s) => s.k).join(), 'hard,hard,gold', 'the third is the ball to strike');
    for (const s of shots) { near(s.sp, S.speed, 1e-9, 'shot speed'); near(Math.abs(angDiff(s.dir, s.want)), 0, 0.02, 'aimed where Bram was on the last tick before the lock'); }
    need(Math.abs(angDiff(shots[0].dir, shots[1].dir)) > 0.02, 'the second shot follows Bram');
  }
  { // range: every whistle with Bram standing starts inside keepMin..keepMax; with the token never free he circles in the band
    const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, ei = sim.spawn('bailiff', p.x + 260, p.y), e = sim.enemies[ei]; const ds = [];
    for (let k = 0; k < 1500; k++) for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) if (q.type === 'enemy_warn' && q.id === ei) ds.push(Math.hypot(e.x - p.x, e.y - p.y));
    need(ds.length >= 5, 'whistles: ' + ds.length); for (const d of ds) need(d >= K.keepMin - 1 && d <= K.keepMax + 1, `whistled at ${d.toFixed(1)} px`);
    const s2 = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), p2 = s2.player, e2 = s2.enemies[s2.spawn('bailiff', p2.x + 30, p2.y - 20)]; s2.tokens.aim = 99; let mv = 0, inb = 0;
    for (let k = 0; k < 900; k++) { s2.step(I(s2, { ax: 0, ay: 0 })); if (k > 200) { mv++; const d = Math.hypot(e2.x - p2.x, e2.y - p2.y); if (d >= K.keepMin - 3 && d <= K.keepMax + 3) inb++; } }
    need(inb >= mv * 0.9, `circling in the band ${inb} of ${mv} ticks`);
  }
  { // the token is shared with the Surveyor: never two attackers telling or firing at once
    const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player; sim.spawn('bailiff', p.x + 100, p.y); sim.spawn('surveyor', p.x - 100, p.y); sim.spawn('bailiff', p.x, p.y - 100); let most = 0, tells = 0;
    for (let k = 0; k < 2000; k++) { sim.step(I(sim, { ax: 0, ay: 0 })); let n = 0; for (const q of sim.enemies) if (q.alive && (q.state === 'plant' || q.state === 'aim' || q.state === 'whistle' || q.state === 'fire')) n++; if (n > most) most = n; for (const q of sim.events) if (q.type === 'enemy_warn' || q.type === 'enemy_tell') tells++; }
    eq(most, ref.sim.tokens.aim, 'attackers telling or firing at once'); need(tells >= 8, 'tells in 2000 ticks: ' + tells);
  }
  { // the token comes back when he dies mid-fire or is stunned mid-rest, and the Surveyor then takes it (a leaked token silences every gunner)
    for (const [at, end] of [['fire', 'killed'], ['rest', 'stunned']]) {
      const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, ei = sim.spawn('bailiff', p.x + 105, p.y), e = sim.enemies[ei], si = sim.spawn('surveyor', p.x - 100, p.y + 40);
      let k = 0; for (; k < 1500 && !(e.state === at && e.token && e.t > 3); k++) sim.step(I(sim, { ax: 0, ay: 0 }));
      need(e.state === at && e.token === 'aim', `the Bailiff never reached ${at} holding the token`);
      if (end === 'killed') killEnemy(sim, ei, 0, false); else stunEnemy(sim, ei, K.stun);
      if (tokenLeak) sim.tokens.aim++;
      eq(sim.tokens.aim, sim.enemies[si].token ? 1 : 0, `tokens held after he was ${end} in ${at}`);
      let tell = -1; for (let j = 0; j < 400 && tell < 0; j++) for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) if (q.type === 'enemy_tell' && q.id === si) tell = j;
      need(tell >= 0, `the Surveyor never aimed after the Bailiff was ${end} in ${at}`);
    }
  }
  { // the vault: a low fence between him and his band: he clears it in the vault clip, never through a wall
    const sim = mk(fault, { room: fenceRoom(), loadout: { hp: 999 } }), p = sim.player; p.x = 450; const ei = sim.spawn('bailiff', 200, 200), e = sim.enemies[ei]; let v = null, vEnd = -1;
    for (let k = 0; k < 300 && vEnd < 0; k++) { for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) { if (q.type === 'vault') v = { ...q }; if (v && q.type === 'enemy_state' && q.id === ei && q.k !== 'vault') vEnd = q.tick; } }
    need(v, 'no vault over the fence'); eq(vEnd - v.tick, clipSum(K, 'vault'), 'the vault lasts its clip'); need(e.x > 16 * 16 + e.r - 0.01, `landed at x ${e.x.toFixed(1)}, past the fence`); need(Math.hypot(v.n - v.x, v.d - v.y) <= K.vault.reach + 1e-9, 'within reach');
    const s2 = mk(fault, { room: fenceRoom(SOLID.WALL), loadout: { hp: 999 } }); s2.player.x = 450; const e2 = s2.enemies[s2.spawn('bailiff', 200, 200)]; const l2 = steps(s2, 300, (s) => I(s, { ax: 0, ay: 0 })); eq(all(l2, 'vault').length, 0, 'no vault over a wall'); need(e2.x < 15 * 16, 'stays west of the wall');
  }
  { // his own ball struck back stuns him stun ticks
    const sim = mk(fault, { room: openRoom() }), ei = sim.spawn('bailiff', 300, 190); spawnShot(sim, 'gold', sim.player.x + 34, sim.player.y - LIFT, Math.PI, 2.2, 4, false, ei);
    const log = steps(sim, 120, (s, k) => I(s, { swing: k === 0 })); const st = first(log, 'enemy_stun', (q) => q.id === ei); need(st, 'no stun'); eq(st.n, K.stun, 'stun ticks');
  }
  { // crowded and close: no shot starts nearer than lensNear to Bram's chest, and none is unfair
    const sim = mk(fault, { room: openRoom(), loadout: { hp: 999 } }), p = sim.player, ei = sim.spawn('bailiff', p.x + 20, p.y), e = sim.enemies[ei]; let n = 0;
    for (let k = 0; k < 400; k++) { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy), chase = d > 16; for (const q of sim.step(I(sim, { ax: 0, ay: 0, mx: chase ? Math.sign(Math.round(dx / d * 2)) : 0, my: chase ? Math.sign(Math.round(dy / d * 2)) : 0 }))) if (q.type === 'shot') { const s = sim.shots[q.id]; n++; need(Math.hypot(s.x - s.vx - p.x, s.y - s.vy - (p.y - LIFT_)) >= K.lensNear - 1e-6, 'a shot started nearer than lensNear'); } }
    need(n >= 3, 'no crowded volley'); eq(sim.fair.unfair, 0, 'no unfair hit');
  }
  return `band ${K.keepMin}-${K.keepMax}, speed ${K.speed}, shots at ${S.at} (${S.speed}/tick, gold ${S.gold}), vault ${K.vault.reach} px, stun ${K.stun}`;
}
group('bailiff', bailiffCheck, [
  { name: 'shots on fire ticks 1, 9, 17 (the old clip)', fault: { bailiff: { shots: { at: [1, 9, 17] } } } },
  { name: 'the first shot gold', fault: { bailiff: { shots: { gold: [0] } } } },
  { name: 'shots at 2.0 a tick', fault: { bailiff: { shots: { speed: 2 } } } },
  { name: 'keeps 60-80', fault: { bailiff: { keepMin: 60, keepMax: 80 } } },
  { name: 'two tokens', fault: { sim: { tokens: { aim: 2 } } } },
  { name: 'cannot clear a fence (reach 14)', fault: { bailiff: { vault: { reach: 14 } } } },
  { name: 'stun 20', fault: { bailiff: { stun: 20 } } },
  { name: 'shots start at the lens however close (lensNear 0)', fault: { bailiff: { lensNear: 0 } } },
  { name: 'a token kept after death or stun (one leaked)', fault: { tokenLeak: true } },
]);

/** 18f. a mixed fight (a Bulwark, two Interns, a Bailiff and a bot) is deterministic, fair and within the shot cap */
import { rosterFight } from './bots/roster.mjs';
function rosterDetmCheck(fault) {
  const f = fault || {}, out = [];
  for (const seed of [11, 12, 13]) {
    const a = rosterFight({ seed, fight: 'mixed', ticks: 2400, trace: 20 }), b = rosterFight({ seed, fight: 'mixed', ticks: 2400, trace: 20, tamper: f.tamper });
    const at = a.trace.findIndex((v, j) => v !== b.trace[j]); need(at < 0 && a.trace.length === b.trace.length, `seed ${seed}: mixed fight traces part at sample ${at}`);
    eq(a.unfair, 0, `seed ${seed}: unfair hits`); need(a.hostilePeak <= ref.sim.hostileCap, 'shot cap'); out.push(`${seed}: ${a.ticks} ticks, hits ${a.hitsTaken}`);
  }
  return out.join('; ');
}
group('roster determinism', rosterDetmCheck, [
  { name: 'the oil trail nudged once at tick 400', fault: { tamper: (sim) => { if (sim.tick === 400) { const g = sim.grid; for (let i = 0; i < g.state.length; i++) if (g.state[i] === CS.OIL) { g.state[i] = CS.NONE; g.oiled--; break; } } } } },
  { name: 'a Bulwark turned 1 degree once, in his first plant, slam or rest after tick 200', fault: { tamper: (sim) => { if (sim.tick > 200 && !sim.turned) { const e = sim.enemies.find((q) => q.alive && q.kind === 'bulwark' && q.state !== 'move'); if (e) { e.face += DEG; sim.turned = true; } } } } }, // (P3) in his walk he turns 3 degrees a tick and closes a 1-degree nudge on the next tick
  { name: 'ai stream disturbed once', fault: { tamper: (sim) => { if (sim.tick === 500) sim.rng.ai.next(); } } },
]);

// =====================================================================================================================
// 19. the audit plan (7 December): the loop and the truthful duel. Each group below was written to fail on eb6a6c9; a mark names the
// pass that must make it pass (STATUS.md "The audit plan: pass ledger").
import { hollow } from '../src/world/rooms/hollow.js';
const HOLLOW_SPAWN = { x: 280, y: 208 }; // where src/play/hollow.js wakes him
function hollowRoom(safe) { const r = hollow(); r.spawn = { ...HOLLOW_SPAWN }; r.safe = safe; return r; }
/** wrap sim.step: after(sim, events, before) may rewrite what a tick did (a planted fault in the sim's output) */
function wrapStep(sim, after) { const st = sim.step; sim.step = (inp) => { const before = { dead: sim.player.dead, state: sim.player.state, t: sim.player.t, alive: sim.alive }; const ev = st(inp); after(sim, ev, before); return ev; }; }

// 19a. the hash covers each live shot's kind, side and owner
function hashCheck(fault) {
  const f = fault || {}, H = (sim) => (f.blind ? f.blind(sim) : sim.hash());
  const pair = (edit) => {
    const a = mk(), b = mk(); for (const s of [a, b]) need(spawnShot(s, 'gold', 100, 100, 0, 1.5, 3, false, -1), 'test could not place a shot');
    edit(b, b.shots.find((s) => s.alive), a); return [H(a), H(b)];
  };
  const [s0, s1] = pair(() => {}); eq(s0, s1, 'two identical sims hash the same');
  const [k0, k1] = pair((sim, s) => { s.kind = 'hard'; }); need(k0 !== k1, 'a gold shot and a hard one hash the same');
  const [f0, f1] = pair((sim, s, a) => { s.friendly = true; sim.hostileN--; a.hostileN--; }); need(f0 !== f1, 'a hostile shot and a friendly one hash the same');
  const [o0, o1] = pair((sim, s) => { s.owner = 3; }); need(o0 !== o1, 'two owners hash the same');
  return 'kind, side and owner';
}
/** a hash that does not read one field of a shot: the field is blanked while it hashes */
const blindTo = (field, v) => ({ blind: (sim) => { const keep = sim.shots.map((s) => s[field]); for (const s of sim.shots) s[field] = v; const h = sim.hash(); sim.shots.forEach((s, i) => { s[field] = keep[i]; }); return h; } });
group('hash', hashCheck, [
  { name: 'the hash blind to a shot\'s kind', fault: blindTo('kind', '') },
  { name: 'the hash blind to a shot\'s side', fault: blindTo('friendly', false) },
  { name: 'the hash blind to a shot\'s owner', fault: blindTo('owner', -1) },
]);

// 19b. a mutual kill is a defeat: the outcome is decided after all of a tick's damage
function mutualCheck(fault) {
  const f = fault || {}, room = hollowRoom(false), sim = createSim({ seed: 1, room, content: f.over, props: { dummy: false, pitcher: false }, loadout: { hp: 1 } }); if (f.patch) f.patch(sim);
  const p = sim.player; sim.spawn('intern', p.x + 46, p.y); sim.canLeave = false; // a fight room is locked until it is cleared
  let tank = -1, clears = 0, then = '';
  for (let k = 0; k < 300; k++) { const ev = sim.step(NO_INPUT); for (const e of ev) { if (e.type === 'tank_blast' && tank < 0) { tank = e.tick; then = String(sim.over); } if (e.type === 'clear') clears++; } if (tank > 0 && sim.tick > tank + 60) break; }
  need(tank > 0, 'the Intern\'s tank never went off'); need(p.dead, 'Bram lived through the tank at 1 health'); eq(sim.alive, 0, 'the Intern is gone');
  eq(then, 'dead', 'the outcome at the end of the tick Bram and the last enemy fell'); eq(sim.over, 'dead', 'the outcome 60 ticks on'); eq(clears, 0, 'clear events'); eq(sim.canLeave, false, 'canLeave');
  return `tank at tick ${tank}: dead, no clear, room locked`;
}
group('mutual kill', mutualCheck, [
  { name: 'the clear is decided before Bram\'s damage (the round 4 order)', fault: { patch: (sim) => wrapStep(sim, (s, ev, b) => { if (s.player.dead && !b.dead && s.alive === 0) { s.over = 'clear'; s.canLeave = true; } }) } },
  { name: 'a clear event on a mutual kill', fault: { patch: (sim) => wrapStep(sim, (s, ev, b) => { if (s.player.dead && !b.dead) ev.push({ ...ev[0], type: 'clear' }); }) } },
  { name: 'the room opens on a mutual kill', fault: { patch: (sim) => wrapStep(sim, (s, ev, b) => { if (s.player.dead && !b.dead) s.canLeave = true; }) } },
]);

// 19c. fire out of a roll ends it in that tick, as a swing does
function rollFireCheck(fault) {
  const f = fault || {}, sim = mk(f.over, { room: openRoom(60, 30) }); if (f.patch) f.patch(sim);
  const p = sim.player, R = ref.bram.roll, at = R.cancelFrom, down = (o) => ({ ...NO_INPUT, ax: p.x, ay: p.y + 100, ...o }); // aim down: the recoil goes up, never along the roll
  let ends = 0; const tally = (ev) => { for (const e of ev) if (e.type === 'roll_end') ends++; return ev; };
  tally(sim.step(down({ mx: 1, roll: true }))); for (let t = 2; t < at; t++) tally(sim.step(down({ mx: 1 })));
  eq(p.state, 'roll', 'rolling before the press'); eq(p.t, at - 1, 'roll tick before the press');
  const x0 = p.x, ev = tally(sim.step(down({ my: 1, fire: true })));
  need(ev.some((e) => e.type === 'fire'), `no shot on roll tick ${at}`);
  need(p.state !== 'roll', `still in the roll at the end of roll tick ${at}, when the shot left`);
  need(p.x - x0 > 0.5, `he did not move on the tick he fired (dx ${(p.x - x0).toFixed(2)})`);
  const vy = p.vy; tally(sim.step(down({ my: 1 }))); need(p.vy > vy + 1e-6, `he did not steer the tick after (vy ${vy.toFixed(3)} -> ${p.vy.toFixed(3)})`);
  for (let k = 0; k < 30; k++) tally(sim.step(down({})));
  eq(ends, 1, 'roll_end events');
  return `fire on roll tick ${at}: one roll_end, free, moved, steered`;
}
group('roll into fire', rollFireCheck, [
  { name: 'a roll cannot be cut before tick 13', fault: { over: { bram: { roll: { cancelFrom: 13 } } } } },
  { name: 'a second roll_end when the roll runs out', fault: { patch: (sim) => wrapStep(sim, (s, ev) => { const e = ev.find((q) => q.type === 'roll_end'); if (e) ev.push({ ...e }); }) } },
  { name: 'the shot leaves but he rolls on (eb6a6c9)', fault: { patch: (sim) => wrapStep(sim, (s, ev, b) => { if (b.state === 'roll' && ev.some((q) => q.type === 'fire')) { s.player.state = 'roll'; s.player.t = b.t + 1; } }) } },
]);

// 19d. over one whole roll he moves once per tick, the roll's own distance
function rollLastCheck(fault) {
  const f = fault || {}, sim = mk(f.over, { room: openRoom(60, 30) }); if (f.patch) f.patch(sim);
  const p = sim.player, R = ref.bram.roll, walk = ref.bram.move.speed;
  for (let t = 1; t <= R.ticks; t++) {
    const x0 = p.x, y0 = p.y; sim.step({ ...NO_INPUT, mx: 1, ax: p.x + 100, ay: p.y - LIFT, roll: t === 1 });
    const s = t <= R.immune ? R.speed : R.speed + (walk - R.speed) * ((t - R.immune) / (R.ticks - R.immune));
    near(p.x - x0, s, 1e-9, `roll tick ${t}: px moved`); near(p.y - y0, 0, 1e-9, `roll tick ${t}: dy`);
  }
  return `${R.ticks} ticks, one move each`;
}
group('roll last tick', rollLastCheck, [
  { name: 'the roll 10% faster than the content says', fault: { over: { bram: { roll: { speed: ref.bram.roll.speed * 1.1 } } } } },
  { name: 'a walk step on top of the roll\'s last move', fault: { patch: (sim) => wrapStep(sim, (s, ev, b) => { if (b.state === 'roll' && s.player.state === 'free') s.player.x += s.player.vx; }) } },
]);

// 19e. the notice starts the fight: safe until Bram tears it down with E; then the crew, no dummy or pitcher, a lethal room
const TEAR_AT = { x: 496, y: 66 }; // 22 px south of the barricade's centre, on the lane
function tear(sim) { const p = sim.player; p.x = TEAR_AT.x; p.y = TEAR_AT.y; const ev = []; for (const e of sim.step({ ...NO_INPUT, interact: true })) ev.push({ ...e }); return ev; }
function noticeCheck(fault) {
  const f = fault || {}, out = [];
  { // before: safe. Then E at the barricade
    const room = hollowRoom(true), sim = createSim({ seed: 1, room, content: f.over, loadout: { hp: 1 } }); if (f.patch) f.patch(sim);
    const p = sim.player, bi = room.props.findIndex((q) => q.type === 'barricade'), bar = room.props[bi]; need(bi >= 0, 'the Hollow has no barricade');
    const s = spawnShot(sim, 'hard', p.x, p.y - LIFT, 0, 0, 4, false, -1); s.vx = s.vy = 0; s.warn = 99; for (let k = 0; k < 12; k++) sim.step(NO_INPUT);
    eq(sim.stats.hitsTaken, 1, 'the hit before the notice'); eq(p.hp, 1, 'before the notice a hit never takes the last health'); eq(sim.over, null, 'not over');
    p.immune = 0; const ev = tear(sim), torn = ev.find((e) => e.type === 'notice_torn');
    need(torn, 'E at the barricade: no notice_torn'); eq(torn.x, bar.x, 'notice_torn at the barricade (x)'); eq(torn.y, bar.y, 'notice_torn at the barricade (y)');
    need(ev.some((e) => e.type === 'fight_start'), 'no fight_start'); eq(room.safe, false, 'room.safe after the notice'); need(sim.fight && sim.fight.on, 'sim.fight.on'); eq(sim.fight.tick, sim.tick, 'sim.fight.tick');
    const left = ev.filter((e) => e.type === 'prop_leave').map((e) => e.k).sort().join(); eq(left, 'dummy,pitcher', 'prop_leave');
    need(!ev.some((e) => e.type === 'enemy_die' || e.type === 'clear'), 'the dummy went with a kill or a clear');
    need(!sim.enemies.some((e) => e.alive && e.kind === 'dummy'), 'the dummy is still in the sim'); need(sim.pitcher.gone && !sim.pitcher.on, 'the pitcher is still in it');
    // the crew: room data, one at a time 40 ticks apart, at the lane's mouth, apart, on open ground
    need(Array.isArray(room.crew) && room.crew.length >= 4, 'room.crew'); eq(room.crew.map((c) => c.kind).join(), 'bulwark,bailiff,intern,surveyor', 'the default crew');
    const t0 = sim.fight.tick, seen = new Map(); p.x = HOLLOW_SPAWN.x; p.y = HOLLOW_SPAWN.y;
    for (let k = 0; k < 200; k++) { sim.step(NO_INPUT); for (const e of sim.enemies) if (e.alive && !seen.has(e.id)) seen.set(e.id, { kind: e.kind, tick: sim.tick, x: e.x, y: e.y, r: e.r }); }
    const arr = [...seen.values()]; eq(arr.map((a) => a.kind).join(), room.crew.map((c) => c.kind).join(), 'who came, in order');
    eq(arr.map((a) => a.tick - t0).join(), room.crew.map((c) => c.delay + 1).join(), 'when each came (ticks after the notice)');
    for (let j = 1; j < arr.length; j++) eq(arr[j].tick - arr[j - 1].tick, 40, 'ticks between arrivals');
    for (const a of arr) { need(sim.walkable(a.x, a.y) && a.y > bar.y && a.y < bar.y + 64 && Math.abs(a.x - bar.x) < 48, `${a.kind} came in at (${a.x}, ${a.y}), not at the lane's mouth on open ground`); }
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) need(Math.hypot(arr[i].x - arr[j].x, arr[i].y - arr[j].y) >= arr[i].r + arr[j].r, `${arr[i].kind} and ${arr[j].kind} come in on top of each other`);
    for (const q of room.props.filter((r) => r.type === 'dummy' || r.type === 'pitcher')) { p.x = q.x; p.y = q.y + 12; const e2 = sim.step({ ...NO_INPUT, interact: true }); need(!e2.some((e) => e.type === 'interact' && e.k === q.type), `E still reaches the ${q.type}`); }
    out.push(`crew ${arr.map((a) => a.kind + '@' + (a.tick - t0)).join(' ')}`);
  }
  { // Bram stays at the planks where he tore it: the first of the crew does not step in on top of him
    const room = hollowRoom(true), sim = createSim({ seed: 1, room, content: f.over }); if (f.patch) f.patch(sim); const p = sim.player, R = ref.sim.arriveClear;
    tear(sim); const px = p.x, py = p.y; let first = null;
    for (let k = 0; k < 120 && !first; k++) { p.x = px; p.y = py; sim.step(NO_INPUT); first = sim.enemies.find((e) => e.alive && e.kind !== 'dummy') || null; }
    need(first, 'nobody came in 120 ticks with Bram at the planks'); const d = Math.hypot(first.x - px, first.y - py);
    need(d >= R - 1, `the ${first.kind} stepped in ${d.toFixed(1)} px from Bram, nearer than ${R}`); need(sim.walkable(first.x, first.y), `the ${first.kind} stepped in off open ground at (${first.x}, ${first.y})`);
    need(sim.tick - sim.fight.tick >= 30, `the first of the crew came ${sim.tick - sim.fight.tick} ticks after the notice: no beat to step back`);
    out.push(`Bram at the planks: the ${first.kind} steps in ${d.toFixed(0)} px off, ${sim.tick - sim.fight.tick} ticks after`);
  }
  for (const seed of [1, 2, 3]) { // then an idle Bram is dead within a minute
    const room = hollowRoom(true), sim = createSim({ seed, room, content: f.over }); if (f.patch) f.patch(sim); const p = sim.player;
    tear(sim); p.x = HOLLOW_SPAWN.x; p.y = HOLLOW_SPAWN.y; let k = 0; for (; k < 3600 && !p.dead; k++) sim.step(NO_INPUT);
    need(p.dead, `seed ${seed}: an idle Bram is alive after 3600 ticks of the fight (health ${p.hp})`); eq(sim.over, 'dead', `seed ${seed}: outcome`); out.push(`seed ${seed} dead at ${k}`);
  }
  return out.join('; ');
}
group('the notice', noticeCheck, [
  { name: 'the safe flag left on', fault: { patch: (sim) => wrapStep(sim, (s) => { s.room.safe = true; }) } },
  { name: 'E reaches only 20 px', fault: { over: { sim: { interactR: 20 } } } },
  { name: 'the crew never comes (room.crew empty)', fault: { patch: (sim) => { sim.room.crew = []; } } },
  { name: 'the crew all at once', fault: { patch: (sim) => { for (const c of sim.room.crew || []) c.delay = 0; } } },
  { name: 'the boar steps in on top of Bram', fault: { over: { sim: { arriveClear: 0 } } } },
  { name: 'the dummy stays in the fight', fault: { patch: (sim) => wrapStep(sim, (s) => { const d = s.dummy && s.enemies[s.dummy.enemy]; if (d && s.fight && s.fight.on) d.alive = true; }) } },
]);

// 19f. the roster's table scores a mutual kill as a death
const idle = function idle() { return NO_INPUT; };
function rosterScoreCheck(fault) {
  const f = fault || {}, setup = (sim) => { const e = sim.enemies.find((q) => q.alive && q.kind === 'intern'); e.x = sim.player.x + 46; e.y = sim.player.y; };
  const a = rosterFight({ seed: 1, fight: 'intern', bot: idle, ticks: 600, loadout: { hp: 1 }, setup, score: f.score });
  need(a.dead, `a mutual kill is not scored dead (${JSON.stringify({ cleared: a.cleared, dead: a.dead })})`); eq(a.cleared, false, 'a mutual kill scored cleared');
  // and when the sim's own outcome is wrong (a clear forged on the tick he died), the table still counts him dead
  const b = rosterFight({ seed: 1, fight: 'intern', bot: idle, ticks: 600, loadout: { hp: 1 }, setup, score: f.score, after: (sim) => { if (sim.player.dead && sim.alive === 0) sim.over = 'clear'; } });
  need(b.dead && !b.cleared, `a forged clear over a dead Bram is scored ${JSON.stringify({ cleared: b.cleared, dead: b.dead })}`);
  return 'mutual kill: dead';
}
group('roster scoring', rosterScoreCheck, [
  { name: 'the table reads sim.over alone (eb6a6c9)', fault: { score: (sim) => ({ cleared: sim.over === 'clear', dead: sim.over === 'dead' }) } },
]);

// 19g. the walk-and-swing rush (the outside audit's livingClear): never rolls, fires or shoves, and must not win
function rushRate(keyboard, f) {
  const room = hollowRoom(false); let wins = 0, dead = 0;
  for (let off = 1; off <= 10; off++) for (let seed = 1; seed <= 20; seed++) {
    const sim = createSim({ seed, room, content: f.over, props: { dummy: false, pitcher: false }, loadout: f.loadout }), p = sim.player;
    ['bulwark', 'bailiff', 'intern', 'surveyor'].forEach((k, i) => sim.spawn(k, 400 + (i * 37) % 90, 148 + (i * 53) % 130));
    const axis = (d) => (keyboard ? (Math.abs(d) > 5 ? Math.sign(d) : 0) : d);
    for (let t = 1; t <= 1800 && !sim.over; t++) {
      let tg = null, best = Infinity; for (const e of sim.enemies) { if (!e.alive || e.state === 'die' || e.kind === 'dummy') continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < best) { best = d; tg = e; } }
      if (!tg) break;
      sim.step({ ...NO_INPUT, mx: axis(tg.x - p.x), my: axis(tg.y - p.y), ax: tg.x, ay: tg.y - tg.lift, swing: t % 10 === off % 10 });
    }
    if (sim.over === 'clear' && !p.dead) wins++; else if (p.dead) dead++;
  }
  return { wins, dead };
}
function rushCheck(fault) {
  const f = fault || {}, kb = rushRate(true, f), st = rushRate(false, f);
  need(kb.wins <= 40 && st.wins <= 40, `the rush wins ${kb.wins} of 200 on keys and ${st.wins} of 200 straight; the bar is at most 40`);
  need(kb.wins + kb.dead >= 190 && st.wins + st.dead >= 190, `the rush runs out of time instead of losing: keys ${200 - kb.wins - kb.dead}, straight ${200 - st.wins - st.dead} of 200 neither won nor dead`);
  return `keys ${kb.wins}/200 (dead ${kb.dead}), straight ${st.wins}/200 (dead ${st.dead})`;
}
group('rush', rushCheck, [
  { name: 'the blade hits three times as hard', fault: { over: (c) => { for (const s of c.hedge_cleaver.swings) s.dmg *= 3; } } },
  { name: 'Bram with 30 health', fault: { loadout: { hp: 30 } } },
  { name: 'the hurt immunity back at 60', fault: { over: { bram: { hurt: { immune: 60 } } } } },
]);

// 19i. the careful bot (P3): clears the mixed fight in at least 9 runs of 10 taking at most 1 hit in the median run, and clears each single
// fight in at least 9 of 10. Seeds 1-200 (the tuning seeds; the lead reruns on others)
const BAR_SEEDS = 200;
const median = (a) => { const b = [...a].sort((x, y) => x - y); return (b[(b.length - 1) >> 1] + b[b.length >> 1]) / 2; };
function fights(fight, bot, f) { const rs = []; for (let seed = 1; seed <= BAR_SEEDS; seed++) rs.push(rosterFight({ seed, fight, bot, content: f.over, loadout: f.loadout })); return rs; }
function carefulCheck(fault) {
  const f = fault || {}, out = [];
  for (const fight of ['mixed', 'bulwark', 'intern', 'bailiff']) {
    const rs = fights(fight, 'careful', f), cl = rs.filter((r) => r.cleared).length, mh = median(rs.map((r) => r.hitsTaken));
    need(cl >= BAR_SEEDS * 0.9, `careful clears the ${fight} fight ${cl} of ${BAR_SEEDS}; the bar is at least 9 in 10`);
    if (fight === 'mixed') need(mh <= 1, `careful takes ${mh} hits in the median mixed fight; the bar is at most 1`);
    out.push(`${fight} ${cl}/${BAR_SEEDS}` + (fight === 'mixed' ? ` (median hits ${mh})` : ''));
  }
  return out.join(', ');
}
group('careful', carefulCheck, [
  { name: 'Bram with 1 health', fault: { loadout: { hp: 1 } } },
  { name: 'the slam reaches 70 px past his front and hits for 3', fault: { over: { bulwark: { slam: { depth: 70, dmg: 3 } } } } },
]);

// 19j. the masher is not both faster and safe (P3): its median clear time is not under careful's unless it takes at least twice careful's
// median hits, AND it dies in at least 1 run in 4 (the strict reading: the deaths are asserted whether or not it is faster)
function masherCheck(fault) {
  const f = fault || {}, c = fights('mixed', 'careful', f), m = fights('mixed', 'masher', f);
  const ttk = (rs) => median(rs.filter((r) => r.cleared).map((r) => r.ttk)), ct = ttk(c), mt = ttk(m), ch = median(c.map((r) => r.hitsTaken)), mh = median(m.map((r) => r.hitsTaken)), dead = m.filter((r) => r.dead).length;
  const said = `masher median clear ${mt.toFixed(1)} s against careful ${ct.toFixed(1)} s, median hits ${mh} against ${ch}, dead ${dead} of ${BAR_SEEDS}`;
  need(!(mt < ct) || mh >= 2 * ch, `the masher is faster and takes under twice careful's hits: ${said}`);
  need(dead >= BAR_SEEDS / 4, `the masher dies in under 1 run in 4: ${said}`);
  return said;
}
group('masher', masherCheck, [
  { name: 'Bram with 30 health (the masher never dies)', fault: { loadout: { hp: 30 } } },
  { name: 'the rules before P6: every swing strikes a gold shot back, and a blow knocks the whistling rat 48 px', fault: { over: { intern: { knockMid: 48 }, hedge_cleaver: { parry: { firstOnly: false } } } } },
]);

// 19h. mashing the roll is immune at most 40% of the time. Measured over a minute: at the contract (11 immune in a 28-tick period, 39.3%) the old
// 600-tick window ended just after an immune burst and read 40.3%, a window edge, not the rule
function mashCheck(fault) {
  const f = fault || {}, room = makeRoom('long', 400, 30); fillTiles(room, 0, 0, 400, 1, SOLID.WALL); fillTiles(room, 0, 29, 400, 1, SOLID.WALL); fillTiles(room, 0, 0, 1, 30, SOLID.WALL); fillTiles(room, 399, 0, 1, 30, SOLID.WALL); room.spawn = { x: 150, y: 200 };
  const sim = createSim({ seed: 1, room, content: f.over, props: { dummy: false, pitcher: false } }), p = sim.player, N = 3600; let imm = 0;
  for (let t = 1; t <= N; t++) { sim.step({ ...NO_INPUT, mx: 1, ax: p.x + 100, ay: p.y - LIFT, roll: true }); if (p.rollImm) imm++; }
  need(imm / N <= 0.4, `immune ${imm} of ${N} ticks (${(imm / N * 100).toFixed(1)}%); the bar is at most 40%`);
  return `immune ${(imm / N * 100).toFixed(1)}% of ${N} ticks`;
}
group('roll mash', mashCheck, [
  { name: 'immune for the whole roll', fault: { over: { bram: { roll: { immune: 16 } } } } },
  { name: 'no tail (eb6a6c9)', fault: { over: { bram: { roll: { again: 0 } } } } },
]);

// 20a. the roll's tail (P3): after a roll ends, run out or cut, no new roll for roll.again ticks; a press in the tail waits in the buffer
function rollTailCheck(fault) {
  const f = fault || {}, R = ref.bram.roll, B = ref.bram.buffer, out = [];
  const starts = (sim, n, press) => { const at = []; for (let k = 1; k <= n; k++) { const ev = sim.step({ ...NO_INPUT, mx: 1, ax: sim.player.x + 100, ay: sim.player.y - LIFT, ...press(k) }); for (const e of ev) if (e.type === 'roll') at.push(e.tick); } return at; };
  const mkf = () => { const sim = mk(f.over, { room: openRoom(400, 30) }); if (f.patch) f.patch(sim); return sim; };
  { // mashed: rolls start R.ticks + again ticks apart
    const at = starts(mkf(), 120, () => ({ roll: true })), period = R.ticks + R.again;
    need(at.length >= 4, `only ${at.length} rolls in 120 ticks`);
    for (let j = 1; j < at.length; j++) eq(at[j] - at[j - 1], period, `mashed roll ${j + 1}: ticks after the one before`);
    out.push(`mashed every ${period} (immune ${R.immune} of ${period}, ${(R.immune / period * 100).toFixed(1)}%)`);
  }
  { // one press in the tail: held by the buffer to the first free tick; a press that expires in the tail starts nothing
    const free = R.ticks + R.again + 1, late = free - B + 1;
    eq(starts(mkf(), 60, (k) => ({ roll: k === 1 || k === late })).join(), `1,${free}`, `a roll pressed on tick ${late} (in the tail) begins on the first free tick`);
    eq(starts(mkf(), 60, (k) => ({ roll: k === 1 || k === late - 1 })).join(), '1', `a press on tick ${late - 1} expires in the tail`);
    eq(starts(mkf(), 60, (k) => ({ roll: k === 1 || k === R.ticks + 1 })).join(), '1', 'a press on the first tick of the tail expires');
    out.push(`a press on ${late} begins on ${free}`);
  }
  { // a roll cut into a shot on tick cancelFrom: the tail runs from there
    const sim = mkf(), down = (o) => ({ ...NO_INPUT, ax: sim.player.x, ay: sim.player.y + 100, ...o }); const at = [];
    for (let k = 1; k <= 60; k++) { const ev = sim.step(down({ mx: 1, roll: k === 1 || k > R.cancelFrom, fire: k === R.cancelFrom })); for (const e of ev) if (e.type === 'roll') at.push(e.tick); }
    eq(at.slice(0, 2).join(), `1,${R.cancelFrom + R.again + 1}`, `a roll cut by a shot on tick ${R.cancelFrom}: the next roll`);
    out.push(`cut on ${R.cancelFrom}: next on ${R.cancelFrom + R.again + 1}`);
  }
  return out.join('; ');
}
group('roll tail', rollTailCheck, [
  { name: 'tail 11', fault: { over: { bram: { roll: { again: 11 } } } } },
  { name: 'tail 13', fault: { over: { bram: { roll: { again: 13 } } } } },
  { name: 'no tail after a cut roll', fault: { patch: (sim) => wrapStep(sim, (s, ev) => { if (ev.some((e) => e.type === 'roll_end' && e.n < ref.bram.roll.ticks)) s.player.rollCd = 0; }) } },
  { name: 'a press in the tail is dropped, not held', fault: { patch: (sim) => wrapStep(sim, (s) => { if (s.player.rollCd > 0 && s.player.buf === 'roll') { s.player.buf = ''; s.player.bufT = 0; } }) } },
]);

// 20b. a roll cuts swing recovery (P3): a roll, and only a roll, may begin from recover tick rollFrom of each swing; pressed earlier it waits
function rollCutCheck(fault) {
  const f = fault || {}, H = ref.hedge_cleaver, R = ref.bram.roll, out = [];
  const mkf = () => { const sim = mk(f.over, { room: openRoom(60, 30) }); if (f.patch) f.patch(sim); return sim; };
  /** reach swing n by chaining at the earliest tick; press `verb` on recover tick `rec` of swing n. Returns the swing n start tick and the log */
  function run(n, verb, rec, extra = 40, mash = false) {
    const sim = mkf(), presses = [1]; let s0 = 1;
    for (let m = 1; m < n; m++) { const P = H.swings[m - 1]; s0 = s0 + P.wind + P.active + P.nextFrom - 1; presses.push(s0); }
    const S = H.swings[n - 1], at = s0 + S.wind + S.active + rec - 1, log = [];
    for (let k = 1; k <= at + extra; k++) { const on = mash ? k >= at : k === at, ev = sim.step(I(sim, { [verb]: on, swing: (presses.includes(k) && k < at) || (verb === 'swing' && on), mx: verb === 'roll' ? 1 : 0 })); for (const e of ev) log.push({ ...e }); }
    need(all(log, 'swing').length >= n, `swing ${n}: only ${all(log, 'swing').length} swings started`); eq(all(log, 'swing')[n - 1].tick, s0, `swing ${n}: started on`);
    return { s0, at, log, end: s0 + S.wind + S.active + S.recover - 1 };
  }
  for (let n = 1; n <= 3; n++) {
    const S = H.swings[n - 1], from = S.rollFrom;
    { const { s0, log } = run(n, 'roll', from); const r = first(log, 'roll'); need(r, `swing ${n}: a roll on recover tick ${from} did not begin`); eq(r.tick, s0 + S.wind + S.active + from - 1, `swing ${n}: a roll pressed on recover tick ${from} begins on that tick`); }
    { const { s0, log } = run(n, 'roll', 1); const r = first(log, 'roll'); need(r, `swing ${n}: a roll pressed on recover tick 1 never began`); eq(r.tick, s0 + S.wind + S.active + from - 1, `swing ${n}: a roll pressed on recover tick 1 waits for recover tick ${from}`); }
    { const { s0, log } = run(n, 'roll', 1, 0); eq(first(log, 'roll'), undefined, `swing ${n}: a roll began on recover tick 1`); }
    for (const v of ['fire', 'shove', 'swing']) {
      const { s0, end, log } = run(n, v, from, 40, true), ev = v === 'swing' ? all(log, 'swing')[n] : first(log, v);
      if (v === 'swing' && n < 3) { need(ev, `swing ${n}: the chained swing never began`); eq(ev.tick, s0 + S.wind + S.active + S.nextFrom - 1, `swing ${n}: a swing pressed from recover tick ${from} chains from recover tick ${S.nextFrom}, no sooner`); continue; }
      need(ev, `swing ${n}: a ${v} pressed from recover tick ${from} on never began`); need(ev.tick > end, `swing ${n}: a ${v} pressed from recover tick ${from} on cut the recovery (began on ${ev.tick}, the swing ends on ${end})`);
    }
    out.push(`s${n} from ${from}`);
  }
  { // the cut respects the roll's tail: roll, cut it into a swing on roll tick 12, press a roll on that swing's recover tick rollFrom
    const sim = mkf(), S = H.swings[0], s0 = R.cancelFrom, at = s0 + S.wind + S.active + S.rollFrom - 1, free = R.cancelFrom + R.again + 1, log = [];
    for (let k = 1; k <= 50; k++) { const ev = sim.step(I(sim, { mx: 1, roll: k === 1 || k === at, swing: k === R.cancelFrom - 2 })); for (const e of ev) log.push({ ...e }); }
    eq(first(log, 'swing').tick, s0, 'the swing out of the roll'); const rolls = all(log, 'roll').map((e) => e.tick);
    eq(rolls.join(), `1,${Math.max(at, free)}`, `a roll pressed on recover tick ${S.rollFrom} (tick ${at}) inside the tail (closed to ${free - 1}): rolls`);
    out.push(`tail holds the cut to ${Math.max(at, free)}`);
  }
  return out.join(', ');
}
group('roll cut', rollCutCheck, [
  { name: 'swing 1 cut from recover tick 1', fault: { over: (c) => { c.hedge_cleaver.swings[0].rollFrom = 1; } } },
  { name: 'swing 2 cut from recover tick 3', fault: { over: (c) => { c.hedge_cleaver.swings[1].rollFrom = 3; } } },
  { name: 'swing 3 cut from recover tick 2', fault: { over: (c) => { c.hedge_cleaver.swings[2].rollFrom = 2; } } },
  { name: 'no cut (eb6a6c9)', fault: { over: (c) => { for (const w of c.hedge_cleaver.swings) w.rollFrom = 99; } } },
  { name: 'a shot cuts the recovery too', fault: { patch: (sim) => wrapStep(sim, (s) => { const p = s.player; if (p.state === 'swing' && p.swing.phase === 'recover' && p.buf === 'fire') { p.state = 'free'; p.t = 0; p.swing = null; } }) } },
  { name: 'the cut ignores the roll\'s tail', fault: { patch: (sim) => wrapStep(sim, (s) => { const p = s.player; if (p.state === 'swing' && p.buf === 'roll') p.rollCd = 0; }) } },
]);

// 20c. a blocked swing stops (P3): Bram and the boar each hold feel.block.stop ticks, Bram is pushed back block.push px along the line from the
// boar to him, the swing does nothing more to the boar, and one shield event
function blockRun(f, push) {
  const sim = mk(f.over, { room: openRoom(), loadout: { hp: 999 } }); if (f.patch) f.patch(sim);
  const p = sim.player, ei = sim.spawn('bulwark', p.x + 24, p.y), e = sim.enemies[ei]; e.face = Math.PI; sim.C.bulwark.speed = 0; sim.C.bulwark.turn = 0; sim.C.bulwark.plantRange = 0;
  if (push !== undefined) sim.C.feel.block.push = push;
  p.ammo = 0; const log = [], pt = [], et = [], xs = [];
  for (let k = 0; k < 40; k++) { for (const q of sim.step(I(sim, { swing: k === 0, ax: e.x, ay: e.y - e.lift }))) log.push({ ...q }); pt.push(p.state === 'swing' ? p.t : -1); et.push(e.t); xs.push(p.x); }
  return { sim, p, e, log, pt, et, xs };
}
function blockCheck(fault) {
  const f = fault || {}, K = ref.feel.block, S = ref.hedge_cleaver.swings[0], r = blockRun(f), { log, pt, et, e } = r;
  const sh = all(log, 'shield'); eq(sh.length, 1, 'shield events'); eq(sh[0].k, 'swing', 'shield k'); const bt = sh[0].tick;
  eq(bt, S.wind + 1, 'the shield meets the blade on its first active tick');
  eq(e.hp, ref.bulwark.hp, 'the blocked swing does no damage'); eq(r.p.ammo, 0, 'and makes no shell'); eq(all(log, 'swing_hit').length, 0, 'swing_hit events');
  // held: the tick counters stand still for exactly stop ticks after the block tick, for both
  const held = (arr) => { let n = 0; for (let k = bt; k < arr.length && arr[k] === arr[bt - 1]; k++) n++; return n; };
  eq(held(pt), K.stop, 'ticks Bram holds after the block'); eq(held(et), K.stop, 'ticks the boar holds after the block');
  // pushed back push px (the same run with push 0 is the reference: the swing's own step and walk are the same in both)
  const z = blockRun(f, 0), dx = r.xs[r.xs.length - 1] - z.xs[z.xs.length - 1];
  near(dx, -K.push, 0.01, 'Bram pushed back along the line from the boar (px, against push 0)');
  // the push begins after the stop
  for (let k = bt; k < bt + K.stop; k++) eq(r.xs[k], z.xs[k], `no push during the stop (tick ${k + 1})`);
  { // a stop that began 2 ticks before the block does not swallow it (feel.always)
    const g = { over: f.over, patch: (sim) => { if (f.patch) f.patch(sim); wrapStep(sim, (s) => { if (s.tick === S.wind - 1) { s.player.stopAt = s.tick; for (const q of s.enemies) if (q.alive) q.stopAt = s.tick; } }); } };
    const q = blockRun(g); eq(held(q.pt), K.stop, 'Bram holds after a block 2 ticks after another stop'); eq(held(q.et), K.stop, 'the boar holds after a block 2 ticks after another stop');
  }
  return `stop ${K.stop} both, push ${K.push} over ${K.pushT}, one shield event, never swallowed by the gap`;
}
group('block', blockCheck, [
  { name: 'block stop 2', fault: { over: { feel: { block: { stop: 2 } } } } },
  { name: 'block push 6', fault: { over: { feel: { block: { push: 6 } } } } },
  { name: 'no block (eb6a6c9)', fault: { over: { feel: { block: { stop: 0, push: 0 } } } } },
  { name: 'only Bram holds', fault: { patch: (sim) => wrapStep(sim, (s, ev) => { if (ev.some((q) => q.type === 'shield')) for (const e of s.enemies) if (e.alive && e.kind === 'bulwark') e.stop = 0; }) } },
  { name: 'the gap may swallow the block (not in feel.always)', fault: { over: { feel: { always: [] } } } },
  { name: 'the swing strikes the shield again', fault: { patch: (sim) => wrapStep(sim, (s) => { for (const e of s.enemies) if (e.alive && e.kind === 'bulwark') e.hitBy = 0; }) } },
]);

// 20d. the boar's feet hold (P3): while he plants, slams or rests, a body that walks or rolls into him does not move him; a shove still does
function feetRun(f, state, mover, verb) {
  const sim = mk(f.over, { room: openRoom(), loadout: { hp: 999 } }); if (f.patch) f.patch(sim);
  const p = sim.player, e = sim.enemies[sim.spawn('bulwark', p.x + 30, p.y)]; e.face = 0; sim.C.bulwark.turn = 0; sim.C.bulwark.speed = 0; sim.C.bulwark.plantRange = 0; // he faces away: Bram comes at his back, out of the slam
  e.state = state; e.t = 0; const x0 = e.x, y0 = e.y; let other = null, minGap = 1e9;
  if (mover === 'intern') { other = sim.enemies[sim.spawn('intern', e.x + 40, e.y)]; sim.C.intern.whistleRange = 0; p.x = 40; } // the rat runs at Bram, through the boar
  for (let k = 0; k < 24; k++) {
    if (mover === 'intern') { other.x -= 2; } // a body driven into him from the far side
    sim.step(I(sim, { mx: mover === 'bram' ? 1 : 0, roll: verb === 'roll' && k === 0, shove: verb === 'shove' && k === 0, ax: e.x, ay: e.y - e.lift }));
    if (e.state !== state && verb !== 'shove' && !(f.cycle && sim.C.bulwark.feet.includes(e.state))) e.state = state; // keep him in the state under test
    const b = mover === 'intern' ? other : p, g = Math.hypot(b.x - e.x, b.y - e.y) - e.r - (mover === 'intern' ? other.r : ref.bram.bodyR); if (g < minGap) minGap = g;
  }
  return { moved: Math.hypot(e.x - x0, e.y - y0), minGap };
}
function feetCheck(fault) {
  const f = fault || {}, out = [];
  for (const st of ['plant', 'slam', 'rest']) {
    const w = feetRun(f, st, 'bram', 'walk'); eq(w.moved, 0, `${st}: Bram walking into him moved him (px)`); need(w.minGap > -0.6, `${st}: Bram walked ${(-w.minGap).toFixed(2)} px into him`);
    const r = feetRun(f, st, 'bram', 'roll'); eq(r.moved, 0, `${st}: Bram rolling into him moved him (px)`);
    const n = feetRun(f, st, "intern", ""); eq(n.moved, 0, `${st}: a rat driven into him moved him (px)`); need(n.minGap < 0.01, `${st}: the rat never met him (gap ${n.minGap.toFixed(1)})`);
  }
  const m = feetRun(f, 'move', 'bram', 'walk'); need(m.moved > 1, `walking, he still gives way to Bram (moved ${m.moved.toFixed(2)} px)`);
  const s = feetRun(f, 'plant', 'bram', 'shove'); need(s.moved > 10, `planted, a shove still moves him (moved ${s.moved.toFixed(2)} px)`);
  out.push(`plant, slam, rest hold against a walk, a roll and a rat; a shove moves him ${s.moved.toFixed(0)} px; walking he gives ${m.moved.toFixed(1)} px`);
  return out.join('; ');
}
group('feet', feetCheck, [
  { name: 'no feet (eb6a6c9)', fault: { over: { bulwark: { feet: [] } } } },
  { name: 'feet hold only in the plant', fault: { over: { bulwark: { feet: ['plant'] } } } },
  { name: 'feet hold while he walks too', fault: { over: { bulwark: { feet: ['move', 'plant', 'slam', 'rest'] } } } },
  { name: 'a shove no longer moves him when planted', fault: { patch: (sim) => wrapStep(sim, (s) => { for (const e of s.enemies) if (e.alive && e.kind === 'bulwark' && e.state === 'plant') e.kbT = e.kbN; }) } },
]);

// 20e. the hound's lock (P3): his aim stops following Bram `lock` ticks before each shot; each lock emits enemy_lock. A Bram who moves after the
// lock is missed; one who stands still is hit
function lockRun(f, moveFor) {
  const K = ref.bailiff, W = sum(K.clips.whistle.holds), sim = mk(f.over, { room: openRoom(), loadout: { hp: 999 } }); if (f.patch) f.patch(sim);
  const p = sim.player, ei = sim.spawn('bailiff', p.x + 105, p.y), e = sim.enemies[ei]; sim.C.feel.playerHit.knock = 0; // a hit does not shove him off the next shot's line
  let T0 = -1; const locks = [], shots = [], aims = {}, hit = new Set();
  for (let k = 0; k < 220 && !(shots.length === 3 && sim.tick > shots[2].tick + 80); k++) {
    let my = 0; if (T0 > 0 && moveFor >= 0) { const L = T0 + W + K.shots.at[moveFor] - K.lock; if (sim.tick + 1 > L && sim.tick + 1 <= L + 8) my = 1; } // walk 8 ticks from the tick after the contract's lock
    if (T0 > 0 && moveFor === -2) { if (sim.tick + 1 <= T0 + 8) my = 1; } // walk early in the whistle, then stand
    p.immune = 0;
    for (const q of sim.step(I(sim, { ax: 0, ay: 0, my }))) {
      if (q.type === 'enemy_warn' && q.id === ei && T0 < 0) T0 = q.tick;
      if (q.type === 'enemy_lock' && q.id === ei) locks.push(q.tick);
      if (q.type === 'shot' && T0 > 0) shots.push({ tick: q.tick, id: sim.shots[q.id].id, k: q.k });
      if (q.type === 'shot_end' && q.n === 2) hit.add(sim.shots[q.id].id);
    }
    if (T0 > 0) aims[sim.tick] = e.aimA;
  }
  return { T0, W, locks, shots: shots.slice(0, 3).map((s) => ({ ...s, hit: hit.has(s.id) })), aims };
}
function lockCheck(fault) {
  const f = fault || {}, K = ref.bailiff, out = [];
  const st = lockRun(f, -1); need(st.T0 > 0, 'the hound never whistled'); eq(st.shots.length, 3, 'shots');
  for (let j = 0; j < 3; j++) { const m = lockRun(f, j); eq(m.shots[j].hit, false, `a Bram who moves after lock ${j + 1} is missed by shot ${j + 1}`); } // first: the rule itself, before its events
  const want = K.shots.at.map((a) => st.T0 + st.W + a - K.lock);
  eq(st.locks.slice(0, 3).join(), want.join(), `enemy_lock ticks (the whistle began on ${st.T0})`);
  for (let j = 0; j < 3; j++) { const s = st.shots[j]; eq(s.tick, st.T0 + st.W + K.shots.at[j], `shot ${j + 1} tick`); for (let t = want[j]; t <= s.tick; t++) eq(st.aims[t], st.aims[want[j] - 1], `shot ${j + 1}: the aim on tick ${t} (locked from ${want[j]})`); }
  eq(st.shots.map((s) => s.hit).join(), 'true,true,true', 'a Bram who stands still is hit by each shot');
  const early = lockRun(f, -2); eq(early.shots[0].hit, true, 'a Bram who moves before the lock and then stands is hit (the aim followed him)');
  out.push(`locks at whistle ${st.W - K.lock + 1}, fire ${K.shots.at[1] - K.lock} and ${K.shots.at[2] - K.lock}; stand still: hit 3 of 3; move after each lock: missed`);
  return out.join('; ');
}
group('lock', lockCheck, [
  { name: 'no lock (eb6a6c9: he tracks to the shot)', fault: { over: { bailiff: { lock: 0 } } } },
  { name: 'lock 3', fault: { over: { bailiff: { lock: 3 } } } },
  { name: 'lock 8', fault: { over: { bailiff: { lock: 8 } } } },
  { name: 'no enemy_lock event', fault: { patch: (sim) => wrapStep(sim, (s, ev) => { for (let i = ev.length - 1; i >= 0; i--) if (ev[i].type === 'enemy_lock') ev.splice(i, 1); }) } },
]);

// 20f. stops (P3): a killing blow and a parry always get their hit-stop, whatever the 4-tick gap says; an ordinary hit inside the gap still gets none
function stopsCheck(fault) {
  const f = fault || {}, Fh = ref.feel.hits, S = ref.hedge_cleaver.swings[0], out = [];
  const recent = (sim, at) => wrapStep(sim, (s) => { if (s.tick === at) { s.player.stopAt = s.tick; for (const e of s.enemies) if (e.alive) e.stopAt = s.tick; for (const q of s.shots) if (q.alive) q.stopAt = s.tick; } }); // a stop began on tick `at` (2 ticks before the blow)
  { // the killing swing, 2 ticks after a stop on Bram and the victim
    const sim = mk(f.over, { room: openRoom() }); if (f.patch) f.patch(sim); const p = sim.player, ei = sim.spawn('surveyor', p.x + 22, p.y), e = sim.enemies[ei]; e.hp = 1; sim.C.surveyor.speed = 0;
    recent(sim, S.wind - 1); let kt = -1, es = -1, ps = -1;
    for (let k = 1; k <= 12 && kt < 0; k++) for (const q of sim.step(I(sim, { swing: k === 1, ax: e.x, ay: e.y - e.lift }))) if (q.type === 'enemy_die' && q.id === ei) { kt = q.tick; es = e.stop; ps = p.stop; }
    need(kt > 0, 'the swing never killed'); eq(kt, S.wind + 1, 'the kill on the first active tick');
    eq(es, Fh.kill.stop, 'the dying body\'s stop on a kill 2 ticks after its last stop'); eq(ps, Fh.kill.stop, 'Bram\'s stop on a kill 2 ticks after his last stop');
    out.push(`kill ${Fh.kill.stop} on both`);
  }
  { // an ordinary (light) swing hit, 2 ticks after a stop: the gap still swallows it
    const sim = mk(f.over, { room: openRoom() }); if (f.patch) f.patch(sim); const p = sim.player, ei = sim.spawn('surveyor', p.x + 22, p.y), e = sim.enemies[ei]; sim.C.surveyor.speed = 0;
    recent(sim, S.wind - 1); let es = -1, ps = -1;
    for (let k = 1; k <= 12 && es < 0; k++) for (const q of sim.step(I(sim, { swing: k === 1, ax: e.x, ay: e.y - e.lift }))) if (q.type === 'swing_hit' && q.id === ei) { es = e.stop; ps = p.stop; }
    eq(es, 0, 'a light hit 2 ticks after a stop: the victim\'s stop'); eq(ps, 0, 'a light hit 2 ticks after a stop: Bram\'s stop');
  }
  { // the parry, 2 ticks after a stop on Bram and the shot
    const P = ref.hedge_cleaver.parry, sim = mk(f.over, { room: openRoom() }); if (f.patch) f.patch(sim); const p = sim.player, band = S.reach + P.reachPad - P.sweet / 2;
    const s = shotAt(sim, 'gold', p.x + band, p.y - LIFT); recent(sim, S.wind - P.windTicks - 1); let pt = -1, ps = -1, ss = -1;
    for (let k = 1; k <= 12 && pt < 0; k++) for (const q of sim.step(I(sim, { swing: k === 1 }))) if (q.type === 'parry') { pt = q.tick; ps = p.stop; ss = s.stop; }
    need(pt > 0, 'no parry'); eq(ps, P.stop, 'Bram\'s stop on a parry 2 ticks after his last stop'); eq(ss, P.stop - 1, 'the struck shot\'s stop on a parry 2 ticks after its last (shots step after Bram: one tick of it is spent in the parry\'s own step)');
    out.push(`parry ${P.stop} on Bram and the shot`);
  }
  return out.join(', ') + `, inside the ${ref.feel.stopGap}-tick gap; a light hit there still none`;
}
group('stops', stopsCheck, [
  { name: 'the gap swallows a kill (kill not in feel.always)', fault: { over: { feel: { always: ['block', 'parry'] } } } },
  { name: 'the gap swallows a parry (parry not in feel.always)', fault: { over: { feel: { always: ['block', 'kill'] } } } },
  { name: 'no gap at all (every stop forced)', fault: { over: { feel: { stopGap: 0 } } } },
]);

// 20g. thrown: a body killed by anything but Bram's own hand is thrown too. Killed by a blast it holds kill.farStop ticks and then goes
// kill.blastKnock px out of the blast from its centre; the body at the centre of its own detonation goes the same distance away from
// Bram; killed by a shot it goes kill.shotKnock px along the shot. Before, all three dropped where they stood, under the blast
function thrownCheck(fault) {
  const f = fault || {}, K = ref.feel.hits.kill, out = [];
  { // a powdered body goes off and kills itself and its neighbour
    const sim = mk(f.over, { room: openRoom() }), p = sim.player, ai = sim.spawn('surveyor', p.x + 80, p.y), bi = sim.spawn('surveyor', p.x + 104, p.y), a = sim.enemies[ai], b = sim.enemies[bi];
    sim.C.surveyor.speed = 0; a.powder = 3; a.hp = 1; b.hp = 1; const ax0 = a.x, bx0 = b.x, by0 = b.y; let bs = -1, as = -1;
    sim.spark(a.x, a.y - a.lift, ai);
    for (let k = 1; k <= 120; k++) for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) if (q.type === 'enemy_die') { if (q.id === bi) bs = b.stop; if (q.id === ai) as = a.stop; }
    need(bs >= 0 && as >= 0, 'the blast killed neither or only one of the two bodies'); eq(bs, K.farStop, 'the stop of a body killed by a blast'); need(as >= K.farStop, `the stop of the body at the centre of its own blast: ${as}`);
    const db = b.x - bx0, da = a.x - ax0; need(Math.abs(db - K.blastKnock) <= 1.5 && Math.abs(b.y - by0) <= 1.5, `a body killed by a blast went ${db.toFixed(1)} px out of it (${(b.y - by0).toFixed(1)} across), not ${K.blastKnock}`);
    need(Math.abs(da - K.blastKnock) <= 1.5, `the body at the centre of its own blast went ${da.toFixed(1)} px away from Bram, not ${K.blastKnock}`);
    out.push(`a blast throws its dead ${K.blastKnock} px after a hold of ${K.farStop}`);
  }
  { // a shot kills: the body goes along it
    const sim = mk(f.over, { room: openRoom() }), p = sim.player, ei = sim.spawn('surveyor', p.x + 60, p.y), e = sim.enemies[ei]; sim.C.surveyor.speed = 0; e.hp = 1; const x0 = e.x; let died = false;
    for (let k = 1; k <= 120; k++) for (const q of sim.step(I(sim, { fire: k === 1, ax: e.x, ay: e.y - e.lift }))) if (q.type === 'enemy_die' && q.id === ei) died = true;
    need(died, 'the shot never killed'); const d = e.x - x0; need(d >= K.shotKnock * 0.8 && d <= K.shotKnock + 1.5, `a body killed by a shot went ${d.toFixed(1)} px along it, not about ${K.shotKnock}`);
    out.push(`a shot ${K.shotKnock} px`);
  }
  { // fire kills: it has no direction, the body falls where it stood
    const r = openRoom(); fillMat(r, 32, 32, 480, 256, MAT.GRASS); const sim = mk(f.over, { room: r }), p = sim.player, ei = sim.spawn('surveyor', p.x + 90, p.y), e = sim.enemies[ei]; sim.C.surveyor.speed = 0; e.hp = 1; const x0 = e.x, y0 = e.y; let died = false;
    lightDisc(sim, e.x, e.y, 30);
    for (let k = 1; k <= 400 && !died; k++) for (const q of sim.step(I(sim, { ax: 0, ay: 0 }))) if (q.type === 'enemy_die' && q.id === ei) died = true;
    need(died, 'the fire never killed'); for (let k = 0; k < 40; k++) sim.step(I(sim, { ax: 0, ay: 0 }));
    need(Math.abs(e.x - x0) <= 1.5 && Math.abs(e.y - y0) <= 1.5, `a body killed by fire went ${(e.x - x0).toFixed(1)}, ${(e.y - y0).toFixed(1)} px: fire has no direction`); out.push('fire none');
  }
  return out.join(', ');
}
group('thrown', thrownCheck, [
  { name: 'a blast leaves its dead where they stood (the rule before)', fault: { over: { feel: { hits: { kill: { blastKnock: 0 } } } } } },
  { name: 'a shot leaves its dead where it stood (the rule before)', fault: { over: { feel: { hits: { kill: { shotKnock: 0 } } } } } },
  { name: 'no hold before the throw', fault: { over: { feel: { hits: { kill: { farStop: 0 } } } } } },
]);

// 20h. at work: a crew the room marks `work` is found at its work and does not fight until one of them notices Bram: he comes within
// sim.work.wakeR px, one of them is struck or powdered, or sim.work.wakeAfter ticks pass. The first tells the rest down the line,
// sim.work.pass ticks apart in order of distance from him; noticing takes sim.work.notice ticks (enemy_wake), then each one's own AI
function atWorkCheck(fault) {
  const f = fault || {}, out = [], AT = [[300, 160], [340, 176], [430, 150]];
  const make = () => {
    const room = openRoom(); room.crew = AT.map(([x, y], k) => ({ kind: k === 1 ? 'bailiff' : 'surveyor', at: [x, y], x, y, delay: 0, work: f.noWork ? false : true, face: 4 }));
    const sim = mk(f.over, { room }), p = sim.player; p.x = 80; p.y = 160; sim.startFight(); return sim;
  };
  const W = ref.sim.work, HOSTILE = { enemy_tell: 1, enemy_lock: 1, enemy_fire: 1, enemy_warn: 1, player_hurt: 1 };
  { // unseen: nobody turns, moves or attacks
    const sim = make(); let bad = '';
    for (let k = 1; k <= 150; k++) for (const q of sim.step({ ...NO_INPUT })) if (HOSTILE[q.type] || q.type === 'enemy_wake') bad = bad || q.type + ' at ' + k;
    const E = sim.enemies.filter((e) => e.alive); eq(E.length, 3, 'the crew is there');
    need(!bad, `a crew at its work, 220 px from Bram and unseen: ${bad}`);
    E.forEach((e, k) => { eq(e.work, 1, 'work'); eq(e.facing, 4, 'turned to his work'); need(Math.abs(e.x - AT[k][0]) < 0.5 && Math.abs(e.y - AT[k][1]) < 0.5, `one of the crew left his work unseen: ${e.x.toFixed(1)},${e.y.toFixed(1)}`); });
    out.push('unseen for 150 ticks: at their work');
  }
  { // Bram walks up: the nearest notices at wakeR, the others down the line
    const sim = make(), p = sim.player, wake = new Map(); let d0 = -1;
    for (let k = 1; k <= 260 && wake.size < 3; k++) for (const q of sim.step({ ...NO_INPUT, mx: 1 })) if (q.type === 'enemy_wake') { if (!wake.size) d0 = Math.hypot(p.x - q.x, p.y - q.y); wake.set(q.id, { tick: q.tick, n: q.n, x: q.x }); }
    eq(wake.size, 3, 'how many of the crew noticed Bram walking up'); const first = [...wake.keys()][0], t0 = wake.get(first).tick;
    need(Math.abs(wake.get(first).x - AT[0][0]) < 1, 'the first to notice was not the nearest'); need(d0 <= W.wakeR && d0 > W.wakeR - 6, `the nearest noticed Bram at ${d0.toFixed(1)} px, not ${W.wakeR}`);
    const order = [...wake.values()].map((w) => w.tick - t0); eq(order.join(), [0, W.pass, 2 * W.pass].join(), 'ticks from the first notice to each (down the line)');
    for (const w of wake.values()) eq(w.n, W.notice, 'enemy_wake.n');
    const e0 = sim.enemies[first]; need(e0.work === 0 || sim.tick - t0 < W.notice, 'still at work after his notice ran out');
    for (let k = 0; k < W.notice + 2 * W.pass + 2; k++) sim.step({ ...NO_INPUT });
    for (const e of sim.enemies) if (e.alive) { eq(e.work, 0, 'work after the notice'); need(e.state !== 'idle', 'state after the notice'); }
    out.push(`Bram at ${d0.toFixed(0)} px: the nearest, then +${W.pass} and +${2 * W.pass}`);
  }
  { // the notice takes its ticks: he stands turned to Bram and does nothing for W.notice
    const sim = make(), p = sim.player; p.x = AT[0][0] - 60; let t0 = -1, tEnd = -1;
    for (let k = 1; k <= 80 && tEnd < 0; k++) { for (const q of sim.step({ ...NO_INPUT })) if (q.type === 'enemy_wake' && t0 < 0) t0 = q.tick; if (t0 >= 0 && sim.enemies[0].work === 0) tEnd = sim.tick; }
    need(t0 >= 0 && tEnd >= 0, 'never noticed Bram 60 px away'); eq(tEnd - t0, W.notice, 'ticks from the notice to his own AI');
    out.push(`the notice holds ${W.notice}`);
  }
  { // one is powdered from afar: he notices at once
    const sim = make(); sim.step({ ...NO_INPUT }); sim.step({ ...NO_INPUT }); const far = sim.enemies.findIndex((e) => e.alive && Math.abs(e.x - AT[2][0]) < 1); sim.enemies[far].powder = 1; let who = -1;
    for (let k = 1; k <= 3 && who < 0; k++) for (const q of sim.step({ ...NO_INPUT })) if (q.type === 'enemy_wake' && who < 0) who = q.id;
    eq(who, far, 'who notices first when the far one is powdered'); out.push('struck: he notices');
  }
  { // the gun goes off across the room, at nothing: the one nearest Bram looks up on that tick, the rest down the line
    const sim = make(), p = sim.player, wake = []; sim.step({ ...NO_INPUT }); let tf = -1;
    for (let k = 1; k <= 40; k++) for (const q of sim.step({ ...NO_INPUT, fire: k === 1, ax: p.x - 60, ay: p.y - LIFT })) { if (q.type === 'fire') tf = q.tick; if (q.type === 'enemy_wake') wake.push({ t: q.tick, x: q.x }); }
    need(tf >= 0, 'the gun never fired'); eq(wake.length, 3, 'how many of a crew at its work looked up at a shot fired away from them');
    need(Math.abs(wake[0].x - AT[0][0]) < 1, 'the first to look up at the shot was not the one nearest Bram'); eq(wake.map((w) => w.t - tf).join(), [0, W.pass, 2 * W.pass].join(), 'ticks from the shot to each');
    out.push('the gun: they look up');
  }
  { // one of them dies without a sound from Bram: the others look up
    const sim = make(), wake = []; sim.step({ ...NO_INPUT }); const far = sim.enemies.findIndex((e) => e.alive && Math.abs(e.x - AT[2][0]) < 1), td = sim.tick + 1;
    killEnemy(sim, far, 0, false);
    for (let k = 1; k <= 30; k++) for (const q of sim.step({ ...NO_INPUT })) if (q.type === 'enemy_wake') wake.push(q.tick);
    eq(wake.length, 2, 'how many of the crew looked up when one of them died'); need(wake[0] - td <= 1, `the first looked up ${wake[0] - td} ticks after the death`);
    out.push('a death: they look up');
  }
  { // nobody comes near: they look up by themselves after wakeAfter
    const sim = make(); let t = -1; const tf = sim.fight.tick;
    for (let k = 1; k <= W.wakeAfter + 20 && t < 0; k++) for (const q of sim.step({ ...NO_INPUT })) if (q.type === 'enemy_wake' && t < 0) t = q.tick;
    eq(t - tf, W.wakeAfter, 'ticks after the fight began at which an unseen crew looks up'); out.push(`unseen: they look up after ${W.wakeAfter}`);
  }
  return out.join('; ');
}
group('at work', atWorkCheck, [
  { name: 'the crew fights from the first tick (the rule before)', fault: { noWork: true } },
  { name: 'Bram is never noticed by coming near', fault: { over: { sim: { work: { wakeR: 0 } } } } },
  { name: 'the whole crew turns on the same tick', fault: { over: { sim: { work: { pass: 0 } } } } },
  { name: 'no notice: his AI begins the tick he sees Bram', fault: { over: { sim: { work: { notice: 0 } } } } },
  { name: 'a deaf crew: the gun and a death go unnoticed', fault: { over: { sim: { work: { hears: false } } } } },
]);

// =====================================================================================================================
const rows = []; let failed = 0, xfailed = 0;
const t0 = Date.now();
for (const g of groups) {
  if (ONLY && !g.name.includes(ONLY)) continue;
  const t = Date.now(); let ok = true, detail = '', state = 'ok', fail = null;
  try { detail = g.check(null) || ''; } catch (e) { ok = false; fail = e; detail = e instanceof Fail ? e.message : e.stack.split('\n').slice(0, 3).join(' | '); }
  const ctl = [];
  if (g.xfail) { // expected to fail until pass g.xfail: an assertion failure is the expected state; a crash or a pass fails the run
    if (fail instanceof Fail) { state = 'xfail'; xfailed++; detail = `expected to fail until ${g.xfail}: ${detail}`; }
    else if (fail) state = 'FAIL';
    else { state = 'FAIL'; detail = `marked expected-to-fail until ${g.xfail} but it PASSES: remove the mark (and let its controls run). ${detail}`; }
  } else {
    for (const c of g.controls) {
      let caught = false, why = '';
      try { if (c.custom) c.custom(c.fault); else g.check(c.fault); } catch (e) { caught = true; why = e instanceof Fail ? e.message : 'threw: ' + e.message; }
      ctl.push({ name: c.name, caught, why }); if (!caught) ok = false;
    }
    state = ok ? 'ok' : 'FAIL';
  }
  if (state === 'FAIL') failed++;
  rows.push({ group: g.name, state, ms: Date.now() - t, detail, ctl, xfail: g.xfail, nctl: g.controls.length });
}
const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n);
console.log(pad('group', 14) + pad('result', 8) + pad('controls', 10) + pad('ms', 7) + 'detail');
for (const r of rows) {
  console.log(pad(r.group, 14) + pad(r.state, 8) + pad(r.xfail ? `(${r.nctl} wait)` : `${r.ctl.filter((c) => c.caught).length}/${r.ctl.length}`, 10) + pad(String(r.ms), 7) + r.detail);
  for (const c of r.ctl) if (!QUIET || !c.caught) console.log('    ' + (c.caught ? 'caught ' : 'MISSED ') + c.name + (c.caught ? '  <- ' + c.why : '  (the check passed with the fault planted)'));
}
for (const r of rows) if (r.state === 'xfail') console.log(`xfail ${r.group} (until ${r.xfail}): ${r.detail.replace(/^expected to fail until \S+: /, '').slice(0, 110)}`);
if (!rows.length) { failed++; console.log(`no group matched --only ${ONLY}`); }
console.log(`${rows.length} groups, ${failed} failed${xfailed ? `, ${xfailed} xfail` : ''}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
