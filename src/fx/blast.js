// The blast, round 5: typed cels on ticks (cels-boom.js), the way Enter the Gungeon and Nuclear Throne do it: the first frame is the
// biggest and whitest thing on screen, every shape is hard-edged and chunky, it is over in a few ticks, and the floor keeps the mark.
//   t 0-1  CORE: a cluster of four overlapping discs, about 1.1 r across, glim 7 white (t 1: a crescent of each disc cools to flame 7)
//   t 2    BODY: the same mass, flame 6 with a hot upper-left, a flame 5 band and a flame 4 underside
//   t 3-11 it tears into 4-6 fireballs (BALL), hot towards the heart and dark on the far side, that fly out, shrink and drop out in
//          3 px pieces (BALL_END)
//   ring   3 px at birth, thinning to 1 px and breaking into dashes; it ends exactly at the blast's real reach (the sim's splash radius)
//          because it tells the player how far it hurt
//   embers 8-12 streaks thrown 40-55 px that land, lie a few ticks and go out whole
//   scorch a burnt patch on the ground layer from tick 4 that stays: the last 24 are kept, an older one breaks up from its edge in
// What lands inside Bram's guard (smoke.js) or, from tick 2, inside a body box of anything standing in the blast goes to the ground
// layer, under the actors: nobody is lost in the fire for more than the two core ticks. Pure functions of (blast, t) when drawing;
// randomness only at spawn from the fx's own stream. Fixed pools, nothing allocated per tick.
import { TAU, PI, dcos, dsin } from '../core/math.js';
import { Pool } from './pool.js';
import { CORE, BODY, BALL, BALL_END, STREAK, LANDED, SCORCH_BIG, heading } from './cels-boom.js';
import { SCORCH, FLECK } from './cels.js';
import { GUARD, GLOW, guarded } from './smoke.js';

/** stateless 0..1 from three integers (no rest arguments: no allocation) */
export function hr(a, b, c) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35) ^ Math.imul((c | 0) + 0x27d4eb2f, 0x165667b1);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return (h >>> 0) / 4294967296;
}
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) * (1 - u));

export const BOOM = { blasts: 16, embers: 96, marks: 32, keep: 24, boxes: 16 };
/** size class of the typed cels: S up to r 27, M to 39, L from 40 */
export const sizeOf = (r) => (r < 28 ? 0 : r < 40 ? 1 : 2);
const DIA = [26, 38, 50]; // the cluster's width per size class
export const ballCount = (stk, sd) => Math.min(6, 4 + (stk > 1 ? 1 : 0) + (sd & 1));
const RING_END = 11, EMBER_FLY = 26, BREAK = 60;
/** px from an enemy's feet to the top of its head, for the body boxes the fire must not cover (the foes art exports no socket yet) */
const TALL = { surveyor: 44, bulwark: 34, bailiff: 36, intern: 30, dummy: 32, pitcher: 28 };

export class Boom {
  constructor() {
    this.blasts = new Pool(BOOM.blasts, 'x y r reach stk d seed');
    this.embers = new Pool(BOOM.embers, 'x y z vx vy vz down');
    this.marks = new Pool(BOOM.marks, 'x y k reach flip seed born');
    const B = BOOM.boxes; this.bn = 0; this.bx0 = new Int16Array(B); this.by0 = new Int16Array(B); this.bx1 = new Int16Array(B); this.by1 = new Int16Array(B);
    this.n = 0; // marks made, for their order
  }
  reset() { this.blasts.clear(); this.embers.clear(); this.marks.clear(); this.bn = 0; this.n = 0; }

