// Enemies: the Theodolite Surveyor (move, plant, aim, fire, rest, stun, die), the Bulwark (move, plant, slam, rest, hurt, stun, die), the
// Intern (move, whistle, hurt, stun, die), the Bailiff (move, vault, whistle, fire, rest, hurt, stun, die), the dummy, the pitcher,
// knockback, body separation. The new kinds' fixed states last the sum of their clip's holds (src/content/enemies/<kind>.js CLIPS).
import { DEG, PI, dcos, dsin, datan2, facing8, dist, dist2, angDiff, wrap, sdSector } from '../core/math.js';
import { SOLID } from '../world/room.js';
import { emit } from './events.js';
import { moveCircle, lineClear, tileAtPx, circleFree, dripOil, pushOut, HIT as WALLHIT } from './grid.js';
import { queueHit, knockStep, releaseToken, offerHurt, tankBlast, stun } from './combat.js';
import { spawnShot, spawnCloud, onScreen } from './shots.js';
import { setAnim, loopAnim } from './anim.js';

export function makeEnemy() {
  return {
    alive: false, kind: '', x: 0, y: 0, vx: 0, vy: 0, r: 7, lift: 10, hp: 0, maxHp: 0, powder: 0, state: '', t: 0, facing: 0, anim: { clip: 'idle', cel: 0, t: 1 },
    flash: 0, stop: 0, stopAt: -99, aimX: 0, aimY: 0, aimA: 0, lockTick: 0, locked: false, id: 0, gen: 0, fixed: false, token: '', side: 1, stunT: 0,
    hitBy: 0, shoveBy: 0, shoveWall: 0, powderShot: 0, powderShotN: 0, burnT: 0, teleSeen: 0, kbX: 0, kbY: 0, kbPx: 0, kbN: 0, kbT: 0,
    crowd: 0, crowded: false, volT: 0, // crowd: move ticks in a row with Bram inside keepMin; crowded: this plant came from crowding; volT: ticks since the volley while it holds the token
    work: 0, wakeAt: -1, /* work: 1 at his work and unaware, 2 noticing Bram (atWork); wakeAt: the tick he notices, -1 not called */
    face: 0, oil: 0, vx0: 0, vy0: 0, vx1: 0, vy1: 0, vaultCd: 0, blockPend: false, // blockPend: his shield met a swing this step (held in resolve) // face: the Bulwark's shield heading (radians); oil: px the Intern ran since his last drip; vx0..vy1: the Bailiff's vault from and to (feet)
  };
}
export function spawnEnemy(sim, kind, x, y) {
  const K = sim.C[kind]; if (!K) throw new Error('spawn: unknown kind ' + kind);
  for (let i = 0; i < sim.enemies.length; i++) {
    const e = sim.enemies[i]; if (e.alive) continue;
    const g = e.gen + 1; Object.assign(e, makeEnemy()); e.anim = e.anim; e.gen = g; // only at spawn, never per tick
    e.alive = true; e.kind = kind; e.x = x; e.y = y; e.r = K.r; e.lift = K.lift === undefined ? sim.C.bram.chestLift : K.lift; e.hp = e.maxHp = K.hp; e.fixed = !!K.fixed;
    e.state = kind === 'dummy' ? 'idle' : 'move'; e.t = 0; e.face = datan2(sim.player.y - y, sim.player.x - x); e.facing = facing8(e.face); e.id = ++sim.enemySerial; e.side = sim.rng.ai.chance(0.5) ? 1 : -1;
    if (kind !== 'dummy') { sim.alive++; sim.fightN++; }
    return i;
  }
  return -1;
}
function setState(sim, i, e, s) { e.state = s; e.t = 0; if (s === 'move') e.crowd = 0; emit(sim, 'enemy_state', e.x, e.y, 0, 0, 0, 0, i, s); }
/** powder taken off a body by anything but a detonation (death, the room cleared): the stacks go, and the effects are told */
export function clearPowder(sim, i) {
  const e = sim.enemies[i], n = e.powder; if (n <= 0) return;
  e.powder = 0; emit(sim, 'powder', e.x, e.y, 0, 0, -n, 0, i); emit(sim, 'powder_clear', e.x, e.y, 0, n, 0, 0, i);
}

