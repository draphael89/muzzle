// Round 5 (ranks): the effects of the Authority's three animal ranks: the Bulwark's plant and slam and his shield, the Intern's whistle,
// oil and tank, the Bailiff's whistle, pistols and vault. DOM-free, deterministic: randomness only from the host Fx's seeded rand(), in
// event() alone; drawing is a pure function of the pools, the sim and hashes. Fixed pools; nothing allocates after construction.
//
//   const rk = new Ranks(fx)          fx: the host (its rand, kick, spark, blast and cand are used)
//   rk.event(e, sim)                  enemy_warn, slam, shield, oil, tank_blast, vault, shot_end n 6
//   rk.fire(e, sim) -> bool           enemy_fire: true when it was a Bailiff's pistol (drawn here)
//   rk.step(sim)                      one world tick: move and age the pools
//   rk.drawGround(G, sim)             after the scorch: cracks, oil blots, the tank's drops and shards and the clods lying
//   rk.drawWarn(G, sim)               after the zone and the shot shadows: the plant's sector, the slam's flash, the slam's dust
//   rk.drawFx(F, sim)                 above the actors, before the tells and hostile shots: flying pieces, steam, whistles, glint, pistols, spangs
//   rk.lights(sim)                    light candidates through fx.cand
import { Pool } from './pool.js';
import { TAU, PI, dcos, dsin } from '../core/math.js';
import { put, smokeCel } from './smoke.js';
import { strokeArc, bed } from './paint.js';
import { PUFF_S, DUST, KICK } from './cels.js';
import { TONGUE } from './tongues.js';
import { STEAM, WHISTLE, GLINT, PISTOL, PISTOL2, SPANG, DUST_L, CLOD, CRACK, BLOT, DROP, SHARD } from './cels-ranks.js';
import BULWARK from '../content/enemies/bulwark.js';
import BAILIFF from '../content/enemies/bailiff.js';
import * as artBulwark from '../art/enemies/bulwark/index.js';
import * as artIntern from '../art/enemies/intern/index.js';
import * as artBailiff from '../art/enemies/bailiff/index.js';

const LIFT = 14; // chest height of shots (index.js)
const OIL = 4, BURN = 16; // grid states (src/game/grid.js CS)
const CRACK_LIFE = 660, CLOD_LIFE = 300, DROP_LIFE = 420, SHARD_LIFE = 600;
/** ticks the slam's far edge is drawn after it lands: 0-1 pale strokes, 2..5 blown dust breaking up */
const SLAM_SHOW = 5;
const DHOLD = [2, 4, 4]; const DLIFE = 10; // DUST_L: ticks per cel
const SDHOLD = [3, 4, 3]; const SDLIFE = 10; // DUST / KICK (cels.js)
const STARS_PER_TICK = 3;

/** every event type the sim emits that fx deliberately draws nothing for, with the reason (the coverage check reads this) */
export const IGNORED = {
  swing: 'the wind-up: the blade and Bram\'s pose are drawn by the actor art, not fx',
  swing_active: 'the whoosh is audio; the blade\'s arc is the actor art',
  shell: 'a shell gained is a HUD change (the shell counter), drawn by the UI',
  roll_end: 'nothing visible ends: the roll\'s dust was thrown at its start',
  hurt_grace: 'the fire\'s grace running out is told by audio and the HUD, not a world effect',
  interact: 'pressing E at a prop: the prop\'s own art and the UI answer it',
  notice_torn: 'the notice torn off the barricade: the lead paints the notice and its tearing (P8); no fx yet',
  fight_start: 'the fight begins: the crew walking in is the actors\' art; no world effect',
  prop_leave: 'the dummy and the pitcher leave the yard: the lead draws them going; no kill effects by rule',
  exit: 'leaving the room: the shell\'s transition draws it',
  player_die: 'Bram\'s death is the actor art and the shell\'s fade, after player_hurt\'s effect',
  cloud: 'the smoke cloud is drawn from sim.zones every frame (drawClouds), not from its event',
  cloud_end: 'the zone\'s break-up is drawn from its own life in drawClouds',
  blast_drop: 'a blast the sim dropped by its cap: by design nothing is drawn for it',
  shot: 'a hostile shot is drawn from sim.shots each frame (drawHostile); its warning was the tell',
  slug_hit: 'the slug\'s hit shows through enemy_hurt\'s flash and the spark that follows',
  mote: 'the mote is drawn from sim.shots as a friendly shot',
  pitch: 'the pitcher\'s orb is a shot (sim.shots); the pitcher art throws it',
  slow: 'slow motion is the clock: the pools follow worldSteps by themselves',
};

