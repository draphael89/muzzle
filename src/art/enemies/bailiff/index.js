// The Cinder Bailiff: module interface (id, clips, frame, sockets, shadow, kit). Facings 0..7 = S SE E NE N NW W SW; 5..7 mirror 3..1.
// hold is in sim TICKS. The west side is the east side mirrored, pistols and all. The socket names do NOT swap on facings 5..7: muzzleL is
// the pistol drawn in the east-side frame's left paw, mirrored with the drawing, so on fire 0 muzzleL is the pistol that is drawn
// extended in all eight facings (in the mirror it sits in what would be his right paw: accepted, as the armband changing arms is).
// While he lies dead (die 2..5) there are no pistols: muzzleL and muzzleR are null and tip falls back to the head.
import { K } from './kit.js';
import { Buf } from '../../buf.js';
import { drawBody, drawLoose } from './figure.js';
import { layer, stamp } from '../../rig/index.js';
import { WHISTLE } from './maps.js';
import { P, GP } from './kit.js';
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
const pcache = new Map();
/** the things a kill throws. Each is a small Buf painted with the figure's own kit, anchored at its own centre of mass; `at` is where it sits
 *  on the standing figure in that facing (figure-local px, the space of sockets). The Bailiff: his two pistols, each at the angle it is held
 *  standing in that view (maps.js LOOSE: the pistol without the paw), and the brass whistle torn off its cord (at the chest where it hangs;
 *  behind him in N and NE). The death also draws the pistols (c1 leaving the paws, one lying beside him in c5): see clips.js. */
export function pieces(facing) {
  if (!(facing >= 0 && facing < 8)) throw new Error(`bailiff: no facing ${facing}`);
  if (pcache.has(facing)) return pcache.get(facing);
  const mirror = facing > 4, view = VIEWS[mirror ? 8 - facing : facing], p = celPose(view, 'idle', 0), out = [];
  for (const side of ['L', 'R']) {
    const a = p.arms.find((q) => q.side === side), t = layer(K); drawLoose(t, a.paw || a.wr, a.gun);
    out.push({ id: `pistol${side}`, ...cut(t), heavy: false });
  }
  const at = p.whistle ? p.whistle.at : [p.head[0], p.head[1] + 4], w = layer(K);
  stamp(K, w, WHISTLE, at[0] - 5, at[1] - 3, { part: P.whistle, parts: GP }); // the whistle's own pixels land where it hangs
  out.push({ id: 'whistle', ...cut(w), heavy: false });
  const r = out.map((q) => facingPiece(q, mirror)); pcache.set(facing, r); return r;
}
