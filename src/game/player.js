// Bram: move, roll, the three-hit swing and its parry, the blunderbuss, the shove. Fixed order inside stepPlayer.
import { DEG, PI, dcos, dsin, datan2, facing8, outShare, sdSector, angDiff, dist2 } from '../core/math.js';
import { SOLID } from '../world/room.js';
import { emit } from './events.js';
import { moveCircle, tileAtPx, mowSector } from './grid.js';
import { queueHit, applyStop, trauma, freeze, addShells, knockStep, always } from './combat.js';
import { spawnShot, spawnCloud, parryShot, scuffShot } from './shots.js';
import { shieldBlocks } from './enemies.js';
import { setAnim, loopAnim } from './anim.js';

export function makePlayer(sim, x, y, loadout) {
  const B = sim.C.bram, W = sim.C.blunderbuss;
  return {
    x, y, vx: 0, vy: 0, aim: 0, facing: 0, hp: (loadout && loadout.hp) || B.hp, ammo: W.shells * 3, shells: W.shells,
    state: 'free', t: 0, anim: { clip: 'idle', cel: 0, t: 0 }, animSet: false, foot: 0,
    swing: null, swingObj: { n: 0, phase: '', t: 0, angle: 0, reach: 0, half: 0 }, swingN: 0, swingSerial: 0, lapse: 0,
    roll: 0, rollX: 0, rollY: 0, rollCd: 0, immune: 0, shotImmune: false, rollImm: false, shoveImm: false, flash: 0, stop: 0, stopAt: -99,
    fireCd: 0, recoilT: 0, recoilN: 0, recoilX: 0, recoilY: 0,
    shoveCd: 0, shoveX: 0, shoveY: 0, shoveSerial: 0,
    buf: '', bufT: 0, fireT: 0, dead: false, blockE: -1, // blockE: a Bulwark whose shield met this step's swing (the block's stop and push are applied in resolve), -1 none
    kbX: 0, kbY: 0, kbPx: 0, kbN: 0, kbT: 0,
  };
}
const VERBS = ['shove', 'fire', 'swing', 'roll']; // the later wins when two go down on one tick
export function bufferInput(sim, inp) {
  const p = sim.player;
  for (let i = 0; i < VERBS.length; i++) if (inp[VERBS[i]]) { p.buf = VERBS[i]; p.bufT = sim.C.bram.buffer; }
}
const chestY = (sim, p) => p.y - sim.C.bram.chestLift;

