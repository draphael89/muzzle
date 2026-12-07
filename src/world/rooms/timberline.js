// The Timberline: the Authority's clear-cut at the wood's north edge. 40 x 23 tiles = 640 x 368 px. Sim-safe and DOM-free.
// Every outline here is the one source for collision (solid), floor material (mat) and the painter (src/art/env reads room.features).
//
// The beat: Bram walks up the lane out of the last hedge and the wood simply stops. Wide, pale, cold ground with no leaves over it,
// stumps in the Authority's rows, each with a chalk number. Loss, and tidy paperwork. The eye goes three ways from the lane and comes
// back to one place:
//   left    the great felled oak, its ringed butt facing him, the trunk running away north-west into its own dead crown;
//           the site tent below it, the only warm light in the frame (a lantern on the pole, a kettle on a small fire)
//   ahead   the stump field, and a survey line of stakes in a dead-straight row from the south-east corner to
//   centre  the one tree still standing, in leaf, chalked with an X: the next to go. The line, the lane and the tent all point at it.
//   right   the cart ruts, rain standing in them, curving north-east past the sawpit and the chained log stack to the gate in the
//           east fence: the way on, to the Authority's yard
// Blocking:
//   south     the wood's edge (hedges either side of the lane, the room's only leaf shade). Bram enters here from the Hollow.
//   west      the felled oak's crown (wall) and a windrow of slash; the trunk is low cover (a shot passes over it)
//   north     a stake-and-rope fence; beyond it the clear-cut goes on (seen, not walked)
//   east      windrows of slash either side of the gate
//   field     stumps (low), the tent, the log stack and the standing tree's trunk (walls), the sawpit (low), puddles (water),
//             tall uncut grass and dry brush in four patches (it burns)
import { makeRoom, fillTiles, SOLID, MAT, TILE, CELL } from '../room.js';
import { curve, wander, band, fillPoly, fillDisc, inPoly, coverage } from './shapes.js';
import { rnd } from '../../core/rng.js';

/** smooth value noise from the room's hash, for ragged shores */
const vn = (x, y, s) => { const X = Math.floor(x), Y = Math.floor(y), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), a = rnd(s, X, Y), b = rnd(s, X + 1, Y), c = rnd(s, X, Y + 1), d = rnd(s, X + 1, Y + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };

const P = (pts) => pts.map(([x, y]) => [x, y]);

