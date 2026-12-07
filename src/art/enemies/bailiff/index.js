// The Cinder Bailiff: module interface (id, clips, frame, sockets, shadow, kit). Facings 0..7 = S SE E NE N NW W SW; 5..7 mirror 3..1.
// hold is in sim TICKS. The west side is the east side mirrored, pistols and all. The socket names do NOT swap on facings 5..7: muzzleL is
// the pistol drawn in the east-side frame's left paw, mirrored with the drawing, so on fire 0 muzzleL is the pistol that is drawn
// extended in all eight facings (in the mirror it sits in what would be his right paw: accepted, as the armband changing arms is).
// While he lies dead (die 2..5) there are no pistols: muzzleL and muzzleR are null and tip falls back to the head.
import { K } from './kit.js';
import { Buf } from '../../buf.js';
import { drawBody } from './figure.js';
import { CLIPS, VIEWS, celPose } from './clips.js';

// The sim's timings (combat.md, the Cinder Bailiff): the art throws at load if its cels disagree.
const SIM = { idle: [10, 10, 10, 10], walk: [5, 5, 5, 5, 5, 5], vault: [4, 5, 6, 4], whistle: [6, 6, 6], fire: [2, 12, 2, 12, 2, 8], rest: [22, 23], hurt: [3, 7], stun: [8, 8], die: [6, 4, 4, 5, 5, 6] };
for (const [c, h] of Object.entries(SIM)) {
  const got = CLIPS[c]?.cels.map((x) => x.hold).join(',');
  if (got !== h.join(',')) throw new Error(`bailiff: clip ${c} holds ${got} != sim ${h.join(',')}`);
}
for (const c of Object.keys(CLIPS)) if (!SIM[c]) throw new Error(`bailiff: clip ${c} not in the sim table`);

export const id = 'bailiff';
export const kit = K;
export const clips = CLIPS;
const cache = new Map();
function get(clip, cel, facing) {
  const key = `${clip}:${cel}:${facing}`; if (cache.has(key)) return cache.get(key);
  if (!CLIPS[clip] || cel < 0 || cel >= CLIPS[clip].cels.length || !(facing >= 0 && facing < 8)) throw new Error(`bailiff: no cel ${clip}:${cel}:${facing}`);
  const mirror = facing > 4, view = VIEWS[mirror ? 8 - facing : facing], p = celPose(view, clip, cel), b = drawBody(p), fx = (q) => (q ? (mirror ? [-q[0], q[1]] : [q[0], q[1]]) : null);
  const by = (s) => p.arms.find((a) => a.side === s), L = by('L'), Rr = by('R');
  const mL = L && L.muzzle ? fx(L.muzzle) : null, mR = Rr && Rr.muzzle ? fx(Rr.muzzle) : null;
  const top = Math.min(...p.ears.map((e) => Math.min(...e.p.map((q) => q[1])))), hd = p.headAt || [p.head[0], Math.min(p.head[1] - 9, top)];
  const firing = clip === 'fire' && cel < 2 ? mL : mR;
  const sockets = {
    muzzleL: mL, muzzleR: mR, whistle: p.whistle ? fx(p.whistle.at) : fx([p.head[0], p.head[1] - 2]),
    head: fx(hd), feet: p.legs.map((l) => fx(l.foot)), tip: firing || mL || fx(hd),
  };
  const out = { layers: [mirror ? b.mirror() : b], sockets, p };
  cache.set(key, out); return out;
}
/** layers back to front, one anchor */
export const frame = (clip, cel, facing) => get(clip, cel, facing).layers;
/** muzzleL, muzzleR (the pistol mouths), whistle, head, feet, tip (the pistol firing on this cel), in local px */
export const sockets = (clip, cel, facing) => get(clip, cel, facing).sockets;
/** contact shadow: the floor's own shade (turf 2), a low patch under the feet and the hem. When he leaves the ground (the vault) it stays
 *  on the ground and shrinks by a pixel a side for every 2 px he is up; in the death's fall (die 2..5) it is the pose's own patches
 *  (p.shade, [x, y, w, h] each), under the paws, the knees and then the whole of him as he goes down. */
export function shadow(clip, cel, facing) {
  const { p, sockets: s } = get(clip, cel, facing), b = new Buf(K.W, K.H, K.OX, K.OY); b.tag = 'shadow'; b.set('turf', 2);
  if (p.shade) { for (const [x, y, w, h] of p.shade) b.rect(K.OX + (facing > 4 ? -x - w + 1 : x), K.OY + y, w, h); return b; } // the death: typed patches under what touches the ground
  const xs = s.feet.map((f) => f[0]), lift = Math.max(0, -1 - Math.max(...s.feet.map((f) => f[1]))), shrink = Math.min(3, lift >> 1);
  const x0 = Math.min(...xs) - 2 + shrink, x1 = Math.max(...xs) + 3 - shrink;
  b.rect(K.OX + x0, K.OY - 1, x1 - x0, 2); if (x1 - x0 > 5) b.rect(K.OX + x0 + 1, K.OY - 2, x1 - x0 - 2, 1);
  return b;
}