export function stepEnemies(sim) {
  for (let i = 0; i < sim.enemies.length; i++) {
    const e = sim.enemies[i]; if (!e.alive) continue;
    if (e.flash > 0) e.flash--;
    if (e.stop > 0) { e.stop--; continue; }
    const k = knockStep(e);
    if (k > 0 && !e.fixed) {
      const hit = moveCircle(sim.room, e, e.kbX * k, e.kbY * k, e.r);
      if (hit && e.shoveWall === 1 && e.state !== 'die') { e.shoveWall = 0; const h = queueHit(sim, i, sim.C.bram.shove.wallBonus, 'shove', datan2(-WALLHIT.ny, -WALLHIT.nx), e.x, e.y - e.lift, 'shove'); if (h) { h.wall = 1; h.hand = true; if (sim.C[e.kind].wallStun) h.stun = sim.C[e.kind].stun; } }
    } else if (e.kbT >= e.kbN && e.shoveWall === 1) e.shoveWall = 0;
    if (e.state === 'die') { // the Surveyor leaves the pool on its die clip's last tick (dieTicks); the new kinds after showing that tick (their die clip shows in full)
      e.t++; if (e.t === 1) clearPowder(sim, i); const K = sim.C[e.kind];
      if (K.dieTicks ? e.t >= K.dieTicks : e.t > clipLen(K, 'die')) { if (K.dieTicks) setAnim(e.anim, 'die', e.t); e.alive = false; continue; }
      setAnim(e.anim, 'die', e.t); continue;
    }
    if (e.work) { atWork(sim, i, e); continue; }
    if (e.kind === 'surveyor') surveyor(sim, i, e);
    else if (e.kind === 'bulwark') bulwark(sim, i, e);
    else if (e.kind === 'intern') intern(sim, i, e);
    else if (e.kind === 'bailiff') bailiff(sim, i, e);
    else { e.t++; setAnim(e.anim, 'idle', e.t); }
  }
  separate(sim);
}

/**
 * A crew member at his work (room.crew[i].work): he does not fight until he notices Bram. The first notices when Bram comes within
 * sim.work.wakeR px of him, when one of them is struck or powdered, or sim.work.wakeAfter ticks after Bram walked in; the rest are told
 * down the line (shout). Noticing takes sim.work.notice ticks (enemy_wake: he turns to Bram), then his own AI begins from `move`.
 */
function atWork(sim, i, e) {
  const W = sim.C.sim.work, p = sim.player;
  e.t++; loopAnim(e.anim, 'idle');
  if (e.work === 1) {
    if (e.wakeAt < 0 && !p.dead) {
      if (dist2(e.x, e.y, p.x, p.y) < W.wakeR * W.wakeR || e.hp < e.maxHp || e.powder > 0) shout(sim, i); // he saw Bram, or felt him
      else if ((W.hears && sim.fight.heard >= 0) || sim.tick - sim.fight.tick >= W.wakeAfter) shout(sim, nearestAtWork(sim, p.x, p.y)); // the gun, a death, or time: the one nearest Bram looks up first
    }
    if (e.wakeAt >= 0 && sim.tick >= e.wakeAt) { e.work = 2; e.t = 0; e.face = datan2(p.y - e.y, p.x - e.x); e.facing = facing8(e.face); emit(sim, 'enemy_wake', e.x, e.y, e.face, W.notice, 0, 0, i, e.kind); }
    return;
  }
  if (e.t >= W.notice) { e.work = 0; e.wakeAt = -1; setState(sim, i, e, 'move'); }
}
/** the index of the crew member at work nearest x,y (one is: the caller is at work) */
function nearestAtWork(sim, x, y) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < sim.enemies.length; i++) { const e = sim.enemies[i]; if (!e.alive || e.work !== 1 || e.state === 'die') continue; const d = dist2(e.x, e.y, x, y); if (d < bd) { bd = d; best = i; } }
  return best;
}
/** one of the crew has seen him: he notices now, the others one after another, sim.work.pass ticks apart in order of distance from him */
function shout(sim, first) {
  const W = sim.C.sim.work, E = sim.enemies, a = E[first];
  for (let i = 0; i < E.length; i++) {
    const e = E[i]; if (!e.alive || e.work !== 1 || e.wakeAt >= 0 || e.state === 'die') continue;
    const d = dist2(e.x, e.y, a.x, a.y); let rank = 0; // his place in the line: how many of the crew at work stand nearer the first (no list is built)
    for (let j = 0; j < E.length; j++) { const o = E[j]; if (j === i || !o.alive || o.work !== 1 || o.state === 'die') continue; const dj = dist2(o.x, o.y, a.x, a.y); if (dj < d || (dj === d && j < i)) rank++; }
    e.wakeAt = sim.tick + rank * W.pass;
  }
}