  /** a blast at (x, y): r drawn size, reach the sim's splash radius, stk powder stacks, depth in the chain. fx gives the seeded stream */
  add(fx, x, y, r, reach, stk, depth) {
    const B = this.blasts, i = B.take(RING_END + 1), sd = (fx.rand() * 65536) | 0;
    B.x[i] = x; B.y[i] = y; B.r[i] = r; B.reach[i] = reach; B.stk[i] = stk; B.d[i] = depth; B.seed[i] = sd;
    const ne = Math.min(12, 8 + (sd % 3) + (stk > 1 ? stk - 1 : 0));
    for (let q = 0; q < ne; q++) {
      const E = this.embers, j = E.take(EMBER_FLY + 12), a = (q / ne) * TAU + fx.r(-0.3, 0.3), dist = fx.r(40, 55), T = fx.r(16, 22) | 0, g = 0.12;
      E.x[j] = x + dcos(a) * 4; E.y[j] = y + dsin(a) * 3; E.z[j] = fx.r(6, 14); E.vx[j] = dcos(a) * dist / T; E.vy[j] = dsin(a) * dist / T; E.vz[j] = g * T / 2 - E.z[j] / T; E.down[j] = -1;
    }
    // the scorch: kept, the oldest whole one breaks up once there are more than BOOM.keep
    const M = this.marks; let whole = 0, old = -1;
    for (let k = 0; k < M.n; k++) if (M.life[k] > 1e8) { whole++; if (old < 0 || M.born[k] < M.born[old]) old = k; }
    if (whole >= BOOM.keep && old >= 0) M.life[old] = M.t[old] + BREAK;
    const m = M.take(fx.fault === 'forget' ? 300 : 1e9); M.x[m] = x; M.y[m] = y; M.reach[m] = reach; M.seed[m] = sd; M.flip[m] = sd & 2 ? 1 : 0; M.born[m] = ++this.n;
    M.k[m] = reach < 32 ? (sd & 1) : reach < 40 ? 2 : 3;
    return sd;
  }

  /** one world tick */
  step() {
    const E = this.embers;
    for (let i = 0; i < E.n; i++) {
      if (E.life[i] <= 0 || E.down[i] >= 0) continue;
      E.x[i] += E.vx[i]; E.y[i] += E.vy[i]; E.z[i] += E.vz[i]; E.vz[i] -= 0.12;
      if (E.z[i] <= 0) { E.z[i] = 0; E.down[i] = E.t[i]; E.life[i] = E.t[i] + 11; } // lies 10 ticks, going out
    }
    this.blasts.age(); E.age(); this.marks.age();
  }

  /** the body boxes of whatever stands near a live blast (from draw: sim given) */
  boxes(sim) {
    this.bn = 0; const E = sim && sim.enemies, B = this.blasts; if (!E) return;
    for (let k = 0; k < E.length && this.bn < BOOM.boxes; k++) {
      const e = E[k]; if (!e || !e.alive) continue; let near = false;
      for (let i = 0; i < B.n && !near; i++) if (B.life[i] > 0) { const dx = e.x - B.x[i], dy = e.y - B.y[i], R = B.reach[i] + 30; near = dx * dx + dy * dy < R * R; }
      if (!near) continue; const w = (e.r || 7) + 6, h = TALL[e.kind] || 32, n = this.bn++;
      this.bx0[n] = Math.round(e.x - w); this.bx1[n] = Math.round(e.x + w); this.by0[n] = Math.round(e.y - h); this.by1[n] = Math.round(e.y + 2);
    }
  }
  inBox(x, y) { for (let i = 0; i < this.bn; i++) if (x >= this.bx0[i] && x <= this.bx1[i] && y >= this.by0[i] && y <= this.by1[i]) return true; return false; }

  /** part 1 the body, 2 the ring, 3 both plus the embers. S is a scratch Overlay (144 square) the body is composed in */
  draw(S, F, part, fault) {
    const B = this.blasts, G = GUARD.G;
    for (let i = 0; i < B.n; i++) {
      if (B.life[i] <= 0) continue; const t = B.t[i] | 0, x = Math.round(B.x[i]), y = Math.round(B.y[i]), sd = B.seed[i] | 0;
      S.begin(x - (S.w >> 1), y - (S.h >> 1)); S.cap = F.cap;
      if (part & 2) blastRing(S, x, y, B.reach[i], sd, t, fault);
      if (part & 1) blastBody(S, x, y, B.r[i], B.stk[i] | 0, sd, t, fault);
      // copy onto F; what falls in Bram's guard, or (from tick 2) in a body box, lies on the ground layer under the actors instead
      const route = G && F === GUARD.F, cut = route && t >= 2 && this.bn > 0, w = S.w;
      for (let q = 0; q < S.ramp.length; q++) {
        if (!S.ramp[q]) continue; const px = S.cx + (q % w), py = S.cy + ((q / w) | 0);
        if (route && (guarded(px, py) || (cut && this.inBox(px, py)))) G.set(S.ramp[q], S.step[q], S.em[q] > GLOW ? S.em[q] : GLOW).px(px, py);
        else F.set(S.ramp[q], S.step[q], S.em[q]).px(px, py);
      }
    }
    if (part === 3) this.drawEmbers(F, G);
  }

