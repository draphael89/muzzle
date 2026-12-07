// MUZZLE effects. DOM-free, deterministic (its only randomness is its own seeded stream, used in consume() alone), never writes to the sim.
// Contract and integration: docs/agents/fx.md.
//
//   const fx = createFx({ seed });
//   after every sim step:   fx.consume(sim);                 reads sim.events (copies what it keeps), steps its pools one tick,
//                                                             and computes fx.out: lights, post, shake, flash, flashBram, bloomRing
//   every rendered frame:   overlays.ground.begin(..); overlays.fx.begin(..)   (the shell does this)
//                           fx.draw(scene, sim, overlays, alpha)   paints ground and fx, fills out.particles, returns fx.out
//   room change / restart:  fx.reset();
import { Rng, rnd } from '../core/rng.js';
import { R } from '../art/palette.js';
import { TAU, PI, dcos, dsin, datan2 } from '../core/math.js';
import { Pool } from './pool.js';
import { BURR, BURR_POP, BALL, BALL_POP, PARRY_STAR, HIT_STAR, HIT_STAR_BIG, LENS_FLASH, LICK, CASING, STUN_STAR, PAPER, CLIP, LEAF, PETAL, ASHBIT, PUFF_S, PUFF_M, PUFF_L, CLOUD, DUST, KICK, WISP } from './cels.js';
import { FLASH, dirIndex, celAt, LIFE as MUZZLE_LIFE } from './muzzle.js';
import { brokenRing, bars } from './paint.js';
import { tileAtPx, blocksShot } from '../game/grid.js';
import { Overlay } from './overlay.js';
import { blastBody, blastRing, hr } from './blast.js';
import { TONGUE } from './tongues.js';
import { GUARD, GLOW, CLEAR, smokeCel, scorchKind, scorchDraw, hold, pass } from './smoke.js';
import { Ranks } from './ranks.js'; // r5-ranks

export const CAP = { sparks: 192, embers: 128, bits: 256, puffs: 128, stars: 32, rings: 16, blasts: 24, decals: 16, muzzles: 6, kicks: 8, lights: 24, cand: 96, particles: 1536, trail: 12, tails: 96 };
/** ticks of white flash per hit feel (combat.md feel table) */
const FLASH_T = { light: 3, third: 4, shove: 5, pellet: 2, burn: 2, blast: 2, detonation: 4, parry: 3, kill: 4, slug: 4, test: 2 };
/** px from an enemy's feet to the top of its head, until the foes art exports a socket (NOT WIRED) */
const HEAD = { surveyor: 42, dummy: 30, pitcher: 26 };
const LIFT = 14; // chest height of shots, Bram's chest (src/content/player/bram.js chestLift)
const RID = (n) => R[n];

// bit kinds: lit tumbling debris (particles) with a cel set; the last cel is the resting one
const BK = { PAPER: 0, CLIP: 1, LEAF: 2, PETAL: 3, ASH: 4, CASING: 5, DOT: 6 };
const BCELS = [PAPER, CLIP, LEAF, PETAL, ASHBIT, CASING, null];
// star kinds (cels at a place)
const SK = { PARRY: 0, HIT: 1, HITBIG: 2, LENS: 3, LICK: 4, ORBPOP: 5, DIAPOP: 6, FLECK: 7, HURT: 8 };
const SCELS = [PARRY_STAR, HIT_STAR, HIT_STAR_BIG, LENS_FLASH, LICK, BURR_POP, BALL_POP, null, HIT_STAR_BIG];
const SHOLD = [3, 1, 2, 1, 2, 1, 2, 1, 2]; // ticks per cel
// puff kinds (round 4): typed cel sequences (cels.js), each cel held for so many ticks (60 a second). Smoke rises a little; dust stays down
const PK = { S: 0, M: 1, L: 2, CLOUD: 3, DUST: 4, KICK: 5 };
const PCELS = [PUFF_S, PUFF_M, PUFF_L, CLOUD, DUST, KICK];
const PHOLD = [[3, 4, 4, 4, 3], [3, 4, 5, 5, 4, 4], [4, 5, 6, 6, 5, 5], [3, 4, 5, 6, 6, 6, 5], [3, 4, 3], [3, 4, 4]];
const PLIFE = PHOLD.map((h) => h.reduce((a, b) => a + b, 0));
const PRISE = [0.12, 0.12, 0.12, 0.2, 0, 0]; // px a tick it climbs
const GRASS = 1, ASH = 2, BURN = 16; // grid: MAT.GRASS, CS.ASH, first burning state (src/game/grid.js)
// ring kinds
const RK = { PARRY: 0, DUST: 1 };
const MUZ_T = 6; // ticks a pistol's shot takes from the drawn muzzle to its aim line
const LIGHT_KINDS = new Set(['campfire', 'fire', 'flame', 'lamp', 'ember', 'glow', 'water', 'muzzle', 'shot', 'spark', 'bloom', 'blast']);

const ZFILL = 3; // the zone's body: one flat smoke step under the rim (2 read as a slab, none as chalk rings)
const ZM = new Uint8Array(64 * 64), ZB = new Float64Array(24 * 3); // the zone cloud's mask and rim scallops, reused

export function createFx({ seed = 1, fault = null } = {}) { return new Fx(seed, fault); }

/** a well-mixed 32-bit hash of a cell index */
function cellHash(i) { let h = Math.imul(i ^ 0x5bd1e995, 2654435761); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 12)) >>> 0; }

class Fx {
  constructor(seed, fault) {
    this.seed = seed; this.fault = fault; this.rng = new Rng(seed, 'fx-vis');
    this.sparks = new Pool(CAP.sparks, 'x y z vx vy vz g drag big');
    this.embers = new Pool(CAP.embers, 'x y z vx vz');
    this.bits = new Pool(CAP.bits, 'kind x y z vx vy vz g drag ph spin rest flip');
    this.puffs = new Pool(CAP.puffs, 'kind x y vx vy layer delay c0 flip');
    this.stars = new Pool(CAP.stars, 'kind x y seed');
    this.rings = new Pool(CAP.rings, 'kind x y r0 r1 seed');
    this.blasts = new Pool(CAP.blasts, 'x y r stk d seed');
    this.decals = new Pool(CAP.decals, 'x y k flip seed');
    this.muzzles = new Pool(CAP.muzzles, 'x y d');
    this.kicks = new Pool(CAP.kicks, 'dx dy mag');
    this.tails = new Pool(CAP.tails, 'x y sz seed');
    this.pools = [this.sparks, this.embers, this.bits, this.puffs, this.stars, this.rings, this.blasts, this.decals, this.muzzles, this.kicks, this.tails];
    this.scratch = new Overlay(144, 144); // the fireball is composed here, so hollowing it never cuts other effects
    this.ne = 0; this.ns = 0; this.gridN = 0; this.grow = [];
    // light candidates (struct of arrays) and the output records
    const C = CAP.cand; this.cn = 0; this.cPri = new Float32Array(C); this.cX = new Float32Array(C); this.cY = new Float32Array(C); this.cZ = new Float32Array(C); this.cR = new Float32Array(C);
    this.cPow = new Float32Array(C); this.cFl = new Float32Array(C); this.cStep = new Uint8Array(C); this.cKind = new Array(C).fill('fire'); this.cRamp = new Array(C).fill('flame'); this.cUsed = new Uint8Array(C);
    this.lightRec = Array.from({ length: CAP.lights }, () => ({ kind: 'fire', x: 0, y: 0, z: 0, r: 0, color: ['flame', 5], power: 0, flicker: 0, shadow: false }));
    this.out = {
      lights: [], post: { vignette: 0, hurt: 0, flash: 0, danger: 0, freezeTint: 0 }, shake: { x: 0, y: 0 }, bloomRing: null, flash: new Float32Array(0), flashBram: 0,
      particles: { n: 0, cap: CAP.particles, x: new Float32Array(CAP.particles), y: new Float32Array(CAP.particles), z: new Float32Array(CAP.particles), size: new Float32Array(CAP.particles), ramp: new Uint8Array(CAP.particles), step: new Uint8Array(CAP.particles), em: new Uint8Array(CAP.particles) },
    };
    this.ring = { x: 0, y: 0, r: 0 }; this.cr = new Int32Array(4);
    this.ranks = new Ranks(this); // r5-ranks
    this.reset();
  }

  reset() {
    for (const p of this.pools) p.clear();
    this.ranks.reset(); // r5-ranks
    this.wt = 0; this.lastWS = -1; this.hurtT = 0; this.flashT = 0; this.flashL = 1; this.flashV = 0; this.flashB = 0; this.bloomT = -1; this.bloomX = 0; this.bloomY = 0;
    this.out.lights.length = 0; this.out.bloomRing = null; this.out.shake.x = this.out.shake.y = 0; this.out.flashBram = 0; this.out.particles.n = 0;
    const P = this.out.post; P.vignette = P.hurt = P.flash = P.danger = P.freezeTint = 0;
    if (this.ne) { this.eFlash.fill(0); this.tellOn.fill(0); this.stunT.fill(0); this.numT.fill(-1); this.lockT.fill(0); this.pipT.fill(0); this.out.flash.fill(0); }
    if (this.ns) this.trId.fill(-1);
    this.burnN = 0; this.clusterN = 0; this.prevN = 0;
    if (this.gridN) { this.litAt.fill(0); this.prevB.fill(0); }
  }