function surveyor(sim, i, e) {
  const K = sim.C.surveyor, p = sim.player, px = p.x, py = p.y - sim.C.bram.hurtLift, ex = e.x, ey = e.y - e.lift;
  e.t++;
  if (e.token && e.volT > 0 && ++e.volT >= K.tokenHold) releaseToken(sim, e); // tokenHold counts the volley tick as 1, in any state
  const d = dist(ex, ey, px, py);
  if (e.state === 'move') {
    const clear = lineClear(sim.room, e.x, e.y, p.x, p.y), inBand = d >= K.keepMin && d <= K.keepMax;
    if (!p.dead && d < K.keepMin) e.crowd++; else e.crowd = 0;
    const crowded = K.crowd > 0 && e.crowd >= K.crowd; // crowded: it gives up backing away and fires from where it stands
    if (!p.dead && (inBand || crowded) && clear && onScreen(sim, ex, ey) && !e.token && sim.tokens.aim < sim.C.sim.tokens.aim && e.t > 1) { e.token = 'aim'; sim.tokens.aim++; e.vx = e.vy = 0; e.crowded = !inBand; e.crowd = 0; setState(sim, i, e, 'plant'); }
    else walk(sim, e, d, px, py, clear, inBand);
    e.facing = facing8(datan2(py - ey, px - ex));
    const moving = e.vx * e.vx + e.vy * e.vy > 0.01; loopAnim(e.anim, moving ? 'walk' : 'idle'); // restarts at 1 on every switch and on re-entering move
    return;
  }
  e.vx = e.vy = 0;
  if (e.state === 'plant') { setAnim(e.anim, 'plant', e.t); if (e.t >= K.plant) { setState(sim, i, e, 'aim'); e.locked = false; e.teleSeen = 0; emit(sim, 'enemy_tell', ex, ey, datan2(py - ey, px - ex), K.aim, sim.tick + K.lockAt, 0, i); } return; }
  if (e.state === 'aim') {
    // the telegraph line runs from the lens to (aimX, aimY); it tracks Bram until lockAt, then holds
    if (e.t <= K.lockAt) { e.aimX = px; e.aimY = py; e.aimA = datan2(py - ey, px - ex); e.facing = facing8(e.aimA); }
    if (e.t === K.lockAt) { e.locked = true; e.lockTick = sim.tick; emit(sim, 'enemy_lock', e.aimX, e.aimY, e.aimA, 0, 0, 0, i); }
    if (onScreen(sim, ex, ey)) e.teleSeen++;
    setAnim(e.anim, 'aim', e.t);
    if (e.t >= K.aim) setState(sim, i, e, 'fire');
    return;
  }
  if (e.state === 'fire') {
    if (e.t === 1) {
      let lens = K.lens; if (K.lensNear > 0 && d - K.lensNear < lens) lens = d - K.lensNear; // close in, the orbs start back along the aim
      const a = e.aimA, lx = ex + dcos(a) * lens, ly = ey + dsin(a) * lens, O = K.orbs;
      for (let j = 0; j < O.n; j++) {
        const kind = O.gold.indexOf(j) >= 0 ? 'gold' : 'hard', s = spawnShot(sim, kind, lx, ly, a + (j - (O.n - 1) / 2) * O.spread * DEG, kind === 'gold' && O.goldSpeed > 0 ? O.goldSpeed : O.speed, O.r, false, i);
        if (s) s.warn = e.teleSeen;
      }
      spawnCloud(sim, lx, ly, K.cloud.r, K.cloud.r, 0, K.cloud.life, 'surveyor');
      if (!K.tokenHold) releaseToken(sim, e); else e.volT = 1; e.locked = false;
      emit(sim, 'enemy_fire', lx, ly, a, O.n, 0, 0, i); sim.stats.volleys++;
    }
    setAnim(e.anim, 'fire', e.t);
    if (e.t >= K.fireTicks) setState(sim, i, e, 'rest');
    return;
  }
  if (e.state === 'rest') { setAnim(e.anim, 'rest', e.t); if (e.t >= K.rest) { if (!K.tokenHold) releaseToken(sim, e); setState(sim, i, e, 'move'); } return; } // a held token may outlive the rest (tokenHold > fireTicks + rest)
  if (e.state === 'stun') { setAnim(e.anim, 'stun', e.t); if (e.t >= e.stunT) setState(sim, i, e, 'move'); return; }
}
/** keep keepMin..keepMax from Bram with a clear line; circle while waiting for a line or the token */
function walk(sim, e, d, px, py, clear, inBand) {
  const K = sim.C.surveyor, ex = e.x, ey = e.y - e.lift, ux = (px - ex) / (d || 1), uy = (py - ey) / (d || 1);
  let mx = 0, my = 0;
  if (d < K.keepMin) { mx = -ux; my = -uy; } else if (d > K.keepMax) { mx = ux; my = uy; }
  if (!clear || inBand) { mx += -uy * e.side * K.strafe; my += ux * e.side * K.strafe; }
  const l = Math.sqrt(mx * mx + my * my); if (l > 0) { mx /= l; my /= l; }
  const water = tileAtPx(sim.room, e.x, e.y) === SOLID.WATER ? sim.C.bram.move.waterMul : 1, sp = K.speed * water;
  e.vx = mx * sp; e.vy = my * sp;
  const bx = e.x, by = e.y;
  if (moveCircle(sim.room, e, e.vx, e.vy, e.r) && dist2(bx, by, e.x, e.y) < sp * sp * 0.1) e.side = -e.side; // stuck on a wall: circle the other way
}
// --- the new kinds: shared ---
/** a fixed clip's length: the sum of its holds (the painters' contract) */
export function clipLen(K, name) { const h = K.clips[name].holds; let n = 0; for (let j = 0; j < h.length; j++) n += h[j]; return n; }
const waterMul = (sim, e) => (tileAtPx(sim.room, e.x, e.y) === SOLID.WATER ? sim.C.bram.move.waterMul : 1);
/**
 * The Bulwark's shield: a pellet, mote, slug or swing heading `dir` that meets his front (shieldArc wide, centred on his heading) does
 * nothing. Open while he rests, is hurt, stunned or dying. Emits `shield` for the ricochet. Returns true when it was blocked.
 */
