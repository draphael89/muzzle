// kind -> actor module. A module is { clips: { name: celCount }, frame(clip, cel, facing) -> Buf[], sockets? }. The shell never decides
// what an actor does; it asks the module what it looks like. A kind nobody registered draws a labelled stand-in box and is listed in standins.
import { Buf, N_BILL, N_UP } from '../art/buf.js';
import { PART } from '../render/pack.js';

const MODS = new Map(), BOXES = new Map();
export const standins = new Map(); // kind -> how many times it stood in (the debug handle lists these)

export function register(kind, mod) {
  if (!mod || typeof mod.frame !== 'function') throw new Error(`actor module for ${kind} has no frame()`);
  MODS.set(kind, mod); standins.delete(kind);
}
export const registered = (kind) => MODS.has(kind);
export const kinds = () => [...MODS.keys()];

/** the Bufs for an actor this frame. Never throws for an unknown kind: a stand-in box comes back instead */
export function frameOf(a) {
  const m = MODS.get(a.kind);
  if (m) { const out = m.frame(a.clip || 'idle', a.cel | 0, a.facing | 0); if (out && out.length) return out; }
  standins.set(a.kind, (standins.get(a.kind) || 0) + 1);
  return box(a.kind);
}
export const isStandin = (kind) => !MODS.has(kind);

/** a 14x20 grey box with a darker rim and a lit top: plainly a placeholder, still lit and shadowed like a body */
function box(kind) {
  let b = BOXES.get(kind); if (b) return b;
  const w = 14, h = 20, B = new Buf(w, h, w >> 1, h - 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const rim = x === 0 || y === 0 || x === w - 1 || y === h - 1, top = y < 4;
    B.set('mist', rim ? 2 : top ? 6 : 4, { n: top ? N_UP : N_BILL, part: PART.ACTOR, z: -1 }).px(x, y);
  }
  b = [B]; BOXES.set(kind, b); return b;
}
