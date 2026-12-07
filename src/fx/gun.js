// The blunderbuss's effects, round 5, apart from the flash cels (muzzle.js): pellets, the pellet's hit, the casing that stays on the floor,
// the muzzle's smoke, the dry click and the hanging powder cloud. DOM-free. Fixed pools, nothing allocated after construction.
// Randomness: the fx seed's own named stream ('fx-gun'), used in the event handlers alone; drawing is a pure function of state and hashes.
//
//   Fx owns one Gun: gun.fire(e) gun.dry(e) gun.hit(e) gun.wall(e) on events; gun.step() each world tick; gun.reset() on a room change.
//   Drawing: drawPuffs(F) first on the fx layer (under every other effect, pellets included), drawGround(G) the casings, drawOver(F) the pellet heads, hit stars
//   and sparks, drawPellet(F, ..) one pellet's tail (its head is queued for drawOver), drawZones(G, sim) the hanging clouds.
import { Pool } from './pool.js';
import { Rng } from '../core/rng.js';
import { dcos, dsin, TAU, PI } from '../core/math.js';
import { hr } from './blast.js';
import { smokeCel, GUARD, GLOW } from './smoke.js';
import { PELLET_STAR, CASE_AIR, CASE_REST, GUN_PUFF, GUN_PUFF_HOLD, DRY_PUFF, DRY_HOLD, ZONE_PUFF, ZONE_PUFF_AREA } from './cels-gun.js';

const LIFT = 14; // chest height of shots: the muzzle is this far above the floor
/** the casing's flight, per tick from the throw: height above the floor, and ground distance along the throw. It lands at 7, bounces, lands at
 *  11, hops once more, lands at 14 and lies still from 15: two bounces inside 16 ticks */
const CZ = [12, 13, 13, 12, 10, 7, 3, 0, 2, 3, 2, 0, 1, 1, 0, 0];
const CD = [0, 1.5, 3, 4.5, 6, 7.4, 8.8, 10, 10.9, 11.7, 12.4, 13, 13.4, 13.7, 13.9, 14];
export const CASE_T = CZ.length;
/** casings kept on the floor per room (a ring: the oldest goes) */
export const KEEP = 96;
/** what one shot may spawn at its pellets' hits, over all seven: stars and sparks */
export const IMPACT = { stars: 4, sparks: 9 };
const PUFF_LIFE = GUN_PUFF_HOLD.reduce((a, b) => a + b, 0), DRY_LIFE = DRY_HOLD.reduce((a, b) => a + b, 0);
const ZN = new Int8Array(10); // the zone painter's size per puff, reused

export class Gun {
  constructor(seed, fault) {
    this.fault = fault; this.rng = new Rng(seed, 'fx-gun');
    this.puffs = new Pool(12, 'kind x y vx vy delay flip');
    this.headX = new Int16Array(64); this.headY = new Int16Array(64); this.headN = 0; // pellet heads queued by drawPellet, drawn by drawOver
    this.sparks = new Pool(32, 'x y vx vy');
    this.stars = new Pool(12, 'x y');
    this.cases = new Pool(8, 'x y ca sa k flip');
    this.keepX = new Float32Array(KEEP); this.keepY = new Float32Array(KEEP); this.keepK = new Uint8Array(KEEP); this.keepN = 0; this.keepH = 0;
    this.budS = 0; this.budK = 0;
    this.reset();
  }
  reset() { this.puffs.clear(); this.sparks.clear(); this.stars.clear(); this.cases.clear(); this.keepN = 0; this.keepH = 0; this.budS = 0; this.budK = 0; }
  rand() { return this.fault === 'random' ? Math.random() : this.rng.next(); }
  r(a, b) { return a + (b - a) * this.rand(); }