  /** first sight of a sim: size the per-enemy, per-shot and per-cell tables (the only allocation after construction) */
  fit(sim) {
    const ne = sim.enemies ? sim.enemies.length : 0;
    if (ne !== this.ne) {
      this.ne = ne; this.eFlash = new Float32Array(ne); this.tellOn = new Uint8Array(ne); this.tellStart = new Float64Array(ne); this.tellLock = new Float64Array(ne); this.tellDir = new Float32Array(ne);
      this.lockT = new Float32Array(ne); this.stunT = new Float32Array(ne); this.numT = new Float32Array(ne).fill(-1); this.numV = new Float32Array(ne); this.pipT = new Float32Array(ne); this.out.flash = new Float32Array(ne);
    }
    const ns = sim.shots ? sim.shots.length : 0, T = CAP.trail;
    if (ns !== this.ns) { this.ns = ns; this.trId = new Float64Array(ns).fill(-1); this.trN = new Uint8Array(ns); this.trH = new Uint8Array(ns); this.trX = new Float32Array(ns * T); this.trY = new Float32Array(ns * T); this.mzId = new Float64Array(ns).fill(-1); this.mzX = new Float32Array(ns); this.mzY = new Float32Array(ns); this.mzT = new Float64Array(ns); }
    const g = sim.grid, gn = g ? g.cw * g.ch : 0;
    if (gn !== this.gridN) {
      this.gridN = gn; this.burnList = new Int32Array(gn); this.burnN = 0; this.litAt = new Int32Array(gn); this.prevB = new Uint8Array(gn); this.prevN = 0; // tick each cell caught; burning last tick
      const bw = g ? Math.ceil(g.cw / 8) : 0, bh = g ? Math.ceil(g.ch / 8) : 0; this.bw = bw; this.bh = bh;
      this.bucketN = new Int32Array(bw * bh); this.bucketX = new Float32Array(bw * bh); this.bucketY = new Float32Array(bw * bh);
      this.clX = new Float32Array(4); this.clY = new Float32Array(4); this.clN = new Float32Array(4); this.clusterN = 0;
    }
  }

  // ======================================================================== consume
  consume(sim) {
    this.fit(sim);
    const ws = sim.worldSteps === undefined ? (sim.tick | 0) : sim.worldSteps, adv = ws !== this.lastWS; this.lastWS = ws;
    if (adv) this.wt++;
    if (adv) this.step(sim); // age what exists first: what this tick's events start is drawn at its t = 0
    const ev = sim.events || [];
    for (let i = 0; i < ev.length; i++) this.event(ev[i], sim);
    this.trails(sim, adv);
    if (adv) this.fire(sim);
    this.outputs(sim);
  }

  rand() { return this.fault === 'random' ? Math.random() : this.rng.next(); }
  r(a, b) { return a + (b - a) * this.rand(); }

  kick(dx, dy, mag, life) { const i = this.kicks.take(life); this.kicks.dx[i] = dx; this.kicks.dy[i] = dy; this.kicks.mag[i] = mag; }
  star(kind, x, y) { const i = this.stars.take(SCELS[kind] ? SCELS[kind].length * SHOLD[kind] : 2); this.stars.kind[i] = kind; this.stars.x[i] = x; this.stars.y[i] = y; this.stars.seed[i] = (this.rand() * 65536) | 0; return i; }
  spark(x, y, z, a, sp, life, big = 0) {
    const P = this.sparks, i = P.take(life); P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = dcos(a) * sp; P.vy[i] = dsin(a) * sp * 0.8; P.vz[i] = this.r(0, 0.6); P.g[i] = 0.12; P.drag[i] = 0.86; P.big[i] = big;
    if (this.fault === 'grow') this.grow.push({ x, y });
    return i;
  }
  ember(x, y, z) { const P = this.embers, i = P.spare((this.r(22, 46)) | 0); if (i < 0) return; P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = this.r(-0.18, 0.18); P.vz[i] = this.r(0.35, 0.8); }
  bit(kind, x, y, z, a, sp, vz, life) {
    const P = this.bits, i = P.take(life); P.kind[i] = kind; P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = dcos(a) * sp; P.vy[i] = dsin(a) * sp * 0.6; P.vz[i] = vz;
    const light = kind === BK.PAPER || kind === BK.LEAF || kind === BK.PETAL || kind === BK.CLIP; P.g[i] = light ? 0.07 : 0.22; P.drag[i] = light ? 0.93 : 0.97;
    P.ph[i] = (this.rand() * 4) | 0; P.spin[i] = this.r(0.18, 0.4); P.flip[i] = this.rand() < 0.5 ? 1 : 0; return i;
  }
  /** a typed puff: kind (PK), layer 0 ground / 1 above actors, drift (vx, vy) that dies away, from cel c0, mirrored or not */
  puffAt(kind, layer, x, y, vx, vy, delay = 0, c0 = 0, flip = this.rand() < 0.5) {
    let skip = 0; for (let c = 0; c < c0; c++) skip += PHOLD[kind][c];
    if (this.fault === 'linger') delay += 40; // the planted fault for the smoke budget check
    const P = this.puffs, i = P.take(PLIFE[kind] - skip + delay); P.kind[i] = kind; P.layer[i] = layer; P.x[i] = x; P.y[i] = y; P.vx[i] = vx; P.vy[i] = vy; P.delay[i] = delay; P.c0[i] = c0; P.flip[i] = flip ? 1 : 0; return i;
  }