/** a socket table: [cel][facing] -> [x, y] or null, from an art module's sockets(), baked once at load */
function bake(art, clip, name) {
  const cels = art.clips[clip].cels, T = [];
  for (let c = 0; c < cels.length; c++) { const row = []; for (let f = 0; f < 8; f++) { const s = art.sockets(clip, c, f)[name]; row.push(s ? [s[0], s[1]] : null); } T.push(row); }
  return T;
}
const S = {
  rim: bake(artBulwark, 'plant', 'rim'), valve: bake(artIntern, 'whistle', 'valve'), hwhistle: bake(artBailiff, 'whistle', 'whistle'),
  mL: bake(artBailiff, 'fire', 'muzzleL'), mR: bake(artBailiff, 'fire', 'muzzleR'),
};
const HOLDS = { plant: artBulwark.clips.plant.cels.map((c) => c.hold), whistle: artIntern.clips.whistle.cels.map((c) => c.hold), bwhistle: artBailiff.clips.whistle.cels.map((c) => c.hold), fire: artBailiff.clips.fire.cels.map((c) => c.hold) };
/** the cel of a fixed clip on its tick t (1-based), from the art's holds (as src/play/actors.js celAt) */
function celOf(h, t) { let k = t < 1 ? 1 : t | 0; for (let i = 0; i < h.length; i++) { if (k <= h[i]) return i; k -= h[i]; } return h.length - 1; }
/** crack view and mirror from a heading: views 0 S .. 4 N, west mirrored */
function crackView(a) { const f = (((2 - Math.round(a / (PI / 4))) % 8) + 8) % 8; return f > 4 ? (8 - f) * 2 + 1 : f * 2; }
function cellHash(i) { let h = Math.imul(i ^ 0x5bd1e995, 2654435761); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 12)) >>> 0; }

const WK = { PLANT: 0, RAT: 1, HOUND: 2 };

export class Ranks {
  constructor(fx) {
    this.fx = fx;
    this.warns = new Pool(8, 'kind id gen dur');
    this.slams = new Pool(4, 'x y face half R tk');
    this.cracks = new Pool(6, 'x y v flip');
    this.dust = new Pool(40, 'kind x y vx delay flip'); // kind 0 DUST_L, 1 DUST, 2 KICK
    this.clods = new Pool(32, 'x y z vx vy vz ph rest flip');
    this.drops = new Pool(16, 'x y z vx vy vz rest k');
    this.shards = new Pool(8, 'k x y z vx vy vz ph rest flip');
    this.spangs = new Pool(8, 'x y');
    this.streaks = new Pool(16, 'x y vx vy');
    this.flashes = new Pool(6, 'x y z big');
    this.glints = new Pool(4, 'x y');
    this.puffs = new Pool(6, 'x y'); // the pistol's one small puff
    this.pools = [this.warns, this.slams, this.cracks, this.dust, this.clods, this.drops, this.shards, this.spangs, this.streaks, this.flashes, this.glints, this.puffs];
    this.reset();
  }
  reset() { for (const p of this.pools) p.clear(); this.nStar = 0; this.shDir = 0; this.shFace = 0; this.shTick = -1; this.starTick = -1; this.nSpark = 0; }
  r(a, b) { return this.fx.r(a, b); }

