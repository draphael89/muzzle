// A kill, round 5: a hard white pop for two ticks at the body's centre, then 6-10 scraps thrown along the killing hit that bounce once
// and stay on the ground layer (the last 128 are kept). The Surveyor sheds patina, brass and iron and its lens; an Authority animal sheds
// tufts of its own fur (hide, dun, fawn) and dust, never blood, and its brass badge pops off, spins and lies where it falls.
// A kill also throws the figure's own pieces (parts.js: the theodolite's head and a snapped tripod leg, the hound's whistle, the rat's strap
// and cap): they leave from where they sat on the body, turn over in the air, hop once and lie, and the last 16 stay on the floor. The pop
// is by rank: the big bodies (the Surveyor, the boar, the hound) break with a 22 px pop, the rat with the 16 px one.
// Randomness only at spawn, from the fx's own stream; fixed pools; drawing is pure and allocates nothing.
import { Pool } from './pool.js';
import { R } from '../art/palette.js';
import { dcos, dsin } from '../core/math.js';
import { POP, POP_L, PATINA, IRON, BRASS, LENS, TUFT, CLOD, BADGE, SCUFF } from './cels-boom.js';
import { partsOf, warm, PART_KINDS } from './parts.js';

export const KILL = { pops: 8, scraps: 128, parts: 16 };
const BIG = { surveyor: 1, bulwark: 1, bailiff: 1 }; // who breaks with the big pop
const PART_REST = -1; // a piece at rest is one step darker than it flew: it must still be named on the floor
const SETS = [PATINA, IRON, BRASS, LENS, TUFT, CLOD, BADGE, [SCUFF[0], SCUFF[0]]];
const K = { PATINA: 0, IRON: 1, BRASS: 2, LENS: 3, TUFT: 4, CLOD: 5, BADGE: 6, SCUFF: 7 };
const FUR = { bulwark: R.hide, intern: R.dun, bailiff: R.fawn };
const TALL = { surveyor: 44, bulwark: 34, bailiff: 36, intern: 30, dummy: 32, pitcher: 28 };
const G_ = 0.22;

const REST_SHADE = -2; // a scrap at rest is two steps darker than it flew: the floor keeps what happened without competing with the fight (outside read, juice pass)

export class Kill {
  constructor() {
    this.pops = new Pool(KILL.pops, 'x y big');
    this.parts = new Pool(KILL.parts, 'k f i x y z vx vy vz hop rest flip'); warm();
    this.scraps = new Pool(KILL.scraps, 'set ramp x y z vx vy vz ph spin hop rest flip');
  }
  reset() { this.pops.clear(); this.scraps.clear(); this.parts.clear(); }

  /** enemy_die at feet (x, y), killing hit heading d, kind k, the body's facing; hard: it died in a blast (everything flies half as far again) */
  add(fx, x, y, d, k, facing = 0, hard = false) {
    const h = TALL[k] || 32, cy = y - h * 0.5, P = this.pops, p = P.take(2); P.x[p] = x; P.y[p] = cy; P.big[p] = BIG[k] && fx.fault !== 'smallpop' ? 1 : 0;
    if (fx.fault !== 'nopieces') this.shed(fx, x, y, d, k, facing, hard);
    { const S = this.scraps, i = S.take(fx.fault === 'forget' ? 200 : 1e9); S.set[i] = K.SCUFF; S.x[i] = x + dcos(d) * 4; S.y[i] = y + 1; S.rest[i] = 1; S.flip[i] = dcos(d) < 0 ? 1 : 0; } // the ground it went down on
    if (k === 'surveyor') { this.throw(fx, K.PATINA, 0, 4, x, y, h, d); this.throw(fx, K.IRON, 0, 3, x, y, h, d); this.throw(fx, K.BRASS, 0, 2, x, y, h, d); this.throw(fx, K.LENS, 0, 1, x, y, h, d); return; }
    const fur = FUR[k];
    if (fur) { this.throw(fx, K.TUFT, fur, 6, x, y, h, d); this.throw(fx, K.CLOD, 0, 2, x, y, h, d); this.throw(fx, K.BADGE, 0, 1, x, y, h, d); return; }
    this.throw(fx, K.CLOD, 0, 6, x, y, h, d);
  }
  /** the figure's own pieces leave from where they sat on him, along the killing hit */
  shed(fx, x, y, d, k, facing, hard) {
    const L = partsOf(k, facing), P = this.parts, kid = PART_KINDS.indexOf(k), far = hard ? 1.5 : 1;
    for (let q = 0; q < L.length; q++) {
      const p = L[q], i = P.take(1e9), a = d + fx.r(-0.55, 0.55), sp = (p.heavy ? fx.r(0.7, 1.1) : fx.r(1.0, 1.7)) * far;
      P.k[i] = kid; P.f[i] = facing; P.i[i] = q; P.x[i] = x + p.ax; P.y[i] = y + fx.r(-1, 2); P.z[i] = Math.max(3, -p.ay);
      P.vx[i] = dcos(a) * sp; P.vy[i] = dsin(a) * sp * 0.7; P.vz[i] = (p.heavy ? fx.r(2.0, 2.6) : fx.r(2.6, 3.4)) * (hard ? 1.2 : 1); P.flip[i] = fx.rand() < 0.5 ? 1 : 0;
    }
  }
  throw(fx, set, ramp, n, x, y, h, d) {
    const S = this.scraps, badge = set === K.BADGE;
    for (let q = 0; q < n; q++) {
      const i = S.take(fx.fault === 'forget' ? 200 : 1e9), a = d + (badge ? fx.r(-1, 1) : fx.r(-0.65, 0.65)), sp = badge ? fx.r(0.5, 1.0) : fx.r(0.6, 1.6);
      S.set[i] = set; S.ramp[i] = ramp; S.x[i] = x + fx.r(-3, 3); S.y[i] = y + fx.r(-2, 2); S.z[i] = h * (badge ? 0.6 : 0.5) + fx.r(-4, 4);
      S.vx[i] = dcos(a) * sp; S.vy[i] = dsin(a) * sp * 0.7; S.vz[i] = badge ? fx.r(2.8, 3.4) : fx.r(1.2, 2.5);
      S.ph[i] = fx.r(0, 3); S.spin[i] = badge ? fx.r(0.45, 0.6) : fx.r(0.22, 0.45); S.flip[i] = fx.rand() < 0.5 ? 1 : 0;
    }
  }