  // ------------------------------------------------------------------------ events
  event(e, sim) {
    const x = e.x, y = e.y, d = e.dir;
    switch (e.type) {
      case 'fire': {
        const m = this.muzzles.take(MUZZLE_LIFE + 3); this.muzzles.x[m] = x; this.muzzles.y[m] = y; this.muzzles.d[m] = dirIndex(d);
        this.kick(-dcos(d), -dsin(d), 2.4, 6);
        const ea = d + PI / 2 + this.r(-0.35, 0.35); this.bit(BK.CASING, x - dcos(d) * 7, y + LIFT - dsin(d) * 4, LIFT, ea, this.r(0.9, 1.4), this.r(1.6, 2.1), 70);
        this.puffAt(PK.M, 1, x + dcos(d) * 11, y + dsin(d) * 8, dcos(d) * 0.6, dsin(d) * 0.4, 1, 0, dcos(d) < 0); // one cloud, gone in under half a second
        break;
      }
      case 'dry': this.puffAt(PK.S, 1, x, y, 0, 0, 0, 1); this.star(SK.FLECK, x, y); break;
      case 'scuff': { // blocked too near the chest: the ball goes out with a dull pop. No ring, no flash, no bell: it must not pass for a parry
        this.star(SK.DIAPOP, x, y); this.puffAt(PK.S, 1, x, y, 0, 0);
        for (let k = 0; k < 3; k++) this.spark(x, y + LIFT, LIFT, d + this.r(-1.2, 1.2), this.r(0.8, 1.8), (this.r(5, 9)) | 0);
        this.kick(-dcos(d), -dsin(d), 1, 3); break;
      }
      case 'powder_clear': if (e.id >= 0 && e.id < this.ne) { this.pipT[e.id] = 6; if (e.n > 0) this.puffAt(PK.S, 1, x, y - LIFT * 0.6, 0, 0.1, 0, 1); } break; // the powder falls off him
      case 'parry': {
        this.star(SK.PARRY, x, y);
        const g = this.rings.take(9); this.rings.kind[g] = RK.PARRY; this.rings.x[g] = x; this.rings.y[g] = y; this.rings.r0[g] = 9; this.rings.r1[g] = 32; this.rings.seed[g] = (this.rand() * 65536) | 0;
        for (let k = 0; k < 14; k++) this.spark(x, y + LIFT, LIFT, d + this.r(-0.55, 0.55), this.r(2.6, 6), (this.r(9, 16)) | 0, k < 5 ? 1 : 0);
        this.kick(dcos(d), dsin(d), 3.5, 6); this.flashT = this.flashL = 1; this.flashV = 0.12; break; // one tick, barely: a veil over the whole screen hid the shots beside him (outside read, juice pass)
      }
      case 'swing_hit': {
        const big = e.k === 'third', cx = x + dcos(d) * 7, cy = y + dsin(d) * 5; this.star(big ? SK.HITBIG : SK.HIT, cx, cy); // where the blow leaves the body, half over the ground: on the body itself the burst was white on a white flash
        for (let k = 0; k < (big ? 12 : 8); k++) this.spark(cx, cy + LIFT, LIFT, d + this.r(-0.75, 0.75), this.r(2.4, big ? 5.6 : 4.6), (this.r(7, 13)) | 0, k < (big ? 6 : 4) ? 1 : 0);
        this.puffAt(PK.DUST, 0, x - dcos(d) * 3, y + LIFT + 2, dcos(d) * 0.5, 0, 1); if (big) this.puffAt(PK.DUST, 0, x + dcos(d) * 7, y + LIFT + 3, dcos(d) * 0.7, 0, 3); // his feet scrape as the blow moves him
        this.kick(dcos(d), dsin(d), big ? 3 : 1, big ? 5 : 3); // every blow moves the camera a little along the cut; the third moves it 3 px
        break;
      }
      case 'mow': { const n = Math.min(12, 2 + e.n); for (let k = 0; k < n; k++) this.bit(BK.CLIP, x + this.r(-6, 6), y + LIFT + this.r(-3, 3), this.r(3, 8), d + this.r(-1.1, 1.1), this.r(0.8, 2.2), this.r(0.5, 1.2), (this.r(40, 70)) | 0); break; }
      case 'spark': {
        const n = e.k === 'chain' || e.k === 'burn' ? 2 : 4; this.star(SK.FLECK, x, y);
        for (let k = 0; k < n; k++) this.spark(x, y + LIFT, LIFT, this.r(0, TAU), this.r(1, 2.6), (this.r(5, 10)) | 0);
        break;
      }
      case 'pellet_hit': this.star(SK.FLECK, x, y); break;
      case 'powder': if (e.d > 0 && e.id >= 0 && e.id < this.ne) { this.pipT[e.id] = 6; this.puffAt(PK.S, 1, x + this.r(-3, 3), y - LIFT, 0, 0, 0, 1); } break;
      case 'shove': { const a = d + PI; this.puffAt(PK.KICK, 0, x + dcos(a) * 4, y + 1, dcos(a) * 0.5, 0, 0, 0, dcos(a) > 0); break; } // KICK is thrown left: mirrored when it goes right
      case 'shove_hit': {
        const wall = e.d === 1, n = wall ? 8 : 5; this.star(wall ? SK.HITBIG : SK.HIT, x, y);
        for (let k = 0; k < (wall ? 2 : 1); k++) { const a = this.r(0, TAU); this.puffAt(PK.DUST, 0, x + dcos(a) * 4, y + LIFT + dsin(a) * 2, dcos(a) * 0.4, 0, k * 2); }
        const g = this.rings.take(wall ? 10 : 7); this.rings.kind[g] = RK.DUST; this.rings.x[g] = x; this.rings.y[g] = y + LIFT; this.rings.r0[g] = 3; this.rings.r1[g] = wall ? 18 : 12; this.rings.seed[g] = (this.rand() * 65536) | 0;
        this.kick(dcos(d), dsin(d), wall ? 4 : 3, wall ? 8 : 5); break;
      }
      case 'step': this.stepFleck(x, y, e.k, e.n); break;
      case 'roll': {
        { const a = d + PI; this.puffAt(PK.KICK, 0, x + dcos(a) * 3, y + 1, dcos(a) * 0.4, 0, 0, 0, dcos(a) > 0); this.puffAt(PK.DUST, 0, x + dcos(a) * 8, y + 1, 0, 0, 5); }
        for (let k = 0; k < 3; k++) this.bit(BK.LEAF, x, y, 2, d + PI + this.r(-1.2, 1.2), this.r(0.6, 1.4), this.r(0.8, 1.4), (this.r(40, 60)) | 0);
        break;
      }
      case 'player_hurt': this.hurtT = 22; this.flashB = 3; this.shatT = e.k === 'shot' ? 0 : -1; this.shatNew = 1; this.shatX = x; this.shatY = y - 14; this.shatD = d; this.shatSeed = (this.rand() * 65536) | 0; this.star(SK.HURT, x, y - 14); this.kick(dcos(d), dsin(d), 4, 8); for (let k = 0; k < 5; k++) this.spark(x, y, 14, this.r(0, TAU), this.r(1.5, 3), 8); break;
      case 'clear': this.bloomT = 0; this.bloomX = x; this.bloomY = y; for (let k = 0; k < 22; k++) this.bit(BK.PETAL, x, y, this.r(4, 14), (k / 22) * TAU + this.r(-0.2, 0.2), this.r(1, 2.6), this.r(0.8, 1.8), (this.r(70, 110)) | 0); break;
      case 'detonate': this.blast(x, y, e.r, e.n, e.d); break;
      case 'cloud_blast': this.blast(x, y + LIFT, e.r, 1, e.d); break;
      case 'ignite': this.star(SK.LICK, x, y + 2); this.ember(x, y, 6); this.ember(x + 2, y, 8); break;
      case 'burnout': { const n = Math.min(2, 1 + (e.n >> 2)); for (let k = 0; k < n; k++) this.bit(BK.ASH, x + this.r(-2, 2), y + this.r(-2, 2), 1, this.r(0, TAU), this.r(0.2, 0.8), this.r(0.8, 1.6), (this.r(24, 40)) | 0); break; }
      case 'shot_end': {
        if (e.n === 6) { this.ranks.event(e, sim); break; } // r5-ranks
        if (e.n !== 0 && e.n !== 1) break;
        if (e.k === 'hard') this.star(SK.ORBPOP, x, y); else if (e.k === 'gold') this.star(SK.DIAPOP, x, y);
        else if (e.k === 'pellet' && e.n === 1) { this.spark(x, y + LIFT, LIFT, this.r(0, TAU), 1, 5); this.puffAt(PK.DUST, 0, x, y + LIFT, 0, 0, 0, 1); }
        break;
      }
      case 'enemy_tell': if (e.id >= 0 && e.id < this.ne) { this.tellOn[e.id] = 1; this.tellStart[e.id] = e.tick; this.tellLock[e.id] = e.d; this.tellDir[e.id] = d; this.lockT[e.id] = 0; } break;
      case 'enemy_lock': if (e.id >= 0 && e.id < this.ne) { this.lockT[e.id] = 2; this.tellDir[e.id] = d; } break;
      case 'enemy_fire': if (e.id >= 0 && e.id < this.ne) this.tellOn[e.id] = 0; if (this.ranks.fire(e, sim)) break; /* r5-ranks: a Bailiff's pistol is drawn by ranks.js */ this.star(SK.LENS, x, y); this.puffAt(PK.S, 1, x + dcos(d) * 6, y + dsin(d) * 5, dcos(d) * 0.3, 0, 1); break;
      case 'enemy_state': if (e.id >= 0 && e.id < this.ne && e.k !== 'aim') this.tellOn[e.id] = 0; break;
      case 'enemy_hurt': if (e.id >= 0 && e.id < this.ne) { const f = FLASH_T[e.k] || 2; if (f > this.eFlash[e.id]) this.eFlash[e.id] = f; } break;
      case 'enemy_stun': if (e.id >= 0 && e.id < this.ne) this.stunT[e.id] = e.n; break;
      case 'enemy_die': {
        if (e.id >= 0 && e.id < this.ne) { this.tellOn[e.id] = 0; this.stunT[e.id] = 0; }
        for (let k = 0; k < 12; k++) this.bit(BK.PAPER, x + this.r(-4, 4), y, this.r(12, 26), d + this.r(-1.4, 1.4), this.r(0.8, 2.6), this.r(0.4, 1.6), (this.r(80, 120)) | 0);
        this.puffAt(PK.L, 1, x, y - 10, 0, 0); this.puffAt(PK.S, 1, x + (this.rand() < 0.5 ? -8 : 8), y - 18, 0, 0, 4);
        this.kick(dcos(d), dsin(d), 2, 6); break;
      }
      case 'prop_hit': if (e.id >= 0 && e.id < this.ne) { this.numT[e.id] = 0; this.numV[e.id] = Math.round(e.r); } break;
      case 'freeze': if (e.k === 'last') { this.flashT = this.flashL = 6; this.flashV = 0.5; } break;
      case 'enemy_warn': this.ranks.event(e, sim); break; // r5-ranks
      case 'slam': this.ranks.event(e, sim); break; // r5-ranks
      case 'shield': this.ranks.event(e, sim); break; // r5-ranks
      case 'oil': this.ranks.event(e, sim); break; // r5-ranks
      case 'tank_blast': this.ranks.event(e, sim); break; // r5-ranks
      case 'vault': this.ranks.event(e, sim); break; // r5-ranks
      default: break;
    }
  }

  stepFleck(x, y, mat, foot) {
    const s = foot ? 1 : -1;
    if (mat === 'grass') { this.bit(BK.CLIP, x + s * 2, y, 1, -PI / 2 + s * 0.6, this.r(0.3, 0.7), this.r(0.6, 1), 26); return; }
    if (mat === 'dirt') { this.puffAt(PK.DUST, 0, x + s * 2, y, 0, 0, 0, 1, s < 0); return; }
    if (mat === 'water') { for (let k = 0; k < 2; k++) { const i = this.bit(BK.DOT, x + s * 2, y, 1, -PI / 2 + this.r(-1, 1), this.r(0.3, 0.6), this.r(0.8, 1.2), 14); this.bits.flip[i] = RID('creek'); this.bits.ph[i] = 7; this.bits.spin[i] = 0; } return; }
    if (mat === 'stone') return;
    const i = this.bit(BK.DOT, x + s * 2, y, 1, -PI / 2 + s * 0.7, this.r(0.2, 0.5), this.r(0.5, 0.9), 16); this.bits.flip[i] = RID('turf'); this.bits.ph[i] = 6; this.bits.spin[i] = 0;
  }

  blast(x, y, r, n, depth) {
    const B = this.blasts, i = B.take(14), k = Math.max(0.7, 1 - 0.07 * (depth > 0 ? depth - 1 : 0));
    B.x[i] = x; B.y[i] = y; B.r[i] = Math.max(8, r * k); B.stk[i] = n; B.d[i] = depth; B.seed[i] = (this.rand() * 65536) | 0;
    const D = this.decals, j = D.take(300); D.x[j] = x; D.y[j] = y; D.seed[j] = B.seed[i]; D.k[j] = scorchKind(B.r[i], B.seed[i] | 0); D.flip[j] = (B.seed[i] | 0) & 2 ? 1 : 0;
    for (let q = 0; q < 10; q++) { const a = this.r(0, TAU); this.bit(BK.ASH, x + dcos(a) * 4, y + dsin(a) * 3, 2, a, this.r(1.2, 3.2), this.r(1, 2.4), (this.r(30, 50)) | 0); }
    for (let q = 0; q < 3; q++) { const a = this.r(0, TAU); this.spark(x, y, 6, a, this.r(2.5, 4.5), (this.r(8, 14)) | 0, 2); }
    // one cloud, born as the fireball hollows, sitting on the blast's ground; a big stack adds one large puff off a shoulder, later
    const sd = B.seed[i] | 0; this.puffAt(PK.CLOUD, 1, x, y + 3, this.r(-0.2, 0.2), 0, 5, 0, (sd & 4) !== 0); // on its own ground, over the scorch, rising
    if (n >= 3) { const s = sd & 8 ? 1 : -1; this.puffAt(PK.L, 1, x + s * B.r[i] * 0.5, y - 14, s * 0.2, 0, 12, 1); }
    for (let q = 0; q < 4; q++) this.ember(x + this.r(-r * 0.5, r * 0.5), y + this.r(-r * 0.3, r * 0.3), this.r(4, 12));
    const a = this.r(0, TAU); this.kick(dcos(a), dsin(a), Math.min(5, 1.5 + n * 0.9) * k, 9);
  }