  // ------------------------------------------------------------------ events
  event(e, sim) {
    const fx = this.fx, E = sim.enemies, en = e.id >= 0 && E && e.id < E.length ? E[e.id] : null;
    switch (e.type) {
      case 'enemy_warn': {
        if (!en) return; const kind = en.kind === 'bulwark' ? WK.PLANT : en.kind === 'intern' ? WK.RAT : en.kind === 'bailiff' ? WK.HOUND : -1; if (kind < 0) return;
        const dur = Math.max(1, (e.d | 0) - (e.tick | 0)), i = this.warns.take(dur + 1); const W = this.warns; W.kind[i] = kind; W.id[i] = e.id; W.gen[i] = en.gen; W.dur[i] = dur;
        if (kind === WK.PLANT) { const s = S.rim[0][en.facing & 7]; if (s) { const g = this.glints.take(2); this.glints.x[g] = en.x + s[0]; this.glints.y[g] = en.y + s[1]; } }
        return;
      }
      case 'slam': {
        const fex = en ? en.x : e.x - dcos(e.dir) * 9, fey = en ? en.y : e.y - dsin(e.dir) * 9, a = e.dir, half = e.d || 50 * PI / 360, R = e.r || 43;
        for (let k = 0; k < this.warns.n; k++) if (this.warns.life[k] > 0 && this.warns.kind[k] === WK.PLANT && this.warns.id[k] === e.id) this.warns.life[k] = 0; // the warning ends where the blow lands
        const s = this.slams.take(SLAM_SHOW + 1); this.slams.x[s] = fex; this.slams.y[s] = fey; this.slams.face[s] = a; this.slams.half[s] = half; this.slams.R[s] = R; this.slams.tk[s] = sim.tick | 0;
        const c = this.cracks.take(CRACK_LIFE), cv = crackView(a); this.cracks.x[c] = fex + dcos(a) * 13; this.cracks.y[c] = fey + dsin(a) * 13; this.cracks.v[c] = cv >> 1; this.cracks.flip[c] = cv & 1; // in the bitten ground, clear of his trotters
        const nd = 7; for (let k = 0; k < nd; k++) { // the dust stands up along the far edge, the middle first
          const u = (k + 0.5) / nd, b = a - half + 2 * half * u, rr = R - 3, mid = Math.abs(u - 0.5) * 2;
          const i = this.dust.take(DLIFE + ((mid * 3) | 0)); const D = this.dust; D.kind[i] = 0; D.x[i] = fex + dcos(b) * rr; D.y[i] = fey + dsin(b) * rr; D.vx[i] = dcos(b) * 0.3; D.delay[i] = (mid * 3) | 0; D.flip[i] = dcos(b) < 0 ? 1 : 0;
        }
        for (let k = 0; k < 8; k++) { // clods thrown outward from the bitten ground, they bounce once and lie
          const b = a + this.r(-half * 1.1, half * 1.1), d0 = this.r(8, 20), C = this.clods, i = C.take(CLOD_LIFE + ((this.r(0, 40)) | 0));
          C.x[i] = fex + dcos(b) * d0; C.y[i] = fey + dsin(b) * d0; C.z[i] = 1; const sp = this.r(1.1, 2.4); C.vx[i] = dcos(b) * sp; C.vy[i] = dsin(b) * sp * 0.8; C.vz[i] = this.r(1.4, 2.6); C.ph[i] = this.r(0, 4); C.flip[i] = this.r(0, 1) < 0.5 ? 1 : 0;
        }
        fx.kick(0, 1, 4, 6);
        return;
      }
      case 'shield': {
        this.shDir = e.dir; this.shFace = en ? en.face : e.dir + PI; this.shTick = e.tick;
        if (sim.tick !== this.starTick) { this.starTick = sim.tick; this.nStar = 0; this.nSpark = 0; }
        if (this.nStar < STARS_PER_TICK) { this.nStar++; const i = this.spangs.take(4); this.spangs.x[i] = e.x; this.spangs.y[i] = e.y; }
        const ns = e.k === 'swing' ? 4 : 3; // bounced back toward Bram
        for (let k = 0; k < ns && this.nSpark < 9; k++, this.nSpark++) fx.spark(e.x, e.y + LIFT, LIFT, e.dir + PI + this.r(-0.7, 0.7), this.r(1.6, 3.2), (this.r(6, 11)) | 0);
        if (e.k === 'swing') fx.kick(-dcos(e.dir), -dsin(e.dir), 2, 4);
        return;
      }
      case 'shot_end': { // n 6: a pellet stopped by the shield, shown glancing off it
        const a = this.shTick === e.tick ? 2 * this.shFace - this.shDir + PI + this.r(-0.3, 0.3) : this.r(0, TAU), i = this.streaks.take(5);
        this.streaks.x[i] = e.x; this.streaks.y[i] = e.y; this.streaks.vx[i] = dcos(a) * 3; this.streaks.vy[i] = dsin(a) * 3; return;
      }
      case 'oil': return; // the blot is drawn from the grid while its cell is OIL (drawGround)
      case 'tank_blast': {
        fx.blast(e.x, e.y, e.r || 46, 3, e.d || 1);
        for (let k = 0; k < 9; k++) { // oil thrown out: drops that land as small blots
          const b = (k / 9) * TAU + this.r(-0.3, 0.3), sp = this.r(0.7, 1.7), D = this.drops, i = D.take(DROP_LIFE + ((this.r(0, 60)) | 0));
          D.x[i] = e.x + dcos(b) * 4; D.y[i] = e.y + dsin(b) * 3; D.z[i] = 10; D.vx[i] = dcos(b) * sp; D.vy[i] = dsin(b) * sp * 0.8; D.vz[i] = this.r(1, 2.4); D.k[i] = k & 1;
        }
        const nsh = 3 + (this.r(0, 1) < 0.5 ? 1 : 0);
        for (let k = 0; k < nsh; k++) {
          const b = this.r(0, TAU), sp = this.r(1.4, 2.8), H = this.shards, i = H.take(SHARD_LIFE);
          H.k[i] = k % 3; H.x[i] = e.x; H.y[i] = e.y; H.z[i] = 12; H.vx[i] = dcos(b) * sp; H.vy[i] = dsin(b) * sp * 0.8; H.vz[i] = this.r(1.8, 3); H.ph[i] = this.r(0, 4); H.flip[i] = this.r(0, 1) < 0.5 ? 1 : 0;
        }
        return;
      }
      case 'vault': {
        const a = e.dir + PI, to = (sim.C && sim.C.bailiff && sim.C.bailiff.vault ? sim.C.bailiff.vault.to : BAILIFF.vault.to) | 0;
        this.dustAt(2, e.x + dcos(a) * 3, e.y + 1, dcos(a) * 0.5, 0, dcos(a) > 0);
        this.dustAt(0, e.n, e.d + 1, 0, to, false); this.dustAt(2, e.n - 4, e.d + 1, -0.4, to + 1, false); this.dustAt(2, e.n + 4, e.d + 1, 0.4, to + 1, true);
        return;
      }
      default: return;
    }
  }
  dustAt(kind, x, y, vx, delay, flip) { const D = this.dust, i = D.take((kind ? SDLIFE : DLIFE) + delay); D.kind[i] = kind; D.x[i] = x; D.y[i] = y; D.vx[i] = vx; D.delay[i] = delay; D.flip[i] = flip ? 1 : 0; }

