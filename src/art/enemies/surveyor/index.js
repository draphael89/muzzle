// The Theodolite Surveyor: module interface (clips, frame, sockets, shadow, kit). Facings 0..7 = S SE E NE N NW W SW; 5..7 mirror 3..1.
import { K } from './kit.js';
import { Buf } from '../../buf.js';
import { BARREL, CLAMP, SHOE } from './maps.js';
import { P } from './kit.js';
import { layer, stamp, limb, turnEdge } from '../../rig/index.js';
import { drawBody, lensOffset } from './figure.js';
import { S } from './views/s.js';
import { SE } from './views/se.js';
import { E } from './views/e.js';
import { NE } from './views/ne.js';
import { N } from './views/n.js';
import { CLIPS, celPose } from './clips.js';
/* one buffer from a frame's layers (the sheet tool has the same, but that file is Node's: nothing the page loads may import it) */
function flatten(layers) {
  let l = 1, t = 1, r = 1, b = 1; for (const s of layers) { l = Math.max(l, s.ox); t = Math.max(t, s.oy); r = Math.max(r, s.w - s.ox); b = Math.max(b, s.h - s.oy); }
  const o = new Buf(l + r, t + b, l, t); for (const s of layers) o.blit(s, l, t); return o;
}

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

// ---- pieces: the things a kill throws, for the effects layer --------------------------------------------------------------------------
/** a piece: the opaque pixels of t (those keep() passes), cropped and anchored at their centre of mass; at = that centre in figure-local px */
function cut(t, keep = () => true) {
  let sx = 0, sy = 0, n = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const px = [];
  for (let i = 0; i < t.ramp.length; i++) {
    if (!t.ramp[i] || !keep(i)) continue; const x = (i % t.w) - t.ox, y = ((i / t.w) | 0) - t.oy; px.push([i, x, y]);
    sx += x; sy += y; n++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const cx = Math.round(sx / n), cy = Math.round(sy / n), o = new Buf(x1 - x0 + 1, y1 - y0 + 1, cx - x0, cy - y0);
  for (const [i, x, y] of px) { const d = (y - y0) * o.w + (x - x0); for (const k of ['ramp', 'step', 'n', 'z', 'em', 'part']) o[k][d] = t[k][i]; }
  return { buf: o, at: [cx, cy] };
}
/** the piece as seen in facing f: facings 5..7 mirror 3..1, as the frames do */
const facingPiece = (q, mirror) => (mirror ? { ...q, buf: q.buf.mirror(), at: [-q.at[0], q.at[1]] } : q);
const HEADP = new Set([P.housing, P.lens]); // the barrel stays on the wreck: with it the head is 18 px long in profile
const piecesCache = new Map();
/** the things a kill throws. Each is a small Buf painted with the figure's own kit, anchored at its own centre of mass; `at` is where it sits
 *  on the standing figure in that facing (figure-local px, the space of sockets). The Surveyor: the theodolite's head (the housing with its
 *  brass trim, the barrel and the lens, cut from the standing frame of that facing) and one tripod leg snapped at its brass knee lock (the
 *  near leg's shin a third shorter, its lock and spike shoe, drawn as drawLeg draws it). */
export function pieces(facing) {
  if (!(facing >= 0 && facing < 8)) throw new Error(`surveyor: no facing ${facing}`);
  if (piecesCache.has(facing)) return piecesCache.get(facing);
  const mirror = facing > 4, view = ORDER[mirror ? 8 - facing : facing], p = pose('idle', 0, view), b = flatten(frame('idle', 0, facing));
  const head = { id: 'head', ...cut(b, (i) => HEADP.has(b.part[i])), heavy: true };
  // the shin is shortened by a third (snapped, not a whole leg) so the piece stays 14 px or less; the shoe goes with its end
  const l0 = p.legs.find((q) => !q.far) || p.legs[0], t = layer(K), foot = l0.foot.map((v, k) => v - Math.round((v - l0.knee[k]) / 3)), l = { ...l0, foot };
  limb(K, t, [l.knee, [l.foot[0], l.foot[1] - 1]], [1.35, 1.15], [1.15, 1.0], 'T', 'P', P.legNear, 0.3); turnEdge(K, t, new Set([P.legNear]));
  stamp(K, t, CLAMP.m, l.knee[0] - 1 - CLAMP.a[0], l.knee[1] - 1 - CLAMP.a[1], { part: P.clamp });
  if (l.shoe) { const m = SHOE[l.shoe]; stamp(K, t, m.m, l.foot[0] - m.a[0], l.foot[1] - m.a[1], { part: P.foot }); }
  const r = [head, facingPiece({ id: 'leg', ...cut(t), heavy: false }, mirror)]; piecesCache.set(facing, r); return r;
}