  // ------------------------------------------------------------------------ pools, one world tick
  step(sim) {
    const S = this.sparks; for (let i = 0; i < S.n; i++) if (S.life[i] > 0) { S.vx[i] *= S.drag[i]; S.vy[i] *= S.drag[i]; S.vz[i] -= S.g[i]; S.x[i] += S.vx[i]; S.y[i] += S.vy[i]; S.z[i] += S.vz[i]; if (S.z[i] < 0) { S.z[i] = 0; S.vz[i] = -S.vz[i] * 0.3; } }
    const E = this.embers; for (let i = 0; i < E.n; i++) if (E.life[i] > 0) { E.x[i] += E.vx[i] + dsin((this.wt + i * 13) * 0.11) * 0.12; E.z[i] += E.vz[i]; E.vz[i] *= 0.985; }
    const B = this.bits;
    for (let i = 0; i < B.n; i++) {
      if (B.life[i] <= 0 || B.rest[i]) continue;
      B.vx[i] *= B.drag[i]; B.vy[i] *= B.drag[i]; B.vz[i] -= B.g[i]; const light = B.g[i] < 0.1; if (light && B.vz[i] < -0.45) B.vz[i] = -0.45;
      B.x[i] += B.vx[i]; B.y[i] += B.vy[i]; B.z[i] += B.vz[i]; B.ph[i] += B.spin[i];
      if (B.z[i] <= 0) { B.z[i] = 0; if (B.kind[i] === BK.CASING && B.vz[i] < -0.9) { B.vz[i] = -B.vz[i] * 0.45; B.vx[i] *= 0.6; B.vy[i] *= 0.6; } else { B.rest[i] = 1; B.vx[i] = B.vy[i] = B.vz[i] = 0; } }
    }
    const P = this.puffs; for (let i = 0; i < P.n; i++) if (P.life[i] > 0 && P.t[i] >= P.delay[i]) { P.x[i] += P.vx[i]; P.y[i] += P.vy[i]; P.vx[i] *= 0.92; P.vy[i] *= 0.92; }
    for (const p of this.pools) if (p !== this.kicks) p.age();
    this.ranks.step(sim); // r5-ranks
    for (let i = 0; i < this.ne; i++) { if (this.eFlash[i] > 0) this.eFlash[i]--; if (this.lockT[i] > 0) this.lockT[i]--; if (this.stunT[i] > 0) this.stunT[i]--; if (this.pipT[i] > 0) this.pipT[i]--; if (this.numT[i] >= 0 && ++this.numT[i] > 48) this.numT[i] = -1; }
    if (this.bloomT >= 0 && ++this.bloomT > 84) this.bloomT = -1;
  }

  /** shot history for trails, keyed on the shot's serial (slots are reused) */
  trails(sim, adv) {
    const S = sim.shots; if (!S) return; const T = CAP.trail;
    for (let i = 0; i < this.ns; i++) {
      const s = S[i]; if (!s.alive) { this.trId[i] = -1; continue; }
      if (this.trId[i] !== s.id) { this.trId[i] = s.id; this.trN[i] = 0; this.trH[i] = 0; }
      if (!adv && this.trN[i]) continue;
      const h = (this.trH[i] + 1) % T; this.trH[i] = h; this.trX[i * T + h] = s.x; this.trY[i * T + h] = s.y; if (this.trN[i] < T) this.trN[i]++;
    }
  }

  /** burning cells: the list, the tick each caught, tails for cells that just burned out, embers, and the four biggest clusters for lights */
  fire(sim) {
    const g = sim.grid; if (!g || !this.gridN) { this.burnN = 0; this.clusterN = 0; return; }
    if (!(g.burning > 0) && !this.prevN) { this.burnN = 0; this.clusterN = 0; return; }
    const st = g.state, L = this.burnList, PB = this.prevB, LA = this.litAt, wt = this.wt, cw = g.cw; let n = 0;
    for (let i = 0; i < st.length; i++) {
      const b = st[i] >= BURN ? 1 : 0;
      if (b) { L[n++] = i; if (!PB[i]) LA[i] = wt; }
      else if (PB[i]) { const T = this.tails, j = T.take(6 + ((hr(i, wt, 5) * 5) | 0)), cx = i % cw, cy = (i / cw) | 0; T.x[j] = cx * 4 + ((cellHash(i) >>> 9) % 4); T.y[j] = cy * 4 + 3; T.sz[j] = hr(i, 1, 9) < 0.5 ? 1 : 0; T.seed[j] = i; }
      PB[i] = b;
    }
    this.burnN = n; this.prevN = n;
    if (n && (this.wt & 1)) { const k = Math.min(2, Math.ceil(n / 24)); for (let q = 0; q < k; q++) { const c = L[(this.rand() * n) | 0], cx = c % g.cw, cy = (c / g.cw) | 0; this.ember(cx * 4 + this.r(0, 4), cy * 4 + this.r(0, 4), this.r(4, 10)); } }
    if (this.wt % 6 !== 0) return;
    const bw = this.bw, BN = this.bucketN, BX = this.bucketX, BY = this.bucketY; BN.fill(0); BX.fill(0); BY.fill(0);
    for (let q = 0; q < n; q++) { const c = L[q], cx = c % g.cw, cy = (c / g.cw) | 0, b = (cy >> 3) * bw + (cx >> 3); BN[b]++; BX[b] += cx * 4 + 2; BY[b] += cy * 4 + 2; }
    this.clusterN = 0; this.clN.fill(0);
    for (let b = 0; b < BN.length; b++) {
      const c = BN[b]; if (c < 3) continue; let j = Math.min(this.clusterN, 3); if (this.clusterN >= 4 && c <= this.clN[3]) continue;
      while (j > 0 && this.clN[j - 1] < c) { this.clN[j] = this.clN[j - 1]; this.clX[j] = this.clX[j - 1]; this.clY[j] = this.clY[j - 1]; j--; }
      this.clN[j] = c; this.clX[j] = BX[b] / c; this.clY[j] = BY[b] / c; if (this.clusterN < 4) this.clusterN++;
    }
  }

  // ------------------------------------------------------------------------ outputs: shake, post, flash, bloom ring, lights
  outputs(sim) {
    const O = this.out, K = this.kicks; let sx = 0, sy = 0;
    for (let i = 0; i < K.n; i++) if (K.life[i] > 0) { const f = 1 - K.t[i] / K.life[i], m = K.mag[i] * f * f; sx += K.dx[i] * m; sy += K.dy[i] * m; }
    K.age();
    const tr = sim.fx && sim.fx.trauma > 0 ? sim.fx.trauma : 0, amp = Math.min(1, tr) ** 1.5 * 7; // was trauma^2 x 5, under which nothing below a shove moved the screen at all (a third blow 0.3 px, a kill 0.4): now a third blow is about 1 px, a kill 1, a hit on Bram 1.5, a shove 2
    if (amp > 0.3) { sx += (this.rand() * 2 - 1) * amp; sy += (this.rand() * 2 - 1) * amp; }
    O.shake.x = Math.max(-6, Math.min(6, Math.round(sx))); O.shake.y = Math.max(-6, Math.min(6, Math.round(sy)));
    if (this.hurtT > 0) this.hurtT--; if (this.flashT > 0) this.flashT--;
    const h = this.hurtT > 16 ? 1 : this.hurtT / 16; O.post.hurt = h; O.post.vignette = Math.round(h * 18 * 100) / 100; O.post.flash = this.flashT > 0 ? this.flashV * (this.flashT / this.flashL) : 0;
    for (let i = 0; i < this.ne; i++) { const f = this.eFlash[i]; O.flash[i] = f <= 0 ? 0 : f > 1 ? 1 : 0.6; }
    O.flashBram = this.flashB > 0 ? 1 : 0; if (this.flashB > 0) this.flashB--; // real ticks, not world steps: the freeze used to hold him white for 15
    if (this.shatT >= 0) { if (this.shatNew) this.shatNew = 0; else if (++this.shatT > 8) this.shatT = -1; }
    if (this.bloomT >= 0) { this.ring.x = this.bloomX; this.ring.y = this.bloomY; this.ring.r = Math.min(150, this.bloomT * 2.2); O.bloomRing = this.ring; } else O.bloomRing = null;
    this.lights(sim);
  }

