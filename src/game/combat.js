// Queued hits and sparks, resolved at the end of the step in queue order; detonations, cloud blasts and the delayed chain;
// per-entity hit-stop, knockback after the stop, world freeze and slow motion; Bram's damage and the fairness counters.
import { dcos, dsin, datan2, dist2, outShare } from '../core/math.js';
import { emit } from './events.js';
import { lightDisc, cellOf, isBurning } from './grid.js';
import { MAT } from '../world/room.js';
import { clearPowder, react } from './enemies.js';

export const HIT = 0, SPARK = 1;
export function makeHit() { return { type: 0, e: -1, gen: 0, dmg: 0, feel: '', dir: 0, x: 0, y: 0, spark: false, hand: false, powder: 0, shot: 0, shells: 0, knock: -1, knockT: 0, src: '', depth: 0, stun: 0, wall: 0 }; }

/** queue damage to enemy index ei. Returns the record (set flags on it) or null when the queue is full (counted). */
export function queueHit(sim, ei, dmg, feel, dir, x, y, src) {
  if (sim.hitN >= sim.hits.length) { sim.stats.hitDrop++; return null; }
  const h = sim.hits[sim.hitN++], e = sim.enemies[ei];
  h.type = HIT; h.e = ei; h.gen = e.gen; h.dmg = dmg; h.feel = feel; h.dir = dir; h.x = x; h.y = y; h.src = src;
  h.spark = false; h.hand = false; h.powder = 0; h.shot = 0; h.shells = 0; h.knock = -1; h.knockT = 0; h.depth = 0; h.stun = 0; h.wall = 0;
  return h;
}
/** queue a spark at a place, optionally on a body (ei >= 0) */
export function queueSpark(sim, x, y, ei, src, depth) {
  if (sim.hitN >= sim.hits.length) { sim.stats.hitDrop++; return null; }
  const h = sim.hits[sim.hitN++];
  h.type = SPARK; h.e = ei; h.gen = ei >= 0 ? sim.enemies[ei].gen : 0; h.x = x; h.y = y; h.src = src; h.depth = depth || 1; h.dmg = 0; h.spark = true; h.hand = false;
  return h;
}

// --- hit-stop, knockback, flash ---
/** longest wins, stops never add, a new stop may begin at most every feel.stopGap ticks (force: a stop the gap may not swallow, feel.always) */
export function applyStop(sim, o, s, force) {
  if (s <= 0) return false;
  if (o.stop > 0) { if (s > o.stop) o.stop = s; return true; }
  if (!force && sim.tick - o.stopAt < sim.C.feel.stopGap) return false;
  o.stop = s; o.stopAt = sim.tick; return true;
}
/** is this kind of stop one the gap may not swallow (feel.always: block, kill, parry)? */
export function always(sim, k) { return sim.C.feel.always.indexOf(k) >= 0; }
export function setKnock(o, dir, px, ticks) {
  if (px <= 0 || ticks <= 0) return;
  if (o.kbT < o.kbN && o.kbPx * (o.kbN - o.kbT) / o.kbN > px) return; // keep the stronger push
  o.kbX = dcos(dir); o.kbY = dsin(dir); o.kbPx = px; o.kbN = ticks; o.kbT = 0;
}
/** px of knockback this tick (direction kbX, kbY), 0 when none */
export function knockStep(o) { if (o.kbT >= o.kbN) return 0; o.kbT++; return o.kbPx * outShare(o.kbT, o.kbN); }
export function trauma(sim, t) { const f = sim.fx; f.trauma = f.trauma + t > 1 ? 1 : f.trauma + t; }
export function freeze(sim, ticks, why) { if (ticks > sim.fx.freeze) sim.fx.freeze = ticks; emit(sim, 'freeze', sim.player.x, sim.player.y, 0, ticks, 0, 0, -1, why); }
export function slow(sim, ticks, num, den) { const s = sim.fx.slow; s.t = ticks; s.num = num; s.den = den; s.acc = 0; emit(sim, 'slow', sim.player.x, sim.player.y, 0, ticks, (num * 20) / den); }