export function shieldBlocks(sim, ei, dir, x, y, what) {
  const e = sim.enemies[ei]; if (e.kind !== 'bulwark' || e.state === 'rest' || e.state === 'hurt' || e.state === 'stun' || e.state === 'die') return false;
  let o = angDiff(e.face, dir + PI); if (o < 0) o = -o; if (o > sim.C.bulwark.shieldArc * 0.5 * DEG) return false;
  emit(sim, 'shield', x, y, dir, 0, 0, 0, ei, what); sim.stats.shieldBlocks++; return true;
}
/** after a hit on enemy ei has been applied (it lives): a shove turns the Bulwark, the Intern is knocked mid-whistle, hurt and stun */
export function react(sim, ei, h, dmg) {
  const e = sim.enemies[ei], K = sim.C[e.kind];
  if (e.kind === 'bulwark' && h.src === 'shove') { e.face = h.dir; e.facing = facing8(e.face); } // turned along the push: his back to Bram
  if (e.kind === 'intern') {
    if (e.state === 'whistle') { // knocked along the blow; the push always ends before the whistle does, so he goes off where he lands
      if (h.src !== 'burn') { const left = clipLen(K, 'whistle') - e.t; e.kbX = dcos(h.dir); e.kbY = dsin(h.dir); e.kbPx = K.knockMid; e.kbN = left < 1 ? 1 : left < K.knockMidT ? left : K.knockMidT; e.kbT = 0; }
      return;
    }
    if (h.src === 'shove' && K.shoveStun && e.state === 'move') { stun(sim, ei, K.stun); return; }
  }
  if (K.hurtMin > 0 && dmg >= K.hurtMin && e.state === 'move') setState(sim, ei, e, 'hurt');
}
/** a tell starts: k = the state, n = its ticks, d = the absolute tick the blow lands (slam, blast, first shot) */
function warn(sim, i, e, k, n, d) { e.teleSeen = 0; emit(sim, 'enemy_warn', e.x, e.y, e.face, n, d, 0, i, k); }