  cand(pri, kind, x, y, z, r, ramp, step, power, flicker) {
    if (!(power > 0)) return; let i = this.cn;
    if (i >= CAP.cand) { let lo = 0; for (let k = 1; k < CAP.cand; k++) if (this.cPri[k] < this.cPri[lo]) lo = k; if (this.cPri[lo] >= pri) return; i = lo; } else this.cn++;
    this.cPri[i] = pri; this.cKind[i] = kind; this.cX[i] = x; this.cY[i] = y; this.cZ[i] = z; this.cR[i] = r; this.cRamp[i] = ramp; this.cStep[i] = step; this.cPow[i] = power; this.cFl[i] = flicker;
  }
  lights(sim) {
    this.cn = 0; const p = sim.player, px = p ? p.x : 0, py = p ? p.y : 0;
    const M = this.muzzles; for (let i = 0; i < M.n; i++) if (M.life[i] > 0 && M.t[i] < 4) this.cand(100, 'muzzle', M.x[i], M.y[i] + LIFT, LIFT, 64, 'flame', 6, 1.4 * (1 - M.t[i] / 4), 0);
    const B = this.blasts; for (let i = 0; i < B.n; i++) if (B.life[i] > 0) { const f = 1 - B.t[i] / B.life[i]; this.cand(90 + B.stk[i], 'fire', B.x[i], B.y[i], 12, B.r[i] * 2.4, 'flame', 6, (2 + 0.3 * B.stk[i]) * f * f, 0); }
    const S = this.stars;
    for (let i = 0; i < S.n; i++) {
      if (S.life[i] <= 0) continue; const k = S.kind[i], f = 1 - S.t[i] / S.life[i];
      if (k === SK.PARRY) this.cand(110, 'muzzle', S.x[i], S.y[i] + LIFT, LIFT, 60, 'gold', 6, 1.8 * f, 0);
      else if (k === SK.LENS) this.cand(70, 'shot', S.x[i], S.y[i] + LIFT, LIFT, 30, 'danger', 6, 0.9 * f, 0);
      else if (k === SK.HIT || k === SK.HITBIG || k === SK.FLECK) this.cand(40, 'spark', S.x[i], S.y[i] + LIFT, LIFT, k === SK.FLECK ? 12 : 20, 'glim', 6, 0.5 * f, 0);
      else if (k === SK.LICK) this.cand(45, 'flame', S.x[i], S.y[i], 4, 24, 'flame', 6, 0.6 * f, 0.5);
    }
    for (let c = 0; c < this.clusterN; c++) { const n = this.clN[c]; this.cand(60 + Math.min(20, n), 'fire', this.clX[c], this.clY[c], 6, 26 + Math.min(44, n * 1.6), 'flame', 5, 0.55 + Math.min(1, n / 18) * 0.8, 1); }
    this.ranks.lights(sim); // r5-ranks
    if (this.bloomT >= 0) this.cand(120, 'bloom', this.bloomX, this.bloomY, 8, Math.max(12, this.ring.r), 'jade', 5, 1.2 * (1 - this.bloomT / 85), 0);
    const SH = sim.shots;
    if (SH) for (let i = 0; i < SH.length; i++) {
      const s = SH[i]; if (!s.alive) continue; const dd = Math.abs(s.x - px) + Math.abs(s.y - py);
      if (s.kind === 'gold') this.cand(56 - dd / 24, 'shot', s.x, s.y + LIFT, LIFT, 12, 'glim', 6, 0.2, 0); // only the ball to strike lights the ground, and barely: a tight pale-blue touch. The burr is a drawn thing with a dark heart, not a lamp (gate 1: a soft disc round each shot read as engine glow)
      else if (s.kind === 'slug') this.cand(58, 'spark', s.x, s.y + LIFT, LIFT, 22, 'glim', 6, 0.6, 0);
    }
    // the top CAP.lights by priority, written into the reused records
    const out = this.out.lights; let n = 0; this.cUsed.fill(0, 0, this.cn);
    while (n < CAP.lights && n < this.cn) {
      let b = -1; for (let i = 0; i < this.cn; i++) if (!this.cUsed[i] && (b < 0 || this.cPri[i] > this.cPri[b])) b = i; this.cUsed[b] = 1;
      const l = this.lightRec[n]; l.kind = this.cKind[b]; l.x = this.cX[b]; l.y = this.cY[b]; l.z = this.cZ[b]; l.r = this.cR[b]; l.color[0] = this.cRamp[b]; l.color[1] = this.cStep[b]; l.power = this.cPow[b]; l.flicker = this.cFl[b];
      if (this.fault === 'lightkind' && n === 0) l.kind = 'torch';
      out[n++] = l;
    }
    if (out.length !== n) out.length = n;
  }

  // ======================================================================== draw
  draw(scene, sim, ov, alpha = 1) {
    const G = ov.ground, F = ov.fx, P = this.out.particles; P.n = 0;
    // rule C: what the smoke painters put above the actors inside Bram's body box goes under him instead (smoke.js guard)
    const pl = sim && sim.player; GUARD.on = pl && this.fault !== 'cover' ? 1 : 0; GUARD.G = G; GUARD.F = F; if (pl) { GUARD.x = pl.x; GUARD.y = pl.y; }
    this.clearNumbers(sim);
    this.drawDecals(G);
    this.ranks.drawGround(G, sim); // r5-ranks
    this.drawClouds(G, F, sim);
    this.drawShadows(G, sim, alpha); // after the zone, so a shot's shadow falls on the smoke lying there
    this.ranks.drawWarn(G, sim); // r5-ranks
    this.drawPuffs(G, F, 0);
    this.drawBits(P, F);
    this.drawFireGround(G, sim);
    this.drawFireTongues(F, sim);
    this.drawEmbers(F);
    this.drawPuffs(G, F, 1);
    this.drawBlasts(F, 3);
    this.drawRings(G, F);
    this.drawSparks(F);
    this.drawMarks(F, sim);
    this.drawFriendly(F, sim, alpha);
    this.drawMuzzles(F);
    this.drawStars(F);
    this.drawShatter(F);
    this.ranks.drawFx(F, sim); // r5-ranks
    this.drawTells(F, sim);
    this.drawHostile(F, sim, alpha);
    GUARD.on = 0;
    if (scene) { scene.post = this.out.post; scene.bloomRing = this.out.bloomRing; scene.particles = P; }
    return this.out;
  }

  /** the dummy's damage number is never under smoke: a box round it (and its shadow, plus a px of air) where no smoke is drawn */
  clearNumbers(sim) {
    CLEAR.n = 0; const E = sim && sim.enemies; if (!E || this.fault === 'numfog') return;
    for (let i = 0; i < this.ne && CLEAR.n < 8; i++) {
      const e = E[i]; if (!e.alive || this.numT[i] < 0) continue; let v = Math.abs(this.numV[i] | 0), nd = 1; while (v >= 10) { v = (v / 10) | 0; nd++; } const w = nd * 4 - 1;
      const head = e.y - (HEAD[e.kind] || 32), x = Math.round(e.x - w / 2), y = Math.round(head - 4 - Math.min(10, this.numT[i] * 0.4)), k = CLEAR.n++;
      CLEAR.x0[k] = x - 2; CLEAR.y0[k] = y - 2; CLEAR.x1[k] = x + w + 2; CLEAR.y1[k] = y + 7;
    }
  }

  /** a lit one-pixel particle at ground (x, y), height z */
  pt(P, x, y, z, ramp, step, em = 0) { const i = P.n; if (i >= P.cap) return; P.n = i + 1; P.x[i] = Math.floor(x); P.y[i] = Math.floor(y); P.z[i] = z < 0 ? 0 : Math.round(z); P.size[i] = 1; P.ramp[i] = ramp; P.step[i] = step > 7 ? 7 : step; P.em[i] = em; }

  drawDecals(G) {
    const D = this.decals, ash = RID('ash');
    for (let i = 0; i < D.n; i++) {
      if (D.life[i] <= 0) continue; const u = D.t[i] / D.life[i];
      if (this.fault === 'scatter') { // round 1's scorch, kept as the planted fault for the scorch check: one-pixel noise in a ring
        const keep = u < 0.6 ? 0.55 : 0.55 * (1 - (u - 0.6) / 0.4), r = 32, x = Math.round(D.x[i]), y = Math.round(D.y[i]), sd = D.seed[i] | 0, n = Math.round(r * 7);
        for (let k = 0; k < n; k++) { if (rnd(sd, k, 1) >= keep) continue; const a = rnd(sd, k, 2) * TAU, rr = r * (0.62 + 0.34 * Math.sqrt(rnd(sd, k, 3))); G.set(ash, rr > r * 0.8 ? 2 : 1, 0).px(Math.round(x + dcos(a) * rr), Math.round(y + dsin(a) * rr * 0.9)); }
        continue;
      }
      scorchDraw(G, D.k[i] | 0, D.x[i], D.y[i], D.flip[i] > 0, u < 0.4 ? 0 : (u - 0.4) / 0.6, D.seed[i] | 0);
    }
  }

  drawShadows(G, sim, alpha) {
    const S = sim.shots; if (!S) return; G.set('soot', 1, 0);
    for (let i = 0; i < S.length; i++) {
      const s = S[i]; if (!s.alive) continue; const b = s.stop > 0 ? 0 : 1 - alpha, x = Math.round(s.x - s.vx * b), y = Math.round(s.y - s.vy * b) + LIFT;
      if (s.kind === 'hard' || s.kind === 'gold') G.hline(x - 2, x + 1, y).hline(x - 1, x, y + 1);
      else if (s.kind === 'slug') G.hline(x - 1, x, y);
      else G.px(x, y);
    }
  }