  /** a Bailiff's pistol: the flash at the socket that fired (both: both, and bigger), one small puff. False for anyone else */
  fire(e, sim) {
    const E = sim.enemies, en = e.id >= 0 && E && e.id < E.length ? E[e.id] : null; if (!en || en.kind !== 'bailiff') return false;
    const c = en.anim && en.anim.clip === 'fire' ? celOf(HOLDS.fire, en.anim.t) : (e.d === 2 ? 2 : e.d === 3 ? 4 : 0), f = en.facing & 7;
    const L = S.mL[c][f], Rr = S.mR[c][f], both = e.k === 'both';
    if (both) { this.flash(en, L, 1); this.flash(en, Rr, 1); } else this.flash(en, e.k === 'muzzleR' ? Rr : L, 0);
    { // the shot this event fired (spawned just before it): it is drawn from a burr's width ahead of the muzzle for its first ticks (fx.drawHostile), so the flash at the muzzle shows behind it
      const SH = sim.shots, fx = this.fx, m0 = e.k === 'muzzleR' ? Rr : L, m1 = both ? Rr : null;
      if (SH && m0 && fx.mzId) for (let i = 0; i < SH.length && i < fx.mzId.length; i++) { const q = SH[i]; if (!q.alive || q.friendly || q.owner !== e.id || q.id !== sim.shotSerial) continue;
        const mx = m1 ? (m0[0] + m1[0]) / 2 : m0[0], my = m1 ? (m0[1] + m1[1]) / 2 : m0[1]; fx.mzId[i] = q.id; fx.mzX[i] = en.x + mx + dcos(e.dir) * 6 - q.x; fx.mzY[i] = en.y + my + dsin(e.dir) * 5 - q.y; fx.mzT[i] = fx.wt; break; }
    }
    const s = (e.k === 'muzzleR' ? Rr : L) || Rr; if (s) { const p = this.puffs.take(18); this.puffs.x[p] = en.x + s[0] + dcos(e.dir) * 5; this.puffs.y[p] = en.y + s[1] + dsin(e.dir) * 4; }
    return true;
  }