// --- the Eminent Domain Bulwark ---
function bulwark(sim, i, e) {
  const K = sim.C.bulwark, p = sim.player, B = sim.C.bram; e.t++;
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.sqrt(dx * dx + dy * dy), half = K.slam.width * 0.5 * DEG;
  if (e.state === 'move') {
    e.vx = e.vy = 0;
    if (p.dead) { loopAnim(e.anim, 'idle'); return; }
    const T = K.turn * DEG; let o = angDiff(e.face, datan2(dy, dx)); e.face = wrap(e.face + (o > T ? T : o < -T ? -T : o)); e.facing = facing8(e.face);
    o = angDiff(e.face, datan2(dy, dx)); if (o < 0) o = -o;
    if (e.t > 1 && d <= K.plantRange && o <= half) { const n = clipLen(K, 'plant'); setState(sim, i, e, 'plant'); warn(sim, i, e, 'plant', n, sim.tick + n + K.slam.hitAt); loopAnim(e.anim, 'idle'); return; }
    let moved = false;
    if (d > K.r + B.bodyR + 1) { const sp = K.speed * waterMul(sim, e); e.vx = dcos(e.face) * sp; e.vy = dsin(e.face) * sp; moveCircle(sim.room, e, e.vx, e.vy, e.r); moved = true; }
    loopAnim(e.anim, moved ? 'walk' : 'idle'); return;
  }
  e.vx = e.vy = 0;
  if (e.state === 'plant') { if (onScreen(sim, e.x, e.y - e.lift)) e.teleSeen++; setAnim(e.anim, 'plant', e.t); if (e.t >= clipLen(K, 'plant')) setState(sim, i, e, 'slam'); return; }
  if (e.state === 'slam') {
    if (e.t < K.slam.hitAt && onScreen(sim, e.x, e.y - e.lift)) e.teleSeen++;
    if (e.t === K.slam.hitAt) { // one tick: the arc in front of him, measured on the ground from his feet against Bram's hurt circle
      const R = K.r + K.slam.depth, hit = !p.dead && sdSector(p.x, p.y, e.x, e.y, e.face - half, 2 * half, R) - B.hurtR <= 0 && !p.rollImm;
      if (hit) { offerHurt(sim, K.slam.dmg, e.face, 'slam', e.teleSeen); sim.stats.slamHits++; }
      sim.stats.slams++; emit(sim, 'slam', e.x + dcos(e.face) * K.r, e.y + dsin(e.face) * K.r, e.face, hit ? 1 : 0, half, R, i);
    }
    setAnim(e.anim, 'slam', e.t); if (e.t >= clipLen(K, 'slam')) setState(sim, i, e, 'rest'); return;
  }
  if (e.state === 'rest') { setAnim(e.anim, 'rest', e.t); if (e.t >= clipLen(K, 'rest')) setState(sim, i, e, 'move'); return; }
  if (e.state === 'hurt') { setAnim(e.anim, 'hurt', e.t); if (e.t >= clipLen(K, 'hurt')) setState(sim, i, e, 'move'); return; }
  if (e.state === 'stun') { setAnim(e.anim, 'stun', e.t); if (e.t >= e.stunT) setState(sim, i, e, 'move'); return; }
}