  /** one world tick: fly, bounce once, lie */
  step() {
    const S = this.scraps;
    for (let i = 0; i < S.n; i++) {
      if (S.life[i] <= 0 || S.rest[i]) continue;
      S.vx[i] *= 0.98; S.vy[i] *= 0.98; S.vz[i] -= G_; S.x[i] += S.vx[i]; S.y[i] += S.vy[i]; S.z[i] += S.vz[i]; S.ph[i] += S.spin[i];
      if (S.z[i] > 0) continue; S.z[i] = 0;
      if (!S.hop[i] && S.vz[i] < -0.8) { S.hop[i] = 1; S.vz[i] = -S.vz[i] * 0.4; S.vx[i] *= 0.5; S.vy[i] *= 0.5; } else { S.rest[i] = 1; S.vx[i] = S.vy[i] = S.vz[i] = 0; }
    }
    const Q = this.parts;
    for (let i = 0; i < Q.n; i++) {
      if (Q.life[i] <= 0 || Q.rest[i]) continue;
      Q.vx[i] *= 0.98; Q.vy[i] *= 0.98; Q.vz[i] -= G_; Q.x[i] += Q.vx[i]; Q.y[i] += Q.vy[i]; Q.z[i] += Q.vz[i];
      if (Q.z[i] > 0) continue; Q.z[i] = 0;
      if (!Q.hop[i] && Q.vz[i] < -0.8) { Q.hop[i] = 1; Q.vz[i] = -Q.vz[i] * 0.35; Q.vx[i] *= 0.5; Q.vy[i] *= 0.5; } else { Q.rest[i] = 1; Q.vx[i] = Q.vy[i] = Q.vz[i] = 0; }
    }
    this.pops.age(); S.age(); Q.age();
  }

  /** scraps on the ground (G, lit, under actors), scraps in the air (lit particles P), the pop (F, above actors) */
  draw(G, F, P) {
    const S = this.scraps;
    for (let i = 0; i < S.n; i++) {
      if (S.life[i] <= 0) continue; const set = SETS[S.set[i] | 0], flip = S.flip[i] > 0, ramp = S.ramp[i] | 0, x = S.x[i], y = S.y[i];
      if (S.rest[i]) { G.cel(set[set.length - 1], x, y, flip, (S.set[i] | 0) === K.SCUFF ? 0 : REST_SHADE, ramp); continue; }
      const c = set[(S.ph[i] | 0) % (set.length - 1)], z = S.z[i];
      for (let q = 0; q < c.n; q++) { const n = P.n; if (n >= P.cap) break; P.n = n + 1; P.x[n] = Math.floor(flip ? x - c.x[q] : x + c.x[q]); P.y[n] = Math.floor(y); P.z[n] = Math.max(0, Math.round(z - c.y[q])); P.size[n] = 1; P.ramp[n] = ramp || c.ramp[q]; P.step[n] = c.step[q]; P.em[n] = 0; }
    }
    const Q = this.parts;
    for (let i = 0; i < Q.n; i++) {
      if (Q.life[i] <= 0) continue; const L = partsOf(PART_KINDS[Q.k[i] | 0], Q.f[i] | 0), p = L[Q.i[i] | 0]; if (!p) continue;
      /* in the air it turns over: the same drawing mirrored every five ticks (a rotated piece would be a smear of resampled pixels) */
      const c = p.cel, x = Q.x[i], y = Q.y[i], z = Q.z[i], flip = Q.rest[i] ? Q.flip[i] > 0 : (((Q.t[i] / 5) | 0) & 1) === (Q.flip[i] > 0 ? 1 : 0);
      if (Q.rest[i]) { G.cel(c, x, y - (c.by1 > 0 ? c.by1 : 0), flip, PART_REST); continue; }
      for (let q = 0; q < c.n; q++) { const n = P.n; if (n >= P.cap) break; P.n = n + 1; P.x[n] = Math.floor(flip ? x - c.x[q] : x + c.x[q]); P.y[n] = Math.floor(y); P.z[n] = Math.max(0, Math.round(z - c.y[q])); P.size[n] = 1; P.ramp[n] = c.ramp[q]; P.step[n] = c.step[q]; P.em[n] = 0; }
    }
    const O = this.pops; for (let i = 0; i < O.n; i++) if (O.life[i] > 0) F.cel((O.big[i] ? POP_L : POP)[O.t[i] | 0], O.x[i], O.y[i]);
  }

  lights(fx) { const O = this.pops; for (let i = 0; i < O.n; i++) if (O.life[i] > 0 && O.t[i] < 1) fx.cand(105, 'spark', O.x[i], O.y[i], 12, 22, 'glim', 6, 0.8, 0); }
}
