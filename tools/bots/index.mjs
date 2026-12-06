// Bots that play the grey-box fight through the real input only, with a seeded human model, and the fight runner the proof and the
// determinism test share. A bot reads the sim's plain state (as a player reads the screen) but only reacts to a threat once its
// reaction delay has passed, aims with an error, and cannot press any button faster than 8 times a second.
//
//   human model: delay 12 +- 4 ticks per new threat (uniform), aim error ~3 deg (sd), presses at least 8 ticks apart,
//                jitter (named, default 0): extra timing error on a parry press, sd in ticks.
import { createSim, NO_INPUT } from '../../src/game/index.js';
import { greybox, SOLID, TILE } from '../../src/world/room.js';
import { Rng } from '../../src/core/rng.js';

const DEG = Math.PI / 180;
const gauss = (r) => (r.next() + r.next() + r.next() + r.next() - 2) * 1.7320508; // sd 1

export function makeHuman(seed, o = {}) {
  const r = new Rng(seed, 'human', o.name || '');
  return {
    r, delay: o.delay ?? 12, spread: o.spread ?? 4, aimErr: o.aimErr ?? 3, gap: o.gap ?? 8, jitter: o.jitter ?? 0,
    known: new Map(), lastPress: -99, aimOff: 0, aimT: 0,
    /** tick at which a threat first seen now will be noticed */
    notice(id, tick) { let k = this.known.get(id); if (k === undefined) { k = tick + this.delay + this.r.int(-this.spread, this.spread); this.known.set(id, k); } return k; },
    sees(id, tick) { return tick >= this.notice(id, tick); },
    canPress(tick) { return tick - this.lastPress >= this.gap; },
    press(tick) { this.lastPress = tick; },
    aimNoise(tick) { if (tick - this.aimT >= 20) { this.aimT = tick; this.aimOff = gauss(this.r) * this.aimErr * DEG; } return this.aimOff; },
  };
}