// --- delayed sparks (the visible domino): a FIFO, every entry is due chainDelay ticks after it was pushed ---
export function makeChain(n) { return { due: new Int32Array(n), kind: new Uint8Array(n), idx: new Int16Array(n), gen: new Int32Array(n), depth: new Uint8Array(n), head: 0, len: 0, n }; }
function pushChain(sim, kind, idx, gen, depth) {
  const q = sim.chain; if (q.len >= q.n) { sim.stats.chainDrop++; return; }
  const j = (q.head + q.len) % q.n; q.due[j] = sim.tick + sim.C.powder.chainDelay; q.kind[j] = kind; q.idx[j] = idx; q.gen[j] = gen; q.depth[j] = depth; q.len++;
}
/** move every delayed spark that is due into the queue */
export function dueChain(sim) {
  const q = sim.chain;
  while (q.len > 0 && q.due[q.head] <= sim.tick) {
    const k = q.kind[q.head], i = q.idx[q.head], g = q.gen[q.head], d = q.depth[q.head]; q.head = (q.head + 1) % q.n; q.len--;
    if (k === 0) { const e = sim.enemies[i]; if (e.alive && e.gen === g && e.powder > 0) queueSpark(sim, e.x, e.y, i, 'chain', d); }
    else { const z = sim.zones[i]; if (z.alive && z.gen === g) { const h = queueSpark(sim, z.x, z.y, -1, 'chain', d); if (h) { h.shot = i + 1; } } }
  }
}

function blastOk(sim, x, y, depth) {
  if (sim.blastsThisTick >= sim.C.powder.maxBlastsPerTick) { sim.stats.blastDrop++; emit(sim, 'blast_drop', x, y, 0, 0, depth); return false; }
  sim.blastsThisTick++; sim.stats.blasts++; return true;
}
/** pass the chain on from a blast at (x, y) of radius R: powdered enemies and clouds it reached spark chainDelay ticks later */
function passOn(sim, x, y, R, depth, skipE, skipZ) {
  if (depth >= sim.C.powder.maxDepth) return;
  for (let i = 0; i < sim.enemies.length; i++) {
    const o = sim.enemies[i]; if (!o.alive || i === skipE || o.powder <= 0 || o.state === 'die') continue;
    const rr = R + o.r; if (dist2(o.x, o.y, x, y) <= rr * rr) pushChain(sim, 0, i, o.gen, depth + 1);
  }
  for (let i = 0; i < sim.zones.length; i++) {
    const z = sim.zones[i]; if (!z.alive || i === skipZ) continue;
    const rr = R + z.r; if (dist2(z.x, z.y, x, y) <= rr * rr) pushChain(sim, 1, i, z.gen, depth + 1);
  }
}
/** the shared core of every blast: hits on the bodies within R (but skipE), cells lit, the chain passed on. Returns bodies caught */
function splash(sim, x, y, R, dmg, src, push, pushT, depth, skipE, skipZ) {
  let n = 0;
  for (let i = 0; i < sim.enemies.length; i++) {
    const o = sim.enemies[i]; if (i === skipE || !o.alive || o.state === 'die') continue;
    const rr = R + o.r; if (dist2(o.x, o.y, x, y) > rr * rr) continue;
    const q = queueHit(sim, i, dmg, 'blast', datan2(o.y - y, o.x - x), o.x, o.y, src); if (q) { q.knock = push; q.knockT = pushT; q.depth = depth; } n++;
  }
  lightDisc(sim, x, y, R);
  passOn(sim, x, y, R, depth, skipE, skipZ);
  return n;
}
function detonate(sim, ei, depth) {
  const e = sim.enemies[ei], P = sim.C.powder.det, n = e.powder; if (n <= 0) return;
  if (!blastOk(sim, e.x, e.y, depth)) return;
  const R = P.r0 + P.rPerStack * n; e.powder = 0;
  emit(sim, 'detonate', e.x, e.y, 0, n, depth, R, ei); emit(sim, 'powder', e.x, e.y, 0, 0, -n, 0, ei);
  sim.stats.chainLen[depth] = (sim.stats.chainLen[depth] || 0) + 1; if (depth > sim.stats.chainMax) sim.stats.chainMax = depth;
  const h = queueHit(sim, ei, P.dmgPerStack * n, 'detonation', 0, e.x, e.y, 'detonate'); if (h) h.depth = depth;
  splash(sim, e.x, e.y, R, P.splashPerStack * n, 'blast', P.push, P.pushTicks, depth, ei, -1);
}
function cloudBlast(sim, zi, depth) {
  const z = sim.zones[zi], P = sim.C.powder.cloudBlast; if (!z.alive) return;
  if (!blastOk(sim, z.x, z.y, depth)) return;
  const R = z.r + P.pad; z.alive = false; sim.zoneN--;
  emit(sim, 'cloud_blast', z.x, z.y, 0, 0, depth, R, zi);
  sim.stats.chainLen[depth] = (sim.stats.chainLen[depth] || 0) + 1; if (depth > sim.stats.chainMax) sim.stats.chainMax = depth;
  splash(sim, z.x, z.y, R, P.dmg, 'cloud', P.push, P.pushTicks, depth, -1, zi);
}
/**
 * The Intern's tank goes up at his feet: a blast through the same core as powder (hits on every other body in reach, cells lit, the
 * delayed chain to powder and clouds it reached), Bram hurt unless he is rolling, powder on the Intern himself set off too, and the
 * Intern ends. warn = ticks his whistle was seen on screen (fairness).
 */