// --- the Defoliant Intern ---
function intern(sim, i, e) {
  const K = sim.C.intern, p = sim.player; e.t++;
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.sqrt(dx * dx + dy * dy);
  const fused = e.hp < e.maxHp * K.whistleHp;
  if (e.state === 'move') {
    e.vx = e.vy = 0;
    if (p.dead) { loopAnim(e.anim, 'idle'); return; }
    if (e.t > 1 && (d <= K.whistleRange || fused)) { startWhistle(sim, i, e, K); loopAnim(e.anim, 'idle'); return; }
    const sp = K.speed * waterMul(sim, e), bx = e.x, by = e.y; e.vx = (dx / (d || 1)) * sp; e.vy = (dy / (d || 1)) * sp;
    moveCircle(sim.room, e, e.vx, e.vy, e.r); const m = dist(bx, by, e.x, e.y);
    e.oil += m; while (e.oil >= K.drip) { e.oil -= K.drip; const c = dripOil(sim, e.x, e.y); if (c >= 0) { const g = sim.grid; emit(sim, 'oil', (c % g.cw) * g.cell + 2, ((c / g.cw) | 0) * g.cell + 2, 0, 0, 0, 0, i); sim.stats.oilDrips++; } }
    e.face = datan2(dy, dx); e.facing = facing8(e.face); loopAnim(e.anim, m > 0.05 ? 'run' : 'idle'); return;
  }
  e.vx = e.vy = 0;
  if (e.state === 'whistle') {
    if (onScreen(sim, e.x, e.y - e.lift)) e.teleSeen++;
    setAnim(e.anim, 'whistle', e.t);
    if (e.t >= clipLen(K, 'whistle')) tankBlast(sim, i, e.teleSeen); // ends him: state die
    return;
  }
  if (e.state === 'hurt') { setAnim(e.anim, 'hurt', e.t); if (e.t >= clipLen(K, 'hurt')) { if (fused) startWhistle(sim, i, e, K); else setState(sim, i, e, 'move'); } return; }
  if (e.state === 'stun') { setAnim(e.anim, 'stun', e.t); if (e.t >= e.stunT) { if (fused) startWhistle(sim, i, e, K); else setState(sim, i, e, 'move'); } return; }
}
function startWhistle(sim, i, e, K) { const n = clipLen(K, 'whistle'); setState(sim, i, e, 'whistle'); warn(sim, i, e, 'whistle', n, sim.tick + n); }