export function stepPlayer(sim, inp) {
  const p = sim.player, B = sim.C.bram;
  if (p.flash > 0) p.flash--;
  if (p.dead) { p.t++; setAnim(p.anim, 'die', p.t); return; }
  if (p.immune > 0) p.immune--;
  if (p.stop > 0) { p.stop--; return; } // held by his own blow: nothing of his moves
  p.rollImm = false; p.shoveImm = false; p.animSet = false;
  if (p.fireCd > 0) p.fireCd--;
  if (p.shoveCd > 0) p.shoveCd--;
  if (p.rollCd > 0) p.rollCd--; // the roll's tail: counts on his own ticks, as the gun's and the shove's cooldowns do (not while a hit-stop holds him)
  if (p.lapse > 0 && p.state !== 'swing') p.lapse--;
  if (inp.ax !== undefined && inp.ax !== null) { const a = datan2(inp.ay - chestY(sim, p), inp.ax - p.x); if (a === a) p.aim = a; }
  p.facing = facing8(p.aim);
  let mx = inp.mx || 0, my = inp.my || 0; const ml = Math.sqrt(mx * mx + my * my); if (ml > 0) { mx /= ml; my /= ml; }

  // a move pressed this tick runs its first tick this tick (no step of latency)
  rolled = false;
  if (p.state === 'free') tryStart(sim, p, mx, my, false);
  if (p.state === 'roll') stepRoll(sim, p, mx, my);
  if (p.state === 'swing') stepSwing(sim, p, mx, my);
  if (p.state === 'shove') stepShove(sim, p);
  if (p.bufT > 0 && --p.bufT === 0) p.buf = '';

  // walking (free and swinging), recoil, then collision. Not on a roll's last tick: the roll made this tick's move
  const M = B.move;
  if ((p.state === 'free' || p.state === 'swing') && !rolled) {
    const water = tileAtPx(sim.room, p.x, p.y) === SOLID.WATER ? M.waterMul : 1, mul = (p.state === 'swing' ? M.swingMul : 1) * water;
    const tx = mx * M.speed * mul, ty = my * M.speed * mul, acc = ml > 0 ? M.speed / M.accelTicks : M.speed / M.stopTicks;
    const dx = tx - p.vx, dy = ty - p.vy, dl = Math.sqrt(dx * dx + dy * dy);
    if (dl <= acc) { p.vx = tx; p.vy = ty; } else { p.vx += (dx / dl) * acc; p.vy += (dy / dl) * acc; }
    moveCircle(sim.room, p, p.vx, p.vy, B.bodyR);
  }
  if (p.recoilT < p.recoilN) { p.recoilT++; const d = sim.C.blunderbuss.recoil.dist * outShare(p.recoilT, p.recoilN); moveCircle(sim.room, p, p.recoilX * d, p.recoilY * d, B.bodyR); }
  { const k = knockStep(p); if (k > 0) moveCircle(sim.room, p, p.kbX * k, p.kbY * k, B.bodyR); } // a blow that hurt him knocks him along it
  p.shotImmune = p.rollImm || p.shoveImm || p.immune > 0;
  p.shells = p.ammo / 3;
  animate(sim, p);
}

function tryStart(sim, p, mx, my, fromRoll) {
  const b = p.buf; if (!b) return false;
  if (fromRoll && b !== 'swing' && b !== 'fire') return false;
  if (b === 'roll') { if (p.rollCd > 0) return false; startRoll(sim, p, mx, my); consume(p); return true; } // in the roll's tail: stays buffered
  if (b === 'swing') { if (fromRoll) endRoll(sim, p); startSwing(sim, p, p.lapse > 0 && p.swingN < 3 ? p.swingN + 1 : 1); consume(p); return true; }
  if (b === 'fire') {
    if (p.ammo < 3) { emit(sim, 'dry', p.x, chestY(sim, p)); consume(p); return false; }
    if (p.fireCd > 0) return false; // stays buffered
    if (fromRoll) { endRoll(sim, p); p.state = 'free'; p.t = 0; } // the shot ends the roll in this tick, as a swing does: he walks (and steers) from now
    fire(sim, p); consume(p); return true;
  }
  if (b === 'shove') { if (p.shoveCd > 0) return false; startShove(sim, p); consume(p); return true; }
  return false;
}
const consume = (p) => { p.buf = ''; p.bufT = 0; };

// --- roll ---
function startRoll(sim, p, mx, my) {
  if (mx || my) { p.rollX = mx; p.rollY = my; } else { p.rollX = dcos(p.aim); p.rollY = dsin(p.aim); }
  p.state = 'roll'; p.t = 0; p.roll = 0; emit(sim, 'roll', p.x, p.y, datan2(p.rollY, p.rollX));
}
function endRoll(sim, p) { emit(sim, 'roll_end', p.x, p.y, 0, p.roll); p.roll = 0; p.rollCd = sim.C.bram.roll.again + 1; } // +1: counted down before it is read, so the again ticks after this one are all closed
function stepRoll(sim, p, mx, my) {
  const R = sim.C.bram.roll, walk = sim.C.bram.move.speed; p.t++; p.roll = p.t;
  if (p.t >= R.cancelFrom && tryStart(sim, p, mx, my, true)) return;
  p.rollImm = p.t <= R.immune;
  const s = p.t <= R.immune ? R.speed : R.speed + (walk - R.speed) * ((p.t - R.immune) / (R.ticks - R.immune));
  p.vx = p.rollX * s; p.vy = p.rollY * s;
  moveCircle(sim.room, p, p.vx, p.vy, sim.C.bram.bodyR);
  if (p.t >= R.ticks) { endRoll(sim, p); lastTick(p, 'roll'); p.state = 'free'; p.t = 0; rolled = true; } // he is free from here, but this tick's move was the roll's
}
let rolled = false; // set on a roll's last tick: the walk does not move him again that tick