export const FEATURES = Object.freeze({
  hedges: [ // the wood's edge: both are sprites (they stand in front of the walkable floor)
    { id: 'sw', height: 38, outline: P([[-12, 334], [36, 328], [96, 338], [150, 331], [214, 342], [262, 334], [322, 342], [358, 346], [370, 360], [368, 382], [-12, 382]]) },
    { id: 's', height: 40, outline: P([[434, 382], [432, 358], [446, 344], [496, 336], [552, 342], [604, 332], [652, 336], [652, 382]]) },
  ],
  fenceY: 34, // the north fence's foot; beyond it the clear-cut goes on, but no one walks there
  slash: [ // windrows of cut branches heaped along the edges
    P([[600, 20], [652, 20], [652, 148], [628, 144], [612, 126], [602, 94], [608, 58]]),
    P([[652, 200], [628, 204], [610, 228], [602, 268], [609, 302], [600, 340], [652, 346]]),
    P([[-12, 150], [22, 154], [38, 178], [30, 214], [41, 252], [28, 294], [37, 340], [-12, 344]]),
  ],
  gate: { x: 618, y0: 146, y1: 202 }, // two posts on the east edge, the ruts run out between them
  oak: { // the great felled oak: butt toward the viewer (its cut face looks south), trunk running away north-west into its crown
    spine: P([[194, 212], [174, 186], [150, 158], [122, 132], [96, 110], [74, 94]]), r: 17,
    crown: P([[-12, 20], [44, 22], [94, 34], [122, 60], [112, 92], [84, 116], [58, 132], [26, 150], [-12, 156]]),
    stump: { x: 232, y: 230, r: 19 }, // where it stood
  },
  tree: { x: 318, y: 200 }, // the one tree still standing (trunk foot)
  line: { a: [574, 318], b: [340, 211], n: 8 }, // the survey line: n stakes from a toward b; b is the last stake, at the tree's foot
  tent: { x: 258, y: 282, w: 78, d: 32 }, // foot centre, width, ground depth
  table: { x: 248, y: 297 },
  kettle: { x: 302, y: 291 },
  sawpit: { x: 486, y: 134, w: 50, h: 22 },
  stack: { x: 560, y: 118, w: 72, d: 26 },
  lane: { line: P([[398, 384], [403, 368], [400, 352], [404, 324], [408, 302]]), widths: [52, 50, 48, 52, 64] }, // a kink at the hedge mouth: no ruled edge
  landing: P([[368, 320], [380, 296], [414, 282], [446, 286], [452, 306], [430, 324], [400, 330]]),
  ruts: { line: P([[404, 304], [428, 276], [462, 248], [506, 222], [556, 198], [600, 181], [652, 172]]), widths: [46, 34, 40, 28, 38, 30, 42], gauge: 7 }, // the track swells where carts stood and pinches where they ran
  paths: [ // trodden footpaths between the work spots: tent to landing, landing up to the sawpit
    { line: P([[306, 292], [340, 300], [378, 304]]), widths: [12, 10, 14] },
    { line: P([[430, 282], [448, 230], [468, 176], [480, 152]]), widths: [12, 9, 9, 12] },
  ],
  puddles: [[424, 283, 17, 6, 2.5, 0.45], [489, 231, 7, 3, 0.6], [548, 203, 14, 4, 2.2], [395, 315, 6, 4, 3.2], [606, 185, 9, 3, 1.2]], // x, y, rx, ry, spill: rain in the ruts, one broad pool across both, one sliver, each its own
  grass: [
    P([[252, 168], [282, 160], [302, 170], [306, 186], [292, 198], [270, 206], [250, 198], [244, 182]]), // round the standing tree's west foot
    P([[504, 252], [530, 244], [562, 250], [580, 266], [572, 288], [546, 294], [518, 288], [500, 272]]), // among the stumps, south of the ruts
    P([[372, 82], [400, 72], [434, 80], [446, 102], [430, 120], [396, 124], [370, 110]]), // the north field
    P([[56, 176], [92, 168], [124, 180], [132, 204], [114, 222], [80, 226], [54, 210]]), // at the foot of the dead crown
  ],
  yard: P([[300, 212], [372, 196], [470, 198], [560, 214], [590, 280], [560, 322], [450, 326], [360, 324], [322, 300], [314, 250]]), // the open working ground: nothing is dressed on it
  crew: [{ kind: 'surveyor', at: [354, 228] }, { kind: 'surveyor', at: [502, 268] }, { kind: 'bailiff', at: [214, 318] }, { kind: 'bulwark', at: [538, 160] }, { kind: 'intern', at: [318, 258] }],
});

/** the survey stakes, a toward b, evenly spaced (b is the last) */
export function stakes(f = FEATURES) {
  const { a, b, n } = f.line, o = []; for (let k = 0; k < n; k++) { const t = k / (n - 1); o.push([Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t)]); }
  return o;
}

