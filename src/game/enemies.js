// Enemies: the Theodolite Surveyor (move, plant, aim, fire, rest, stun, die), the dummy, the pitcher, knockback, body separation.
import { DEG, dcos, dsin, datan2, facing8, dist, dist2 } from '../core/math.js';
import { SOLID } from '../world/room.js';
import { emit } from './events.js';
import { moveCircle, lineClear, tileAtPx, HIT as WALLHIT } from './grid.js';
import { queueHit, knockStep, releaseToken } from './combat.js';
import { spawnShot, spawnCloud, onScreen } from './shots.js';
import { setAnim, loopAnim } from './anim.js';

export function makeEnemy() {
  return {
    alive: false, kind: '', x: 0, y: 0, vx: 0, vy: 0, r: 7, lift: 10, hp: 0, maxHp: 0, powder: 0, state: '', t: 0, facing: 0, anim: { clip: 'idle', cel: 0, t: 1 },
    flash: 0, stop: 0, stopAt: -99, aimX: 0, aimY: 0, aimA: 0, lockTick: 0, locked: false, id: 0, gen: 0, fixed: false, token: '', side: 1, stunT: 0,
    hitBy: 0, shoveBy: 0, shoveWall: 0, powderShot: 0, powderShotN: 0, burnT: 0, teleSeen: 0, kbX: 0, kbY: 0, kbPx: 0, kbN: 0, kbT: 0,
    crowd: 0, crowded: false, volT: 0, // crowd: move ticks in a row with Bram inside keepMin; crowded: this plant came from crowding; volT: ticks since the volley while it holds the token
  };
}
export function spawnEnemy(sim, kind, x, y) {
  const K = sim.C[kind]; if (!K) throw new Error('spawn: unknown kind ' + kind);
  for (let i = 0; i < sim.enemies.length; i++) {
    const e = sim.enemies[i]; if (e.alive) continue;
    const g = e.gen + 1; Object.assign(e, makeEnemy()); e.anim = e.anim; e.gen = g; // only at spawn, never per tick
    e.alive = true; e.kind = kind; e.x = x; e.y = y; e.r = K.r; e.lift = K.lift === undefined ? sim.C.bram.chestLift : K.lift; e.hp = e.maxHp = K.hp; e.fixed = !!K.fixed;
    e.state = kind === 'surveyor' ? 'move' : 'idle'; e.t = 0; e.id = ++sim.enemySerial; e.side = sim.rng.ai.chance(0.5) ? 1 : -1;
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
      if (hit && e.shoveWall && e.state !== 'die') { e.shoveWall = 0; const h = queueHit(sim, i, sim.C.bram.shove.wallBonus, 'shove', datan2(-WALLHIT.ny, -WALLHIT.nx), e.x, e.y - e.lift, 'shove'); if (h) { h.wall = 1; h.hand = true; } }
    } else if (e.kbT >= e.kbN) e.shoveWall = 0;
    if (e.state === 'die') { e.t++; if (e.t === 1) clearPowder(sim, i); const K = sim.C[e.kind]; setAnim(e.anim, 'die', e.t); if (e.t >= K.dieTicks) e.alive = false; continue; }
    if (e.kind === 'surveyor') surveyor(sim, i, e);
    else { e.t++; setAnim(e.anim, 'idle', e.t); }
  }
  separate(sim);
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
/** bodies part: enemies split an overlap evenly; Bram takes bram.push.self of his; fixed bodies never move */
function separate(sim) {
  const E = sim.enemies, p = sim.player, B = sim.C.bram;
  for (let i = 0; i < E.length; i++) {
    const a = E[i]; if (!a.alive || a.state === 'die') continue;
    for (let j = i + 1; j < E.length; j++) {
      const b = E[j]; if (!b.alive || b.state === 'die') continue;
      const rr = a.r + b.r, d2 = dist2(a.x, a.y, b.x, b.y); if (d2 >= rr * rr || d2 < 1e-9) continue;
      const d = Math.sqrt(d2), o = rr - d, nx = (b.x - a.x) / d, ny = (b.y - a.y) / d, sa = a.fixed ? 0 : b.fixed ? 1 : 0.5, sb = b.fixed ? 0 : a.fixed ? 1 : 0.5;
      a.x -= nx * o * sa; a.y -= ny * o * sa; b.x += nx * o * sb; b.y += ny * o * sb;
    }
    if (p.dead) continue;
    const rr = a.r + B.bodyR, d2 = dist2(a.x, a.y, p.x, p.y); if (d2 >= rr * rr || d2 < 1e-9) continue;
    const d = Math.sqrt(d2), o = rr - d, nx = (p.x - a.x) / d, ny = (p.y - a.y) / d, sp = a.fixed ? 1 : B.push.self;
    p.x += nx * o * sp; p.y += ny * o * sp; if (!a.fixed) { a.x -= nx * o * (1 - sp); a.y -= ny * o * (1 - sp); }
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
