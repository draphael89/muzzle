// Round 4: bots that fight the Authority's animal ranks (the Bulwark, the Intern, the Bailiff), and the fight runner for them. Same human
// model as tools/bots/index.mjs (reaction delay 12 +- 4 ticks per new threat, aim error ~3 deg, presses at least 8 ticks apart, parry
// timing jitter 3 ticks). Kept apart from BOTS so the proof's seed salts and the determinism group's bot list do not move.
//
//   careful  reads every tell: steps out of a planted Bulwark's arc and strikes him in his rest; shoots an Intern at range so he
//            whistles far off, walks out of a whistling Intern's blast; dodges the Bailiff's hard shots and strikes the third back;
//            chases the Bailiff down with the blade.
//   masher   the round 1 masher: swings and fires at the nearest body, rolls at random. The scale for "threatened".
//
//   node tools/bots/roster.mjs [--n 40] [--seed 7000]    prints the table for each fight and each bot
import { createSim, NO_INPUT } from '../../src/game/index.js';
import { greybox, SOLID, TILE } from '../../src/world/room.js';
import { Rng } from '../../src/core/rng.js';
import { makeHuman } from './index.mjs';

const gauss = (r) => (r.next() + r.next() + r.next() + r.next() - 2) * 1.7320508;
const unit = (x, y) => { const l = Math.sqrt(x * x + y * y) || 1; return [x / l, y / l]; };
const dir8 = (x, y) => [Math.sign(Math.round(x * 2)), Math.sign(Math.round(y * 2))];
const chest = (sim) => ({ x: sim.player.x, y: sim.player.y - sim.C.bram.hurtLift });
const press = (sim, H, inp, verb) => { if (!H.canPress(sim.tick + 1)) return false; inp[verb] = true; H.press(sim.tick + 1); return true; };
function aimAt(sim, H, x, y) { const c = chest(sim), a = Math.atan2(y - c.y, x - c.x) + H.aimNoise(sim.tick); return { ax: c.x + Math.cos(a) * 80, ay: c.y + Math.sin(a) * 80 }; }
function approach(sim, s) { const c = chest(sim), rx = s.x - c.x, ry = s.y - c.y, vv = s.vx * s.vx + s.vy * s.vy; const t = vv > 0 ? Math.max(0, -(rx * s.vx + ry * s.vy) / vv) : 0; const dx = rx + s.vx * t, dy = ry + s.vy * t; return { t, d: Math.sqrt(dx * dx + dy * dy) }; }
function sidestep(sim, s) { const c = chest(sim), [ux, uy] = unit(s.vx, s.vy), rx = c.x - s.x, ry = c.y - s.y, side = rx * -uy + ry * ux >= 0 ? 1 : -1; return [-uy * side, ux * side]; }
/** steer to keep [lo, hi] from (x, y); circle inside the band; off the walls */
function keep(sim, x, y, lo, hi, side) {
  const p = sim.player, dx = x - p.x, dy = y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
  let mx = 0, my = 0; if (d > hi) { mx = ux; my = uy; } else if (d < lo) { mx = -ux; my = -uy; } else { mx = -uy * side * 0.7; my = ux * side * 0.7; }
  const R = sim.room; if (p.x < 40) mx += 1; if (p.x > R.w - 40) mx -= 1; if (p.y < 40) my += 1; if (p.y > R.h - 40) my -= 1;
  return dir8(mx, my);
}
/** away from (x, y), sliding off walls */
function flee(sim, x, y) { const p = sim.player, R = sim.room; let [mx, my] = unit(p.x - x, p.y - y); if (p.x < 36) mx += 1.2; if (p.x > R.w - 36) mx -= 1.2; if (p.y < 36) my += 1.2; if (p.y > R.h - 36) my -= 1.2; return dir8(mx, my); }
function fireEscape(sim) {
  const g = sim.grid, p = sim.player, c = g.cell, here = g.state[Math.floor(p.y / c) * g.cw + Math.floor(p.x / c)];
  if (here < 16 && p.fireT === 0) return null;
  let best = null, bd = 1e9;
  for (let dy = -48; dy <= 48; dy += 4) for (let dx = -48; dx <= 48; dx += 4) {
    const x = p.x + dx, y = p.y + dy, cx = Math.floor(x / c), cy = Math.floor(y / c); if (cx < 0 || cy < 0 || cx >= g.cw || cy >= g.ch) continue;
    const i = cy * g.cw + cx; if (g.state[i] >= 16 || g.state[i] === 4 || (g.mat[i] === 1 && g.state[i] === 0) || !sim.walkable(x, y)) continue;
    const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [dx, dy]; }
  }
  return best ? unit(best[0], best[1]) : null;
}
/** the round 2 parry press (time to arrival against the sweet band), with the hurt circle at the right height */
function parryPlan(sim, H, inp, s, st) {
  const S = sim.C.hedge_cleaver.swings[0], P = sim.C.hedge_cleaver.parry, p = sim.player;
  if (p.state !== 'free' && !(p.state === 'roll' && p.roll >= sim.C.bram.roll.cancelFrom - 1)) return false;
  const c = { x: p.x, y: p.y - sim.C.bram.chestLift }, rx = s.x - c.x, ry = s.y - c.y, d = Math.sqrt(rx * rx + ry * ry) || 1, close = -(rx * s.vx + ry * s.vy) / d;
  if (close <= 0.05) return false;
  const R = S.reach + P.reachPad, tEdge = (d - R) / close, tInner = (d - (R - P.sweet)) / close, open = S.wind - P.windTicks, shut = S.wind + S.active - 1;
  const best = ((tEdge - shut) + (tInner - open)) / 2;
  if (st.plan[s.id] === undefined) st.plan[s.id] = gauss(H.r) * H.jitter;
  if (best + st.plan[s.id] > 1) return false;
  const a = aimAt(sim, H, s.x, s.y); inp.ax = a.ax; inp.ay = a.ay;
  if (press(sim, H, inp, 'swing')) { st.tried[s.id] = 1; return true; }
  return false;
}
const alive = (e) => e.alive && e.state !== 'die';
function nearest(sim, pred) { const p = sim.player; let b = -1, bd = 1e18; for (let i = 0; i < sim.enemies.length; i++) { const e = sim.enemies[i]; if (!alive(e) || (pred && !pred(e))) continue; const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
const dist = (sim, e) => Math.hypot(e.x - sim.player.x, e.y - sim.player.y);

export const ROSTER_BOTS = {
  careful(sim, H, st) {
    const p = sim.player, inp = { ...NO_INPUT, ax: p.x + 50, ay: p.y - sim.C.bram.chestLift }; if (p.dead) return inp;
    const B = sim.C.bulwark, IN = sim.C.intern;
    // 1. shots it has noticed: strike the gold, step off or roll through the hard
    let soonest = null;
    for (let i = 0; i < sim.shots.length; i++) { const s = sim.shots[i]; if (!s.alive || s.friendly || !H.sees('s' + s.id, sim.tick)) continue; const a = approach(sim, s); if (a.t > 60 || a.d > 4 + s.r + 6) continue; if (!soonest || a.t < soonest.t) soonest = { s, t: a.t }; }
    if (soonest) {
      if (soonest.s.kind === 'gold' && parryPlan(sim, H, inp, soonest.s, st)) return inp;
      if (soonest.s.kind !== 'gold' || soonest.t <= 4) { [inp.mx, inp.my] = dir8(...sidestep(sim, soonest.s)); if (soonest.t <= 7 && p.state === 'free') press(sim, H, inp, 'roll'); return inp; }
    }
    // 2. tells it has noticed: a whistling Intern's blast, a planted Bulwark's arc
    for (const e of sim.enemies) {
      if (!alive(e)) continue; const d = dist(sim, e);
      if (e.kind === 'intern' && e.state === 'whistle' && H.sees('w' + e.id + ':' + e.gen, sim.tick) && d < IN.blast.r + 18) { [inp.mx, inp.my] = flee(sim, e.x, e.y); return inp; }
      if (e.kind === 'bulwark' && (e.state === 'plant' || e.state === 'slam' && e.t < B.slam.hitAt) && H.sees('p' + e.id + ':' + e.gen + ':' + st.plants, sim.tick) && d < B.r + B.slam.depth + 16) {
        const a = Math.atan2(p.y - e.y, p.x - e.x), o = Math.abs(((a - e.face + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (o < (B.slam.width / 2 + 25) * Math.PI / 180) { [inp.mx, inp.my] = flee(sim, e.x, e.y); return inp; }
      }
    }
    const esc = fireEscape(sim); if (esc) { [inp.mx, inp.my] = dir8(esc[0], esc[1]); return inp; }
    // 3. a target: an Intern running in (shoot him at range so he whistles far off); a Bulwark that is open; the Bailiff; else bait the Bulwark
    const free = p.state === 'free', ii = nearest(sim, (e) => e.kind === 'intern' && e.state !== 'whistle');
    if (ii >= 0) {
      const e = sim.enemies[ii], d = dist(sim, e), a = aimAt(sim, H, e.x, e.y - e.lift); inp.ax = a.ax; inp.ay = a.ay;
      if (d < 95) { [inp.mx, inp.my] = flee(sim, e.x, e.y); if (p.ammo >= 3 && d < 80 && free && p.fireCd === 0) press(sim, H, inp, 'fire'); else if (d < 34 && (free || p.state === 'swing')) press(sim, H, inp, 'swing'); return inp; }
    }
    const bi = nearest(sim, (e) => e.kind === 'bulwark'), open = bi >= 0 && ['rest', 'stun', 'hurt'].includes(sim.enemies[bi].state);
    const hi = nearest(sim, (e) => e.kind === 'bailiff');
    let t = open ? bi : hi >= 0 ? hi : bi; if (t < 0) t = nearest(sim);
    if (t < 0) return inp;
    const e = sim.enemies[t], d = dist(sim, e), a = aimAt(sim, H, e.x, e.y - e.lift); inp.ax = a.ax; inp.ay = a.ay;
    if (e.kind === 'bulwark' && !open) { [inp.mx, inp.my] = keep(sim, e.x, e.y, B.plantRange - 6, B.plantRange - 2, st.side); return inp; } // bait the plant
    if (p.ammo >= 3 && d < 70 && free && p.fireCd === 0 && (e.powder < 2 || p.ammo >= 11)) { press(sim, H, inp, 'fire'); return inp; }
    [inp.mx, inp.my] = keep(sim, e.x, e.y, 12, 20, st.side);
    if (d < 34 && (free || p.state === 'swing')) press(sim, H, inp, 'swing');
    return inp;
  },
  masher(sim, H, st) {
    const p = sim.player, inp = { ...NO_INPUT, ax: p.x + 50, ay: p.y - sim.C.bram.chestLift }, ei = nearest(sim); if (ei < 0 || p.dead) return inp;
    const e = sim.enemies[ei], a = aimAt(sim, H, e.x, e.y - e.lift); inp.ax = a.ax; inp.ay = a.ay;
    [inp.mx, inp.my] = keep(sim, e.x, e.y, 14, 24, st.side); const d = dist(sim, e);
    if (H.r.chance(1 / 90)) press(sim, H, inp, 'roll'); else if (d < 90 && p.ammo >= 3 && H.r.chance(0.3)) press(sim, H, inp, 'fire'); else press(sim, H, inp, 'swing');
    return inp;
  },
};

export const FIGHTS = { bulwark: ['bulwark'], intern: ['intern'], bailiff: ['bailiff'], mixed: ['bulwark', 'intern', 'intern', 'bailiff'] };
function spots(room, rng, n, x, y, far) {
  const out = [];
  for (let k = 0; out.length < n && k < 5000; k++) {
    const sx = rng.int(40, room.w - 40), sy = rng.int(40, room.h - 40), v = room.solid[Math.floor(sy / TILE) * room.tw + Math.floor(sx / TILE)];
    if (v === SOLID.WALL || v === SOLID.LOW || v === SOLID.WATER) continue;
    if ((sx - x) ** 2 + (sy - y) ** 2 < far * far) continue;
    if (out.some(([ox, oy]) => (ox - sx) ** 2 + (oy - sy) ** 2 < 40 * 40)) continue;
    out.push([sx, sy]);
  }
  return out;
}
/** how a fight ended, for the tables: a dead Bram is a death whatever the sim's outcome says (a mutual kill is not a clear) */
export function score(sim) { const dead = sim.player.dead; return { cleared: sim.over === 'clear' && !dead, dead }; }
/**
 * One fight in the grey-box yard. opts: { seed, fight: bulwark|intern|bailiff|mixed, bot = careful (a name, or a function (sim, H, st) -> input), ticks = 5400,
 * trace (hash every n), content, loadout, setup(sim) once after the spawns, tamper(sim) before each step, after(sim, events) after each, score(sim) -> { cleared, dead } }.
 * Returns time to kill, hits taken and where from, the Bailiff's third shots and what became of them, and the fairness counters.
 */
export function rosterFight(o) {
  const room = greybox(), sim = createSim({ seed: o.seed, room, content: o.content, props: { dummy: false, pitcher: false }, loadout: o.loadout });
  const kinds = FIGHTS[o.fight]; if (!kinds) throw new Error('no fight ' + o.fight);
  const r = new Rng(o.seed, 'roster'); const at = spots(room, r, kinds.length, room.spawn.x, room.spawn.y, 150); kinds.forEach((k, j) => sim.spawn(k, at[j][0], at[j][1]));
  if (o.setup) o.setup(sim);
  const botName = typeof o.bot === 'function' ? o.bot.name || 'custom' : o.bot || 'careful', bot = typeof o.bot === 'function' ? o.bot : ROSTER_BOTS[botName], H = makeHuman(o.seed, { name: 'roster-' + botName, jitter: o.jitter });
  const st = { side: new Rng(o.seed, 'side').chance(0.5) ? 1 : -1, plan: {}, tried: {}, plants: 0 };
  const max = o.ticks || 5400, trace = [], R = { hurtBy: {}, gold: 0, goldParried: 0, goldScuffed: 0, goldHit: 0, kills: {}, killTick: {}, tells: 0, tellsNear: 0 };
  const goldIds = new Set();
  while (sim.tick < max) {
    if (o.tamper) o.tamper(sim);
    const ev = sim.step(bot(sim, H, st)); if (o.after) o.after(sim, ev);
    let endKind = '';
    for (const e of ev) {
      if (e.type === 'enemy_warn' && sim.enemies[e.id].kind === 'bulwark') st.plants++;
      if (e.type === 'enemy_warn' || e.type === 'enemy_tell') { R.tells++; if (Math.hypot(e.x - sim.player.x, e.y - sim.player.y) < 70) R.tellsNear++; }
      if (e.type === 'enemy_fire' && e.d === 3) R.gold++;
      if (e.type === 'shot' && e.k === 'gold') goldIds.add(sim.shots[e.id].id);
      if (e.type === 'parry' && sim.shots[e.id].owner >= 0 && sim.enemies[sim.shots[e.id].owner].kind === 'bailiff') R.goldParried++;
      if (e.type === 'scuff' && goldIds.has(e.n)) R.goldScuffed++;
      if (e.type === 'shot_end' && e.n === 2) { endKind = e.k; if (e.k === 'gold') R.goldHit++; }
      if (e.type === 'enemy_die') { R.kills[e.k] = (R.kills[e.k] || 0) + 1; (R.killTick[e.k] = R.killTick[e.k] || []).push(sim.tick); }
      if (e.type === 'player_hurt') { const k = e.k === 'shot' ? endKind || 'shot' : e.k; R.hurtBy[k] = (R.hurtBy[k] || 0) + 1; }
    }
    if (o.trace && sim.tick % o.trace === 0) trace.push(sim.hash());
    if (sim.player.dead || sim.over && (sim.over === 'dead' || sim.tick - sim.clearTick > 40)) break;
  }
  const S = sim.stats, sc = (o.score || score)(sim);
  return {
    seed: o.seed, fight: o.fight, bot: botName, ticks: sim.tick, trace, cleared: sc.cleared, dead: sc.dead, timeout: !sim.over,
    ttk: sim.over === 'clear' ? sim.clearTick / 60 : NaN, hitsTaken: S.hitsTaken, hpLeft: sim.player.hp, hurtBy: R.hurtBy, kills: R.kills, killTick: R.killTick,
    gold: R.gold, goldParried: R.goldParried, goldScuffed: R.goldScuffed, goldHit: R.goldHit, tells: R.tells, tellsNear: R.tellsNear,
    unfair: sim.fair.unfair, trapped: sim.fair.trapped, hostilePeak: S.hostilePeak, offscreenDrop: S.offscreenDrop, shotCapDrop: S.shotCapDrop,
    shieldBlocks: S.shieldBlocks, slams: S.slams, slamHits: S.slamHits, tankBlasts: S.tankBlasts, oilDrips: S.oilDrips, vaults: S.vaults, pistolShots: S.pistolShots, dmgBy: S.dmgBy,
  };
}

// --- the table ---
if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) { // the table in Node; the page (tools/play.mjs loop) imports the bots only
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : +process.argv[i + 1]; };
  const N = arg('n', 40), BASE = arg('seed', 7000), mean = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1), f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '-');
  console.log(`roster fights: ${N} seeds each from ${BASE}, grey-box yard, Bram 6 pips, 90 s limit`);
  console.log('fight    bot      clear dead  t/o   ttk s (clear)  hits  hits/min  where hurt                         unfair trap peak  3rd shots: fired struck scuff hit');
  for (const fight of Object.keys(FIGHTS)) for (const bot of Object.keys(ROSTER_BOTS)) {
    const rs = []; for (let i = 0; i < N; i++) rs.push(rosterFight({ seed: BASE + i * 17 + fight.length, fight, bot }));
    const cl = rs.filter((x) => x.cleared), hurt = {}; for (const x of rs) for (const [k, v] of Object.entries(x.hurtBy)) hurt[k] = (hurt[k] || 0) + v;
    const mins = rs.reduce((s, x) => s + x.ticks, 0) / 3600, hits = rs.reduce((s, x) => s + x.hitsTaken, 0);
    const sumK = (k) => rs.reduce((s, x) => s + x[k], 0);
    console.log(`${fight.padEnd(9)}${bot.padEnd(9)}${String(cl.length).padStart(4)}  ${String(rs.filter((x) => x.dead).length).padStart(4)}  ${String(rs.filter((x) => x.timeout).length).padStart(4)}  ${f(mean(cl.map((x) => x.ttk))).padStart(6)} [${f(Math.min(...cl.map((x) => x.ttk)))}-${f(Math.max(...cl.map((x) => x.ttk)))}]`.padEnd(56) +
      `${f(hits / N, 2).padStart(5)}  ${f(hits / mins, 2).padStart(7)}   ${Object.entries(hurt).map(([k, v]) => `${k} ${f(v / N, 2)}`).join(', ').padEnd(34)} ${String(sumK('unfair')).padStart(4)} ${String(sumK('trapped')).padStart(4)} ${String(Math.max(...rs.map((x) => x.hostilePeak))).padStart(4)}   ${String(sumK('gold')).padStart(5)} ${String(sumK('goldParried')).padStart(6)} ${String(sumK('goldScuffed')).padStart(5)} ${String(sumK('goldHit')).padStart(3)}`);
  }
}