const cache = new WeakMap();
/** the wandering polygons, computed once per feature object */
export function outlines(f = FEATURES) {
  if (cache.has(f)) return cache.get(f);
  const strip = (l, ws, s, step = 7, amp = 2.2) => wander(curve(band(curve(l, false, 5), interp(ws, 5)), true, 1), true, step, amp, s);
  const o = {
    hedges: f.hedges.map((h, i) => ({ ...h, poly: wander(curve(h.outline, true, 5), true, 7, 2.6, 400 + i) })),
    slash: f.slash.map((p, i) => wander(curve(p, true, 5), true, 6, 3, 410 + i)),
    crown: wander(curve(f.oak.crown, true, 5), true, 6, 3.4, 420),
    trunk: band(curve(f.oak.spine, false, 6), interp(f.oak.spine.map(() => f.oak.r * 2), 6)),
    lane: strip(f.lane.line, f.lane.widths, 430),
    landing: wander(curve(f.landing, true, 5), true, 7, 3, 431),
    ruts: strip(f.ruts.line, f.ruts.widths, 432),
    paths: f.paths.map((p, i) => strip(p.line, p.widths, 433 + i, 6, 1.6)),
    grass: f.grass.map((g, i) => wander(curve(g, true, 3), true, 5, 3, 440 + i)),
  };
  cache.set(f, o); return o;
}
function interp(ws, seg) { const o = []; for (let i = 0; i < ws.length - 1; i++) for (let k = 0; k < seg; k++) o.push(ws[i] + ((ws[i + 1] - ws[i]) * k) / seg); o.push(ws[ws.length - 1]); return o; }