  // ------------------------------------------------------------------ events
  /** the shot: a casing thrown to the gun's side, two puffs off the line of fire; a fresh impact budget for its pellets */
  fire(e) {
    const x = e.x, y = e.y, d = e.dir, c = dcos(d), s = dsin(d);
    this.budS = IMPACT.stars; this.budK = IMPACT.sparks;
    const C = this.cases, i = C.take(CASE_T), a = d + PI / 2 + 0.45 + this.r(-0.25, 0.25); // to his right of the aim, a little back
    C.x[i] = x - c * 6; C.y[i] = y + LIFT - s * 4; C.ca[i] = dcos(a); C.sa[i] = dsin(a) * 0.6; C.k[i] = (this.rand() * CASE_REST.length) | 0; C.flip[i] = this.rand() < 0.5 ? 1 : 0;
    const side = this.rand() < 0.5 ? 1 : -1, px = -s, py = c; // the perpendicular of the aim
    this.puff(0, x + c * 5 + px * side * 2, y + s * 4 + py * side * 2, px * side * 0.32, py * side * 0.2 - 0.12, 1, side < 0);
    this.puff(0, x + c * 12 - px * side * 2, y + s * 9 - py * side * 2, -px * side * 0.28, -py * side * 0.18 - 0.1, 3, side > 0);
  }
  /** the empty gun: a pinch of smoke and nothing else */
  dry(e) { this.puff(1, e.x, e.y, 0, -0.08, 0, this.rand() < 0.5); }
  /** a pellet struck a body: a small hard star, two or three sparks on along its line, inside the shot's budget */
  hit(e) {
    if (this.fault === 'flood') this.budS = this.budK = 99; // the impact cap check's planted fault
    if (this.budS > 0) { this.budS--; const j = this.stars.take(4); this.stars.x[j] = e.x; this.stars.y[j] = e.y; }
    const n = Math.min(this.budK, this.rand() < 0.5 ? 2 : 3); this.budK -= n;
    for (let k = 0; k < n; k++) this.spark(e.x, e.y, e.dir + this.r(-0.5, 0.5), this.r(1.8, 3.2), (this.r(5, 8)) | 0);
  }
  /** a pellet met a wall: two sparks thrown back off it, inside the same budget; no star, no smoke */
  wall(e) {
    const n = Math.min(this.budK, 2); this.budK -= n;
    for (let k = 0; k < n; k++) this.spark(e.x, e.y, this.r(0, TAU), this.r(1, 2), (this.r(4, 6)) | 0);
  }
  spark(x, y, a, sp, life) { const P = this.sparks, i = P.take(life); P.x[i] = x; P.y[i] = y; P.vx[i] = dcos(a) * sp; P.vy[i] = dsin(a) * sp * 0.8; }
  puff(kind, x, y, vx, vy, delay, flip) {
    if (this.fault === 'linger') delay += 40; // the smoke budget check's planted fault reaches the gun's smoke too
    const P = this.puffs, i = P.take((kind ? DRY_LIFE : PUFF_LIFE) + delay); P.kind[i] = kind; P.x[i] = x; P.y[i] = y; P.vx[i] = vx; P.vy[i] = vy; P.delay[i] = delay; P.flip[i] = flip ? 1 : 0;
  }

  // ------------------------------------------------------------------ one world tick
  step() {
    const P = this.puffs; for (let i = 0; i < P.n; i++) if (P.life[i] > 0 && P.t[i] >= P.delay[i]) { P.x[i] += P.vx[i]; P.y[i] += P.vy[i]; P.vx[i] *= 0.9; P.vy[i] *= 0.9; }
    const S = this.sparks; for (let i = 0; i < S.n; i++) if (S.life[i] > 0) { S.x[i] += S.vx[i]; S.y[i] += S.vy[i]; S.vx[i] *= 0.8; S.vy[i] *= 0.8; }
    const C = this.cases; for (let i = 0; i < C.n; i++) if (C.life[i] > 0 && C.t[i] === CASE_T - 1 && this.fault !== 'sweep') { // 'sweep': the casing check's planted fault // it lies still: onto the floor for the room
      const h = this.keepH; this.keepX[h] = C.x[i] + C.ca[i] * CD[CASE_T - 1]; this.keepY[h] = C.y[i] + C.sa[i] * CD[CASE_T - 1]; this.keepK[h] = (C.k[i] | 0) + (C.flip[i] ? 8 : 0);
      this.keepH = (h + 1) % KEEP; if (this.keepN < KEEP) this.keepN++;
    }
    P.age(); S.age(); this.stars.age(); C.age();
  }