// --- the Cinder Bailiff ---
function bailiff(sim, i, e) {
  const K = sim.C.bailiff, p = sim.player, px = p.x, py = p.y - sim.C.bram.hurtLift, ex = e.x, ey = e.y - e.lift; e.t++;
  const d = dist(ex, ey, px, py);
  if (e.state === 'move') {
    if (e.vaultCd > 0) e.vaultCd--;
    e.vx = e.vy = 0;
    if (p.dead) { loopAnim(e.anim, 'idle'); return; }
    const clear = lineClear(sim.room, e.x, e.y, p.x, p.y), inBand = d >= K.keepMin && d <= K.keepMax;
    if (d < K.keepMin) e.crowd++; else e.crowd = 0;
    const crowded = K.crowd > 0 && e.crowd >= K.crowd;
    if ((inBand || crowded) && clear && onScreen(sim, ex, ey) && !e.token && sim.tokens.aim < sim.C.sim.tokens.aim && e.t > 1) {
      e.token = 'aim'; sim.tokens.aim++; e.crowded = !inBand; e.crowd = 0; e.face = datan2(py - ey, px - ex); e.facing = facing8(e.face);
      const n = clipLen(K, 'whistle'); setState(sim, i, e, 'whistle'); warn(sim, i, e, 'whistle', n, sim.tick + n + K.shots.at[0]); loopAnim(e.anim, 'idle'); return;
    }
    if (bailiffWalk(sim, i, e, d, px, py, clear, inBand)) return; // took off: the vault's own clip from next tick
    e.face = datan2(py - ey, px - ex); e.facing = facing8(e.face);
    loopAnim(e.anim, e.vx * e.vx + e.vy * e.vy > 0.01 ? 'walk' : 'idle'); return;
  }
  e.vx = e.vy = 0;
  if (e.state === 'vault') {
    const V = K.vault; if (e.t >= V.from) { const k = e.t >= V.to ? 1 : (e.t - V.from + 1) / (V.to - V.from + 1); e.x = e.vx0 + (e.vx1 - e.vx0) * k; e.y = e.vy0 + (e.vy1 - e.vy0) * k; }
    setAnim(e.anim, 'vault', e.t);
    if (e.t >= clipLen(K, 'vault')) { pushOut(sim.room, e, e.r); e.vaultCd = V.cd; setState(sim, i, e, 'move'); }
    return;
  }
  if (e.state === 'whistle' || e.state === 'fire') {
    if (onScreen(sim, ex, ey)) e.teleSeen++;
    // his aim follows Bram, except from `lock` ticks before each shot to the shot: whistle and fire run on one clock c (fire tick t is c = whistle + t)
    const W = clipLen(K, 'whistle'), c = e.state === 'whistle' ? e.t : W + e.t; let lockAt = -1;
    if (K.lock > 0) for (let j = 0; j < K.shots.at.length; j++) { const at = W + K.shots.at[j]; if (c >= at - K.lock && c <= at) { lockAt = at - K.lock; break; } }
    if (lockAt < 0) { e.aimA = datan2(py - ey, px - ex); e.aimX = px; e.aimY = py; e.face = e.aimA; e.facing = facing8(e.face); e.locked = false; }
    else if (c === lockAt) { e.locked = true; e.lockTick = sim.tick; emit(sim, 'enemy_lock', e.aimX, e.aimY, e.aimA, 0, 0, 0, i); }
    if (e.state === 'whistle') { setAnim(e.anim, 'whistle', e.t); if (e.t >= clipLen(K, 'whistle')) setState(sim, i, e, 'fire'); return; }
    const S = K.shots;
    for (let j = 0; j < S.at.length; j++) if (e.t === S.at[j]) { // aimed where Bram is now; never started nearer than lensNear to his chest
      let lens = K.lens; if (K.lensNear > 0 && d - K.lensNear < lens) lens = d - K.lensNear;
      const a = e.aimA, lx = ex + dcos(a) * lens, ly = ey + dsin(a) * lens, gold = S.gold.indexOf(j) >= 0;
      const s = spawnShot(sim, gold ? 'gold' : 'hard', lx, ly, a, S.speed, gold ? S.goldR : S.r, false, i); if (s) s.warn = e.teleSeen;
      emit(sim, 'enemy_fire', lx, ly, a, 1, j + 1, 0, i, S.muzzle[j]); sim.stats.pistolShots++;
    }
    setAnim(e.anim, 'fire', e.t); if (e.t >= clipLen(K, 'fire')) setState(sim, i, e, 'rest'); return;
  }
  if (e.state === 'rest') { setAnim(e.anim, 'rest', e.t); if (e.t >= clipLen(K, 'rest')) { releaseToken(sim, e); setState(sim, i, e, 'move'); } return; }
  if (e.state === 'hurt') { setAnim(e.anim, 'hurt', e.t); if (e.t >= clipLen(K, 'hurt')) setState(sim, i, e, 'move'); return; }
  if (e.state === 'stun') { setAnim(e.anim, 'stun', e.t); if (e.t >= e.stunT) setState(sim, i, e, 'move'); return; }
}
/** hold keepMin..keepMax and circle; a low obstacle (SOLID.LOW) in the way is vaulted when there is open ground within vault.reach beyond it. Returns true on take-off */
function bailiffWalk(sim, i, e, d, px, py, clear, inBand) {
  const K = sim.C.bailiff, R = sim.room, ex = e.x, ey = e.y - e.lift, ux = (px - ex) / (d || 1), uy = (py - ey) / (d || 1);
  let mx = 0, my = 0;
  if (d < K.keepMin) { mx = -ux; my = -uy; } else if (d > K.keepMax) { mx = ux; my = uy; }
  if (!clear || inBand) { mx += -uy * e.side * K.strafe; my += ux * e.side * K.strafe; }
  const l = Math.sqrt(mx * mx + my * my); if (l > 0) { mx /= l; my /= l; } else return false;
  if (e.vaultCd === 0 && tileAtPx(R, e.x + mx * (e.r + 4), e.y + my * (e.r + 4)) === SOLID.LOW) {
    for (let s = e.r + 4; s <= K.vault.reach; s += 2) {
      const lx = e.x + mx * s, ly = e.y + my * s, v = tileAtPx(R, lx, ly); if (v === SOLID.WALL) break; // never over a wall
      if (v !== SOLID.LOW && circleFree(R, lx, ly, e.r)) {
        e.vx0 = e.x; e.vy0 = e.y; e.vx1 = lx; e.vy1 = ly; e.kbT = e.kbN; e.face = datan2(my, mx); e.facing = facing8(e.face);
        emit(sim, 'vault', e.x, e.y, e.face, lx, ly, s, i); sim.stats.vaults++; setState(sim, i, e, 'vault'); loopAnim(e.anim, 'walk'); return true;
      }
    }
  }
  const sp = K.speed * waterMul(sim, e); e.vx = mx * sp; e.vy = my * sp;
  const bx = e.x, by = e.y;
  if (moveCircle(R, e, e.vx, e.vy, e.r) && dist2(bx, by, e.x, e.y) < sp * sp * 0.1) e.side = -e.side;
  return false;
}

