// The Briar Hollow: the hub clearing at the foot of the Great Elder Oak. 36 x 23 tiles = 576 x 368 px. Sim-safe and DOM-free.
// Every outline here is the one source for collision (solid), floor material (mat) and the painter (src/art/env reads room.features).
//
// Blocking (lead's, refined; see docs/agents/env.md):
//   north     the oak's base (x ~140..340) with roots sprawling to y ~128; lantern in the alcove between the two east roots.
//             East of it a hedge, broken at x 466..526 by the path; the Authority's barricade across the lane at y ~32..46. Its notice is
//             the fight's door: torn down, the crew (room.crew) comes in through the lane.
//   west/sw   a brook enters the west edge at y ~232 and leaves through the south edge at x ~150; stepping stones; hedge behind.
//   hearth    campfire at (208, 176) on worn dirt, a log, the Run Stump (160, 150).
//   east      practice yard in full sun: dummy socket (416, 168), pitcher stand (488, 232), tall dry grass 352..432 x 256..312, barrel.
import { makeRoom, fillTiles, SOLID, MAT, TILE, CELL } from '../room.js';
import { curve, wander, band, fillPoly, fillDisc, inPoly, coverage } from './shapes.js';

const W = 576, H = 368;
const P = (pts) => pts.map(([x, y]) => [x, y]);

/** Plain-data features, ground px. Outlines are control points; `outline()` turns them into the wandering polygon everyone uses. */
export const FEATURES = Object.freeze({
  oak: {
    // the trunk proper: its south foot is the wandering line the roots grow out of
    core: P([[150, -12], [330, -12], [334, 30], [336, 62], [326, 82], [306, 96], [282, 101], [252, 106], [222, 104], [196, 98], [172, 88], [154, 72], [146, 40]]),
    // buttress roots: spines from inside the trunk out to the tip, one width per point. Trunk, forks and roots read as one body.
    roots: [
      { pts: P([[170, 54], [146, 64], [118, 72], [92, 74], [66, 82], [50, 92]]), widths: [36, 28, 20, 15, 10, 6] }, // west, along the hedge foot
      { pts: P([[184, 76], [166, 96], [146, 110], [128, 124], [116, 136]]), widths: [38, 28, 19, 12, 6] }, // south-west, past the Run Stump
      { pts: P([[214, 90], [210, 106], [204, 118], [200, 126]]), widths: [28, 19, 12, 6] }, // a short knuckle
      { pts: P([[256, 92], [262, 106], [268, 116]]), widths: [18, 13, 6] }, // a stub that frames the alcove's west side
      { pts: P([[300, 84], [310, 102], [318, 116], [330, 128], [338, 134]]), widths: [36, 26, 17, 11, 5] }, // south-east, the alcove's east side
      { pts: P([[318, 60], [344, 78], [370, 90], [394, 98], [414, 100]]), widths: [38, 27, 17, 11, 5] }, // east, toward the yard
    ],
    lantern: { x: 286, y: 112, z: 14 }, // hung from a hook on the south-east root, in the alcove between it and the stub
  },
  hedges: [
    { id: 'nw', height: 40, outline: P([[14, -12], [154, -12], [146, 28], [134, 48], [114, 58], [88, 54], [62, 64], [40, 60], [22, 40]]) },
    { id: 'w', height: 38, outline: P([[-12, -12], [42, -12], [38, 30], [44, 68], [34, 108], [46, 124], [36, 140], [43, 156], [32, 186], [38, 204], [22, 214], [-12, 210]]) },
    { id: 'sw', height: 34, outline: P([[-12, 266], [14, 268], [26, 296], [18, 330], [30, 352], [64, 360], [104, 356], [118, 380], [-12, 380]]) },
    { id: 'ne', height: 42, outline: P([[328, -12], [468, -12], [462, 14], [470, 34], [458, 54], [432, 62], [402, 58], [374, 68], [352, 62], [336, 36]]) },
    { id: 'ne2', height: 44, outline: P([[524, -12], [588, -12], [588, 106], [562, 100], [550, 82], [532, 58], [522, 34]]) },
    { id: 'e', height: 40, outline: P([[588, 94], [550, 96], [558, 132], [546, 148], [555, 160], [545, 174], [556, 210], [544, 250], [554, 292], [546, 324], [588, 334]]) },
    { id: 's', height: 36, outline: P([[588, 326], [588, 380], [180, 380], [172, 354], [198, 344], [244, 350], [292, 340], [342, 348], [398, 338], [462, 346], [518, 336], [548, 322]]) },
  ],
  barricade: { x: 464, y: 44, w: 64, depth: 12 }, // ground foot line y; planks across the lane, posts at each end
  brook: {
    line: P([[-14, 232], [20, 236], [56, 248], [88, 268], [114, 296], [132, 326], [146, 352], [152, 384]]),
    widths: [26, 26, 24, 23, 22, 24, 26, 28],
    stones: [[109, 271, 6, 5], [98, 283, 5, 4], [87, 294, 6, 5]], // x, y, rx, ry
  },
  path: { // packed dirt: through the barricade, then south-west into the yard
    line: P([[496, -14], [496, 20], [494, 48], [480, 78], [456, 108], [426, 132], [398, 148]]),
    widths: [52, 50, 46, 40, 36, 30, 18],
  },
  hearth: { outline: P([[150, 136], [176, 132], [202, 148], [234, 152], [254, 168], [250, 192], [226, 204], [194, 212], [162, 206], [147, 189], [138, 176], [147, 164], [142, 150]]) },
  // the dry-grass patch: a bean with a bay in its north-east side (toward the yard) and a lobe running south-east under the barrel
  // (it was a rounded box, 90 by 65: readers called it a rectangle of dashes)
  grass: [{ outline: P([[344, 286], [347, 272], [356, 261], [369, 254], [383, 252], [396, 256], [405, 264], [410, 273], [419, 272], [429, 275], [436, 283], [438, 294], [433, 303], [436, 311], [430, 319], [419, 321], [409, 316], [399, 311], [389, 313], [378, 318], [366, 316], [356, 309], [348, 299]]) }],
  yard: P([[376, 126], [412, 119], [450, 129], [490, 120], [524, 126], [530, 192], [536, 262], [494, 256], [452, 263], [440, 246], [376, 214], [369, 170]]), // the working ground: nothing is dressed on it
  fire: { x: 208, y: 176, r: 11 },
  stump: { x: 160, y: 150, r: 13 },
  log: { x: 176, y: 204, len: 34 },
  barrel: { x: 449, y: 298 },
  stake: { x: 360, y: 122 }, // the survey line's fifth stake (the props list's 'stake')
  // the Authority has been in: a dead-straight survey line from the barricade's west end to the oak's south-east root, the trunk
  // chalked with an X above the title's line, a sapling cut where the line meets the north-east hedge
  survey: { a: [454, 60], b: [336, 138], n: 6 },
  chalk: { x: 233, y: 75 }, // centre of the X on the trunk's face
  sapling: { x: 404, y: 66 }, // on the line, under the north-east hedge: they cleared the way for it
  // home: a round door between the south-west root and the knuckle, a woodpile under a lean-to, a washing line, a kettle by the fire
  door: { x: 193, y: 96 }, // the door's centre at its foot (the step)
  woodpile: { x: 124, y: 180 },
  washing: { a: [256, 152], b: [310, 146] },
  kettle: { x: 190, y: 189 },
});