  // ------------------------------------------------------------------ drawing
  /** the muzzle's smoke and the dry click, on the fx layer through the hero guard (smoke.js), drawn before any other effect */
  drawPuffs(F) {
    const P = this.puffs;
    for (let i = 0; i < P.n; i++) {
      if (P.life[i] <= 0 || P.t[i] < P.delay[i]) continue; const set = P.kind[i] ? DRY_PUFF : GUN_PUFF, H = P.kind[i] ? DRY_HOLD : GUN_PUFF_HOLD;
      let c = 0, s = P.t[i] - P.delay[i]; while (c < H.length - 1 && s >= H[c]) { s -= H[c]; c++; }
      smokeCel(F, set[c], P.x[i], P.y[i], P.flip[i] > 0);
    }
  }
  /** casings on the ground layer: those in the air (lifted by their height), then every one lying in the room */
  drawGround(G) {
    for (let k = 0; k < this.keepN; k++) { const j = (this.keepH - 1 - k + KEEP) % KEEP, q = this.keepK[j]; G.cel(CASE_REST[q & 7], this.keepX[j], this.keepY[j], q >= 8); }
    const C = this.cases;
    for (let i = 0; i < C.n; i++) {
      if (C.life[i] <= 0) continue; const t = C.t[i] | 0, d = CD[t], x = C.x[i] + C.ca[i] * d, y = C.y[i] + C.sa[i] * d;
      G.cel(CZ[t] > 0 ? CASE_AIR[(t + (C.k[i] | 0)) & 3] : CASE_REST[C.k[i] | 0], x, y - CZ[t], C.flip[i] > 0);
    }
  }
  /** the pellets' hit stars and their sparks, over the shots */
  drawOver(F) {
    for (let i = 0; i < this.headN; i++) F.set('glim', 7, 255).rect(this.headX[i], this.headY[i], 2, 2);
    this.headN = 0;
    const S = this.stars; for (let i = 0; i < S.n; i++) if (S.life[i] > 0) F.cel(PELLET_STAR[S.t[i] < 2 ? 0 : 1], S.x[i], S.y[i]);
    const K = this.sparks;
    for (let i = 0; i < K.n; i++) {
      if (K.life[i] <= 0) continue; const x = K.x[i], y = K.y[i], tx = x - K.vx[i] * 1.2, ty = y - K.vy[i] * 1.2, left = K.life[i] - K.t[i];
      F.set('glim', left > 2 ? 5 : 4, 150).line(tx, ty, x, y); F.set('glim', left > 2 ? 7 : 6, 255).px(x, y);
    }
  }
  /** one pellet: a 2 x 2 white head and a darker tail, 11 px long in its first two ticks, 7 after (never longer than it has flown) */
  drawPellet(F, x, y, vx, vy, age) {
    const sp = Math.sqrt(vx * vx + vy * vy) || 1, ux = vx / sp, uy = vy / sp, L = Math.min(age <= 2 ? 11 : 7, age * 5), m = L * 0.55;
    if (L > 2) { F.set('glim', 3, 60).line(x - ux * m, y - uy * m, x - ux * L, y - uy * L); F.set('glim', 4, 110).line(x - ux * 1.5, y - uy * 1.5, x - ux * m, y - uy * m); }
    const hx = Math.round(x - 0.5), hy = Math.round(y - 0.5);
    // the head waits for drawOver, so no pellet's tail is drawn over another's head (seven close tails read as a lattice otherwise)
    if (this.headN < 64) { this.headX[this.headN] = hx; this.headY[this.headN] = hy; this.headN++; } else F.set('glim', 7, 255).rect(hx, hy, 2, 2);
  }