/** the rut tracks: two lines `gauge` px either side of the cart track's centre -> [[x, y]...] x2 (dense) */
export function rutTracks(f = FEATURES) {
  const c = curve(f.ruts.line, false, 20), g = f.ruts.gauge, A = [], B = [];
  for (let i = 0; i < c.length; i++) {
    const p = c[Math.max(0, i - 1)], q = c[Math.min(c.length - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
    A.push([c[i][0] - (dy / l) * g, c[i][1] + (dx / l) * g]); B.push([c[i][0] + (dy / l) * g, c[i][1] - (dx / l) * g]);
  }
  return [A, B];
}

/**
 * The stumps, in the Authority's rows: a straight grid (44 x 38 px) with a little hand jitter, gaps where something else stands or
 * where a stump was never there (about a third of the grid). Plain data, the same for every paint seed. -> [{ x, y, r, n }] (n: chalk number)
 */
export function stumpRows(m, w, h, f = FEATURES) {
  const out = [], sp = { x: 400, y: 350 }, st = stakes(f), crew = f.crew.map((c) => c.at);
  const clear = (x, y, r) => { for (let dy = -r - 6; dy <= r + 6; dy += 3) for (let dx = -r - 6; dx <= r + 6; dx += 3) { const X = Math.round(x + dx), Y = Math.round(y + dy); if (X < 0 || Y < 0 || X >= w || Y >= h) return false; const i = Y * w + X; if (m.wall[i] || m.path[i] || m.water[i] || m.trunk[i] || m.pit[i]) return false; } return true; };
  let n = 1;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 13; i++) {
    const x = 84 + 44 * i + Math.round((rnd(470, i, j) - 0.5) * 16), y = 70 + 38 * j + Math.round((rnd(471, i, j) - 0.5) * 10), r = 5 + Math.floor(rnd(472, i, j) ** 1.6 * 9);
    if (rnd(473, i, j) < 0.14 + vn(i / 2.5, j / 2, 474) * 0.28) continue; // the crew worked in patches: thick here, thinned there, the rows bent round the ground
    if ((x - sp.x) ** 2 + (y - sp.y) ** 2 < 60 * 60) continue;
    if (crew.some(([cx, cy]) => (x - cx) ** 2 + (y - cy) ** 2 < 30 * 30)) continue;
    if (st.some(([sx, sy]) => (x - sx) ** 2 + ((y - sy) * 1.4) ** 2 < 22 * 22)) continue;
    if ((x - f.tree.x) ** 2 + ((y - f.tree.y) * 1.3) ** 2 < 46 * 46 || (x - f.oak.stump.x) ** 2 + (y - f.oak.stump.y) ** 2 < 40 * 40) continue;
    if ((x - f.kettle.x) ** 2 + (y - f.kettle.y) ** 2 < 26 * 26 || Math.abs(x - f.table.x) < 34 && Math.abs(y - f.table.y) < 16) continue;
    if (!clear(x, y, r)) continue;
    out.push({ x, y, r, n: n++ });
  }
  return out;
}

const mcache = new WeakMap();
/** Pixel masks of the room's features (1 = inside). Cached per room. Field names match the Hollow's where the shared painters read them. */
export function masks(room) {
  if (mcache.has(room)) return mcache.get(room);
  const f = room.features, o = outlines(f), w = room.w, h = room.h, N = w * h, M = () => new Uint8Array(N);
  const hedge = M(), hedgeId = M(); o.hedges.forEach((hd, i) => { fillPoly(hedge, w, h, hd.poly); fillPoly(hedgeId, w, h, hd.poly, i + 1); });
  const slash = M(); for (const p of o.slash) fillPoly(slash, w, h, p);
  const crown = fillPoly(M(), w, h, o.crown), trunk = fillPoly(M(), w, h, o.trunk);
  const beyond = M(); for (let y = 0; y < f.fenceY - 2; y++) for (let x = 0; x < w; x++) beyond[y * w + x] = 1;
  const T = f.tent, tent = M(); fillPoly(tent, w, h, [[T.x - T.w / 2 + 4, T.y - T.d], [T.x + T.w / 2 - 4, T.y - T.d], [T.x + T.w / 2 - 2, T.y], [T.x - T.w / 2 + 2, T.y]]);
  const S = f.stack, stack = M(); fillPoly(stack, w, h, [[S.x - S.w / 2, S.y - S.d], [S.x + S.w / 2, S.y - S.d], [S.x + S.w / 2, S.y], [S.x - S.w / 2, S.y]]);
  const treeFoot = fillDisc(M(), w, h, f.tree.x, f.tree.y - 3, 9, 6);
  const K = f.sawpit, pit = M(); fillPoly(pit, w, h, wander([[K.x - K.w / 2, K.y - K.h / 2], [K.x + K.w / 2, K.y - K.h / 2 + 1], [K.x + K.w / 2 - 1, K.y + K.h / 2], [K.x - K.w / 2 + 1, K.y + K.h / 2]], true, 6, 1.2, 460));
  const lane = fillPoly(M(), w, h, o.lane); fillPoly(lane, w, h, o.landing);
  const ruts = fillPoly(M(), w, h, o.ruts), paths = M(); for (const p of o.paths) fillPoly(paths, w, h, p);
  const water = M(), [tA, tB] = rutTracks(f), tr = [...tA, ...tB];
  for (const [px, py, rx, ry, spill = 1.5, core = 0] of f.puddles) for (let y = Math.floor(py - ry - 6); y <= py + ry + 6; y++) for (let x = Math.floor(px - rx - 6); x <= px + rx + 6; x++) {
    if (x < 0 || y < 0 || x >= w || y >= h) continue; const e = ((x - px) / (rx + 4)) ** 2 + ((y - py) / (ry + 5)) ** 2; if (e > 1) continue;
    let d = 1e9; for (const [tx, ty] of tr) { const q = (tx - x - 0.5) ** 2 + (ty - y - 0.5) ** 2; if (q < d) d = q; }
    if (Math.sqrt(d) < 1 + (1.8 + spill) * (1 - e) + (vn(x / 3, y / 3, px) - 0.5) * 1.8 || e + (vn(x / 4, y / 3, py) - 0.5) * 0.3 < core) water[y * w + x] = 1; // rain lies in the wheel cuts, wider where the ground dips, its shore ragged
  }
  const grass = M(); for (const g of o.grass) fillPoly(grass, w, h, g);
  const yard = fillPoly(M(), w, h, f.yard);
  const wall = M(), path = M();
  for (let i = 0; i < N; i++) {
    if (crown[i] || slash[i]) hedge[i] = hedgeId[i] = 0, trunk[i] = trunk[i] && !crown[i] ? 1 : 0;
    wall[i] = hedge[i] || slash[i] || crown[i] || beyond[i] || tent[i] || stack[i] || treeFoot[i] ? 1 : 0;
    if (wall[i]) water[i] = grass[i] = 0;
    path[i] = (lane[i] || ruts[i] || paths[i]) && !wall[i] && !trunk[i] ? 1 : 0;
    if (water[i]) grass[i] = 0;
    if (path[i] || pit[i] || trunk[i]) grass[i] = 0;
  }
  const z = M(); // the Hollow's names for things this room does not have
  const r = { hedge, hedgeId, slash, crown, trunk, beyond, tent, stack, treeFoot, pit, lane, ruts, paths, water, grass, yard, wall, path, stones: z, oak: z, core: z, barricade: z, hearth: z };
  mcache.set(room, r); return r;
}

/** Build the room. Same bytes every call. */
export function timberline() {
  const r = makeRoom('timberline', 40, 23);
  r.features = FEATURES; r.mood = 'timberline';
  const m = masks(r), w = r.w, f = FEATURES;
  r.stumps = stumpRows(m, w, r.h);
  for (let ty = 0; ty < r.th; ty++) for (let tx = 0; tx < r.tw; tx++) {
    const sx = tx * TILE, sy = ty * TILE, k = ty * r.tw + tx;
    if (coverage(m.wall, w, sx, sy, TILE, TILE) >= 0.5) r.solid[k] = SOLID.WALL;
    else if (coverage(m.trunk, w, sx, sy, TILE, TILE) >= 0.4 || coverage(m.pit, w, sx, sy, TILE, TILE) >= 0.4) r.solid[k] = SOLID.LOW;
    else if (coverage(m.water, w, sx, sy, TILE, TILE) >= 0.4) r.solid[k] = SOLID.WATER;
  }
  // the standing trunk, the tent and the stack are walls even where the tile is less than half covered (they are tall)
  const wallAt = (x, y) => fillTiles(r, Math.floor(x / TILE), Math.floor(y / TILE), 1, 1, SOLID.WALL);
  wallAt(f.tree.x, f.tree.y - 2);
  const low = (x, y) => { const k = Math.floor(y / TILE) * r.tw + Math.floor(x / TILE); if (r.solid[k] === SOLID.OPEN || r.solid[k] === SOLID.WATER) r.solid[k] = SOLID.LOW; };
  for (const s of r.stumps) low(s.x, s.y);
  low(f.oak.stump.x - 8, f.oak.stump.y); low(f.oak.stump.x + 8, f.oak.stump.y); low(f.kettle.x, f.kettle.y); low(f.table.x, f.table.y);
  // floor material per 4 px cell, read at the cell centre
  for (let cy = 0; cy < r.ch; cy++) for (let cx = 0; cx < r.cw; cx++) {
    const i = (cy * CELL + 2) * w + cx * CELL + 2;
    r.mat[cy * r.cw + cx] = m.water[i] ? MAT.WATER : m.grass[i] ? MAT.GRASS : m.path[i] || m.pit[i] ? MAT.DIRT : MAT.TURF;
  }
  r.spawn = { x: 400, y: 350 };
  r.exits.push({ x: 376, y: 362, w: 48, h: 6, to: 'hollow' }, { x: 624, y: f.gate.y0 + 4, w: 16, h: f.gate.y1 - f.gate.y0 - 8, to: 'yard' });
  // at: where each stands at work (the painter and the checks read it); x, y, delay: the same place in the sim's words (all five are there when he arrives)
  r.crew = f.crew.map((c) => ({ kind: c.kind, at: [c.at[0], c.at[1]], x: c.at[0], y: c.at[1], delay: 0 }));
  r.props.push(
    { type: 'tent', x: f.tent.x, y: f.tent.y }, { type: 'table', x: f.table.x, y: f.table.y }, { type: 'kettle', x: f.kettle.x, y: f.kettle.y },
    { type: 'sawpit', x: f.sawpit.x, y: f.sawpit.y }, { type: 'stack', x: f.stack.x, y: f.stack.y }, { type: 'tree', x: f.tree.x, y: f.tree.y },
    { type: 'felled-oak', x: f.oak.spine[0][0], y: f.oak.spine[0][1] }, { type: 'gate', x: f.gate.x, y: (f.gate.y0 + f.gate.y1) >> 1 },
  );
  return r;
}
export { inPoly };
