// MUZZLE combat sim: DOM-free, fixed 60 Hz, deterministic, no per-tick allocation. Contract: docs/design/combat.md.
//
// Order of work inside one step (fixed):
//   1. clear events, tick++, decay trauma, take the input's presses into the one-slot buffer
//   2. a world freeze holds everything (count down and return); slow motion runs num of every den steps
//   3. Bram  4. enemies, the pitcher, body separation  5. shots  6. clouds  7. the floor: fire, then burning bodies
//   8. delayed chain sparks that are due  9. resolve the queue: hits, sparks, blasts (which append), Bram's hit-stop, Bram's damage
//  10. the outcome (dead beats clear), then the exits
import { Rng } from '../core/rng.js';
import { facingAngle } from '../core/math.js';
import { MAT } from '../world/room.js';
import { makeContent } from '../content/index.js';
import { emit, blank } from './events.js';
import { circleFree, makeGrid, stepGrid, cellOf, isBurning, MAT_NAME, pushOut, tileAtPx, blocksBody } from './grid.js';
import { makeHit, makeChain, dueChain, resolve, queueHit, queueSpark, offerHurt, outcome } from './combat.js';
import { makePlayer, bufferInput, stepPlayer } from './player.js';
import { makeEnemy, spawnEnemy, stepEnemies, stepPitcher } from './enemies.js';
import { makeShot, makeZone, stepShots, stepZones } from './shots.js';

const pool = (n, f) => { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = f(); return a; };
export const NO_INPUT = Object.freeze({ mx: 0, my: 0, ax: null, ay: null, fire: false, swing: false, roll: false, shove: false, interact: false, fireHeld: false, swingHeld: false });

/**
 * @param {{ seed: number, room: object, loadout?: { hp?: number }, content?: object|function, props?: { dummy?: boolean, pitcher?: boolean } }} o
 * content: an override deep-merged over src/content (or a function that edits a private copy): tests and sweeps use it.
 * props: which yard props get a body. Default: the dummy if the room has one; the pitcher switched off.
 */