// --- swing ---
function startSwing(sim, p, n) {
  const S = sim.C.hedge_cleaver.swings[n - 1], w = p.swingObj;
  p.state = 'swing'; p.t = 0; p.swingN = n; p.swingSerial++; p.lapse = 0;
  w.n = n; w.phase = 'wind'; w.t = 0; w.angle = p.aim; w.reach = S.reach; w.half = S.half * DEG; p.swing = w;
  emit(sim, 'swing', p.x, chestY(sim, p), w.angle, n, w.half, w.reach, -1, S.clip);
}
function stepSwing(sim, p, mx, my) {
  const H = sim.C.hedge_cleaver, S = H.swings[p.swingN - 1], w = p.swing, cy = chestY(sim, p);
  p.t++; w.t = p.t;
  const k = p.t - S.wind, active = k >= 1 && k <= S.active, rec = p.t - S.wind - S.active;
  w.phase = p.t <= S.wind ? 'wind' : active ? 'active' : 'recover';
  if (k === 1) {
    emit(sim, 'swing_active', p.x, cy, w.angle, w.n, 0, w.reach);
    if (H.mowOn === 'swing') mow(sim, p, w);
    if (S.motes > 0) motes(sim, p, w, S.motes);
  }
  if (active && k <= S.stepTicks) { const d = S.step * outShare(k, S.stepTicks); moveCircle(sim.room, p, dcos(w.angle) * d, dsin(w.angle) * d, sim.C.bram.bodyR); }
  if (active) swingHits(sim, p, w, S);
  const P = H.parry; if (active || (w.phase === 'wind' && p.t > S.wind - P.windTicks)) parryScan(sim, p, w);
  if (rec >= S.nextFrom && p.buf === 'swing') { startSwing(sim, p, p.swingN < 3 ? p.swingN + 1 : 1); consume(p); stepSwing(sim, p, mx, my); return; }
  // a roll, and only a roll, cuts the recovery from recover tick rollFrom (outside the roll's tail); it runs its first tick this tick.
  // Pressed earlier it waits in the buffer; a shot, a shove or a swing pressed in recovery still waits for the swing to end
  if (rec >= S.rollFrom && p.buf === 'roll' && p.rollCd === 0) { endSwing(p, H); startRoll(sim, p, mx, my); consume(p); stepRoll(sim, p, mx, my); return; }
  if (p.t >= S.wind + S.active + S.recover) { lastTick(p, S.clip); endSwing(p, H); }
}
function endSwing(p, H) { p.state = 'free'; p.t = 0; p.swing = null; p.lapse = p.swingN >= 3 ? 0 : H.lapse + 1; } // +1: the press on the lapse-th tick after still counts
function mow(sim, p, w) {
  const L = sim.C.bram.chestLift, n = mowSector(sim, p.x, p.y, w.angle, w.half, w.reach, dcos(w.half));
  if (n) { emit(sim, 'mow', p.x, p.y - L, w.angle, n); sim.stats.mowed += n; }
}
function swingHits(sim, p, w, S) {
  const cy = chestY(sim, p), H = sim.C.hedge_cleaver; let any = false;
  for (let i = 0; i < sim.enemies.length; i++) {
    const e = sim.enemies[i]; if (!e.alive || e.state === 'die' || e.hitBy === p.swingSerial) continue;
    const ey = e.y - e.lift;
    if (sdSector(e.x, ey, p.x, cy, w.angle - w.half, 2 * w.half, w.reach) - e.r > 0) continue;
    e.hitBy = p.swingSerial; any = true;
    if (shieldBlocks(sim, i, datan2(ey - cy, e.x - p.x), e.x, ey, 'swing')) { e.blockPend = true; if (p.blockE < 0) p.blockE = i; continue; } // the blade meets the Bulwark's shield: no damage, no spark, no shell; the swing stops (resolve). hitBy keeps the rest of this swing off him
    const h = queueHit(sim, i, S.dmg, S.feel, datan2(ey - cy, e.x - p.x), e.x, ey, 'swing'); if (!h) return;
    h.hand = true; h.spark = true; h.shells = H.shellThirdsPerHit;
    sim.stats.swingHits++;
  }
  if (any && H.mowOn === 'hit' && !w.mowed) { w.mowed = true; mow(sim, p, w); }
}
function parryScan(sim, p, w) {
  const P = sim.C.hedge_cleaver.parry, cy = chestY(sim, p), R = w.reach + P.reachPad, half = w.half + P.halfPad * DEG;
  for (let i = 0; i < sim.shots.length; i++) {
    const s = sim.shots[i]; if (!s.alive || s.kind !== 'gold' || s.friendly) continue;
    const dx = s.x - p.x, dy = s.y - cy; if (dx * dx + dy * dy > R * R) continue;
    let o = angDiff(w.angle, datan2(dy, dx)); if (o < 0) o = -o; if (o > half) continue;
    /* perfect: the outer band, met in the first perfectTicks of the window (the window opens windTicks before the blade is out). Later in the swing, or nearer, the orb is only blocked */
    const S = sim.C.hedge_cleaver.swings[p.swingN - 1], wt = p.t - (S.wind - P.windTicks), first = !P.firstOnly || p.swingN === 1;
    if (Math.sqrt(dx * dx + dy * dy) >= R - P.sweet && wt <= P.perfectTicks && first) parry(sim, p, i, 'swing');
    else scuff(sim, p, i, w); // nearer: blocked, and nothing more
  }
}
/** a scuffed block: the orb is gone and Bram is unhurt; no slug, no shells, no stun, no world freeze, at most a short stop on Bram */
function scuff(sim, p, si, w) {
  const s = sim.shots[si];
  emit(sim, 'scuff', s.x, s.y, w.angle, s.id, 0, 0, si);
  scuffShot(sim, si); applyStop(sim, p, sim.C.hedge_cleaver.parry.scuffStop);
  sim.stats.scuffs++;
}
export function parry(sim, p, si, how) {
  const P = sim.C.hedge_cleaver.parry, F = sim.C.feel.hits.parry;
  const target = parryShot(sim, si, p.aim);
  addShells(sim, P.shellThirds, 'parry'); p.shoveCd = p.shoveCd > sim.C.bram.shove.parryCut ? p.shoveCd - sim.C.bram.shove.parryCut : 0;
  applyStop(sim, p, P.stop, always(sim, 'parry')); trauma(sim, F.trauma); freeze(sim, P.worldStop, 'parry'); // a parry always gets its stop (P3)
  const s = sim.shots[si]; emit(sim, 'parry', s.x, s.y, datan2(s.vy, s.vx), 0, target, 0, si, how);
  sim.stats.parries++;
}
function motes(sim, p, w, n) {
  const M = sim.C.hedge_cleaver.motes, cy = chestY(sim, p);
  for (let i = 0; i < n; i++) {
    const a = w.angle + (i - (n - 1) / 2) * M.spread * DEG, s = spawnShot(sim, 'mote', p.x, cy, a, M.speed, M.r, true, -1);
    if (s) { s.life = Math.ceil(M.dist / M.speed); emit(sim, 'mote', p.x, cy, a); }
  }
}