// --- shared perception and motor helpers ---
const P_LIFT = 10;
function chest(sim) { return { x: sim.player.x, y: sim.player.y - P_LIFT }; }
function nearestFoe(sim) { let b = -1, bd = 1e18; const p = sim.player; for (let i = 0; i < sim.enemies.length; i++) { const e = sim.enemies[i]; if (!e.alive || e.state === 'die') continue; const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
/** closest approach of shot s to Bram's hurt centre: { t, d } */
function approach(sim, s) { const c = chest(sim), rx = s.x - c.x, ry = s.y - c.y, vv = s.vx * s.vx + s.vy * s.vy; const t = vv > 0 ? Math.max(0, -(rx * s.vx + ry * s.vy) / vv) : 0; const dx = rx + s.vx * t, dy = ry + s.vy * t; return { t, d: Math.sqrt(dx * dx + dy * dy), now: Math.sqrt(rx * rx + ry * ry) }; }
/** known hostile shots that will pass within `margin` of the hurt circle, soonest first */
function threats(sim, H, margin, horizon) {
  const out = [];
  for (let i = 0; i < sim.shots.length; i++) {
    const s = sim.shots[i]; if (!s.alive || s.friendly) continue;
    if (!H.sees('s' + s.id, sim.tick)) continue;
    const a = approach(sim, s); if (a.t > horizon || a.d > 4 + s.r + margin) continue;
    out.push({ i, s, t: a.t, d: a.d, now: a.now });
  }
  out.sort((a, b) => a.t - b.t); return out;
}
function aimAt(sim, H, x, y) { const c = chest(sim), a = Math.atan2(y - c.y, x - c.x) + H.aimNoise(sim.tick); return { ax: c.x + Math.cos(a) * 80, ay: c.y + Math.sin(a) * 80 }; }
function unit(x, y) { const l = Math.sqrt(x * x + y * y) || 1; return [x / l, y / l]; }
/** a step that leaves the line of shot s */
function sidestep(sim, s) { const c = chest(sim), [ux, uy] = unit(s.vx, s.vy), rx = c.x - s.x, ry = c.y - s.y, side = rx * -uy + ry * ux >= 0 ? 1 : -1; return [-uy * side, ux * side]; }
/** if the floor under Bram burns (or soon will), the way to the nearest cell that does not */
function fireEscape(sim) {
  const g = sim.grid, p = sim.player, c = g.cell, here = g.state[Math.floor(p.y / c) * g.cw + Math.floor(p.x / c)];
  if (here < 16 && sim.player.fireT === 0) return null;
  let best = null, bd = 1e9;
  for (let dy = -48; dy <= 48; dy += 4) for (let dx = -48; dx <= 48; dx += 4) {
    const x = p.x + dx, y = p.y + dy, cx = Math.floor(x / c), cy = Math.floor(y / c); if (cx < 0 || cy < 0 || cx >= g.cw || cy >= g.ch) continue;
    const i = cy * g.cw + cx; if (g.state[i] >= 16 || (g.mat[i] === 1 && g.state[i] === 0) || !sim.walkable(x, y)) continue;
    const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [dx, dy]; }
  }
  return best ? unit(best[0], best[1]) : null;
}
const press = (sim, H, inp, verb) => { if (!H.canPress(sim.tick + 1)) return false; inp[verb] = true; H.press(sim.tick + 1); return true; };
/** steer to keep distance band [lo, hi] from (x, y) */
function keep(sim, x, y, lo, hi, side) {
  const p = sim.player, dx = x - p.x, dy = y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
  let mx = 0, my = 0; if (d > hi) { mx = ux; my = uy; } else if (d < lo) { mx = -ux; my = -uy; } else { mx = -uy * side * 0.7; my = ux * side * 0.7; }
  // stay off the walls: push toward the room centre when near an edge
  const R = sim.room; if (p.x < 40) mx += 1; if (p.x > R.w - 40) mx -= 1; if (p.y < 40) my += 1; if (p.y > R.h - 40) my -= 1;
  return [Math.sign(Math.round(mx * 2)), Math.sign(Math.round(my * 2))];
}

/** the parry press: when the gold orb will sit near the middle of the window. returns true if it pressed */
function parryPlan(sim, H, inp, t, st) {
  const S = sim.C.hedge_cleaver.swings[0], P = sim.C.hedge_cleaver.parry, p = sim.player;
  if (p.state !== 'free' && !(p.state === 'roll' && p.roll >= sim.C.bram.roll.cancelFrom - 1)) return false;
  // window: swing ticks (wind - windTicks + 1) .. (wind + active). Aim the middle of it at the orb being ~ reach/2 + 8 away.
  const mid = (S.wind - P.windTicks + 1 + S.wind + S.active) / 2, speed = Math.sqrt(t.s.vx ** 2 + t.s.vy ** 2), want = 22;
  const ticksTo = (t.now - want) / speed;
  if (st.plan[t.s.id] === undefined) st.plan[t.s.id] = Math.round(gauss(H.r) * H.jitter);
  if (ticksTo > mid + st.plan[t.s.id]) return false;
  const a = aimAt(sim, H, t.s.x, t.s.y); inp.ax = a.ax; inp.ay = a.ay;
  if (press(sim, H, inp, 'swing')) { if (!st.tried[t.s.id]) { st.tried[t.s.id] = sim.tick; st.attempts++; } return true; }
  return false;
}
function rollFrom(sim, H, inp, t) { const [mx, my] = sidestep(sim, t.s); inp.mx = Math.sign(Math.round(mx * 2)); inp.my = Math.sign(Math.round(my * 2)); return press(sim, H, inp, 'roll'); }

// --- the five bots: (sim, H, st) -> input ---
function base(sim) { return { ...NO_INPUT, ax: sim.player.x + 50, ay: sim.player.y - P_LIFT }; }
export const BOTS = {
  /** mashes swing and fire at the nearest enemy, rolls at random */
  masher(sim, H, st) {
    const inp = base(sim), ei = nearestFoe(sim); if (ei < 0) return inp; const e = sim.enemies[ei], p = sim.player;
    const a = aimAt(sim, H, e.x, e.y - e.lift); inp.ax = a.ax; inp.ay = a.ay;
    [inp.mx, inp.my] = keep(sim, e.x, e.y, 14, 24, st.side);
    const d = Math.sqrt((e.x - p.x) ** 2 + (e.y - p.y) ** 2);
    if (H.r.chance(1 / 90)) press(sim, H, inp, 'roll');
    else if (d < 90 && p.ammo >= 3 && H.r.chance(0.3)) press(sim, H, inp, 'fire');
    else press(sim, H, inp, 'swing');
    return inp;
  },
  /** fires to prime, closes, sparks; parries gold when it can; rolls through magenta */
  circuit(sim, H, st) { return fighter(sim, H, st, { fire: true, melee: true, parry: true, careful: false }); },
  /** keeps range, parries every gold orb it can, never trades */
  reader(sim, H, st) { return fighter(sim, H, st, { fire: true, melee: true, parry: true, careful: true }); },
  melee_only(sim, H, st) { return fighter(sim, H, st, { fire: false, melee: true, parry: true, careful: false }); },
  ranged_only(sim, H, st) { return fighter(sim, H, st, { fire: true, melee: false, parry: false, careful: false }); },
};
function fighter(sim, H, st, o) {
  const inp = base(sim), p = sim.player, ei = nearestFoe(sim); if (p.dead) return inp;
  const e = ei >= 0 ? sim.enemies[ei] : null;
  if (e) { const a = aimAt(sim, H, e.x, e.y - e.lift); inp.ax = a.ax; inp.ay = a.ay; }
  // 1. threats it has noticed
  const T = threats(sim, H, o.careful ? 6 : 3, 60);
  for (const t of T) {
    if (t.s.kind === 'gold' && o.parry) { if (parryPlan(sim, H, inp, t, st)) return inp; if (t.t > 4) continue; }
    // a shot it will not strike: step off its line early, roll if late
    const [mx, my] = sidestep(sim, t.s); inp.mx = Math.sign(Math.round(mx * 2)); inp.my = Math.sign(Math.round(my * 2));
    if (t.t <= (o.careful ? 7 : 5) && p.state === 'free') rollFrom(sim, H, inp, t);
    return inp;
  }
  const esc = fireEscape(sim); if (esc) { inp.mx = Math.sign(Math.round(esc[0] * 2)); inp.my = Math.sign(Math.round(esc[1] * 2)); return inp; }
  if (!e) return inp;
  const ex = e.x, ey = e.y - e.lift, d = Math.sqrt((e.x - p.x) ** 2 + (e.y - p.y) ** 2);
  // 2. attack
  const soon = threats(sim, H, 8, 30).some((t) => t.s.kind !== 'gold' || !o.parry);
  const safe = !o.careful || (!soon && !sim.enemies.some((q) => q.alive && q.kind === 'surveyor' && (q.state === 'aim' && q.t > 10 || q.state === 'fire')));
  const busy = p.state !== 'free';
  const spend = o.melee ? (e.powder < 2 || p.ammo >= sim.C.blunderbuss.shells * 3 - 1) : true; // the circuit spends shells as it makes them
  if (o.fire && spend && p.ammo >= 3 && d < 80 && safe) { // prime: point blank is fine, every pellet lands
    [inp.mx, inp.my] = o.melee ? keep(sim, e.x, e.y, 12, 22, st.side) : keep(sim, e.x, e.y, 30, 60, st.side);
    if (!busy && p.fireCd === 0) { press(sim, H, inp, 'fire'); return inp; }
    if (!o.melee || (busy && p.fireCd <= 8)) return inp; // let the string end, then fire
  }
  if (o.melee && (safe || !o.careful)) {
    [inp.mx, inp.my] = keep(sim, e.x, e.y, 12, 22, st.side);
    if (d < 34 && (p.state === 'free' || p.state === 'swing')) press(sim, H, inp, 'swing');
    return inp;
  }
  if (o.fire && !o.melee) { [inp.mx, inp.my] = keep(sim, e.x, e.y, 40, 70, st.side); return inp; } // ranged: out of shells, it can only wait
  [inp.mx, inp.my] = keep(sim, e.x, e.y, 80, 110, st.side); return inp; // careful: hold range until it is safe
}

// --- the fight runner ---
/** open spots at least `far` px from (x, y) */
function spotsFor(room, rng, n, x, y, far) {
  const out = [];
  for (let k = 0; out.length < n && k < 5000; k++) {
    const sx = rng.int(40, room.w - 40), sy = rng.int(40, room.h - 40), tx = Math.floor(sx / TILE), ty = Math.floor(sy / TILE), v = room.solid[ty * room.tw + tx];
    if (v === SOLID.WALL || v === SOLID.LOW || v === SOLID.WATER) continue;
    if ((sx - x) ** 2 + (sy - y) ** 2 < far * far) continue;
    if (out.some(([ox, oy]) => (ox - sx) ** 2 + (oy - sy) ** 2 < 40 * 40)) continue;
    out.push([sx, sy]);
  }
  return out;
}
/**
 * Play one fight. opts: { seed, bot, foes (number of Surveyors, 0 = the dummy), ticks, trace (hash every n ticks), content, delay,
 * spread, jitter, aimErr, consume(events, sim), tamper(sim), strip(sim) per tick }. Returns the stats the proof reads.
 */
export function playFight(o) {
  const room = greybox(), dummy = !o.foes;
  const sim = createSim({ seed: o.seed, room, content: o.content, props: { dummy: dummy && !o.pitch, pitcher: !!o.pitch } });
  if (!dummy) { const r = new Rng(o.seed, 'fight'); for (const [x, y] of spotsFor(room, r, o.foes, room.spawn.x, room.spawn.y, 150)) sim.spawn('surveyor', x, y); }
  const H = makeHuman(o.seed, { name: o.bot, delay: o.delay, spread: o.spread, jitter: o.jitter, aimErr: o.aimErr });
  const st = { side: new Rng(o.seed, 'side').chance(0.5) ? 1 : -1, plan: {}, tried: {}, attempts: 0 };
  const bot = BOTS[o.bot]; if (!bot) throw new Error('no bot ' + o.bot);
  const max = o.ticks || 5400, trace = [], cap = sim.C.blunderbuss.shells * 3;
  const R = { hurtBy: {}, hurtState: {}, ticks: 0, shellAt0: 0, shellAtMax: 0, shellHist: new Array(cap + 1).fill(0), longest0: 0, run0: 0, over4s: 0, parryOk: 0, killTick: [], parriedIds: new Set() };
  while (sim.tick < max) {
    if (o.tamper) o.tamper(sim);
    const inp = bot(sim, H, st); let ev;
    if (o.time) { const t = process.hrtime.bigint(); ev = sim.step(inp); o.time.push(Number(process.hrtime.bigint() - t)); } else ev = sim.step(inp);
    if (o.consume) o.consume(ev, sim);
    if (o.strip) o.strip(sim, ev);
    let endKind = '';
    for (const e of ev) { if (e.type === 'parry') R.parriedIds.add(sim.shots[e.id].id); if (e.type === 'enemy_die') R.killTick.push(sim.tick); if (e.type === 'shot_end' && e.n === 2 && (e.k === 'hard' || e.k === 'gold')) endKind = e.k; if (e.type === 'player_hurt') { const k = e.k === 'fire' ? 'fire' : endKind || 'shot'; R.hurtBy[k] = (R.hurtBy[k] || 0) + 1; R.hurtState[st.lastState] = (R.hurtState[st.lastState] || 0) + 1; } }
    st.lastState = sim.player.state;
    const a = sim.player.ammo; R.shellHist[a]++;
    if (a < 3) { R.run0++; if (R.run0 > R.longest0) R.longest0 = R.run0; if (R.run0 === 240) R.over4s++; } else R.run0 = 0;
    if (a < 3) R.shellAt0++; if (a === cap) R.shellAtMax++;
    if (o.trace && sim.tick % o.trace === 0) trace.push(sim.hash());
    if (sim.over && (sim.over === 'dead' || sim.tick - sim.clearTick > 40)) break;
  }
  // parry attempts: success = the orb it meant to strike was struck back
  let ok = 0; const attempts = Object.keys(st.tried).length; for (const id of Object.keys(st.tried)) if (R.parriedIds.has(+id)) ok++;
  const S = sim.stats, secs = sim.tick / 60;
  return {
    seed: o.seed, bot: o.bot, foes: o.foes, trace, hash: sim.hash(), ticks: sim.tick, secs,
    cleared: sim.over === 'clear', dead: sim.over === 'dead', timeout: !sim.over,
    hurtBy: R.hurtBy, hurtState: R.hurtState, hitsTaken: S.hitsTaken, hitsPerMin: S.hitsTaken / (secs / 60), killTicks: R.killTick, firstKill: R.killTick[0] || 0,
    dummyDps: sim.dummy ? sim.dummy.total / secs : 0, dmgBy: S.dmgBy,
    parryAttempts: attempts, parryOk: ok, parries: S.parries,
    shellAt0: R.shellAt0 / sim.tick, shellAtMax: R.shellAtMax / sim.tick, shellHist: R.shellHist, longest0: R.longest0, over4s: R.over4s,
    chainLen: S.chainLen, chainMax: S.chainMax, blasts: S.blasts, maxBlastsTick: S.maxBlastsTick, overBlastTicks: S.overBlastTicks, blastDrop: S.blastDrop,
    fireCapTicks: S.fireCapTicks, unfair: sim.fair.unfair, trapped: sim.fair.trapped, swingHits: S.swingHits, pelletHits: S.pelletHits, shots: S.shots, volleys: S.volleys,
    sim,
  };
}
