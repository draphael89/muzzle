// The blast: typed cels on ticks (cels-boom.js MASS), drawn to the effects language (docs/design/fx-language.md): one mass, three flat
// tones, no hairlines. The first frame is the biggest and whitest thing on screen, its fire is over in nine ticks and its smoke in sixteen, and the floor keeps
// the mark.
//   t 0-1   the core: one white mass (glim 7) inside a rim of its own fire, so it never fuses with another white
//   t 2-4   the body: the same mass in three flat tones, the hot inside and up-left, the shade on the edges that face down-right
//   t 5-8   it opens from underneath into an arch and the arch parts, each cel a step cooler and a little higher
//   t 9-15  the pieces are smoke: dark, cool, rising, then gone. Nothing flies out of it as a ball and nothing ends by getting thin
//   ring    a stroke of the brush on the ground, under everything that stands: five or six strokes, each thick in its middle and
//           pointed at its ends, 3 px then 2. It ends exactly at the blast's real reach (the sim's splash radius), because it tells
//           the player how far it hurt, and it goes by its strokes getting shorter and dropping out, never by thinning to a line
//   embers  8-12 streaks thrown 40-55 px that land, lie a few ticks and go out whole
//   scorch  a burnt patch on the ground layer from tick 4 that stays: the last 24 are kept, an older one breaks up from its edge in
// What lands inside Bram's guard (smoke.js) or, from tick 2, inside a body box of anything standing in the blast goes to the ground
// layer, under the actors: nobody is lost in the fire for more than the two core ticks. Pure functions of (blast, t) when drawing;
// randomness only at spawn from the fx's own stream. Fixed pools, nothing allocated per tick.
import { TAU, PI, dcos, dsin } from '../core/math.js';
import { Pool } from './pool.js';
import { MASS, MASS_SMOKE, STREAK, LANDED, SCORCH_BIG, heading } from './cels-boom.js';
import { SCORCH, FLECK } from './cels.js';
import { GUARD, GLOW, guarded, cleared } from './smoke.js';

/** stateless 0..1 from three integers (no rest arguments: no allocation) */
export function hr(a, b, c) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35) ^ Math.imul((c | 0) + 0x27d4eb2f, 0x165667b1);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return (h >>> 0) / 4294967296;
}
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) * (1 - u));

