// Bram, second pass: the proof. Run and first swing facing E as whole typed poses. Other facings are not drawn here yet.
import { K, P } from '../bram/kit.js';
import { drawGunArm, drawSwing } from '../bram/figure.js';
import { drawBody } from './figure.js';
import * as E from './pose_e.js';

export const id = 'bram2';
export const kit = K;
const DATA = { idle: E.idle, run: E.run, swing1: E.swing1 };
const HOLD = { idle: [10, 10, 16, 10, 10, 16], run: [4, 3, 3, 2, 4, 3, 3, 2], swing1: E.swing1.map((c) => c.hold) };
export const clips = Object.fromEntries(Object.keys(DATA).map((k) => [k, { loop: k !== 'swing1', cels: HOLD[k].map((hold) => ({ hold })) }]));
const SW = { off: -60, reach: 8, from: 65, dir: -1 }; // where the blow lands, for the smear
const cache = new Map();
export function frame(clip, cel, facing = 2, aim = 0) {
  if (facing !== 2) throw new Error('bram2: only facing E is drawn so far');
  const key = clip + ':' + cel + ':' + aim; if (cache.has(key)) return cache.get(key);
  const p = DATA[clip][cel], back = [], front = [];
  if (p.gun) { const g = drawGunArm(p.gun, aim); g.buf.tag = 'hand'; front.push(g.buf); }
  if (p.swing) {
    const s = drawSwing({ ...p.swing, dir: SW.dir, from: SW.from, at: { off: SW.off, reach: SW.reach }, wide: false, pv: p.swing.pv }, aim, 1), up = s.deg > 180 && s.deg < 360;
    s.arm.tag = 'weapon'; (up ? back : front).push(s.arm); if (s.smear) { s.smear.tag = 'smear'; front.push(s.smear); }
  }
  const body = drawBody(p); body.tag = 'body';
  const out = [...back, body, ...front]; cache.set(key, out); return out;
}
export const sockets = (clip, cel) => { const p = DATA[clip][cel]; return { head: [p.head[0], p.head[1] - 5], feet: p.legs.map((l) => l.a), tip: p.armC ? p.armC.p[2] : null }; };