export function tankBlast(sim, ei, warn) {
  const e = sim.enemies[ei], K = sim.C[e.kind].blast, p = sim.player, B = sim.C.bram;
  if (e.powder > 0) detonate(sim, ei, 1);
  if (blastOk(sim, e.x, e.y, 1)) {
    const n = splash(sim, e.x, e.y, K.r, K.dmg, 'tank', K.push, K.pushTicks, 1, ei, -1);
    emit(sim, 'tank_blast', e.x, e.y, 0, n, 1, K.r, ei); sim.stats.tankBlasts++;
    const rr = K.r + B.hurtR; if (!p.dead && !p.rollImm && dist2(p.x, p.y, e.x, e.y) <= rr * rr) offerHurt(sim, K.bramDmg, datan2(p.y - e.y, p.x - e.x), 'blast', warn);
  }
  killEnemy(sim, ei, 0, false);
  applyStop(sim, e, thrown(sim, e, 'detonation', 0), always(sim, 'kill')); // his own tank: he is thrown out of it like any body out of its own blast
}
/** a spark: on a body with powder it detonates; at a place inside a cloud the cloud goes off */
function spark(sim, h) {
  const depth = h.depth || 1;
  emit(sim, 'spark', h.x, h.y, 0, 0, depth, 0, h.e, h.src);
  if (h.e >= 0) { const e = sim.enemies[h.e]; if (e.alive && e.gen === h.gen && e.powder > 0) detonate(sim, h.e, depth); }
  if (h.src === 'chain') { if (h.shot > 0) cloudBlast(sim, h.shot - 1, depth); return; } // a passed-on spark only lights what it was passed to
  for (let i = 0; i < sim.zones.length; i++) { const z = sim.zones[i]; if (z.alive && dist2(z.x, z.y, h.x, h.y) <= z.r * z.r) cloudBlast(sim, i, depth); }
}

function addShells(sim, thirds, why) {
  const p = sim.player, cap = sim.C.blunderbuss.shells * 3, b = p.ammo; p.ammo = b + thirds > cap ? cap : b + thirds; p.shells = p.ammo / 3;
  sim.stats.shellsMade += thirds; if (p.ammo > b) emit(sim, 'shell', p.x, p.y, 0, p.ammo, p.ammo - b, 0, -1, why); else sim.stats.shellsWasted += thirds;
}
export { addShells };

