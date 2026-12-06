// The Theodolite Surveyor: module interface (clips, frame, sockets, shadow, kit). Facings 0..7 = S SE E NE N NW W SW; 5..7 mirror 3..1.
import { K } from './kit.js';
import { Buf } from '../../buf.js';
import { BARREL } from './maps.js';
import { drawBody, lensOffset } from './figure.js';
import { S } from './views/s.js';
import { SE } from './views/se.js';
import { E } from './views/e.js';
import { NE } from './views/ne.js';
import { N } from './views/n.js';
import { CLIPS, celPose } from './clips.js';

const VIEWS = { S, SE, E, NE, N }, ORDER = ['S', 'SE', 'E', 'NE', 'N'];
// The sim's timings (combat.md, the Surveyor): the art throws at load if its cels disagree.
const SIM = { idle: [10, 10, 10, 10], walk: [5, 5, 5, 5, 5, 5], plant: [4, 4, 4], aim: [10, 10, 10, 9], fire: [2, 3, 6], rest: [25, 25], hurt: [3, 7], stun: [8, 8], die: [6, 4, 4, 4, 5, 5] };
for (const [c, h] of Object.entries(SIM)) {
  const got = CLIPS[c]?.cels.map((x) => x.hold).join(',');
  if (got !== h.join(',')) throw new Error(`surveyor: clip ${c} holds ${got} != sim ${h.join(',')}`);
}
for (const c of Object.keys(CLIPS)) if (!SIM[c]) throw new Error(`surveyor: clip ${c} not in the sim table`);

export const id = 'surveyor';
export const kit = K;
export const clips = CLIPS;
const cache = new Map(), pcache = new Map();
function pose(clip, cel, view) {
  const key = `${clip}:${cel}:${view}`; if (!pcache.has(key)) pcache.set(key, celPose(VIEWS[view], clip, cel)); return pcache.get(key);
}
/** layers back to front, one anchor. The W side mirrors the E side (the circle and the tag change sides with it: accepted). */
export function frame(clip, cel, facing) {
  const key = `${clip}:${cel}:${facing}`; if (cache.has(key)) return cache.get(key);
  if (!CLIPS[clip] || cel < 0 || cel >= CLIPS[clip].cels.length) throw new Error(`surveyor: no cel ${clip}:${cel}`);
  const mirror = facing > 4, view = ORDER[mirror ? 8 - facing : facing], b = drawBody(pose(clip, cel, view)), out = [mirror ? b.mirror() : b];
  cache.set(key, out); return out;
}
/** lens (where the aim line and the orbs start), the three feet, and the head (top of the housing), in local px */
export function sockets(clip, cel, facing) {
  const mirror = facing > 4, view = ORDER[mirror ? 8 - facing : facing], p = pose(clip, cel, view), fx = (q) => (mirror ? [-q[0], q[1]] : q);
  const lo = p.barrelMap ? lensOffset(BARREL[p.barrelMap]) : [0, 0];
  const lens = p.lensAt ?? [p.head[0] + p.barrel[0] + lo[0], p.head[1] + p.barrel[1] + lo[1]];
  const feet = p.legs.length === 3 ? p.legs.map((l) => l.foot) : [[p.head[0] - 6, -1], [p.head[0], -1], [p.head[0] + 6, -1]];
  return { lens: fx(lens), feet: feet.map(fx), head: fx(p.headAt ?? [p.head[0], p.head[1] - 9]), tip: fx(lens) };
}
/** contact shadow: the floor's own shade (turf 2). A 3 px dab under each planted foot and a low patch under the plate, where the
 *  housing's shadow falls. Lifted feet (more than 1 px up) leave no dab. After the fall it lies under the housing. */
export function shadow(clip, cel, facing) {
  const s = sockets(clip, cel, facing), b = new Buf(K.W, K.H, K.OX, K.OY); b.tag = 'shadow'; b.set('turf', 2);
  const mirror = facing > 4, p = pose(clip, cel, ORDER[mirror ? 8 - facing : facing]);
  if (clip === 'die' && cel >= 3) { b.rect(K.OX + s.head[0] - 7, K.OY - 2, 14, 2); return b; }
  p.legs.forEach((l, j) => { const f = s.feet[j], lift = VIEWS[p.view].legs[j].foot[1] - l.foot[1]; if (lift < 2) b.rect(K.OX + f[0] - 1, K.OY + f[1], 3, 1); });
  b.rect(K.OX - 2, K.OY - 5, 5, 1); b.rect(K.OX - 4, K.OY - 4, 8, 1); // a low rounded patch where the housing's shadow falls
  return b;
}