  drawEmbers(F, G) {
    const E = this.embers;
    for (let i = 0; i < E.n; i++) {
      if (E.life[i] <= 0) continue; const x = E.x[i], y = E.y[i];
      if (E.down[i] >= 0) { const a = E.t[i] - E.down[i], c = LANDED[a < 5 ? 0 : 1]; (G || F).cel(c, x - 1, y); continue; }
      if (E.t[i] < 2) continue; // thrown out of the core: not drawn over the white
      const t = E.t[i], vx = E.vx[i], vy = E.vy[i] - E.vz[i], l = Math.sqrt(vx * vx + vy * vy) || 1, h = heading(vx / l, vy / l), len = t < 6 ? 0 : t < 12 ? 1 : 2;
      F.cel(STREAK[len][h[0]], x, y - E.z[i], h[1]);
    }
  }

  /** the scorch marks on the ground layer. fault 'scatter' draws round 1's one-pixel ring (the planted fault for the scorch check) */
  drawMarks(G, fault) {
    const M = this.marks;
    for (let i = 0; i < M.n; i++) {
      if (M.life[i] <= 0 || M.t[i] < 4) continue; const x = Math.round(M.x[i]), y = Math.round(M.y[i]), sd = M.seed[i] | 0;
      if (fault === 'scatter') {
        const r = 32, n = Math.round(r * 7);
        for (let k = 0; k < n; k++) { if (hr(sd, k, 1) >= 0.55) continue; const a = hr(sd, k, 2) * TAU, rr = r * (0.62 + 0.34 * Math.sqrt(hr(sd, k, 3))); G.set('ash', rr > r * 0.8 ? 2 : 1, 0).px(Math.round(x + dcos(a) * rr), Math.round(y + dsin(a) * rr * 0.9)); }
        continue;
      }
      const brk = M.life[i] > 1e8 ? 0 : 1 - (M.life[i] - M.t[i]) / BREAK, k = M.k[i] | 0, c = k < 2 ? SCORCH[k] : SCORCH_BIG[k - 2];
      const st = Math.min(4, (brk * 4) | 0), flip = M.flip[i] > 0, X = c.x, Y = c.y, sg = c.stage;
      for (let q = 0; q < c.n; q++) if (sg[q] >= st) G.set(c.ramp[q], c.step[q], 0).px(flip ? x - X[q] : x + X[q], y + Y[q]);
      if (st > 0 || k >= 2) continue; // the flecks go with the first stage; the big patches have none (they read as legs on a beetle)
      const nf = 3 + (sd & 1), half = c.w >> 1, far = M.reach[i] * 0.6 - 6;
      for (let f = 0; f < nf; f++) {
        const a = (f / nf) * TAU + hr(sd, f, 31) * 1.2, d = Math.min(far, half + 2 + hr(sd, f, 32) * 4);
        G.cel(FLECK[(hr(sd, f, 33) * FLECK.length) | 0], x + dcos(a) * d, y + dsin(a) * d * 0.6, (f & 1) === 1);
      }
    }
  }

  /** the blast's lamp: radius at most 1.3 r, gone by tick 6 */
  lights(fx) {
    const B = this.blasts;
    for (let i = 0; i < B.n; i++) { if (B.life[i] <= 0) continue; const t = B.t[i]; if (t >= (fx.fault === 'lamp' ? 12 : 6)) continue; const f = 1 - t / (fx.fault === 'lamp' ? 12 : 6); fx.cand(90 + B.stk[i], 'blast', B.x[i], B.y[i] - 6, 12, B.reach[i] * (fx.fault === 'lamp' ? 2.4 : 1.3), 'flame', 6, (2.2 + 0.3 * B.stk[i]) * f * f, 0); }
  }
}

/** a typed cel through the 'flat' fault (every pixel one step: the planted fault for the tone check) */
function put(S, c, x, y, flip, fault) { if (fault === 'flat') { for (let i = 0; i < c.n; i++) S.set(c.ramp[i], 6, 230).px(flip ? x - c.x[i] : x + c.x[i], y + c.y[i]); } else S.cel(c, x, y, flip); }