/** the survey stakes, a toward b, evenly spaced: a surveyor's line, dead straight (b, the last, at the oak's roots) */
export function surveyLine(f = FEATURES) {
  const { a, b, n } = f.survey, o = []; for (let k = 0; k < n; k++) { const t = k / (n - 1); o.push([Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t)]); }
  return o;
}

const cache = new WeakMap();
/** The wandering polygons, computed once per feature object. */
export function outlines(f = FEATURES) {
  if (cache.has(f)) return cache.get(f);
  const o = {
    roots: f.oak.roots.map((r, i) => wander(curve(band(curve(r.pts, false, 5), interp(r.widths, 5)), true, 1), true, 6, 1.4, 120 + i)),
    core: wander(curve(f.oak.core, true, 4), true, 8, 1.2, 102),
    hedges: f.hedges.map((h, i) => ({ ...h, poly: wander(curve(h.outline, true, 5), true, 7, 2.6, 200 + i) })),
    brook: wander(curve(band(curve(f.brook.line, false, 5), interp(f.brook.widths, 5)), true, 1), true, 8, 2.4, 301),
    path: wander(curve(band(curve(f.path.line, false, 5), interp(f.path.widths, 5)), true, 1), true, 7, 2.2, 302),
    hearth: wander(curve(f.hearth.outline, true, 5), true, 7, 3.2, 303),
    grass: f.grass.map((g, i) => wander(curve(g.outline, true, 3), true, 5, 3, 310 + i)),
    barricade: (() => { const b = f.barricade; return [[b.x - 2, b.y - b.depth], [b.x + b.w + 2, b.y - b.depth], [b.x + b.w + 2, b.y + 2], [b.x - 2, b.y + 2]]; })(),
  };
  cache.set(f, o); return o;
}
function interp(ws, seg) { const o = []; for (let i = 0; i < ws.length - 1; i++) for (let k = 0; k < seg; k++) o.push(ws[i] + ((ws[i + 1] - ws[i]) * k) / seg); o.push(ws[ws.length - 1]); return o; }

