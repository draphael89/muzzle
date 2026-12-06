// Surface classes: the one thing the renderer understands about a pixel's material. DOM-free. Lead-owned, append only.
//
// A painter tags pixels with its OWN part numbers (Buf.part): they mean "eye", "blade", "bark", "mown turf" inside that module, and
// tools, clean-up passes, effects and footsteps read them. The renderer never reads a part number. It reads a class, through the
// 256-entry table the module publishes:
//     export const classes = classTable({ [P.blade]: CLASS.METAL, [P.smear]: CLASS.UNLIT }, CLASS.ACTOR);
// The shell hangs that table on every Buf the module hands over (buf.cls). A Buf without one uses the renderer's default table.
export const CLASS = Object.freeze({
  DEFAULT: 0, // lit, matte
  ACTOR: 1, // a body: wrapped light, faces the sun, takes the contact line
  METAL: 2, // reserved for a gloss term
  WATER: 3, // lit, with a stepped sheen
  FOLIAGE: 4, // sways with the wind
  CAP: 5, // top of a wall: never shadow-tested
  UNLIT: 6, // shown as painted: flames, smears, glows
  FLOOR: 7, // ground: takes AO and blob shadows
  GLOW: 8, // emissive particle or burning cell (the renderer's own)
  PARTICLE: 9, // lit the same from every side (the renderer's own)
});

/** part -> class table. map: { [part]: CLASS.x }, rest: the class of every part not named */
export function classTable(map, rest = CLASS.DEFAULT) {
  const t = new Uint8Array(256).fill(rest); t[0] = rest;
  for (const k of Object.keys(map)) { const c = map[k]; if (!(c >= 0 && c <= 9)) throw new Error('unknown class for part ' + k); t[+k] = c; }
  return t;
}