export const BOOM = { blasts: 16, embers: 96, marks: 32, keep: 24, boxes: 16 };
/** size class of the typed cels: S up to r 27, M to 39, L from 40 */
export const sizeOf = (r) => (r < 28 ? 0 : r < 40 ? 1 : 2);
/** the mass's cel on each tick of a blast, how far its origin sits above the blast's ground point per size, and how far a cel has risen */
export const MASS_CEL = [0, 1, 2, 3, 3, 4, 4, 5, 5, 6, 6, 6, 7, 7, 7, 7], MASS_UP = [6, 10, 14], MASS_RISE = [0, 0, 0, 1, 2, 3, 5, 7];
/** from this tick the pieces are smoke (cels 6 and 7): dark, cool, rising, and gone four ticks later than the fire was */
export const SMOKE_FROM = 9;
export const BLAST_LIFE = MASS_CEL.length;
const RING_END = 11, EMBER_FLY = 26, BREAK = 60;
/** the most a mass glows on the overlay (where emissive is only the halo; that layer is drawn unlit): too little to raise one. A mass ends at its own rim: the halo round the white core read as a soft engine glow and took the edge off it (gate 2) */
export const HARD = 40;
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
    const B = this.blasts, i = B.take(BLAST_LIFE), sd = (fx.rand() * 65536) | 0;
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

  /**
   * part 1 the body, 2 the ring, 3 both plus the embers. S is a scratch Overlay (144 square) each is composed in. In the game (the
   * guard is on) the ring lies on the ground layer, under the actors and under the fire; a check that asks for one part gets it on F
   */
  draw(S, F, part, fault) {
    const B = this.blasts, G = GUARD.G, route = G && F === GUARD.F, w = S.w;
    for (let i = 0; i < B.n; i++) {
      if (B.life[i] <= 0) continue; const t = B.t[i] | 0, x = Math.round(B.x[i]), y = Math.round(B.y[i]), sd = B.seed[i] | 0;
      if (part & 2) {
        S.begin(x - (S.w >> 1), y - (S.h >> 1)); S.cap = F.cap; blastRing(S, x, y, B.reach[i], sd, t, fault); const O = route ? G : F;
        for (let q = 0; q < S.ramp.length; q++) if (S.ramp[q]) O.set(S.ramp[q], S.step[q], S.em[q]).px(S.cx + (q % w), S.cy + ((q / w) | 0));
      }
      if (!(part & 1)) continue;
      S.begin(x - (S.w >> 1), y - (S.h >> 1)); S.cap = F.cap; blastBody(S, x, y, B.r[i], B.stk[i] | 0, sd, t, fault);
      // copy onto F; what falls in Bram's guard, or (from tick 2) in a body box, lies on the ground layer under the actors instead
      const cut = route && t >= 2 && this.bn > 0;
      for (let q = 0; q < S.ramp.length; q++) {
        if (!S.ramp[q]) continue; const px = S.cx + (q % w), py = S.cy + ((q / w) | 0);
        /* the smoke end keeps off a damage number's plate, as all smoke does */
        if (t >= SMOKE_FROM && cleared(px, py)) continue;
        if (route && (guarded(px, py) || (cut && this.inBox(px, py)))) G.set(S.ramp[q], S.step[q], S.em[q] > GLOW ? S.em[q] : GLOW).px(px, py);
        else F.set(S.ramp[q], S.step[q], S.em[q] > HARD ? HARD : S.em[q]).px(px, py);
      }
    }
    if (part === 3) this.drawEmbers(F, G);
  }

  drawEmbers(F, G) {
    const E = this.embers;
    for (let i = 0; i < E.n; i++) {
      if (E.life[i] <= 0) continue; const x = E.x[i], y = E.y[i];
      if (E.down[i] >= 0) { const a = E.t[i] - E.down[i], c = LANDED[a < 5 ? 0 : 1]; (G || F).cel(c, x - 1, y); continue; }
      if (E.t[i] < 6) continue; // thrown out of the mass: not drawn over it (a streak across the fire is a scratch on it)
      const t = E.t[i], vx = E.vx[i], vy = E.vy[i] - E.vz[i], l = Math.sqrt(vx * vx + vy * vy) || 1, h = heading(vx / l, vy / l), len = t < 6 ? 0 : t < 12 ? 1 : 2;
      F.cel(STREAK[len][h[0]], x, y - E.z[i], h[1]);
      if (len < 2) F.set('flame', 7, 230).rect(Math.floor(x) - (vx > 0 ? 1 : 0), Math.floor(y - E.z[i]) - (vy > 0 ? 1 : 0), 2, 2); /* a 2 x 2 head while it is hot: one pixel on a hairline does not read at 1x */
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

  /** the blast's lamp: radius at most 1.3 r, gone by tick 6. Its power stops short of bleaching the ground: at 2.2 the turf under a blast went as pale as the core and the white mass lost its edge */
  /** is (x, y) under the body of a blast in its strong ticks? What is small (a spark, a fleck, the star of a blow) is not drawn over a mass */
  covers(x, y, upto = 6) {
    const B = this.blasts;
    for (let i = 0; i < B.n; i++) { if (B.life[i] <= 0 || B.t[i] > upto) continue; const r = B.r[i], dx = (x - B.x[i]) / (r * 0.62), dy = (y - (B.y[i] - MASS_UP[sizeOf(r)])) / (r * 0.46); if (dx * dx + dy * dy < 1) return true; }
    return false;
  }

  lights(fx) {
    const B = this.blasts;
    for (let i = 0; i < B.n; i++) { if (B.life[i] <= 0) continue; const t = B.t[i]; if (t >= (fx.fault === 'lamp' ? 12 : 6)) continue; const f = 1 - t / (fx.fault === 'lamp' ? 12 : 6); fx.cand(90 + B.stk[i], 'blast', B.x[i], B.y[i] - 6, 12, B.reach[i] * (fx.fault === 'lamp' ? 2.4 : 1.3), 'flame', 6, (0.6 + 0.1 * B.stk[i]) * f, 0); }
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
  if (t >= BLAST_LIFE) return; const z = sizeOf(r), flip = (sd & 4) !== 0, c = fault === 'whitelong' && t >= 2 && t <= 4 ? 1 : MASS_CEL[t];
  const smoke = t >= SMOKE_FROM && fault !== 'hotend', up = smoke ? (t - SMOKE_FROM) >> 1 : 0;
  put(S, smoke ? MASS_SMOKE[(sd >> 3) & 1][z][c - 5] : MASS[(sd >> 3) & 1][z][c], x, y - MASS_UP[z] - MASS_RISE[c] - up, flip, fault);
}

const SEG0 = new Float64Array(8), SEG1 = new Float64Array(8);
/**
 * the shock ring, a stroke of the brush: five or six strokes round the circle, each thick in its middle and pointed at its ends. 3 px
 * thick while it is fire, 2 px as blown dust; its outer edge ends exactly at reach. From tick 9 the strokes shorten and drop out one by
 * one. A stroke is never 1 px thick along its length (fault 'hairline' draws the ring it replaced, for the check)
 */
export function blastRing(S, x, y, reach, sd, t, fault) {
  if (t < 1 || t > RING_END) return; const u = ease(Math.min(1, (t - 1) / 7)), rr = reach * (0.55 + 0.45 * u) * (fault === 'ringshort' ? 0.8 : 1);
  if (fault === 'ringfill') { S.set('flame', 6, 200).disc(x, y, Math.round(rr)); return; }
  const cx = Math.round(x), cyy = Math.round(y), R1 = rr + 0.5, n = Math.ceil(R1);
  if (fault === 'hairline') { S.set('smoke', 7, 0); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const d2 = i * i + j * j; if (d2 <= R1 * R1 && d2 > (R1 - 1) * (R1 - 1)) S.px(cx + i, cyy + j); } return; }
  const th = t <= 4 ? 3 : 2, late = t <= 8 ? 0 : (t - 8) / (RING_END - 8), segs = 5 + (sd & 1), long = t <= 2 ? 0.86 : t <= 5 ? 0.74 : t <= 8 ? 0.6 : 0.6 - 0.3 * late;
  let a = hr(sd, 6, 6) * TAU, m = 0;
  for (let k = 0; k < segs; k++) {
    const span = (TAU / segs) * (0.8 + 0.4 * hr(sd, k, 41)), on = Math.max(5 / rr, span * long * (0.85 + 0.3 * hr(sd, k, 42)));
    if (late === 0 || hr(sd, k, 43) >= late * 0.75) { SEG0[m] = a + (span - on) * 0.5; SEG1[m] = on; m++; } a += span;
  }
  const fire = t <= 8, hot = t <= 2 ? 6 : t <= 5 ? 5 : 4, ramp = fire ? 'flame' : 'loam', so = fire ? hot : 6, si = fire ? hot - 2 : 6, em = t <= 2 ? 230 : t <= 5 ? 160 : fire ? 90 : 0;
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const d2 = i * i + j * j; if (d2 > R1 * R1) continue; const d = Math.sqrt(d2), in0 = R1 - d; if (in0 >= th) continue; // in0: px inside the outer edge
    let ang = Math.atan2(j, i); if (ang < 0) ang += TAU;
    for (let k = 0; k < m; k++) {
      let da = ang - SEG0[k]; da -= Math.floor(da / TAU) * TAU; if (da > SEG1[k]) continue;
      // the stroke's own thickness here: full over its middle, 2 px near its ends, and its last 2 px of arc a point 1 px thick
      const end = Math.min(da, SEG1[k] - da) * rr, w = end < 2 ? 1 : end < 5 ? Math.min(th, 2) : th, off = (th - w) * 0.5;
      if (in0 >= off && in0 < off + w) { S.set(ramp, in0 < off + w * 0.5 ? so : si, em).px(cx + i, cyy + j); }
      break;
    }
  }
}

export { PI };
