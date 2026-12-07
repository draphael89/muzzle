// Shots (pellets, motes, slugs, hostile hard and gold orbs) and smoke clouds. Shot and cloud coordinates are where they fly and
// hang, at chest height: the ground under a shot is (x, y + lift). Hostile shots are only created inside the view.
import { DEG, dcos, dsin, datan2, angDiff, dist2 } from '../core/math.js';
import { emit } from './events.js';
import { tileAtPx, blocksShot } from './grid.js';
import { queueHit, queueSpark, offerHurt, applyStop, always } from './combat.js';
import { shieldBlocks } from './enemies.js';

export function makeShot() { return { alive: false, kind: '', x: 0, y: 0, vx: 0, vy: 0, r: 0, friendly: false, owner: -1, ownerGen: 0, life: 0, stop: 0, stopAt: -99, seen: 0, warn: 0, id: 0, blast: 0, target: -1, targetGen: 0, pierced: -1, hits: 0, speed: 0 }; }
export function makeZone() { return { alive: false, x: 0, y: 0, r: 0, r0: 0, r1: 0, grow: 0, t: 0, life: 0, gen: 0, src: '' }; }

/** view rect centred on Bram and clamped to the room: is (x, y) inside it (less pad)? */
export function onScreen(sim, x, y) {
  const V = sim.C.sim.view, p = sim.player, R = sim.room, hw = V.w / 2, hh = V.h / 2;
  const cx = R.w <= V.w ? R.w / 2 : p.x < hw ? hw : p.x > R.w - hw ? R.w - hw : p.x;
  const cy = R.h <= V.h ? R.h / 2 : p.y < hh ? hh : p.y > R.h - hh ? R.h - hh : p.y;
  const dx = x - cx, dy = y - cy;
  return (dx < 0 ? -dx : dx) <= hw - V.pad && (dy < 0 ? -dy : dy) <= hh - V.pad;
}
export function spawnShot(sim, kind, x, y, a, speed, r, friendly, owner) {
  if (!friendly) { if (sim.hostileN >= sim.C.sim.hostileCap) { sim.stats.shotCapDrop++; return null; } if (!onScreen(sim, x, y)) { sim.stats.offscreenDrop++; return null; } }
  for (let i = 0; i < sim.shots.length; i++) {
    const s = sim.shots[i]; if (s.alive) continue;
    s.alive = true; s.kind = kind; s.x = x; s.y = y; s.vx = dcos(a) * speed; s.vy = dsin(a) * speed; s.speed = speed; s.r = r; s.friendly = friendly;
    s.owner = owner; s.ownerGen = owner >= 0 ? sim.enemies[owner].gen : 0; s.life = 600; s.stop = 0; s.stopAt = -99; s.seen = 0; s.warn = 0; s.id = ++sim.shotSerial;
    s.blast = 0; s.target = -1; s.targetGen = 0; s.pierced = -1; s.hits = 0;
    if (!friendly) { sim.hostileN++; if (sim.hostileN > sim.stats.hostilePeak) sim.stats.hostilePeak = sim.hostileN; emit(sim, 'shot', x, y, a, 0, 0, r, i, kind); }
    return s;
  }
  sim.stats.shotPoolDrop++; return null;
}
function endShot(sim, i, why) {
  const s = sim.shots[i]; if (!s.alive) return; s.alive = false; if (!s.friendly) sim.hostileN--;
  emit(sim, 'shot_end', s.x, s.y, 0, why, 0, 0, i, s.kind);
}
/** a scuffed block: the hostile shot simply ends (shot_end reason 5) */
export function scuffShot(sim, si) { endShot(sim, si, 5); }
/** turn a hostile gold shot into Bram's slug; returns the enemy index it seeks, or -1 */
export function parryShot(sim, si, aim) {
  const s = sim.shots[si], P = sim.C.hedge_cleaver.parry; let t = -1;
  if (s.owner >= 0) { const o = sim.enemies[s.owner]; if (o.alive && o.gen === s.ownerGen && o.state !== 'die') t = s.owner; }
  if (t < 0) { let bd = 1e18; for (let i = 0; i < sim.enemies.length; i++) { const e = sim.enemies[i]; if (!e.alive || e.state === 'die') continue; let o = angDiff(aim, datan2(e.y - e.lift - s.y, e.x - s.x)); if (o < 0) o = -o; if (o > P.cone * DEG) continue; const d = dist2(e.x, e.y - e.lift, s.x, s.y); if (d < bd) { bd = d; t = i; } } }
  const sp = s.speed * P.speedMul > P.minSpeed ? s.speed * P.speedMul : P.minSpeed, a = t >= 0 ? datan2(sim.enemies[t].y - sim.enemies[t].lift - s.y, sim.enemies[t].x - s.x) : aim;
  sim.hostileN--; s.friendly = true; s.kind = 'slug'; s.speed = sp; s.vx = dcos(a) * sp; s.vy = dsin(a) * sp; s.r = P.r; s.life = P.life;
  s.target = t; s.targetGen = t >= 0 ? sim.enemies[t].gen : 0; s.pierced = -1; s.hits = 0; s.stop = 0; applyStop(sim, s, P.stop, always(sim, 'parry'));
  return t;
}