  flash(en, s, big) { if (!s) return; const M = this.flashes, i = M.take(4); M.x[i] = en.x + s[0]; M.y[i] = en.y + s[1]; M.z[i] = -s[1]; M.big[i] = big; }

  // ------------------------------------------------------------------ one world tick
  step(sim) {
    const C = this.clods;
    for (let i = 0; i < C.n; i++) {
      if (C.life[i] <= 0 || C.rest[i]) continue; C.vz[i] -= 0.22; C.x[i] += C.vx[i]; C.y[i] += C.vy[i]; C.z[i] += C.vz[i]; C.ph[i] += 0.35;
      if (C.z[i] <= 0) { C.z[i] = 0; if (C.vz[i] < -1.1) { C.vz[i] = -C.vz[i] * 0.35; C.vx[i] *= 0.5; C.vy[i] *= 0.5; } else { C.rest[i] = 1; C.vx[i] = C.vy[i] = C.vz[i] = 0; } }
    }
    const D = this.drops;
    for (let i = 0; i < D.n; i++) { if (D.life[i] <= 0 || D.rest[i]) continue; D.vz[i] -= 0.2; D.x[i] += D.vx[i]; D.y[i] += D.vy[i]; D.z[i] += D.vz[i]; if (D.z[i] <= 0) { D.z[i] = 0; D.rest[i] = 1; } }
    const H = this.shards;
    for (let i = 0; i < H.n; i++) {
      if (H.life[i] <= 0 || H.rest[i]) continue; H.vz[i] -= 0.24; H.x[i] += H.vx[i]; H.y[i] += H.vy[i]; H.z[i] += H.vz[i]; H.ph[i] += 0.4;
      if (H.z[i] <= 0) { H.z[i] = 0; if (H.vz[i] < -1.2) { H.vz[i] = -H.vz[i] * 0.3; H.vx[i] *= 0.6; H.vy[i] *= 0.6; } else { H.rest[i] = 1; } }
    }
    const T = this.streaks; for (let i = 0; i < T.n; i++) if (T.life[i] > 0) { T.x[i] += T.vx[i]; T.y[i] += T.vy[i]; }
    const U = this.dust; for (let i = 0; i < U.n; i++) if (U.life[i] > 0 && U.t[i] >= U.delay[i]) { U.x[i] += U.vx[i]; U.vx[i] *= 0.85; }
    for (const p of this.pools) p.age();
  }

  /** is warning i still live on its enemy (same body, still in its tell)? */
  live(i, sim) {
    const W = this.warns, E = sim.enemies, id = W.id[i] | 0; if (!E || id < 0 || id >= E.length) return null; const e = E[id];
    if (!e.alive || e.gen !== W.gen[i]) return null; const k = W.kind[i];
    if (k === WK.PLANT) return e.state === 'plant' || e.state === 'slam' ? e : null;
    return e.state === 'whistle' ? e : null;
  }

