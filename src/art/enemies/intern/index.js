// The Defoliant Intern: module interface (id, clips, frame, sockets, shadow, kit). Facings 0..7 = S SE E NE N NW W SW; 5..7 mirror 3..1.
// hold is in sim TICKS. Nothing on him is handed except the pencil and the gauge, which change sides in the west mirror (accepted).
import { K } from './kit.js';
import { Buf } from '../../buf.js';
import { NOZZLE } from './maps.js';
import { drawBody, checkView, tankSockets } from './figure.js';
import * as S from './views/s.js';
import * as SE from './views/se.js';
import * as E from './views/e.js';
import * as NE from './views/ne.js';
import * as N from './views/n.js';
import { CLIPS, celPose } from './clips.js';

const VIEWS = { S, SE, E, NE, N }, ORDER = ['S', 'SE', 'E', 'NE', 'N'];
for (const v of ORDER) checkView(VIEWS[v]);
// The sim's timings (combat.md, the Defoliant Intern): the art throws at load if its cels disagree.
const SIM = { idle: [10, 10, 10, 10], run: [4, 4, 4, 4, 4, 4], whistle: [6, 6, 6, 5, 5, 5], hurt: [3, 7], stun: [8, 8], die: [4, 4, 5, 5, 6] };
for (const [c, h] of Object.entries(SIM)) {
  const got = CLIPS[c]?.cels.map((x) => x.hold).join(',');
  if (got !== h.join(',')) throw new Error(`intern: clip ${c} holds ${got} != sim ${h.join(',')}`);
}
for (const c of Object.keys(CLIPS)) if (!SIM[c]) throw new Error(`intern: clip ${c} not in the sim table`);

export const id = 'intern';
export const kit = K;
export const clips = CLIPS;
const cache = new Map(), pcache = new Map();
function pose(clip, cel, view) {
  const key = `${clip}:${cel}:${view}`; if (!pcache.has(key)) pcache.set(key, celPose(VIEWS[view], clip, cel)); return pcache.get(key);
}
const look = (clip, cel, facing) => {
  if (!CLIPS[clip] || cel < 0 || cel >= CLIPS[clip].cels.length) throw new Error(`intern: no cel ${clip}:${cel}`);
  const mirror = facing > 4, view = ORDER[mirror ? 8 - facing : facing];
  return { mirror, view, p: pose(clip, cel, view) };
};
/** layers back to front, one anchor. The W side mirrors the E side. */
export function frame(clip, cel, facing) {
  const key = `${clip}:${cel}:${facing}`; if (cache.has(key)) return cache.get(key);
  const { mirror, view, p } = look(clip, cel, facing), b = drawBody(p, VIEWS[view]), out = [mirror ? b.mirror() : b];
  cache.set(key, out); return out;
}
/** valve (top of the tank, where the blast and the whistle start), drip (the nozzle tip; with no nozzle in view, the last point of the hose), head (top of the skull), feet, in local px; tip = drip (the onion tool's path) */
export function sockets(clip, cel, facing) {
  const { mirror, view, p } = look(clip, cel, facing), fx = (q) => q && (mirror ? [-q[0], q[1]] : [q[0], q[1]]);
  const t = tankSockets(p, VIEWS[view]);
  const nz = p.nozzle && NOZZLE[p.nozzle[2]], tip = nz ? [p.nozzle[0] - nz.a[0] + nz.m[0].length - 1, p.nozzle[1] - nz.a[1] + nz.m.length] : null;
  const s = p.sock || {};
  const feet = s.feet || (p.legs || []).map((l) => [l.ankle[0], -1]);
  const head = s.head || (p.head ? [p.head[0], p.head[1] - VIEWS[view].HEAD[p.head[2] || 'rest'].a[1]] : [0, -8]);
  const drip = fx(s.drip || tip || (p.hose && p.hose[p.hose.length - 1]) || t.hoseRoot || head);
  return { valve: fx(s.valve || t.valve || head), drip, head: fx(head), feet: feet.map(fx), tip: drip };
}
/** contact shadow: the floor's own shade (turf 2), under the feet and the tank's foot of shadow; flat under him once he is down */
export function shadow(clip, cel, facing) {
  const { mirror, p } = look(clip, cel, facing), b = new Buf(K.W, K.H, K.OX, K.OY); b.tag = 'shadow'; b.set('turf', 2);
  const sh = p.shadow || [[-4, -1, 9, 2]];
  for (const [x, y, w, h] of sh) b.rect(K.OX + (mirror ? -x - w + 1 : x), K.OY + y, w, h);
  return b;
}