export function killEnemy(sim, ei, dir, hand) {
  const e = sim.enemies[ei], K = sim.C.feel.hits.kill;
  releaseToken(sim, e);
  e.state = 'die'; e.t = 0; e.hp = 0; e.vx = e.vy = 0; e.kbT = e.kbN = 0; // powder stays for this step: a killing spark still sets it off
  sim.alive--; sim.stats.kills++; sim.fight.heard = sim.tick; /* one of them going down is noticed by a crew at its work */
  emit(sim, 'enemy_die', e.x, e.y, dir, 0, 0, 0, ei, e.kind);
  emit(sim, 'enemy_state', e.x, e.y, 0, 0, 0, 0, ei, 'die');
  if (hand) { applyStop(sim, e, K.stop, always(sim, 'kill')); trauma(sim, K.trauma); e.flash = K.flash; setKnock(e, dir, K.knock, K.knockT); }
  sim.lastKill.x = e.x; sim.lastKill.y = e.y; // where the clear is said, if this was the last (decided at the end of the step: outcome())
  return hand ? K.stop : 0;
}
/**
 * A body killed by anything but Bram's own hand is thrown too (it used to drop where it stood, under the blast that killed it, and three
 * blind strips of a blast kill could not say who had died): out of the blast from its centre, or along the shot. The body at the centre
 * of its own detonation (feel 'detonation': powder, or the Intern's tank) goes away from Bram. It holds feel.hits.kill.farStop ticks first, white (or dark inside the blast: the draw's
 * business), then flies. Returns the stop.
 */
function thrown(sim, e, feel, dir) {
  const K = sim.C.feel.hits.kill, p = sim.player, blast = feel === 'blast' || feel === 'detonation';
  if (K.flash > e.flash) e.flash = K.flash;
  if (!e.fixed && feel !== 'burn') setKnock(e, feel === 'detonation' ? datan2(e.y - p.y, e.x - p.x) : dir, blast ? K.blastKnock : K.shotKnock, blast ? K.blastKnockT : K.shotKnockT); // fire has no direction: what burns to death falls where it stood
  return blast ? K.farStop : 0;
}
/**
 * The step's outcome, decided once all of its damage is in (the end of the world step). A dead Bram is a defeat whatever else fell in
 * the same tick; the room is cleared only when the last enemy of the fight is dead, none is still to arrive, and Bram stands.
 */
export function outcome(sim) {
  const p = sim.player;
  if (p.dead) { if (sim.over !== 'dead') { sim.over = 'dead'; sim.canLeave = false; } return; }
  if (sim.over || sim.alive > 0 || sim.fightN === 0 || sim.crewLeft > 0) return;
  const L = sim.C.feel.lastKill; sim.over = 'clear'; sim.clearTick = sim.tick; sim.canLeave = true;
  for (let i = 0; i < sim.enemies.length; i++) { const o = sim.enemies[i]; if (o.alive && o.state !== 'die' && o.powder > 0) clearPowder(sim, i); } // the room is cleared: powder left on a body (the dummy) goes
  emit(sim, 'clear', sim.lastKill.x, sim.lastKill.y); freeze(sim, L.freeze, 'last'); slow(sim, L.slowTicks, L.slowNum, L.slowDen);
}
export function releaseToken(sim, e) { e.volT = 0; if (e.token) { sim.tokens[e.token]--; e.token = ''; } }