// --- the blunderbuss ---
function fire(sim, p) {
  const W = sim.C.blunderbuss, cy = chestY(sim, p), c = dcos(p.aim), s = dsin(p.aim), mx = p.x + c * W.muzzle, my = cy + s * W.muzzle;
  p.ammo -= 3; p.shells = p.ammo / 3; p.fireCd = W.cooldown; sim.blastSerial++; sim.stats.shots++;
  for (let i = 0; i < W.pellets; i++) {
    const a = p.aim + (W.pellets > 1 ? (i / (W.pellets - 1) - 0.5) : 0) * W.spread * DEG, q = spawnShot(sim, 'pellet', mx, my, a, W.speed, W.r, true, -1);
    if (q) { q.life = W.life; q.blast = sim.blastSerial; }
  }
  spawnCloud(sim, mx + c * W.cloud.ahead, my + s * W.cloud.ahead, W.cloud.r0, W.cloud.r1, W.cloud.grow, W.cloud.life, 'blunderbuss');
  p.recoilT = 0; p.recoilN = W.recoil.ticks; p.recoilX = -c; p.recoilY = -s;
  emit(sim, 'fire', mx, my, p.aim, Math.floor(p.ammo / 3), W.pellets);
  sim.fight.heard = sim.tick; /* the gun is heard across the room: a crew at its work looks up (enemies.js atWork) */
}

