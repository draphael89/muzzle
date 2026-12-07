// The figures' own pieces as effects cels: what a kill throws that says whose body it was. Each figure exports pieces(facing) (small
// Bufs painted with its own kit, and where each sits on the standing figure). Thrown: the Surveyor's theodolite head and a snapped tripod
// leg (it is a machine: nothing of it lies afterwards, so these are all that says what stood there), the hound's whistle, the rat's strap
// and brass cap. Never thrown: what the death clip already draws (the hound's two pistols, the rat's tin halves). Two pistols by his paws
// and two more in the grass is four pistols.
// DOM-free. A (kind, facing) is baked once, on first use, and kept: warm() bakes them all so no kill pays for it mid-fight.
import { fromPixels } from './cels.js';
import { pieces as surveyor } from '../art/enemies/surveyor/index.js';
import { pieces as bailiff } from '../art/enemies/bailiff/index.js';
import { pieces as intern } from '../art/enemies/intern/index.js';

const SRC = { surveyor, bailiff, intern };
export const THROWN = { surveyor: ['head', 'leg'], bailiff: ['whistle'], intern: ['strap', 'cap'] };
export const PART_KINDS = ['surveyor', 'bailiff', 'intern'];
const NONE = [], cache = new Map();

/** the pieces a kill of `kind` throws, seen in `facing`: [{ id, cel, ax, ay, heavy }] (ax, ay: its centre on the standing figure, figure px, y up negative) */
export function partsOf(kind, facing) {
  const src = SRC[kind]; if (!src) return NONE;
  const key = kind + (facing | 0); let out = cache.get(key); if (out) return out;
  out = [];
  for (const p of src(facing | 0)) {
    if (!THROWN[kind].includes(p.id)) continue;
    const b = p.buf, px = [];
    for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i]) px.push((i % b.w) - b.ox, ((i / b.w) | 0) - b.oy, b.ramp[i], b.step[i], 0);
    out.push({ id: p.id, cel: fromPixels(px), ax: p.at[0], ay: p.at[1], heavy: !!p.heavy });
  }
  cache.set(key, out); return out;
}
let warmed = false;
export function warm() { if (warmed) return; warmed = true; for (const k of PART_KINDS) for (let f = 0; f < 8; f++) partsOf(k, f); }