export function createSim({ seed, room, loadout, content, props }) {
  const C = makeContent(content), P = C.sim.pools;
  const sim = {
    seed, room, C, tick: 0, over: null, clearTick: 0, lastKill: { x: 0, y: 0 }, crewLeft: 0, // crewLeft: arrivals still due (a room with them pending is not cleared)
    rng: { ai: new Rng(seed, 'ai'), grid: new Rng(seed, 'grid'), spawn: new Rng(seed, 'spawn'), fx: new Rng(seed, 'fx') },
    player: null, enemies: pool(P.enemies, makeEnemy), shots: pool(P.shots, makeShot), zones: pool(C.powder.maxClouds, makeZone),
    hits: pool(P.hits, makeHit), hitN: 0, chain: makeChain(C.powder.sparkQueue),
    grid: makeGrid(room, C), props: [], dummy: null, pitcher: null,
    fx: { trauma: 0, freeze: 0, slow: { t: 0, num: 1, den: 1, acc: 0 } },
    fair: { unfair: 0, trapped: 0 },
    pend: { on: false, n: 0, dir: 0, src: '', warn: 0 },
    fight: { on: false, tick: 0, heard: -1 }, crewDue: new Int32Array((room.crew || []).length).fill(-1), // the fight: on once the notice is torn; crewDue[i]: the tick room.crew[i] arrives, -1 done or not called
    canLeave: true, exitIn: -1, // canLeave: the exits let Bram out (the glue may lock a fight room; the sim opens it on clear). exitIn: the exit his feet were in last step, -1 none
    tokens: { aim: 0 }, alive: 0, fightN: 0, hostileN: 0, zoneN: 0, shotSerial: 0, enemySerial: 0, blastSerial: 0, blastsThisTick: 0, worldSteps: 0,
    stats: newStats(), events: [], evPool: pool(P.events, blank), evCount: 0,
    step(input) { return step(sim, input || NO_INPUT); },
    spawn(kind, x, y) { return spawnEnemy(sim, kind, x, y); },
    hash() { return hashSim(sim); },
    setPitcher(on) { if (sim.pitcher && !sim.pitcher.gone) { sim.pitcher.on = !!on; sim.pitcher.t = sim.C.pitcher.every - sim.C.pitcher.first; } },
    /** tear the notice: the fight starts (E at the barricade does this; src/play/hollow.js calls it for { fight: true }). False if it is already on */
    startFight() { return startFight(sim); },
    walkable(x, y) { return !blocksBody(tileAtPx(room, x, y)); },
    matName(x, y) { const i = cellOf(sim.grid, x, y); return i < 0 ? 'void' : MAT_NAME[sim.grid.mat[i]]; },
    // test hooks: queue damage or a spark as if something in the sim had (resolved at the end of the next step)
    hit(ei, dmg, feel, src) { const e = sim.enemies[ei]; return queueHit(sim, ei, dmg, feel || 'pellet', 0, e.x, e.y - e.lift, src || 'test'); },
    spark(x, y, ei) { return queueSpark(sim, x, y, ei === undefined ? -1 : ei, 'test', 1); },
  };
  sim.player = makePlayer(sim, room.spawn.x, room.spawn.y, loadout);
  const want = props || {};
  for (const pr of room.props) {
    if (pr.type === 'dummy' && want.dummy !== false) { const i = spawnEnemy(sim, 'dummy', pr.x, pr.y); sim.dummy = { type: 'dummy', x: pr.x, y: pr.y, enemy: i, ring: new Float64Array(C.dummy.window), win: 0, total: 0, gone: false, prop: room.props.indexOf(pr) }; sim.props.push(sim.dummy); }
    if (pr.type === 'pitcher' && want.pitcher !== false) { sim.pitcher = { type: 'pitcher', x: pr.x, y: pr.y, on: !!want.pitcher, t: C.pitcher.every - C.pitcher.first, every: C.pitcher.every, prop: room.props.indexOf(pr), gone: false }; sim.props.push(sim.pitcher); }
  }
  return sim;
}
function newStats() {
  return { kills: 0, dmg: 0, dmgBy: {}, hitsTaken: 0, pipsLost: 0, parries: 0, scuffs: 0, swingHits: 0, pelletHits: 0, slugHits: 0, shoveHits: 0, shots: 0, volleys: 0,
    shellsMade: 0, shellsWasted: 0, powderAdded: 0, blasts: 0, blastDrop: 0, chainDrop: 0, chainLen: [], chainMax: 0, maxBlastsTick: 0, overBlastTicks: 0,
    fireCapTicks: 0, hitDrop: 0, shotCapDrop: 0, offscreenDrop: 0, shotPoolDrop: 0, cloudDrop: 0, mowed: 0,
    shieldBlocks: 0, pistolShots: 0, slams: 0, slamHits: 0, tankBlasts: 0, oilDrips: 0, vaults: 0, hostilePeak: 0 };
}

function step(sim, inp) {
  sim.events.length = 0; sim.tick++; sim.blastsThisTick = 0;
  const fx = sim.fx, F = sim.C.feel;
  fx.trauma = fx.trauma > F.traumaDecay ? fx.trauma - F.traumaDecay : 0;
  bufferInput(sim, inp);
  if (inp.interact) interact(sim); // before the freeze and slow-motion returns: a press is never lost to a held world
  if (fx.freeze > 0) { fx.freeze--; return sim.events; }
  const s = fx.slow;
  if (s.t > 0) { s.t--; s.acc += s.num; if (s.acc < s.den) return sim.events; s.acc -= s.den; }
  sim.worldSteps++;
  if (sim.crewLeft > 0) arrive(sim);
  stepPlayer(sim, inp);
  stepEnemies(sim); stepPitcher(sim);
  pushOut(sim.room, sim.player, sim.C.bram.bodyR);
  stepShots(sim);
  stepZones(sim);
  stepGrid(sim); burnBodies(sim);
  dueChain(sim);
  resolve(sim);
  outcome(sim); // after every hit of the step: a mutual kill is a defeat
  exits(sim);
  if (sim.dummy) { const d = sim.dummy, j = (sim.tick + 1) % d.ring.length; d.win -= d.ring[j]; d.ring[j] = 0; }
  if (sim.blastsThisTick > sim.stats.maxBlastsTick) sim.stats.maxBlastsTick = sim.blastsThisTick;
  if (sim.blastsThisTick > sim.C.powder.maxBlastsPerTick) sim.stats.overBlastTicks++;
  return sim.events;
}