/** a body that does not give way when another walks or rolls into it: the dummy (fixed), and a kind whose `feet` list holds its state (the
 *  Bulwark planting, slamming or resting). Only body separation reads this; a shove's or a blast's knockback still moves him */
function anchored(sim, e) { if (e.fixed) return true; const f = sim.C[e.kind].feet; return !!f && f.indexOf(e.state) >= 0; }
/** bodies part: enemies split an overlap evenly; Bram takes bram.push.self of his; an anchored body never moves (the other takes it all) */
function separate(sim) {
  const E = sim.enemies, p = sim.player, B = sim.C.bram;
  for (let i = 0; i < E.length; i++) {
    const a = E[i]; if (!a.alive || a.state === 'die') continue;
    const fa = anchored(sim, a);
    for (let j = i + 1; j < E.length; j++) {
      const b = E[j]; if (!b.alive || b.state === 'die') continue;
      const rr = a.r + b.r, d2 = dist2(a.x, a.y, b.x, b.y); if (d2 >= rr * rr || d2 < 1e-9) continue;
      const fb = anchored(sim, b), d = Math.sqrt(d2), o = rr - d, nx = (b.x - a.x) / d, ny = (b.y - a.y) / d, sa = fa ? 0 : fb ? 1 : 0.5, sb = fb ? 0 : fa ? 1 : 0.5;
      a.x -= nx * o * sa; a.y -= ny * o * sa; b.x += nx * o * sb; b.y += ny * o * sb;
    }
    if (p.dead) continue;
    const rr = a.r + B.bodyR, d2 = dist2(a.x, a.y, p.x, p.y); if (d2 >= rr * rr || d2 < 1e-9) continue;
    const d = Math.sqrt(d2), o = rr - d, nx = (p.x - a.x) / d, ny = (p.y - a.y) / d, sp = fa ? 1 : B.push.self;
    p.x += nx * o * sp; p.y += ny * o * sp; if (!fa) { a.x -= nx * o * (1 - sp); a.y -= ny * o * (1 - sp); }
  }
}

export function stepPitcher(sim) {
  const P = sim.pitcher; if (!P || !P.on || sim.player.dead) return;
  P.t++;
  if (P.t >= P.every) {
    P.t = 0; const p = sim.player, K = sim.C.pitcher, py = p.y - sim.C.bram.hurtLift, a = datan2(py - P.y, p.x - P.x);
    const s = spawnShot(sim, K.kind, P.x, P.y, a, K.speed, K.r, false, -1);
    if (s) { s.warn = 0; emit(sim, 'pitch', P.x, P.y, a); }
  }
}