// --- shove ---
function startShove(sim, p) {
  const S = sim.C.bram.shove; p.state = 'shove'; p.t = 0; p.shoveX = dcos(p.aim); p.shoveY = dsin(p.aim); p.shoveSerial++; p.shoveCd = S.cooldown; p.vx = p.vy = 0;
  emit(sim, 'shove', p.x, p.y, p.aim);
}
function stepShove(sim, p) {
  const S = sim.C.bram.shove, B = sim.C.bram; p.t++; p.shoveImm = true;
  const d = S.dist * outShare(p.t, S.ticks); moveCircle(sim.room, p, p.shoveX * d, p.shoveY * d, B.bodyR);
  const cy = chestY(sim, p), dir = datan2(p.shoveY, p.shoveX);
  for (let i = 0; i < sim.enemies.length; i++) {
    const e = sim.enemies[i]; if (!e.alive || e.state === 'die' || e.shoveBy === p.shoveSerial) continue;
    const rr = B.bodyR + e.r + S.hitPad, ey = e.y - e.lift; if (dist2(e.x, ey, p.x, cy) > rr * rr) continue;
    e.shoveBy = p.shoveSerial; e.shoveWall = 2; // 2: the push is pending (it starts when the hit resolves); 1 while it runs: the next wall it meets costs it wallBonus
    const h = queueHit(sim, i, 0, 'shove', dir, e.x, ey, 'shove'); if (h) { h.hand = true; h.spark = true; h.knock = S.push; h.knockT = S.pushTicks; }
    sim.stats.shoveHits++;
  }
  for (let i = 0; i < sim.shots.length; i++) {
    const s = sim.shots[i]; if (!s.alive || s.kind !== 'gold' || s.friendly) continue;
    const rr = B.bodyR + S.hitPad + s.r; if (dist2(s.x, s.y, p.x, cy) <= rr * rr) parry(sim, p, i, 'shove');
  }
  if (p.t >= S.ticks) { lastTick(p, 'shove'); p.state = 'free'; p.t = 0; }
}

/** a fixed clip's last tick is the tick its state ends: show it (t = the clip's length), and go to idle or run on the next tick */
function lastTick(p, clip) { setAnim(p.anim, clip, p.t); p.animSet = true; }
function animate(sim, p) {
  const H = sim.C.hedge_cleaver;
  if (p.animSet) return;
  if (p.state === 'roll') return setAnim(p.anim, 'roll', p.t);
  if (p.state === 'swing') return setAnim(p.anim, H.swings[p.swingN - 1].clip, p.t);
  if (p.state === 'shove') return setAnim(p.anim, 'shove', p.t);
  // free (firing included: the gun recoils on the idle or run body, recoilT / recoilN say how far)
  const moving = p.vx * p.vx + p.vy * p.vy > 0.04;
  loopAnim(p.anim, moving ? 'run' : 'idle');
  if (moving) {
    const Rn = sim.C.bram.run, k = ((p.anim.t - 1) % Rn.cycle) + 1;
    if (Rn.stepAt.indexOf(k) >= 0) { p.foot ^= 1; emit(sim, 'step', p.x, p.y, 0, p.foot, 0, 0, -1, sim.matName(p.x, p.y)); }
  }
}