  // ------------------------------------------------------------------ draw
  drawGround(G, sim) {
    const K = this.cracks;
    for (let i = 0; i < K.n; i++) { // the crack: whole for a third of its life, then it breaks from its tips in, four stages
      if (K.life[i] <= 0) continue; const c = CRACK[K.v[i] | 0], u = K.t[i] / K.life[i], st = u < 0.4 ? 0 : Math.min(c.stages, 1 + (((u - 0.4) / 0.6) * c.stages) | 0), x = Math.round(K.x[i]), y = Math.round(K.y[i]), fl = K.flip[i] > 0;
      for (let q = 0; q < c.n; q++) if (c.stage[q] >= st) G.set(c.ramp[q], c.step[q], 0).px(fl ? x - c.x[q] : x + c.x[q], y + c.y[q]);
    }
    const g = sim.grid;
    if (g && g.oiled > 0 || g && !('oiled' in g)) { // oil blots on every OIL cell in view
      const st = g.state, cw = g.cw, x0 = Math.max(0, ((G.cx / 4) | 0) - 2), x1 = Math.min(cw - 1, (((G.cx + G.w) / 4) | 0) + 1), y0 = Math.max(0, ((G.cy / 4) | 0) - 2), y1 = Math.min(g.ch - 1, (((G.cy + G.h) / 4) | 0) + 1);
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const i = cy * cw + cx; if (st[i] !== OIL) continue; const h = cellHash(i); G.cel(BLOT[h & 3], cx * 4 - 1 + ((h >>> 4) & 1), cy * 4 - 1 + ((h >>> 6) & 1), ((h >>> 8) & 1) === 1); }
    }
    const D = this.drops; for (let i = 0; i < D.n; i++) if (D.life[i] > 0 && D.rest[i]) G.cel(D.t[i] < D.life[i] - 60 ? BLOT[i & 3] : DROP[2], D.x[i], D.y[i], D.k[i] > 0); // a blot that shrinks to its 4 px heart for its last second, then drops out whole
    const H = this.shards; for (let i = 0; i < H.n; i++) if (H.life[i] > 0 && H.rest[i]) { const s = SHARD[H.k[i] | 0]; G.cel(s[s.length - 1], H.x[i], H.y[i], H.flip[i] > 0, -2); } // at rest two steps darker, like a kill's scraps
    const C = this.clods; for (let i = 0; i < C.n; i++) if (C.life[i] > 0 && C.rest[i]) G.cel(CLOD[CLOD.length - 1], C.x[i], C.y[i], C.flip[i] > 0);
  }

  drawWarn(G, sim) {
    const W = this.warns, hurtR = sim.C && sim.C.bram ? sim.C.bram.hurtR : 4;
    for (let i = 0; i < W.n; i++) { // the plant: the slam's real sector, a broken danger outline on the ground that blinks faster as the blow nears
      if (W.life[i] <= 0 || W.kind[i] !== WK.PLANT) continue; const e = this.live(i, sim); if (!e) continue;
      const K = (sim.C && sim.C.bulwark) || BULWARK, half = K.slam.width * PI / 360, R = K.r + K.slam.depth + hurtR, t = W.t[i] | 0, left = (W.dur[i] | 0) - t;
      const P = Math.max(4, Math.round(16 - 12 * t / W.dur[i])), on = left <= 3 || (t % P) < Math.ceil(P * 0.6);
      const hot = left <= 3, a0 = e.face - half, a1 = e.face + half, x = e.x, y = e.y, march = hot ? 0 : -t;
      // never step 7: at L .96 it reads as white steel, not a warning. Between pulses the outline stays, one px and two steps down
      // (it used to go out, and a glance in the gap saw a raised shield with no ground under threat)
      G.set('danger', hot ? 6 : on ? 4 : 2, hot ? 200 : on ? 120 : 40);
      G.arc(x, y, R, a0, 2 * half, 5, 3, march); if (on) G.arc(x, y, R - 1, a0, 2 * half, 5, 3, march); /* two px thick at the reach on a pulse */
      const r0 = K.r + 2;
      G.line(x + dcos(a0) * r0, y + dsin(a0) * r0, x + dcos(a0) * R, y + dsin(a0) * R, 4, 3, march);
      G.line(x + dcos(a1) * r0, y + dsin(a1) * r0, x + dcos(a1) * R, y + dsin(a1) * R, 4, 3, march);
    }
    const L = this.slams;
    for (let i = 0; i < L.n; i++) { // the landing: the blow's far edge as strokes of the brush, pale for two ticks, then blown dust that breaks up. No fill
      if (L.life[i] <= 0) continue; const t = (sim.tick | 0) - L.tk[i], R = L.R[i] + hurtR, h = L.half[i], x = L.x[i], y = L.y[i], f = L.face[i]; // by the sim's clock: the same through hitstop
      if (t > SLAM_SHOW) continue;
      if (this.fx.fault === 'wedge') { if (t <= 1) G.set('paper', t === 0 ? 7 : 6, t === 0 ? 120 : 60).sector(x, y, R, f - h, 2 * h, Math.round(R * (t === 0 ? 0.45 : 0.75))); continue; } /* the band it replaced: two outside reads called it a debug hitbox */
      const sd = (L.tk[i] * 31 + i) | 0;
      if (t <= 1) {
        strokeArc(G, x, y, R, f - h, 2 * h, t === 0 ? 4 : 3, 3, t === 0 ? 0.94 : 0.86, 0, sd, 'paper', t === 0 ? 7 : 6, t === 0 ? 6 : 5, t === 0 ? 120 : 60);
        for (let q = -1; q <= 1; q++) { const a = f + q * h * 0.62, r1 = R * (t === 0 ? 0.62 : 0.8), r0 = R * (t === 0 ? 0.36 : 0.56), w = 1.25 / r1; G.set('paper', t === 0 ? 7 : 6, t === 0 ? 120 : 60).sector(x, y, Math.round(r1), a - w, 2 * w, Math.round(r0)); } /* three spikes thrown along the blow */
        /* the pale strokes lie in a bed of thrown earth one pixel round them (the effects language: white sits inside a rim): on the Timberline's pale sedge and on ash the strokes alone were pale on pale and the blow's reach could not be read */
        if (this.fx.fault !== 'norim') bed(G, x - R - 2, y - R - 2, x + R + 2, y + R + 2, 'paper', 'loam', 1);
      } else strokeArc(G, x, y, R + (t - 1), f - h, 2 * h, 2, 4, 0.7 - 0.08 * (t - 2), (t - 2) / (SLAM_SHOW - 1), sd, 'loam', 6, 5, 0);
    }
    const U = this.dust;
    for (let i = 0; i < U.n; i++) {
      if (U.life[i] <= 0 || U.t[i] < U.delay[i]) continue; const k = U.kind[i] | 0, age = U.t[i] - U.delay[i], set = k === 0 ? DUST_L : k === 1 ? DUST : KICK, H = k === 0 ? DHOLD : SDHOLD;
      let c = 0, s = age; while (c < H.length - 1 && s >= H[c]) { s -= H[c]; c++; }
      smokeCel(G, set[c], U.x[i], U.y[i], U.flip[i] > 0);
    }
  }

  drawFx(F, sim) {
    const C = this.clods; for (let i = 0; i < C.n; i++) if (C.life[i] > 0 && !C.rest[i]) { const c = CLOD[(C.ph[i] | 0) % (CLOD.length - 1)]; this.through(F, c, C.x[i], C.y[i] - C.z[i], C.flip[i] > 0); }
    const D = this.drops; for (let i = 0; i < D.n; i++) if (D.life[i] > 0 && !D.rest[i]) F.cel(DROP[D.vz[i] > 0 ? 0 : 1], D.x[i], D.y[i] - D.z[i]);
    const H = this.shards; for (let i = 0; i < H.n; i++) if (H.life[i] > 0 && !H.rest[i]) { const s = SHARD[H.k[i] | 0]; F.cel(s[(H.ph[i] | 0) % (s.length - 1)], H.x[i], H.y[i] - H.z[i], H.flip[i] > 0); }
    this.drawOilFlames(F, sim);
    const W = this.warns, E = sim.enemies;
    for (let i = 0; i < W.n; i++) {
      if (W.life[i] <= 0 || W.kind[i] === WK.PLANT) continue; const e = this.live(i, sim); if (!e) continue;
      const t = W.t[i] | 0, u = t / W.dur[i], f = e.facing & 7;
      if (W.kind[i] === WK.RAT) { // steam from the valve, the jet cycling faster toward the blast
        const v = S.valve[e.anim && e.anim.clip === 'whistle' ? celOf(HOLDS.whistle, e.anim.t) : 0][f]; if (!v) continue;
        const hold = Math.max(2, Math.round(6 - 4 * u)), c = ((t / hold) | 0) % 3; F.cel(STEAM[c], e.x + v[0], e.y + v[1] - 1, (((t / hold) / 3) | 0) & 1 ? true : false);
      } else { // sound arcs either side of the head, one more arc with each third of the tell
        const s = S.hwhistle[e.anim && e.anim.clip === 'whistle' ? celOf(HOLDS.bwhistle, e.anim.t) : 0][f]; if (!s) continue;
        const c = Math.min(2, (u * 3) | 0), blink = u > 0.66 && (t & 2) ? 1 : 0, x = e.x + s[0], y = e.y + s[1] - 2;
        if (!blink || c < 2) { F.cel(WHISTLE[c], x, y); F.cel(WHISTLE[c], x, y, true); } else { F.cel(WHISTLE[1], x, y); F.cel(WHISTLE[1], x, y, true); }
      }
    }
    const Gl = this.glints; for (let i = 0; i < Gl.n; i++) if (Gl.life[i] > 0) F.cel(GLINT[Gl.t[i] | 0], Gl.x[i], Gl.y[i]);
    const P = this.puffs; for (let i = 0; i < P.n; i++) if (P.life[i] > 0) { const a = P.t[i] | 0, c = a < 3 ? 0 : a < 7 ? 1 : a < 11 ? 2 : a < 15 ? 3 : 4; smokeCel(F, PUFF_S[c], P.x[i], P.y[i] - a * 0.12, (i & 1) === 1); }
    const M = this.flashes; for (let i = 0; i < M.n; i++) if (M.life[i] > 0) { const set = M.big[i] ? PISTOL2 : PISTOL; F.cel(set[M.t[i] < 2 ? 0 : 1], M.x[i], M.y[i]); }
    const T = this.streaks; for (let i = 0; i < T.n; i++) if (T.life[i] > 0) { const x = T.x[i], y = T.y[i], ux = T.vx[i] / 3, uy = T.vy[i] / 3, k = T.t[i] | 0; F.set('glim', k < 2 ? 7 : 5, k < 2 ? 230 : 140).line(x - ux * 3, y - uy * 3, x, y); }
    const Sg = this.spangs; for (let i = 0; i < Sg.n; i++) if (Sg.life[i] > 0) F.cel(SPANG[Sg.t[i] < 2 ? 0 : 1], Sg.x[i], Sg.y[i]);
  }
  /** a loam cel on the fx layer through rule C (it lies under Bram, never over him) */
  through(F, c, x, y, flip) { x = Math.floor(x); y = Math.floor(y); for (let q = 0; q < c.n; q++) put(F, flip ? x - c.x[q] : x + c.x[q], y + c.y[q], c.ramp[q], c.step[q], c.em[q]); }

  /** where oil burns the flame stands a size taller than straw's: the biggest tongue on a hot cell, at the cell's own place */
  drawOilFlames(F, sim) {
    const g = sim.grid; if (!g || !g.hot || !(g.burning > 0)) return; const st = g.state, hot = g.hot, cw = g.cw, wt = this.fx.wt;
    const x0 = Math.max(0, ((F.cx / 4) | 0) - 2), x1 = Math.min(cw - 1, (((F.cx + F.w) / 4) | 0) + 2), y0 = Math.max(0, ((F.cy / 4) | 0) - 1), y1 = Math.min(g.ch - 1, (((F.cy + F.h) / 4) | 0) + 4);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const i = cy * cw + cx; if (st[i] < BURN || !hot[i]) continue; const h = cellHash(i), left = g.burnT ? g.burnT[i] : 99; if (left < 16 || (h >>> 26) > 40) continue;
      const fr = ((((wt + ((h >>> 8) & 31)) / (4 + ((h >>> 4) & 3))) | 0) + (h >>> 13)) & 3, sz = left < 40 ? 2 : 3;
      F.cel(TONGUE[sz][0][fr], cx * 4 + ((h >>> 9) % 4), cy * 4 + 2 + ((h >>> 18) & 1), ((h >>> 20) & 1) === 1);
    }
  }

  // ------------------------------------------------------------------ lights (position, radius, ramp, power, life only)
  lights(sim) {
    const fx = this.fx, M = this.flashes;
    for (let i = 0; i < M.n; i++) if (M.life[i] > 0 && M.t[i] < 3) { const f = 1 - M.t[i] / 3; fx.cand(72, 'shot', M.x[i], M.y[i] + M.z[i], M.z[i], M.big[i] ? 40 : 30, 'danger', 6, (M.big[i] ? 1.2 : 0.9) * f, 0); }
    const L = this.slams; for (let i = 0; i < L.n; i++) if (L.life[i] > 0 && (sim.tick | 0) - L.tk[i] <= 1) fx.cand(96, 'glow', L.x[i] + dcos(L.face[i]) * L.R[i] * 0.5, L.y[i] + dsin(L.face[i]) * L.R[i] * 0.5, 4, L.R[i] * 1.6, 'paper', 6, (sim.tick | 0) === L.tk[i] ? 1.4 : 0.6, 0);
    const Sg = this.spangs; for (let i = 0; i < Sg.n; i++) if (Sg.life[i] > 0) fx.cand(42, 'spark', Sg.x[i], Sg.y[i] + LIFT, LIFT, 18, 'glim', 6, 0.5 * (1 - Sg.t[i] / 4), 0);
    const W = this.warns;
    for (let i = 0; i < W.n; i++) {
      if (W.life[i] <= 0 || W.kind[i] !== WK.RAT) continue; const e = this.live(i, sim); if (!e) continue; const u = W.t[i] / W.dur[i];
      fx.cand(64, 'shot', e.x, e.y, 22, 20 + 16 * u, 'danger', 6, 0.3 + 0.7 * u, 0.3);
    }
  }
}