  /**
   * the powder cloud on the ground (the sim's zone: where a spark sets off a blast). A low flat drift filled to exactly the sim's radius, its
   * rim a ring of scallops that creep round it and swell or settle one at a time on slow staggered ticks, so the edge churns; lit along its
   * top, shaded along its foot; inside, the ground shows through a loose scatter of small typed curls that drift, and a small typed wisp
   * leaves its top now and then. In the last half second the curls thin out and the rim goes in pieces. Computed, not typed: its radius is the sim's and grows smoothly (16 to 22 px), which no fixed cel can match.
   * Flat tones only, a step under the passing puffs, so it reads as smoke lying on the ground and not as one more puff.
   */
  drawClouds(G, F, sim) {
    const Z = sim.zones; if (!Z) return; const sm = RID('smoke'), M = ZM;
    for (let i = 0; i < Z.length; i++) {
      const z = Z[i]; if (!z.alive) continue; const gen = (z.gen | 0) * 31 + i, r = Math.min(29, z.r), t = z.t | 0, end = z.life < 30 ? z.life / 30 : 1, cx = Math.round(z.x), cy = Math.round(z.y);
      const nb = Math.min(24, Math.max(6, Math.round(TAU * r / 6))), rot = t * 0.006 + hr(gen, 0, 1) * TAU;
      for (let k = 0; k < nb; k++) {
        const a = rot + (k / nb) * TAU + (hr(gen, k, 2) - 0.5) * 0.4, br = 2.5 + ((hr(gen, k, ((t + k * 9) / 20) | 0) * 3) | 0) * 0.6, d = r - br;
        ZB[k * 3] = dcos(a) * d; ZB[k * 3 + 1] = dsin(a) * d; ZB[k * 3 + 2] = br * br;
      }
      const R0 = r - 2.2, R02 = R0 * R0, ext = Math.ceil(r) + 1, w = 2 * ext + 1;
      for (let y = -ext; y <= ext; y++) for (let x = -ext; x <= ext; x++) {
        let in_ = x * x + y * y <= R02;
        for (let k = 0; !in_ && k < nb; k++) { const dx = x - ZB[k * 3], dy = y - ZB[k * 3 + 1]; if (dx * dx + dy * dy <= ZB[k * 3 + 2]) in_ = true; }
        M[(y + ext) * w + x + ext] = in_ ? 1 : 0;
      }
      // the rim: the outermost 2 px of the mask (3 along its foot), lit on top, shaded at the foot; near the end it goes in pieces, a
      // scallop's width at a time. Inside, one flat body step (ZFILL) and a loose scatter of small typed curls that drift slowly sideways
      for (let y = -ext; y <= ext; y++) for (let x = -ext; x <= ext; x++) {
        const q = (y + ext) * w + x + ext; if (!M[q]) continue; const X = cx + x, Y = cy + y;
        const o1 = !M[q - w] || !M[q + w] || !M[q - 1] || !M[q + 1], o2 = !o1 && (!M[q - 2 * w] || !M[q - 2] || !M[q + 2] || !M[q + 2 * w] || (y > 0 && !M[q + 3 * w]));
        if (!o1 && !o2) { // the body: one flat step, so the extent reads as smoke lying there. Near the end it goes in 3 px blocks from the edge in
          if (end < 1) { const bx = (x + 66) / 3 | 0, by = (y + 66) / 3 | 0, ex = bx * 3 - 65 , ey = by * 3 - 65; if (Math.sqrt(ex * ex + ey * ey) / r * 0.7 + hr(bx, by, gen) * 0.3 > end) continue; }
          G.set(sm, ZFILL, GLOW).px(X, Y); continue;
        }
        if (end < 1 && hr(Math.round(datan2(y, x) * 4), 0, gen) > end * 1.2) continue;
        const foot = y > r * 0.35; G.set(sm, foot ? (o1 ? 3 : 4) : y < -r * 0.35 ? (o1 ? 6 : 5) : (o1 ? 5 : 4), GLOW).px(X, Y);
      }
      // inside: over the flat body, a loose scatter of typed wisp strokes (open curves, never rings) on a jittered grid fixed to the
      // cloud, each one turning between two shapes on its own slow tick and drifting sideways with its row; near the end they thin out
      const R1 = (r - 4.5) * (r - 4.5);
      for (let gy = -3; gy <= 3; gy++) for (let gx = -3; gx <= 3; gx++) {
        const h = hr(gen, gx * 7 + gy, 9); if (h < 0.25 || (end < 1 && h < 1 - end * 0.75)) continue;
        const ox = gx * 8 + ((hr(gen, gx, gy) * 5) | 0) - 2 + ((t * (gy & 1 ? 0.05 : -0.04)) | 0), oy = gy * 6 + ((hr(gy, gx, gen) * 3) | 0) - 1;
        const cel = WISP[(((h * 7) | 0) % 3) * 2 + ((((t + ((h * 97) | 0)) / 26) | 0) & 1)], fl = h > 0.7;
        for (let n = 0; n < cel.n; n++) { const x = ox + (fl ? -cel.x[n] : cel.x[n]), y = oy + cel.y[n]; if (x * x + y * y < R1) G.set(sm, cel.step[n], GLOW).px(cx + x, cy + y); }
      }
      if (end < 1) continue;
      const ph = (t + (gen & 31)) % 60; if (ph < 18 && t > 20) { // now and then a small wisp leaves its top (above actors, guarded off Bram)
        const c = 1 + ((ph / 5) | 0); smokeCel(F, PUFF_S[Math.min(4, c)], cx + (hr(gen, (t / 60) | 0, 7) - 0.5) * r, cy - r * 0.6 - ph * 0.4, (gen & 1) === 1);
      }
    }
  }

  drawPuffs(G, F, layer) {
    const P = this.puffs;
    for (let i = 0; i < P.n; i++) {
      if (P.life[i] <= 0 || P.layer[i] !== layer || P.t[i] < P.delay[i]) continue; const k = P.kind[i], H = PHOLD[k], age = P.t[i] - P.delay[i];
      let c = P.c0[i] | 0, s = age; while (c < H.length - 1 && s >= H[c]) { s -= H[c]; c++; }
      smokeCel(layer ? F : G, PCELS[k][c], P.x[i], P.y[i] - age * PRISE[k], P.flip[i] > 0);
    }
  }

  drawBits(P, F) {
    const B = this.bits;
    for (let i = 0; i < B.n; i++) {
      if (B.life[i] <= 0) continue; const k = B.kind[i], left = B.life[i] - B.t[i], x = B.x[i], y = B.y[i], z = B.z[i];
      if (k === BK.DOT) { if (left > 2) this.pt(P, x, y, z, B.flip[i], B.ph[i]); continue; }
      const set = BCELS[k], c = B.rest[i] ? set[set.length - 1] : set[(B.ph[i] | 0) % (set.length - 1)], flip = B.flip[i] > 0;
      const keep = left > 8 ? c.n : left > 4 ? Math.max(1, c.n >> 1) : 1; // ends by shrinking
      if (k === BK.PETAL) { for (let q = 0; q < keep; q++) { F.r = c.ramp[q]; F.s = c.step[q]; F.e = c.em[q]; F.px(flip ? x - c.x[q] : x + c.x[q], y - z + c.y[q]); } continue; } // jade glows: unlit layer
      for (let q = 0; q < keep; q++) this.pt(P, flip ? x - c.x[q] : x + c.x[q], y, z - c.y[q], c.ramp[q], c.step[q], c.em[q]);
    }
  }

  /** the visible cell range of a layer */
  cells(O, g) { const R = this.cr; R[0] = Math.max(0, ((O.cx / 4) | 0) - 2); R[1] = Math.min(g.cw - 1, (((O.cx + O.w) / 4) | 0) + 2); R[2] = Math.max(0, ((O.cy / 4) | 0) - 1); R[3] = Math.min(g.ch - 1, (((O.cy + O.h) / 4) | 0) + 4); return R; }

  /** the floor under a fire: a few ember pixels per burning cell (more where it is young), on the ground layer under bodies. No fill */
  drawFireGround(G, sim) {
    const g = sim.grid; if (!g || !this.burnN) return; const st = g.state, cw = g.cw, wt = this.wt, R = this.cells(G, g);
    for (let cy = R[2]; cy <= R[3]; cy++) for (let cx = R[0]; cx <= R[1]; cx++) {
      const i = cy * cw + cx; if (st[i] < BURN) continue; const bx = cx * 4, by = cy * 4, h = cellHash(i);
      if (this.fault === 'cells') { G.set('flame', 3, 60).rect(bx, by, 4, 4); continue; }
      if (this.fault === 'checker') { G.set('flame', 1, 30).rect(bx, by, 4, 4); for (let q = 0; q < 3; q++) { const v = (h >>> (q * 5)) & 15; G.set('flame', (v & 1) ? 5 : 3, 130).px(bx + (v & 3), by + (v >> 2)); } continue; }
      const age = wt - this.litAt[i], k = age < 30 ? 2 : age < 70 || (h & 1) ? 1 : 0;
      if (age > 30 && (h >>> 27) < 9) { G.set('soot', (h >>> 29) & 1 ? 5 : 6, 0).px(bx + ((h >>> 11) & 3), by + 3); if (age > 60 && (h & 2)) G.px(bx + ((h >>> 14) & 3), by + 1); } // charred stubble: grounds the tongues on straw
      for (let q = 0; q < k; q++) {
        const v = (h >>> (q * 6 + 3)) & 15; if (((wt >> 3) + q + (h >>> 22)) % 4 === 0) continue;
        G.set('flame', age < 30 ? (q ? 3 : 4) : age < 70 ? 3 : 2, age < 30 ? 120 : 60).px(bx + (v & 3), by + (v >> 2));
      }
    }
  }