/** resolve everything queued this step, in order; blasts append to the queue while it runs */
export function resolve(sim) {
  const F = sim.C.feel.hits; let bramStop = 0, bramKill = false;
  for (let i = 0; i < sim.hitN; i++) {
    const h = sim.hits[i];
    if (h.type === SPARK) { spark(sim, h); continue; }
    const e = sim.enemies[h.e]; if (!e.alive || e.gen !== h.gen || e.state === 'die') continue;
    const f = F[h.feel];
    let dmg = h.dmg;
    if (h.powder > 0) { // pellets: at most powderPerBlast stacks per blast per body
      if (e.powderShot !== h.shot) { e.powderShot = h.shot; e.powderShotN = 0; }
      const room = sim.C.blunderbuss.powderPerBlast - e.powderShotN, cap = sim.C.powder.maxStacks - e.powder, add = h.powder < room ? (h.powder < cap ? h.powder : cap) : room < cap ? room : cap;
      if (add > 0) { e.powder += add; e.powderShotN += add; sim.stats.powderAdded += add; emit(sim, 'powder', e.x, e.y, 0, e.powder, add, 0, h.e); }
    }
    if (dmg > 0) {
      e.hp -= dmg; sim.stats.dmg += dmg; sim.stats.dmgBy[h.src] = (sim.stats.dmgBy[h.src] || 0) + dmg;
      if (e.kind === 'dummy' && sim.dummy && sim.dummy.enemy === h.e) { dummyHit(sim, e, dmg); emit(sim, 'prop_hit', e.x, e.y, h.dir, dmg, 0, sim.dummy.win, h.e, 'dummy'); } // a spawned dummy that is not the yard prop has no window
      emit(sim, 'enemy_hurt', h.x, h.y, h.dir, dmg, e.hp, 0, h.e, h.feel);
      if (h.src === 'swing') emit(sim, 'swing_hit', h.x, h.y, h.dir, dmg, 0, 0, h.e, h.feel);
      else if (h.src === 'pellet') emit(sim, 'pellet_hit', h.x, h.y, h.dir, dmg, e.powder, 0, h.e);
      else if (h.src === 'slug') emit(sim, 'slug_hit', h.x, h.y, h.dir, dmg, 0, 0, h.e);
      else if (h.src === 'shove') emit(sim, 'shove_hit', h.x, h.y, h.dir, dmg, h.wall, 0, h.e);
    }
    if (h.shells) addShells(sim, h.shells, 'hit');
    if (h.stun > 0 && e.state !== 'die') stun(sim, h.e, h.stun);
    e.flash = f.flash > e.flash ? f.flash : e.flash; trauma(sim, f.trauma);
    let st = f.stop, killed = false;
    if (e.hp <= 0 && sim.C[e.kind].fuse) e.hp = 1; // the Intern: lethal damage only lights his fuse
    if (e.hp <= 0 && e.kind !== 'dummy') { const ks = killEnemy(sim, h.e, h.dir, h.hand); if (ks > st) st = ks; killed = ks > 0; if (!h.hand) { const ts = thrown(sim, e, h.feel, h.dir); if (ts > st) st = ts; killed = true; } }
    else if (!e.fixed && e.state !== 'vault') setKnock(e, h.dir, h.knock >= 0 ? h.knock : f.knock, h.knock >= 0 ? h.knockT : f.knockT);
    if (h.src === 'shove' && h.knock >= 0 && e.shoveWall === 2) e.shoveWall = 1; // round 4 fix: the shove's push is now running (before, shoveWall was cleared on the tick it was set, so the wall bonus never came)
    if (e.state !== 'die') react(sim, h.e, h, dmg); // the new kinds: hurt, the shove turning the Bulwark, the Intern knocked mid-whistle
    applyStop(sim, e, st, killed && always(sim, 'kill')); // a killing blow always gets its stop (P3)
    if (h.hand && st > bramStop) bramStop = st;
    if (h.hand && killed) bramKill = true;
    if (h.spark) { h.type = SPARK; h.depth = 1; spark(sim, h); }
  }
  sim.hitN = 0;
  if (sim.player.blockE >= 0) block(sim);
  if (bramStop > 0) applyStop(sim, sim.player, bramStop, bramKill && always(sim, 'kill'));
  if (sim.pend.on) { sim.pend.on = false; hurtPlayer(sim); }
}
/** a swing met a closed shield this step: Bram and the bearer hold feel.block.stop ticks (both from the next step, so they hold the same ticks;
 *  the gap rule may not swallow it), and Bram is pushed back block.push px over block.pushT along the line from the bearer to him, after the stop */
