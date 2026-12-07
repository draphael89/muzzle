// The Eminent Domain Bulwark: module interface (id, clips, frame, sockets, shadow, kit). Facings 0..7 = S SE E NE N NW W SW; views 0..4
// are drawn, 5..7 mirror 3, 2, 1 (the shield changes arm in the mirror: accepted). hold is in sim TICKS (60 a second).
import { K } from './kit.js';
import { Buf } from '../../buf.js';
import { drawBody } from './figure.js';
import { shieldMap } from './shield.js';
import { CLIPS, DATA, VIEWS } from './clips.js';

// The sim's timings (combat.md, the Bulwark): the art throws at load if its cels disagree.
const SIM = { idle: [12, 12, 12, 12], walk: [7, 7, 7, 7, 7, 7], plant: [6, 7, 7, 7], slam: [2, 4, 8], rest: [20, 20], hurt: [3, 7], stun: [8, 8], die: [4, 4, 5, 5, 6, 6] };
for (const [c, h] of Object.entries(SIM)) {
  const got = CLIPS[c]?.cels.map((x) => x.hold).join(',');
  if (got !== h.join(',')) throw new Error(`bulwark: clip ${c} holds ${got} != sim ${h.join(',')}`);
}
for (const c of Object.keys(CLIPS)) if (!SIM[c]) throw new Error(`bulwark: clip ${c} not in the sim table`);

export const id = 'bulwark';
export const kit = K;
export const clips = CLIPS;
const cache = new Map();
const view = (facing) => { const mirror = facing > 4; return { mirror, v: VIEWS[mirror ? 8 - facing : facing] }; };
function pose(clip, cel, facing) {
  if (!CLIPS[clip] || !(cel >= 0 && cel < CLIPS[clip].cels.length)) throw new Error(`bulwark: no cel ${clip}:${cel}`);
  const { mirror, v } = view(facing); return { mirror, v, p: { ...DATA[clip][v][cel], flash: !!CLIPS[clip].cels[cel].flash } };
}
/** layers back to front, one anchor */
export function frame(clip, cel, facing) {
  const key = `${clip}:${cel}:${facing}`; if (cache.has(key)) return cache.get(key);
  const { mirror, v, p } = pose(clip, cel, facing), b = drawBody(p, v), out = [mirror ? b.mirror() : b];
  cache.set(key, out); return out;
}
/** rim (top middle of the shield: where the slam starts), head (top of the helmet), feet (the soles), tip = rim for the tools */
export function sockets(clip, cel, facing) {
  const { mirror, p } = pose(clip, cel, facing), fx = (q) => (mirror ? [-q[0], q[1]] : q), s = p.shield;
  let rim = null; if (s) { const m = shieldMap(s.st); rim = [s.at[0] + m.dx + (m.m[0].length >> 1), s.at[1]]; }
  const head = p.headAt ? p.headAt : p.helm ? [p.helm[0], p.helm[1] - 2] : p.head ? [p.head[0], p.head[1] - 10] : [0, -8];
  const feet = (p.legs || []).map((l) => [l.x, l.y - 1]);
  return { rim: rim && fx(rim), head: fx(head), feet: feet.map(fx), tip: rim && fx(rim) };
}
/** contact shadow: the floor's own shade (turf 2). A dab under each trotter on the ground, a low band under the shield's foot when it
 *  is down, and after the fall a long patch under the body. */
export function shadow(clip, cel, facing) {
  const { mirror, p } = pose(clip, cel, facing), b = new Buf(K.W, K.H, K.OX, K.OY), m = mirror ? -1 : 1; b.tag = 'shadow'; b.set('turf', 2);
  const span = (x0, x1, y) => { const a = m > 0 ? x0 : -x1, c = m > 0 ? x1 : -x0; b.hline(K.OX + a, K.OX + c, K.OY + y); };
  if (p.ground) { for (const [x0, x1, y] of p.ground) span(x0, x1, y); return b; }
  for (const l of p.legs || []) if (l.y >= -1) span(l.x - 3, l.x + 2, l.y);
  if (p.shield) { const s = p.shield, sm = shieldMap(s.st), foot = s.at[1] + sm.m.length; if (foot >= -1) span(s.at[0] + sm.dx, s.at[0] + sm.dx + sm.m[0].length - 1, foot); }
  return b;
}