  /** upright tongues standing on burning cells: tall at the leading edge, short and guttering behind, none on many cells; plus burnout tails and wisps */
  drawFireTongues(F, sim) {
    const g = sim.grid, wt = this.wt, T = this.tails;
    const wstep = (wt / 150) | 0, wv = hr(this.seed, wstep, 17), wind = wv < 0.4 ? -1 : wv > 0.66 ? 1 : 0;
    for (let j = 0; j < T.n; j++) { // a cell that burned out: its last small tongue shrinks away
      if (T.life[j] <= 0) continue; const u = T.t[j] / T.life[j], h = cellHash(T.seed[j] | 0), x = T.x[j], y = T.y[j];
      if (u < 0.4) F.cel(TONGUE[T.sz[j]][wind ? 1 : 0][(h >>> 3) & 3], x, y, wind < 0);
      else if (u < 0.75) F.cel(TONGUE[0][wind ? 1 : 0][((wt >> 2) + h) & 3], x, y, wind < 0);
      else { F.set('flame', 4, 100).px(x, y); if (u < 0.88) F.set('flame', 3, 70).px(x + wind, y - 2); }
    }
    if (!g || !this.burnN) return; const st = g.state, mat = g.mat, bt = g.burnT, cw = g.cw, ch = g.ch, R = this.cells(F, g);
    for (let cy = R[2]; cy <= R[3]; cy++) for (let cx = R[0]; cx <= R[1]; cx++) {
      const i = cy * cw + cx; if (st[i] < BURN) continue;
      let front = false, back = false;
      for (let q = 0; q < 4; q++) {
        const x = cx + (q === 0 ? -1 : q === 1 ? 1 : 0), y = cy + (q === 2 ? -1 : q === 3 ? 1 : 0); if (x < 0 || y < 0 || x >= cw || y >= ch) continue;
        const k = y * cw + x; if (st[k] === 0 && mat[k] === GRASS) front = true; else if (st[k] === ASH) back = true;
      }
      const h = cellHash(i), age = wt - this.litAt[i], left = bt ? bt[i] : (st[i] - BURN) * 2;
      let sz = front ? (age < 40 ? 3 : 2) : age < 24 ? 2 : back ? 0 : 1, p = front ? 0.55 : age < 24 ? 0.26 : back ? 0.07 : 0.1;
      if ((h & 7) === 0) sz--; if (left < 24 && sz > 1) sz = 1; if (left < 10) sz = 0;
      let x = cx * 4 + ((h >>> 9) % 4); const y = cy * 4 + 2 + ((h >>> 18) & 1);
      if (cy > 0 && st[i - cw] >= BURN && ((cellHash(i - cw) >>> 9) % 4) === x - cx * 4) x += (x & 3) < 2 ? 2 : -2; // never stack on the tongue above: their sides would line up
      if (age > 50 && ((wt + (h >>> 5)) % 56) < 18 && (h >>> 26) < 4) { const ph = (wt + (h >>> 5)) % 56, wy = y - 7 - ph * 0.5; F.set('smoke', ph < 9 ? 5 : 4, 0).px(x + wind * (ph >> 3), wy); if (ph < 12) F.px(x + wind * (ph >> 3), wy - 2); }
      if (sz < 0 || hr(i, 3, 3) >= p) continue;
      const hold = 4 + ((h >>> 4) & 3), fr = ((((wt + ((h >>> 8) & 31)) / hold) | 0) + (h >>> 13)) & 3, lean = wind !== 0 && (sz >= 2 || (h & 3) !== 0) ? 1 : 0;
      F.cel(TONGUE[sz][lean][fr], x, y, lean ? wind < 0 : ((h >>> 20) & 1) === 1);
      if (this.fault === 'tall') F.set('flame', 3, 80).px(x, y - 19);
    }
  }

  drawEmbers(F) {
    const E = this.embers;
    for (let i = 0; i < E.n; i++) { if (E.life[i] <= 0) continue; const u = E.t[i] / E.life[i]; F.set('flame', u < 0.35 ? 6 : u < 0.7 ? 4 : 2, u < 0.35 ? 200 : 110).px(E.x[i], E.y[i] - E.z[i]); }
  }

  /** part 1 the body (spikes, fireball, chunks), 2 the shock ring, 3 both (the checks draw the parts apart) */
  drawBlasts(F, part) {
    const B = this.blasts, f = this.fault;
    hold(F); // rule C: a blast on Bram burns behind him (smoke.js)
    for (let i = 0; i < B.n; i++) {
      if (B.life[i] <= 0) continue; const t = B.t[i] | 0, r = B.r[i], x = Math.round(B.x[i]), y = Math.round(B.y[i]), sd = B.seed[i] | 0, n = B.stk[i] | 0;
      if (part & 2) blastRing(F, x, y, r, n, sd, t, f);
      if (part & 1) blastBody(this.scratch, F, x, y, r, n, sd, t, f);
    }
    pass(F);
  }

  drawRings(G, F) {
    const P = this.rings;
    for (let i = 0; i < P.n; i++) {
      if (P.life[i] <= 0) continue; const u = P.t[i] / P.life[i], r = P.r0[i] + (P.r1[i] - P.r0[i]) * (1 - (1 - u) * (1 - u)), sd = P.seed[i] | 0;
      if (P.kind[i] === RK.PARRY) { const v = P.t[i] / P.life[i], rr = P.r0[i] + (P.r1[i] - P.r0[i]) * (1 - (1 - v) * (1 - v)); brokenRing(F, P.x[i], P.y[i], Math.round(rr), v < 0.25 ? 3 : v < 0.6 ? 2 : 1, 8, 1.1 - v * 0.8, sd, 'glim', v < 0.5 ? 7 : 5, 6, 200); } // out of the freeze frame itself: thick, then thinning
      else brokenRing(G, P.x[i], P.y[i], Math.round(r), 1, 9, 1.1 - u, sd, 'loam', 6, 5, 0);
    }
  }

  drawMuzzles(F) {
    const M = this.muzzles;
    for (let i = 0; i < M.n; i++) { if (M.life[i] <= 0) continue; const c = celAt(M.t[i]); if (c < 0) continue; F.cel(FLASH[M.d[i]][c], M.x[i], M.y[i]); }
  }

