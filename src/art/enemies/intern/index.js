// The Defoliant Intern: module interface (id, clips, frame, sockets, shadow, kit). Facings 0..7 = S SE E NE N NW W SW; 5..7 mirror 3..1.
// hold is in sim TICKS. Nothing on him is handed except the pencil and the gauge, which change sides in the west mirror (accepted).
import { K } from './kit.js';
import { Buf } from '../../buf.js';
import { NOZZLE, PIECE } from './maps.js';
import { layer } from '../../rig/index.js';
import { P } from './kit.js';
import { drawBody, checkView, tankSockets, stampAt } from './figure.js';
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
// the tear across the band, column by column: 1 = that column's top band row goes with the top half. Ragged, never a straight cut.
const TEAR = [1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1];
const piecesCache = new Map();
/** the things a kill throws. Each is a small Buf painted with the figure's own kit, anchored at its own centre of mass; `at` is where it sits
 *  on the standing figure in that facing (figure-local px, the space of sockets). The intern: the tin as two torn halves, cut from the
 *  view's own tank map along the band with a ragged tear (the valve stem on the top half), a length of torn strap, and the valve's brass
 *  cap. "cap" is the valve cap: he wears no hat. The death also draws its own two halves (die cels, the lid and the cup): see views/*.js. */
export function pieces(facing) {
  if (!(facing >= 0 && facing < 8)) throw new Error(`intern: no facing ${facing}`);
  if (piecesCache.has(facing)) return piecesCache.get(facing);
  const mirror = facing > 4, view = ORDER[mirror ? 8 - facing : facing], V = VIEWS[view], p = pose('idle', 0, view), out = [];
  const q = p.tank, T = V.TANK.rest, mir = q[4] === 'm', t = layer(K);
  stampAt(t, T, q[0], q[1], { part: P.tank, mirror: mir, parts: { B: P.band, b: P.band, t: P.band, o: P.string } });
  const tv = tankSockets(p, V).valve; stampAt(t, { a: [1, 0], m: ['.bb'] }, tv[0], tv[1], { part: P.valve });
  const band = T.m.findIndex((r) => r.includes('t')), x0 = q[0] - (mir ? T.m[0].length - 1 - T.a[0] : T.a[0]), y0 = q[1] - T.a[1];
  const top = (i) => { const x = (i % t.w) - t.ox - x0, y = ((i / t.w) | 0) - t.oy - y0; return y < band + TEAR[((x % 12) + 12) % 12]; };
  out.push({ id: 'tankTop', ...cut(t, top), heavy: true }, { id: 'tankBase', ...cut(t, (i) => !top(i)), heavy: true });
  const S0 = V.STRAP && p.torso && V.STRAP[p.torso[2] || 'rest'], sp = S0 ? S0[0][1].map((v, k) => v + p.torso[k]) : [q[0], q[1] - 4], s = layer(K);
  stampAt(s, { a: [5, 2], m: PIECE.strap }, sp[0], sp[1], { part: P.string });
  out.push({ id: 'strap', ...cut(s), heavy: false });
  const c = layer(K); stampAt(c, { a: [2, 2], m: PIECE.cap }, tv[0], tv[1] - 1, { part: P.valve });
  out.push({ id: 'cap', ...cut(c), heavy: false });
  const r = out.map((o) => facingPiece(o, mirror)); piecesCache.set(facing, r); return r;
}