/** Pixel masks of the room's features (1 = inside). Cached per room. */
const mcache = new WeakMap();
export function masks(room) {
  if (mcache.has(room)) return mcache.get(room);
  const f = room.features, o = outlines(f), w = room.w, h = room.h, M = () => new Uint8Array(w * h);
  const core = fillPoly(M(), w, h, o.core);
  const oak = M(); o.roots.forEach((p) => fillPoly(oak, w, h, p)); for (let i = 0; i < w * h; i++) if (core[i]) oak[i] = 1;
  const hedge = M(), hedgeId = M();
  o.hedges.forEach((hd, i) => { fillPoly(hedge, w, h, hd.poly); fillPoly(hedgeId, w, h, hd.poly, i + 1); });
  const barricade = fillPoly(M(), w, h, o.barricade), water = fillPoly(M(), w, h, o.brook), stones = M();
  for (const [x, y, rx, ry] of f.brook.stones) fillDisc(stones, w, h, x, y, rx, ry);
  const path = fillPoly(M(), w, h, o.path), hearth = fillPoly(M(), w, h, o.hearth), grass = M();
  for (const g of o.grass) fillPoly(grass, w, h, g);
  for (let i = 0; i < w * h; i++) { if (oak[i]) hedge[i] = 0, hedgeId[i] = 0; if (stones[i]) water[i] = 0; if (water[i] || stones[i]) path[i] = hearth[i] = grass[i] = 0; }
  const yard = fillPoly(M(), w, h, f.yard);
  const wall = M(); for (let i = 0; i < w * h; i++) wall[i] = oak[i] || hedge[i] || barricade[i] ? 1 : 0;
  const r = { oak, core, hedge, hedgeId, barricade, water, stones, path, hearth, grass, yard, wall };
  mcache.set(room, r); return r;
}

/** Build the room. Same bytes every call. */
export function hollow() {
  const r = makeRoom('hollow', 36, 23);
  r.features = FEATURES;
  const m = masks(r), w = r.w;
  // collision: a tile is WALL when half of it is wall, WATER when 40% of it is brook
  for (let ty = 0; ty < r.th; ty++) for (let tx = 0; tx < r.tw; tx++) {
    const sx = tx * TILE, sy = ty * TILE;
    if (coverage(m.wall, w, sx, sy, TILE, TILE) >= 0.5) r.solid[ty * r.tw + tx] = SOLID.WALL;
    else if (coverage(m.water, w, sx, sy, TILE, TILE) + coverage(m.stones, w, sx, sy, TILE, TILE) >= 0.4) r.solid[ty * r.tw + tx] = SOLID.WATER;
  }
  const low = (x, y) => fillTiles(r, Math.floor(x / TILE), Math.floor(y / TILE), 1, 1, SOLID.LOW);
  const F = FEATURES; low(F.fire.x, F.fire.y); low(F.stump.x, F.stump.y); low(F.barrel.x, F.barrel.y);
  low(F.log.x - 10, F.log.y); low(F.log.x + 10, F.log.y);
  for (const [x, y] of surveyLine(F)) low(x, y); // a body walks round a stake
  low(F.woodpile.x, F.woodpile.y);
  // floor material per 4 px cell, read at the cell centre; a cell with any tall grass in it is GRASS, so the painted patch keeps the
  // outline's own edge (read at the centre, the cells cut it in 4 px steps)
  for (let cy = 0; cy < r.ch; cy++) for (let cx = 0; cx < r.cw; cx++) {
    const i = (cy * CELL + 2) * w + cx * CELL + 2; let g = 0;
    for (let q = 0; q < CELL * CELL && !g; q++) g = m.grass[(cy * CELL + (q >> 2)) * w + cx * CELL + (q & 3)];
    r.mat[cy * r.cw + cx] = m.stones[i] ? MAT.STONE : m.water[i] ? MAT.WATER : g ? MAT.GRASS : m.path[i] || m.hearth[i] ? MAT.DIRT : MAT.TURF;
  }
  r.spawn = { x: 232, y: 212 };
  // the way north: the lane through the barricade. The rect reaches 10 px south of the planks' foot line, where his feet can stand
  // (the barricade itself is wall); the glue keeps the room shut (sim.canLeave) until the fight is won
  r.exits.push({ x: 464, y: 0, w: 64, h: 56, to: 'timberline' });
  r.props.push(
    { type: 'dummy', x: 416, y: 168 }, { type: 'pitcher', x: 488, y: 232 },
    { type: 'fire', x: F.fire.x, y: F.fire.y }, { type: 'stump', x: F.stump.x, y: F.stump.y }, { type: 'log', x: F.log.x, y: F.log.y },
    { type: 'barrel', x: F.barrel.x, y: F.barrel.y }, { type: 'barricade', x: F.barricade.x + F.barricade.w / 2, y: F.barricade.y },
    { type: 'lantern', x: F.oak.lantern.x, y: F.oak.lantern.y }, { type: 'stake', x: F.stake.x, y: F.stake.y },
  );
  // the survey crew: who comes through the barricade once Bram tears the Authority's notice off it (E at the barricade), in order.
  // delay: ticks after the notice; x, y: where each steps in, at the mouth of the lane just inside the barricade, on open ground and apart.
  // The first comes 36 ticks after the notice (the sheet is still falling and the drum has struck): Bram stands at the planks when he
  // tears it, and the boar used to step in on the same tick 6 px from him
  r.crew = [
    { kind: 'bulwark', delay: 36, x: 496, y: 60 }, { kind: 'bailiff', delay: 76, x: 474, y: 68 },
    { kind: 'intern', delay: 116, x: 516, y: 68 }, { kind: 'surveyor', delay: 156, x: 490, y: 86 },
  ];
  return r;
}
export { inPoly };