function block(sim) {
  const p = sim.player, K = sim.C.feel.block, b = sim.enemies[p.blockE];
  const force = always(sim, 'block');
  for (let i = 0; i < sim.enemies.length; i++) { const e = sim.enemies[i]; if (!e.blockPend) continue; e.blockPend = false; if (e.alive && e.state !== 'die') applyStop(sim, e, K.stop, force); }
  p.blockE = -1; if (p.dead) return;
  applyStop(sim, p, K.stop, force); setKnock(p, datan2(p.y - b.y, p.x - b.x), K.push, K.pushT);
}
export function stun(sim, ei, ticks) {
  const e = sim.enemies[ei], K = sim.C[e.kind]; if (!K || !K.stun || !K.clips.stun || e.state === 'whistle' && e.kind === 'intern' || e.state === 'vault') return; // a whistling Intern is committed; a vaulting Bailiff is in the air
  releaseToken(sim, e); e.state = 'stun'; e.t = 0; e.stunT = ticks; e.vx = e.vy = 0;
  emit(sim, 'enemy_stun', e.x, e.y, 0, ticks, 0, 0, ei); emit(sim, 'enemy_state', e.x, e.y, 0, 0, 0, 0, ei, 'stun');
}
function dummyHit(sim, e, dmg) { const d = sim.dummy; d.ring[sim.tick % d.ring.length] += dmg; d.win += dmg; d.total += dmg; }

// --- Bram ---
/** offer damage to Bram this step (the biggest offer wins); warn = ticks its warning was visible */
export function offerHurt(sim, n, dir, src, warn) {
  const q = sim.pend; if (!q.on || n > q.n) { q.on = true; q.n = n; q.dir = dir; q.src = src; q.warn = warn; }
}
function hurtPlayer(sim) {
  const p = sim.player, q = sim.pend, B = sim.C.bram, F = sim.C.feel.playerHit;
  if (p.dead || p.immune > 0) return;
  const n = sim.room.safe && q.n >= p.hp ? p.hp - 1 : q.n; // a safe room (the yard) never takes his last pip; the hit still plays out in full
  p.hp -= n; p.immune = B.hurt.immune + 1; p.flash = F.flash; p.stop = 0; // +1: immune on each of the next hurt.immune ticks
  sim.stats.hitsTaken++; sim.stats.pipsLost += n;
  if (q.warn < sim.C.sim.unfairWarn) sim.fair.unfair++;
  if (q.src === 'fire' && !escapeNear(sim)) sim.fair.trapped++;
  emit(sim, 'player_hurt', p.x, p.y, q.dir, n, p.hp, q.warn, -1, q.src);
  trauma(sim, F.trauma); freeze(sim, F.freeze, 'hurt');
  if (q.src !== 'fire' && F.knock > 0) setKnock(p, q.dir, F.knock, F.knockT);
  if (sim.fx.slow.t > 0) sim.fx.slow.t = 0;
  if (p.hp <= 0) { p.hp = 0; p.dead = true; p.state = 'dead'; p.t = 0; p.swing = null; emit(sim, 'player_die', p.x, p.y); } // the outcome waits for the end of the step
}
/** is there a cell within trappedR of Bram's feet that is open ground and not burning? */
function escapeNear(sim) {
  const p = sim.player, g = sim.grid, R = sim.C.fire.trappedR, c = g.cell;
  for (let dy = -R; dy <= R; dy += c) for (let dx = -R; dx <= R; dx += c) {
    if (dx * dx + dy * dy > R * R) continue;
    const i = cellOf(g, p.x + dx, p.y + dy); if (i < 0 || isBurning(g, i) || g.mat[i] === MAT.VOID) continue;
    if (sim.walkable(p.x + dx, p.y + dy)) return true;
  }
  return false;
}