  drawSparks(F) {
    const S = this.sparks;
    for (let i = 0; i < S.n; i++) {
      if (S.life[i] <= 0) continue; const u = S.t[i] / S.life[i], big = S.big[i], tl = big === 1 ? 2.4 : 1.6, x = S.x[i], y = S.y[i] - S.z[i], tx = x - S.vx[i] * tl, ty = y - (S.vy[i] - S.vz[i]) * tl;
      const ramp = big === 2 ? 'flame' : 'glim', em = big === 2 ? 200 : 220;
      if (u < 0.6) F.set(ramp, big === 2 ? 4 : big === 1 ? 6 : 5, em >> 1).line(tx, ty, x, y);
      F.set(ramp, u < 0.5 ? 7 : u < 0.8 ? 6 : 4, em); if (big === 1 && u < 0.5) F.rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); else F.px(x, y); // a big spark is a 2x2 head on a long tail: one pixel on a hairline did not read at 1x
    }
  }

  drawStars(F) {
    const S = this.stars;
    for (let i = 0; i < S.n; i++) {
      if (S.life[i] <= 0) continue; const k = S.kind[i], t = S.t[i] | 0, x = S.x[i], y = S.y[i];
      if (k === SK.FLECK) { if (t === 0) bars(F, x, y, 2, 'glim', 7, 255); else F.set('glim', 6, 180).px(x, y); continue; }
      const set = SCELS[k], c = Math.min(set.length - 1, (t / SHOLD[k]) | 0);
      if (k === SK.PARRY) { parryStar(F, x, y, c, t); continue; }
      if ((k === SK.HIT || k === SK.HITBIG) && t < 2) bars(F, x, y, (k === SK.HITBIG ? 9 : 7) - t * 3, 'glim', 7, 255); // the contact: a 15 px (19 for the third) four-point burst for two ticks, over the typed star
      F.cel(set[c], x, y);
      if (this.fault === 'ramp' && k === SK.HIT) F.set('gold', 6, 0).px(x, y - 5);
    }
  }

  /** the shot that hit Bram breaks on him: a ring and shards thrown on past his chest, in the shot's own colour (only a shot does this: a slam, a blast and fire have their own pictures). On real ticks, so the freeze is not a dead picture */
  drawShatter(F) {
    const t = this.shatT; if (!(t >= 0) || t > 8) return;
    const x = this.shatX, y = this.shatY, d = this.shatD, sd = this.shatSeed | 0;
    if (t < 6) brokenRing(F, x, y, Math.round(5 + t * 3), t < 2 ? 2 : 1, 7, 1.05 - t * 0.13, sd, 'danger', t < 3 ? 7 : 5, 5, 220);
    for (let k = 0; k < 8; k++) {
      if (t > 4 + (k & 3)) continue; // they drop out one by one
      const a = d + (k - 3.5) * 0.36 + (rnd(sd, k) - 0.5) * 0.3, r = 5 + t * (2.4 + rnd(sd, k, 7) * 1.6), s = t < 3 ? 3 : 2;
      F.set('danger', t < 2 ? 7 : 6, 220).rect(Math.round(x + dcos(a) * r) - (s >> 1), Math.round(y + dsin(a) * r * 0.8) - (s >> 1), s, s);
    }
  }

  drawMarks(F, sim) {
    const E = sim.enemies; if (!E) return; const wt = this.wt;
    for (let i = 0; i < this.ne; i++) {
      const e = E[i]; if (!e.alive) continue; const head = e.y - (HEAD[e.kind] || 32), cy = e.y - (e.lift || LIFT);
      const n = e.powder | 0;
      if (n > 0 && e.state !== 'die') {
        const m = 3 + n * 3, rx = (e.r || 7) + 4, ry = rx * 0.45;
        for (let k = 0; k < m; k++) { const a = wt * 0.07 * (k & 1 ? 1 : -0.8) + (k / m) * TAU, sx = e.x + dcos(a) * rx, sy = cy + dsin(a) * ry + ((k * 5) % 7) - 3; F.set('soot', k % 3 === 0 ? 4 : 1, 0).px(sx, sy); }
        const pop = this.pipT[i] > 0 ? 1 : 0;
        for (let k = 0; k < n; k++) { const px = Math.round(e.x - (n - 1) * 2.5 + k * 5), py = Math.round(head - 5 - (pop && k === n - 1 ? 1 : 0)); F.set('soot', 0, 0).hline(px - 1, px + 1, py).vline(px, py - 1, py + 1); F.set('soot', 1, 0).px(px, py); F.set('soot', 6, 0).px(px, py - 1); if (pop && k === n - 1) F.set('soot', 5, 0).px(px + 1, py - 1); }
      }
      if (this.stunT[i] > 0 && e.state !== 'die') { for (let k = 0; k < 3; k++) { const a = wt * 0.16 + (k / 3) * TAU; F.cel(STUN_STAR[((wt >> 3) + k) & 1], e.x + dcos(a) * 8, head - 2 + dsin(a) * 2.5); } }
      if (this.numT[i] >= 0) this.drawNumber(F, this.numV[i], e.x, head - 4 - Math.min(10, this.numT[i] * 0.4), this.numT[i]);
    }
  }

  drawNumber(F, v, x, y, t) {
    const s = String(v | 0), w = s.length * 4 - 1; x = Math.round(x - w / 2); y = Math.round(y);
    const brk = t > 40 ? (t - 40) / 8 : 0;
    for (let i = 0; i < s.length; i++) {
      const g = s.charCodeAt(i) - 48; if (g < 0 || g > 9) continue; const bits = DIG[g];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) { if (!bits[r * 3 + c]) continue; const px = x + i * 4 + c, py = y + r; if (brk > 0 && rnd(px, py, t >> 1) < brk) continue; F.set('soot', 0, 0).px(px + 1, py + 1); }
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) { if (!bits[r * 3 + c]) continue; const px = x + i * 4 + c, py = y + r; if (brk > 0 && rnd(px, py, t >> 1) < brk) continue; F.set('paper', 7, 60).px(px, py); }
    }
  }

  drawFriendly(F, sim, alpha) {
    const S = sim.shots; if (!S) return; const T = CAP.trail;
    for (let i = 0; i < S.length; i++) {
      const s = S[i]; if (!s.alive || !s.friendly) continue; const b = s.stop > 0 ? 0 : 1 - alpha, x = s.x - s.vx * b, y = s.y - s.vy * b;
      if (s.kind === 'pellet') { const sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1, f = Math.min(1, (this.trN[i] - 1) * sp / 5), ux = s.vx / sp * f, uy = s.vy / sp * f; F.set('glim', 4, 90).line(x - ux * 5, y - uy * 5, x - ux * 2, y - uy * 2); F.set('glim', 6, 180).line(x - ux * 2, y - uy * 2, x, y); F.set('glim', 7, 255).px(x, y); continue; }
      if (s.kind === 'mote') { const sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1; F.set('glim', 5, 140).line(x - s.vx / sp * 4, y - s.vy / sp * 4, x, y); bars(F, x, y, 1, 'glim', 7, 255); continue; }
      if (s.kind === 'slug') this.drawSlug(F, i, x, y, T);
    }
  }

  /** the struck-back slug: cool white, a long trail that tapers from 3 px to dashes */
  drawSlug(F, i, x, y, T) {
    const n = this.trN[i], h = this.trH[i]; let ax = x, ay = y;
    for (let k = 1; k < n; k++) {
      const j = (h - k + T) % T, bx = this.trX[i * T + j], by = this.trY[i * T + j], u = k / (T - 1);
      if (u > 0.7 && (k & 1)) { ax = bx; ay = by; continue; }
      const w = u < 0.25 ? 3 : u < 0.5 ? 2 : 1, st = u < 0.25 ? 6 : u < 0.5 ? 5 : u < 0.75 ? 4 : 3;
      F.set('glim', st, Math.round(200 * (1 - u))).wedge(ax, ay, bx, by, w, Math.max(1, w - 1)); ax = bx; ay = by;
    }
    x = Math.round(x); y = Math.round(y); F.set('glim', 5, 200).disc(x, y, 2); F.set('glim', 7, 255).rect(x - 1, y - 1, 2, 2);
  }

  drawTells(F, sim) {
    const E = sim.enemies; if (!E) return; const room = sim.room, tick = sim.tick | 0;
    for (let i = 0; i < this.ne; i++) {
      if (!this.tellOn[i]) continue; const e = E[i]; if (!e.alive || (e.state && e.state !== 'aim')) { this.tellOn[i] = 0; continue; }
      const a0 = e.state === 'aim' && e.aimA !== undefined && (e.aimA !== 0 || e.locked) ? e.aimA : this.tellDir[i];
      const a = a0 + (this.eFlash[i] > 0 && !(this.lockT[i] > 0) ? ((this.wt & 1) ? 0.15 : -0.15) : 0), ux = dcos(a), uy = dsin(a), ex = e.x, ey = e.y - (e.lift || LIFT); // a blow rattles his aim line for as long as he is white (the sim's aim does not move; the lock line never rattles)
      const x0 = ex + ux * 8, y0 = ey + uy * 8; let L = 220;
      if (room) for (let s = 8; s < 220; s += 4) if (blocksShot(tileAtPx(room, x0 + ux * s, y0 + uy * s + LIFT))) { L = s; break; }
      const x1 = x0 + ux * L, y1 = y0 + uy * L, span = Math.max(1, this.tellLock[i] - this.tellStart[i]), p = Math.min(1, Math.max(0, (tick - this.tellStart[i]) / span));
      if (this.lockT[i] > 0) { F.set('danger', 7, 255).line(x0, y0, x1, y1); F.set('danger', 6, 200).line(x0 + uy, y0 - ux, x1 + uy, y1 - ux); continue; }
      if (p >= 1) { F.set('danger', 5, 170).line(x0, y0, x1, y1); continue; }
      const off = Math.max(1, Math.round(7 - 6 * p)); F.set('danger', 4, 130).line(x0, y0, x1, y1, 3, off, -this.wt);
    }
  }

  drawHostile(F, sim, alpha) {
    const S = sim.shots; if (!S) return; const wt = this.wt;
    for (let i = 0; i < S.length; i++) {
      const s = S[i]; if (!s.alive || s.friendly) continue; const b = s.stop > 0 ? 0 : 1 - alpha, ph = wt + (s.id | 0) * 5; let x = Math.round(s.x - s.vx * b), y = Math.round(s.y - s.vy * b);
      if (this.mzId[i] === s.id) { const k = Math.min(1, 1 - (wt - this.mzT[i] - b) / MUZ_T); if (k > 0) { x = Math.round(x + this.mzX[i] * k); y = Math.round(y + this.mzY[i] * k); } else this.mzId[i] = -1; } // a pistol's shot leaves the muzzle and drops to its aim line (draw only: the sim's shot and its shadow are where they were)
      if (s.kind === 'gold') { // the one to strike back (the sim's kind is still 'gold'): a pale ball in a turning gold ring, two quiet dots behind it
        const sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy), ux = sp > 0.01 ? s.vx / sp : 0, uy = sp > 0.01 ? s.vy / sp : 1, flown = this.trN[i] * sp;
        if (flown >= 18) F.set('glim', 4, 30).px(Math.round(x - ux * 17), Math.round(y - uy * 17));
        if (flown >= 13) { const tx = Math.round(x - ux * 13), ty = Math.round(y - uy * 13); F.set('glim', 5, 40).rect(tx - 1, ty - 1, 2, 2); }
        F.cel(BALL, x, y);
        F.set('gold', 6, 80).ring(x, y, 9, 8, 5, (ph >> 1) % 13);
      } else F.cel(BURR[(ph >> 2) & 1], x, y);
    }
  }
}

/** the parry star, painted to size: c 0 a big gold star with a white heart, 1 white arms over gold and a hollow heart, 2 broken white points */
function parryStar(F, x, y, c, t) {
  x = Math.round(x); y = Math.round(y);
  if (c === 0) {
    const L = t === 0 ? 13 : 12;
    F.set('gold', 4, 200).hline(x - L, x + L, y).vline(x, y - L, y + L);
    F.set('gold', 6, 240).hline(x - 7, x + 7, y - 1).hline(x - 7, x + 7, y + 1).vline(x - 1, y - 7, y + 7).vline(x + 1, y - 7, y + 7).hline(x - L + 2, x + L - 2, y).vline(x, y - L + 2, y + L - 2);
    F.set('gold', 6, 240).hline(x - 3, x + 3, y - 2).hline(x - 3, x + 3, y + 2).vline(x - 2, y - 3, y + 3).vline(x + 2, y - 3, y + 3);
    for (let k = 1; k <= 3; k++) { F.set('gold', 5, 210).px(x - k - 1, y - k - 1).px(x + k + 1, y - k - 1).px(x - k - 1, y + k + 1).px(x + k + 1, y + k + 1); }
    F.set('glim', 7, 255).rect(x - 1, y - 1, 3, 3).hline(x - 5, x + 5, y).vline(x, y - 5, y + 5);
    return;
  }
  if (c === 1) {
    F.set('gold', 6, 230).hline(x - 10, x - 3, y).hline(x + 3, x + 10, y).vline(x, y - 10, y - 3).vline(x, y + 3, y + 10);
    F.set('glim', 7, 255).hline(x - 8, x - 2, y).hline(x + 2, x + 8, y).vline(x, y - 8, y - 2).vline(x, y + 2, y + 8);
    F.set('glim', 6, 200).px(x - 2, y - 2).px(x + 2, y - 2).px(x - 2, y + 2).px(x + 2, y + 2);
    return;
  }
  F.set('glim', 7, 230).px(x - 9, y).px(x + 9, y).px(x, y - 9).px(x, y + 9).px(x - 6, y).px(x + 6, y).px(x, y - 6).px(x, y + 6);
  F.set('glim', 5, 140).px(x - 4, y - 4).px(x + 4, y - 4).px(x - 4, y + 4).px(x + 4, y + 4);
}

// 3x5 digits for the dummy's damage number: the shapes of src/shell/font.js, kept here because the number is outlined and breaks up per pixel
const DIG = ['111101101101111', '010110010010111', '110001010100111', '110001010001110', '101101111001001', '111100110001110', '011100111101111', '111001010010010', '111101111101111', '111101111001110'].map((s) => Array.from(s, (c) => c === '1'));
export { LIGHT_KINDS };