  /**
   * The hanging powder cloud (the sim's zone, where a spark sets off a blast): 6 to 10 small separate puffs that mark its footprint, most on
   * the rim and one or two inside, sized so together they cover under a third of the disc, each bobbing a pixel on its own clock. On the
   * ground layer under the actors, and none is drawn over Bram's body box. In its last half second they drop out one by one.
   * Pure: everything comes from hashes of the zone's generation and index and its own clock.
   */
  drawZones(G, sim) {
    const Z = sim.zones; if (!Z) return;
    for (let i = 0; i < Z.length; i++) {
      const z = Z[i]; if (!z.alive) continue; const gen = (z.gen | 0) * 31 + i, r = z.r, t = z.t | 0, cx = z.x, cy = z.y;
      // how many on the rim, and how big: each rim puff fits its share of the rim with a gap (they never touch, even bobbing); inside, one or
      // two small ones, clear of the rim and of each other, where there is room
      const coin = this.fault === 'coin', N0 = coin ? 10 : 6 + ((hr(gen, 0, 41) * 5) | 0);
      let Nr = N0 - (N0 >= 8 ? 2 : 1); const fit = (sz) => ZONE_PUFF[sz].w + 3 <= (TAU / Nr - 0.12) * (r - (ZONE_PUFF[sz].w >> 1) - 1);
      let top = coin || r >= 17 ? 2 : r >= 13 ? 1 : 0; // the size the radius wants; fewer rim puffs before smaller ones
      while (!coin && Nr > 5 && !fit(top)) Nr--;
      while (!coin && top > 0 && !fit(top)) top--;
      const rin = r - ZONE_PUFF[top].w - 7, Ni = coin ? 10 - Nr : rin < 0 ? 0 : rin < 4 || N0 < 8 ? 1 : 2, N = Nr + Ni;
      let area = 0; for (let k = 0; k < N; k++) { ZN[k] = k >= Nr ? 0 : Math.min(top, hr(gen, k, 42) < 0.75 ? 2 : 1); if (coin) ZN[k] = 2; area += ZONE_PUFF_AREA[ZN[k]]; }
      const budget = 0.33 * PI * r * r;
      for (let k = Nr - 1; area > budget && !coin && k >= 0; k--) if (ZN[k] === 2) { ZN[k] = 1; area += ZONE_PUFF_AREA[1] - ZONE_PUFF_AREA[2]; }
      for (let k = Nr - 1; area > budget && !coin && k >= 0; k--) if (ZN[k] === 1) { ZN[k] = 0; area += ZONE_PUFF_AREA[0] - ZONE_PUFF_AREA[1]; }
      const rot = hr(gen, 0, 43) * TAU + t * 0.003, p = N === 7 ? 3 : 7;
      for (let k = 0; k < N; k++) {
        if (z.life < 30 && z.life < (30 * (1 + ((k * p + gen) % N))) / (N + 1)) continue; // the end: one by one
        if (t < 3 + ((k * p + gen + 3) % N)) continue; // the start: they come in one by one after the flash, so its tick is the flash's alone
        const c = ZONE_PUFF[ZN[k]], hw = c.w >> 1, hh = c.h >> 1; let x, y;
        if (k < Nr) { const a = rot + (k / Nr) * TAU + (hr(gen, k, 44) - 0.5) * 0.12, d = r - hw - 1; x = cx + dcos(a) * d; y = cy + dsin(a) * d; }
        else { const a = hr(gen, 0, 45) * TAU + (k - Nr) * PI, d = Math.min(rin, Ni > 1 ? Math.max(4, r * 0.3) : r * 0.25 * hr(gen, k, 46)); x = cx + dcos(a) * d; y = cy + dsin(a) * d; }
        const per = 18 + ((hr(gen, k, 47) * 16) | 0); y += ((((t + ((hr(gen, k, 48) * per) | 0)) / per) | 0) & 1) ? -1 : 0;
        x = Math.round(x); y = Math.round(y);
        if (GUARD.on && this.fault !== 'cover') { const bx = Math.round(GUARD.x), by = Math.round(GUARD.y); if (x + hw >= bx - 10 && x - hw <= bx + 9 && y + hh >= by - 33 && y - hh <= by) continue; }
        G.cel(c, x, y, ((gen + k) & 1) === 1, 0, 0, GLOW);
      }
    }
  }
}
