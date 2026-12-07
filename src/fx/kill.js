// A kill, round 5: a hard white pop for two ticks at the body's centre, then 6-10 scraps thrown along the killing hit that bounce once
// and stay on the ground layer (the last 128 are kept). The Surveyor sheds patina, brass and iron and its lens; an Authority animal sheds
// tufts of its own fur (hide, dun, fawn) and dust, never blood, and its brass badge pops off, spins and lies where it falls.
// Randomness only at spawn, from the fx's own stream; fixed pools; drawing is pure and allocates nothing.
import { Pool } from './pool.js';
import { R } from '../art/palette.js';
import { dcos, dsin } from '../core/math.js';
import { POP, PATINA, IRON, BRASS, LENS, TUFT, CLOD, BADGE, SCUFF } from './cels-boom.js';

export const KILL = { pops: 8, scraps: 128 };
const SETS = [PATINA, IRON, BRASS, LENS, TUFT, CLOD, BADGE, [SCUFF[0], SCUFF[0]]];
const K = { PATINA: 0, IRON: 1, BRASS: 2, LENS: 3, TUFT: 4, CLOD: 5, BADGE: 6, SCUFF: 7 };
const FUR = { bulwark: R.hide, intern: R.dun, bailiff: R.fawn };
const TALL = { surveyor: 44, bulwark: 34, bailiff: 36, intern: 30, dummy: 32, pitcher: 28 };
const G_ = 0.22;

const REST_SHADE = -2; // a scrap at rest is two steps darker than it flew: the floor keeps what happened without competing with the fight (outside read, juice pass)

export class Kill {
  constructor() {
    this.pops = new Pool(KILL.pops, 'x y');
    this.scraps = new Pool(KILL.scraps, 'set ramp x y z vx vy vz ph spin hop rest flip');
  }
  reset() { this.pops.clear(); this.scraps.clear(); }

  /** enemy_die at feet (x, y), killing hit heading d, kind k */
  add(fx, x, y, d, k) {
    const h = TALL[k] || 32, cy = y - h * 0.5, P = this.pops, p = P.take(2); P.x[p] = x; P.y[p] = cy;
    { const S = this.scraps, i = S.take(fx.fault === 'forget' ? 200 : 1e9); S.set[i] = K.SCUFF; S.x[i] = x + dcos(d) * 4; S.y[i] = y + 1; S.rest[i] = 1; S.flip[i] = dcos(d) < 0 ? 1 : 0; } // the ground it went down on
    if (k === 'surveyor') { this.throw(fx, K.PATINA, 0, 4, x, y, h, d); this.throw(fx, K.IRON, 0, 3, x, y, h, d); this.throw(fx, K.BRASS, 0, 2, x, y, h, d); this.throw(fx, K.LENS, 0, 1, x, y, h, d); return; }
    const fur = FUR[k];
    if (fur) { this.throw(fx, K.TUFT, fur, 6, x, y, h, d); this.throw(fx, K.CLOD, 0, 2, x, y, h, d); this.throw(fx, K.BADGE, 0, 1, x, y, h, d); return; }
    this.throw(fx, K.CLOD, 0, 6, x, y, h, d);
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
    this.pops.age(); S.age();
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
    const O = this.pops; for (let i = 0; i < O.n; i++) if (O.life[i] > 0) F.cel(POP[O.t[i] | 0], O.x[i], O.y[i]);
  }

  lights(fx) { const O = this.pops; for (let i = 0; i < O.n; i++) if (O.life[i] > 0 && O.t[i] < 1) fx.cand(105, 'spark', O.x[i], O.y[i], 12, 22, 'glim', 6, 0.8, 0); }
}
