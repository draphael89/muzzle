// The Bulwark's clips: the holds (sim ticks, 60 a second, fixed by combat.md) and, per view, one whole-pixel pose per cel.
// The beat of each clip is written in words in views/beat.js; the poses are typed in views/<view>.js.
import { VARIANT } from './figure.js';
import { checkMap } from '../../rig/index.js';
import { K } from './kit.js';
import * as VS from './views/s.js';
import * as VSE from './views/se.js';
import * as VE from './views/e.js';
import * as VNE from './views/ne.js';
import * as VN from './views/n.js';

export const VIEWS = ['S', 'SE', 'E', 'NE', 'N'];
const TYPED = { S: VS, SE: VSE, E: VE, NE: VNE, N: VN };
for (const [v, m] of Object.entries(TYPED)) {
  VARIANT.head[v] = m.HEADS || {}; VARIANT.torso[v] = m.TORSOS || {}; VARIANT.helm[v] = m.HELMS || {};
  for (const [k, q] of Object.entries({ ...VARIANT.head[v], ...VARIANT.torso[v], ...VARIANT.helm[v] })) checkMap(K, `${v} ${k}`, q.m);
}

const cels = (...h) => h.map((hold) => ({ hold }));
export const CLIPS = {
  idle: { loop: true, cels: cels(12, 12, 12, 12) },
  walk: { loop: true, cels: cels(7, 7, 7, 7, 7, 7) },
  plant: { loop: false, cels: cels(6, 7, 7, 7) },
  slam: { loop: false, cels: cels(2, 4, 8) },
  rest: { loop: true, cels: cels(20, 20) },
  hurt: { loop: false, cels: [{ hold: 3, flash: true }, { hold: 7 }] },
  stun: { loop: true, cels: cels(8, 8) },
  die: { loop: false, holdLast: true, cels: cels(6, 4, 4, 5, 5, 6) },
};

/** DATA[clip][view][cel]: a view's own typed cels; a clip a view has not typed yet stands (only while it is being built) */
export const DATA = Object.fromEntries(Object.entries(CLIPS).map(([c, v]) => [c, Object.fromEntries(VIEWS.map((w) => {
  const typed = TYPED[w][c]; if (typed && typed.length !== v.cels.length) throw new Error(`bulwark ${w} ${c}: ${typed.length} cels, clip has ${v.cels.length}`);
  return [w, typed || v.cels.map(() => TYPED[w].STAND)];
}))]));