export function stepShots(sim) {
  const lift = sim.C.bram.chestLift, p = sim.player, B = sim.C.bram, R = sim.room;
  for (let i = 0; i < sim.shots.length; i++) {
    const s = sim.shots[i]; if (!s.alive) continue;
    if (s.stop > 0) { s.stop--; continue; }
    if (s.kind === 'slug' && s.target >= 0) { // home on the target by at most turn degrees a tick
      const e = sim.enemies[s.target];
      if (e.alive && e.gen === s.targetGen && e.state !== 'die') {
        const want = datan2(e.y - e.lift - s.y, e.x - s.x), cur = datan2(s.vy, s.vx), T = sim.C.hedge_cleaver.parry.turn * DEG; let d = angDiff(cur, want);
        if (d > T) d = T; else if (d < -T) d = -T; const a = cur + d; s.vx = dcos(a) * s.speed; s.vy = dsin(a) * s.speed;
      } else s.target = -1;
    }
    s.x += s.vx; s.y += s.vy; s.life--;
    if (!s.friendly && onScreen(sim, s.x, s.y)) s.seen++;
    if (s.x < -8 || s.y < -8 || s.x > R.w + 8 || s.y > R.h + 8) { endShot(sim, i, 3); continue; }
    if (blocksShot(tileAtPx(R, s.x, s.y + lift))) {
      if (s.kind === 'slug' || s.kind === 'mote') queueSpark(sim, s.x, s.y, -1, s.kind, 1);
      endShot(sim, i, 1); continue;
    }
    if (s.friendly) { if (friendlyHits(sim, i, s)) continue; }
    else if (!p.dead) { // hostile: Bram's hurt circle
      const hy = p.y - B.hurtLift, rr = B.hurtR + s.r;
      if (dist2(s.x, s.y, p.x, hy) <= rr * rr && !p.shotImmune) {
        offerHurt(sim, B.hurt.ordinary, datan2(s.vy, s.vx), 'shot', s.seen + s.warn); endShot(sim, i, 2); continue;
      }
    }
    if (s.life <= 0) { if (s.kind === 'mote') queueSpark(sim, s.x, s.y, -1, 'mote', 1); endShot(sim, i, 0); }
  }
}
function friendlyHits(sim, i, s) {
  const W = sim.C.blunderbuss, P = sim.C.hedge_cleaver.parry;
  for (let j = 0; j < sim.enemies.length; j++) {
    const e = sim.enemies[j]; if (!e.alive || e.state === 'die' || j === s.pierced) continue;
    const rr = e.r + s.r, ey = e.y - e.lift; if (dist2(s.x, s.y, e.x, ey) > rr * rr) continue;
    const dir = datan2(s.vy, s.vx);
    if (shieldBlocks(sim, j, dir, s.x, s.y, s.kind)) { endShot(sim, i, 6); return true; } // the Bulwark's front: it ricochets and does nothing
    if (s.kind === 'pellet') { const h = queueHit(sim, j, W.dmg, 'pellet', dir, s.x, s.y, 'pellet'); if (h) { h.powder = 1; h.shot = s.blast; } sim.stats.pelletHits++; endShot(sim, i, 2); return true; }
    if (s.kind === 'mote') { queueSpark(sim, e.x, ey, j, 'mote', 1); endShot(sim, i, 2); return true; }
    if (s.kind === 'slug') {
      const h = queueHit(sim, j, P.dmg, 'slug', dir, s.x, s.y, 'slug');
      if (h) { h.spark = true; if (j === s.owner && e.gen === s.ownerGen) h.stun = sim.C[e.kind].stun || 0; }
      sim.stats.slugHits++; s.hits++; s.pierced = j;
      if (s.hits > P.pierce) { endShot(sim, i, 2); return true; }
      if (s.target === j) s.target = -1;
    }
  }
  return false;
}

export function spawnCloud(sim, x, y, r0, r1, grow, life, src) {
  if (sim.zoneN >= sim.C.powder.maxClouds) { sim.stats.cloudDrop++; return null; }
  for (let i = 0; i < sim.zones.length; i++) {
    const z = sim.zones[i]; if (z.alive) continue;
    z.alive = true; z.x = x; z.y = y; z.r = r0; z.r0 = r0; z.r1 = r1; z.grow = grow; z.t = 0; z.life = life; z.gen++; z.src = src; sim.zoneN++;
    emit(sim, 'cloud', x, y, 0, life, 0, r0, i, src); return z;
  }
  sim.stats.cloudDrop++; return null;
}
export function stepZones(sim) {
  for (let i = 0; i < sim.zones.length; i++) {
    const z = sim.zones[i]; if (!z.alive) continue;
    z.t++; z.life--; z.r = z.grow > 0 && z.t < z.grow ? z.r0 + (z.r1 - z.r0) * (z.t / z.grow) : z.r1;
    if (z.life <= 0) { z.alive = false; sim.zoneN--; emit(sim, 'cloud_end', z.x, z.y, 0, 0, 0, 0, i); }
  }
}