/** the body of a blast at tick t into S */
export function blastBody(S, x, y, r, stk, sd, t, fault) {
  if (fault === 'disc') { // round 1's drawing, kept as the planted fault for the roundness check
    if (t === 0) { S.set('flame', 6, 240).disc(x, y, Math.round(r)); S.set('flame', 7, 255).disc(x, y, Math.round(r) - 2); }
    else if (t === 1) { S.set('flame', 6, 230).disc(x, y, Math.round(r)); S.set('flame', 7, 255).disc(x, y, Math.round(r * 0.6)); }
    else if (t <= 4) { S.set('flame', 6, 230).disc(x, y, Math.round(r * 0.9)); S.set('flame', 5, 230).disc(x, y, Math.round(r * 0.6)); S.set('flame', 7, 230).disc(x, y, Math.round(r * 0.3)); }
    return;
  }
  const z = sizeOf(r), D = DIA[z], cy = y - Math.round(D * 0.4), flip = (sd & 4) !== 0;
  if (t <= 1 || (fault === 'whitelong' && t <= 4)) { put(S, CORE[z][t > 1 ? 1 : t], x, cy, flip, fault); return; }
  if (t === 2) { put(S, BODY[z], x, cy - 1, flip, fault); return; }
  const n = ballCount(stk, sd), a0 = hr(sd, 5, 5) * TAU, Rb = D * 0.5;
  for (let k = 0; k < n; k++) {
    const life = z === 2 ? 11 : z === 1 ? 10 : 9, end = life - (hr(sd, k, 9) < 0.4 ? 1 : 0); if (t > end) continue;
    const a = a0 + (k / n) * TAU + (hr(sd, k, 2) - 0.5) * (TAU / n) * 0.7, ux = dcos(a), uy = dsin(a);
    const u = (t - 3) / (end - 3), d = Rb * (0.68 + 0.6 * ease(u)) * (0.85 + 0.3 * hr(sd, k, 3)), lift = (t - 3) * (0.15 + 0.35 * hr(sd, k, 4));
    const bx = Math.round(x + ux * d), by = Math.round(cy + uy * d * 0.8 - lift);
    if (t >= end - 1) { put(S, BALL_END[(k + t) & 1], bx, by, (k & 1) === 1, fault); continue; }
    // its size steps down: L starts at 13 px, M at 13 for one tick, S at 9
    const age = t - 3, span = end - 4, s0 = z === 0 ? 1 : 0, sz = Math.min(2, s0 + ((age * (3 - s0)) / span | 0)), h = heading(ux, uy);
    put(S, BALL[sz][h[0]], bx, by, h[1], fault);
  }
}

const SEG0 = new Float64Array(16), SEG1 = new Float64Array(16);
/** the shock ring: 3 px at birth, 2, then 1, broken into dashes it loses; it ends exactly at reach */
export function blastRing(S, x, y, reach, sd, t, fault) {
  if (t < 1 || t > RING_END) return; const u = ease(Math.min(1, (t - 1) / 7)), rr = reach * (0.55 + 0.45 * u) * (fault === 'ringshort' ? 0.8 : 1);
  if (fault === 'ringfill') { S.set('flame', 6, 200).disc(x, y, Math.round(rr)); return; }
  const th = t <= 2 ? 3 : t <= 4 ? 2 : 1, late = t <= 8 ? 0 : (t - 8) / (RING_END - 8);
  if (t <= 2) S.set('flame', 6, 230); else if (t <= 4) S.set('flame', 5, 190); else S.set('smoke', t <= 8 ? 7 : 6, 0);
  // dashes: segments with gaps that open as it thins, and drop out late; every dash at least 3 px of arc
  const segs = 8 + (sd & 3); let a = hr(sd, 6, 6) * TAU, m = 0; const gapF = t <= 2 ? 0.08 : t <= 4 ? 0.2 : t <= 8 ? 0.35 : 0.5;
  for (let k = 0; k < segs; k++) {
    const span = (TAU / segs) * (0.7 + 0.6 * hr(sd, k, 41)), on = Math.max(3.5 / rr, span * (1 - gapF * (0.6 + 0.8 * hr(sd, k, 42))));
    if (hr(sd, k, 43) >= late * 1.1) { SEG0[m] = a; SEG1[m] = on; m++; } a += span;
  }
  const R0 = rr - th + 0.5, R1 = rr + 0.5, n = Math.ceil(R1), cx = Math.round(x), cyy = Math.round(y);
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const d2 = i * i + j * j; if (d2 > R1 * R1 || d2 <= R0 * R0) continue;
    let ang = Math.atan2(j, i); if (ang < 0) ang += TAU;
    for (let k = 0; k < m; k++) { let da = ang - SEG0[k]; da -= Math.floor(da / TAU) * TAU; if (da <= SEG1[k]) { S.px(cx + i, cyy + j); break; } }
  }
}

export { PI };