/** E near a prop: the nearest prop whose centre is within interactR of Bram's feet answers. The pitcher switches itself; the barricade's
 *  notice, torn, starts the fight. A prop that has left (the dummy and the pitcher, once the fight is on) does not answer. */
function interact(sim) {
  const p = sim.player, R = sim.C.sim.interactR, props = sim.room.props; if (p.dead) return;
  let best = -1, bd = R * R;
  for (let i = 0; i < props.length; i++) { if (gone(sim, i)) continue; const pr = props[i], dx = pr.x - p.x, dy = pr.y - p.y, d2 = dx * dx + dy * dy; if (d2 <= bd) { bd = d2; best = i; } }
  if (best < 0) return;
  const pr = props[best]; emit(sim, 'interact', pr.x, pr.y, 0, 0, 0, 0, best, pr.type);
  if (sim.pitcher && sim.pitcher.prop === best) sim.setPitcher(!sim.pitcher.on);
  if (pr.type === 'barricade' && sim.crewDue.length > 0) startFight(sim);
}
const gone = (sim, i) => (sim.dummy && sim.dummy.gone && sim.dummy.prop === i) || (sim.pitcher && sim.pitcher.gone && sim.pitcher.prop === i);
/** the notice comes down: a lethal room, the yard's toys out of it (no kill, no effects of one), the crew called in (room.crew) */
function startFight(sim) {
  if (sim.fight.on) return false;
  const room = sim.room, bi = room.props.findIndex((q) => q.type === 'barricade'), bar = bi >= 0 ? room.props[bi] : room.spawn; // once, never per tick
  sim.fight.on = true; sim.fight.tick = sim.tick; sim.fight.heard = -1; room.safe = false; sim.canLeave = false;
  if (bi >= 0) emit(sim, 'notice_torn', bar.x, bar.y, 0, 0, 0, 0, bi); /* a room with no barricade has no notice to tear: its fight just starts */
  if (sim.dummy && !sim.dummy.gone) {
    const d = sim.dummy, e = sim.enemies[d.enemy]; d.gone = true;
    if (e && e.alive && e.kind === 'dummy') { e.alive = false; e.powder = 0; e.kbT = e.kbN = 0; }
    emit(sim, 'prop_leave', d.x, d.y, 0, 0, 0, 0, d.prop, 'dummy');
  }
  if (sim.pitcher && !sim.pitcher.gone) { const P = sim.pitcher; P.on = false; P.gone = true; emit(sim, 'prop_leave', P.x, P.y, 0, 0, 0, 0, P.prop, 'pitcher'); }
  const crew = room.crew || [];
  for (let i = 0; i < sim.crewDue.length; i++) { sim.crewDue[i] = sim.tick + (crew[i] ? crew[i].delay : 0) + 1; sim.crewLeft++; }
  emit(sim, 'fight_start', bar.x, bar.y, 0, sim.crewLeft);
  return true;
}
/** the crew members who are due step in, one each at its own place (their AI takes them from there) */
function arrive(sim) {
  const crew = sim.room.crew, due = sim.crewDue;
  for (let i = 0; i < due.length; i++) if (due[i] >= 0 && sim.tick >= due[i]) {
    if (!crew || !crew[i]) { due[i] = -1; sim.crewLeft--; continue; }
    const c = crew[i], p = sim.player, R = sim.C.sim.arriveClear, r = sim.C[c.kind].r; let x = c.x, y = c.y;
    const dx = x - p.x, dy = y - p.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < R && !p.dead) { // nobody steps in on top of Bram: the place moves straight away from him, else a quarter turn either way, else behind him; with no free ground he waits a tick
      const ux = d > 0 ? dx / d : 0, uy = d > 0 ? dy / d : 1; let ok = false;
      for (let k = 0; k < 4 && !ok; k++) { const ax = k === 0 ? ux : k === 1 ? -uy : k === 2 ? uy : -ux, ay = k === 0 ? uy : k === 1 ? ux : k === 2 ? -ux : -uy, nx = Math.round(p.x + ax * R), ny = Math.round(p.y + ay * R); if (circleFree(sim.room, nx, ny, r)) { x = nx; y = ny; ok = true; } }
      if (!ok) continue;
    }
    due[i] = -1; sim.crewLeft--;
    const ei = spawnEnemy(sim, c.kind, x, y);
    if (ei >= 0 && c.work) { const e = sim.enemies[ei]; e.work = 1; e.state = 'idle'; if (c.face !== undefined) { e.facing = c.face & 7; e.face = facingAngle(e.facing); } } // found at his work, turned to it (enemies.js atWork)
  }
}
/** Bram's feet in an exit rect while the room lets him leave: one exit event on the step that becomes true (again after he steps out) */
function exits(sim) {
  const p = sim.player, X = sim.room.exits; let at = -1;
  if (!p.dead && sim.canLeave) for (let i = 0; i < X.length; i++) { const x = X[i]; if (p.x >= x.x && p.x < x.x + x.w && p.y >= x.y && p.y < x.y + x.h) { at = i; break; } }
  if (at >= 0 && at !== sim.exitIn) emit(sim, 'exit', p.x, p.y, 0, 0, 0, 0, at, X[at].to);
  sim.exitIn = at;
}
/** burning cells under bodies: enemies take damage and sparks on their own clocks; Bram after his grace */
function burnBodies(sim) {
  const g = sim.grid, Fi = sim.C.fire, p = sim.player;
  if (g.burning === 0 && p.fireT === 0) { for (let i = 0; i < sim.enemies.length; i++) sim.enemies[i].burnT = 0; return; }
  for (let i = 0; i < sim.enemies.length; i++) {
    const e = sim.enemies[i]; if (!e.alive || e.state === 'die') continue;
    const c = cellOf(g, e.x, e.y); if (!isBurning(g, c)) { e.burnT = 0; continue; }
    e.burnT++;
    if (e.burnT % Fi.enemyDmgEvery === 0) queueHit(sim, i, g.hot[c] ? Fi.enemyDmg * Fi.oil.dmgMul : Fi.enemyDmg, 'burn', 0, e.x, e.y - e.lift, 'burn'); // an oiled cell burns hot
    if (e.burnT % Fi.enemySparkEvery === 0) queueSpark(sim, e.x, e.y - e.lift, i, 'burn', 1);
  }
  if (p.dead) return;
  if (isBurning(g, cellOf(g, p.x, p.y)) && !p.rollImm) {
    p.fireT++;
    if (p.fireT === Fi.playerGrace - Fi.graceWarn) emit(sim, 'hurt_grace', p.x, p.y, 0, p.fireT, Fi.playerGrace);
    if (p.fireT > Fi.playerGrace && p.immune === 0) offerHurt(sim, Fi.playerDmg, 0, 'fire', p.fireT);
  } else if (p.fireT > 0) p.fireT--;
}

