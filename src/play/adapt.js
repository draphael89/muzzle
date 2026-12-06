// The painted room, as the renderer takes it. The env painter and the renderer were built side by side: this is the one place their two
// shapes meet. DOM-free. Nothing is repainted: records are re-keyed, Bufs get their module's class table, light kinds are named the
// renderer's way.
import { PART_CLASS } from '../art/env/parts.js';
import { classTable } from '../art/parts.js';

export const ENV_CLASSES = classTable(PART_CLASS);
const LIGHT_KIND = { lantern: 'lamp' };
const tag = (b) => { if (b) b.cls = ENV_CLASSES; return b; };

function record(s, slot) {
  const anim = s.anim || null, buf = tag(s.buf) || tag(anim.cels[0]); if (anim) anim.cels.forEach(tag);
  return {
    id: s.id, kind: s.kind, buf, x: s.gx, y: s.gy, gy: s.gy, z: s.z | 0, flash: 0, dissolve: 0, cast: s.cast !== false, cell: s.cell === undefined ? -1 : s.cell, slot,
    tint: null, blob: null, see: false, cells: s.cells || null, anim: anim ? { loop: true, cels: anim.cels.map((_, i) => ({ hold: anim.hold[i] })), bufs: anim.cels } : null,
  };
}

/** env Painted -> the renderer's Painted (+ animated: the records whose buf the scene changes on the sim's ticks, emitters for the effects) */
export function adaptPainted(P) {
  tag(P.floor); const alt = {}; for (const k of ['cut', 'ash', 'bloom']) if (P.floorAlt && P.floorAlt[k]) alt[k] = tag(P.floorAlt[k]);
  const sprites = P.sprites.map((s) => record(s, 'prop')), canopy = (P.canopy || []).map((s) => record(s, 'prop'));
  return {
    w: P.w, h: P.h, floor: P.floor, floorAlt: alt, occluders: P.occluders || [], dapple: P.dapple, dappleMap: P.dappleCover ? P.dappleCover.data : undefined, mood: P.mood || 'noon',
    sprites, canopy, lights: (P.lights || []).map((l) => ({ ...l, kind: LIGHT_KIND[l.kind] || l.kind })),
    animated: sprites.filter((r) => r.anim), emitters: P.emitters || [], source: P,
  };
}
