// Surface tags for environment pixels (Buf.part). The renderer reads PART_CLASS to pick a lighting response per pixel.
// Classes follow the render contract (addendum 8.1): default, actor, metal, water, foliage, cap, unlit, floor.
export const CLASS = Object.freeze({ DEFAULT: 0, ACTOR: 1, METAL: 2, WATER: 3, FOLIAGE: 4, CAP: 5, UNLIT: 6, FLOOR: 7 });

export const PART = Object.freeze({
  NONE: 0,
  FLOOR: 1, // mown turf: the quiet combat floor
  DIRT: 2, // packed dirt: hearth, path, worn ground
  WATER: 3, // the brook's surface
  SHORE: 4, // wet bank, mud lip, pebbles at the waterline
  STONE: 5, // stepping stones, fire-ring stones, loose rocks
  WALL: 6, // hedge face (upright foliage wall)
  CAP: 7, // hedge top (casts no extra shadow on itself)
  BARK: 8, // trunk faces and limbs
  ROOT: 9, // the oak's roots (bark lying on the ground, part wall)
  MOSS: 10, // moss on roots and stones
  FOLIAGE: 11, // canopy leaves, boughs
  GRASS: 12, // tall dry grass (patch body and fringe): the thing that burns and sways
  FLORA: 13, // tufts, clover, wildflowers, ferns, reeds
  LITTER: 14, // fallen leaves and twigs in drifts
  PROP: 15, // sawn wood, the barrel, the log, the stump, the ledger
  METAL: 16, // nails, hoops, the brass stake, the lantern frame
  FLAME: 17, // campfire flames (emissive)
  GLOW: 18, // lantern glass (emissive)
  PAPER: 19, // the ledger's pages, notices, the barricade's lettering
  STUBBLE: 20, // mown grass (floorAlt.cut)
  ASH: 21, // burnt ground (floorAlt.ash)
  BLOOM: 22, // regrown clover and flowers (floorAlt.bloom)
});

/** part -> render class */
export const PART_CLASS = Object.freeze({
  [PART.NONE]: CLASS.DEFAULT, [PART.FLOOR]: CLASS.FLOOR, [PART.DIRT]: CLASS.FLOOR, [PART.WATER]: CLASS.WATER, [PART.SHORE]: CLASS.FLOOR,
  [PART.STONE]: CLASS.DEFAULT, [PART.WALL]: CLASS.FOLIAGE, [PART.CAP]: CLASS.CAP, [PART.BARK]: CLASS.DEFAULT, [PART.ROOT]: CLASS.DEFAULT,
  [PART.MOSS]: CLASS.DEFAULT, [PART.FOLIAGE]: CLASS.FOLIAGE, [PART.GRASS]: CLASS.FOLIAGE, [PART.FLORA]: CLASS.FOLIAGE, [PART.LITTER]: CLASS.FLOOR,
  [PART.PROP]: CLASS.DEFAULT, [PART.METAL]: CLASS.METAL, [PART.FLAME]: CLASS.UNLIT, [PART.GLOW]: CLASS.UNLIT, [PART.PAPER]: CLASS.DEFAULT,
  [PART.STUBBLE]: CLASS.FLOOR, [PART.ASH]: CLASS.FLOOR, [PART.BLOOM]: CLASS.FLOOR,
});
export const PART_NAME = Object.freeze(Object.fromEntries(Object.entries(PART).map(([k, v]) => [v, k])));