// --- state hash: FNV-1a over the raw bits of every gameplay number ---
const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer);
let H = 0;
const num = (v) => { F64[0] = v; H = Math.imul(H ^ U32[0], 0x01000193); H = Math.imul(H ^ U32[1], 0x01000193); H ^= H >>> 15; };
const str = (v) => { for (let i = 0; i < v.length; i++) H = Math.imul(H ^ v.charCodeAt(i), 0x01000193); num(v.length); };
const ST = { free: 1, roll: 2, swing: 3, shove: 4, dead: 5 };
export function hashSim(sim) {
  H = 0x811c9dc5; const p = sim.player, f = sim.fx, g = sim.grid;
  num(sim.tick); num(sim.worldSteps); num(f.freeze); num(f.slow.t); num(f.slow.acc); num(f.trauma); num(sim.alive); num(sim.hostileN); num(sim.zoneN); num(sim.shotSerial); num(sim.blastSerial); num(sim.tokens.aim); num(sim.canLeave ? 1 : 0); num(sim.exitIn); if (sim.pitcher) { num(sim.pitcher.on ? 1 : 0); num(sim.pitcher.t); }
  num(sim.rng.ai.s); num(sim.rng.grid.s); num(sim.rng.spawn.s); num(sim.rng.fx.s); num(sim.fair.unfair); num(sim.fair.trapped); str(sim.over || '');
  num(sim.fight.on ? 1 : 0); num(sim.fight.tick); num(sim.fight.heard); num(sim.crewLeft); for (let i = 0; i < sim.crewDue.length; i++) num(sim.crewDue[i]); num(sim.room.safe ? 1 : 0);
  if (sim.dummy) num(sim.dummy.gone ? 1 : 0); if (sim.pitcher) num(sim.pitcher.gone ? 1 : 0);
  num(p.x); num(p.y); num(p.vx); num(p.vy); num(p.aim); num(p.hp); num(p.ammo); num(ST[p.state] || 0); num(p.t); num(p.roll); num(p.immune); num(p.stop); num(p.stopAt); num(p.flash);
  num(p.swingN); num(p.swingSerial); num(p.lapse); num(p.fireCd); num(p.recoilT); num(p.shoveCd); num(p.rollCd); num(p.shoveSerial); num(p.bufT); str(p.buf); num(p.fireT); num(p.kbT);
  if (p.swing) { num(p.swing.angle); num(p.swing.t); }
  for (let i = 0; i < sim.enemies.length; i++) {
    const e = sim.enemies[i]; if (!e.alive) continue;
    num(i); num(e.id); num(e.x); num(e.y); num(e.hp); num(e.powder); str(e.state); num(e.t); num(e.stop); num(e.stopAt); num(e.aimX); num(e.aimY); num(e.aimA); num(e.locked ? 1 : 0); num(e.kbT); num(e.kbPx); num(e.burnT); num(e.side); num(e.flash); num(e.crowd); num(e.volT); num(e.work); num(e.wakeAt);
    num(e.face); num(e.oil); num(e.vx0); num(e.vy0); num(e.vx1); num(e.vy1); num(e.vaultCd); num(e.teleSeen); num(e.stunT); num(e.kbN); str(e.token);
  }
  for (let i = 0; i < sim.shots.length; i++) { const s = sim.shots[i]; if (!s.alive) continue; num(i); num(s.id); str(s.kind); num(s.friendly ? 1 : 0); num(s.owner); num(s.x); num(s.y); num(s.vx); num(s.vy); num(s.life); num(s.stop); } // kind, side and owner: a gold ball struck back is a different game from a hard one
  for (let i = 0; i < sim.zones.length; i++) { const z = sim.zones[i]; if (!z.alive) continue; num(i); num(z.x); num(z.y); num(z.r); num(z.life); }
  const q = sim.chain; num(q.len); for (let k = 0; k < q.len; k++) { const j = (q.head + k) % q.n; num(q.due[j]); num(q.idx[j]); num(q.depth[j]); }
  num(g.burning); num(g.ignitedTotal);
  if (g.burning > 0 || g.ignitedTotal > 0) { let h2 = 0x811c9dc5; for (let i = 0; i < g.state.length; i++) h2 = Math.imul(h2 ^ (g.state[i] | (g.burnT[i] << 8) | (g.hot[i] << 24)), 0x01000193); num(h2 >>> 0); }
  let cut = 0, oil = 0; for (let i = 0; i < g.state.length; i++) { if (g.state[i] === 1) cut++; else if (g.state[i] === 4) oil += i; } num(cut); num(oil); num(g.oiled); // oil: the sum of oiled cell indices (where the trail lies)
  if (sim.dummy) num(sim.dummy.total);
  return H >>> 0;
}
export { MAT };
