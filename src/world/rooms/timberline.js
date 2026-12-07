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
    P([[652, 200], [628, 204], [610, 228], [607, 247], [598, 262], [603, 276], [609, 302], [600, 340], [652, 346]]),
    P([[-12, 150], [22, 154], [34, 164], [40, 180], [30, 214], [41, 252], [28, 294], [37, 340], [-12, 344]]),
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
  sawpit: { x: 486, y: 134, w: 50, h: 28 },
  stack: { x: 560, y: 118, w: 72, d: 26 },
  lane: { line: P([[398, 384], [403, 368], [400, 352], [404, 324], [408, 302]]), widths: [44, 36, 31, 40, 56] }, // a kink at the hedge mouth: no ruled edge
  landing: P([[368, 320], [380, 296], [414, 282], [446, 286], [452, 306], [430, 324], [400, 330]]),
  ruts: { line: P([[404, 304], [428, 276], [462, 248], [506, 222], [556, 198], [600, 181], [652, 172]]), widths: [46, 34, 40, 28, 38, 30, 42], gauge: 7 }, // the track swells where carts stood and pinches where they ran
  paths: [ // trodden footpaths between the work spots: tent to landing, landing up to the sawpit
    { line: P([[306, 292], [340, 300], [378, 304]]), widths: [12, 10, 14] },
    { line: P([[430, 282], [448, 230], [468, 176], [480, 152]]), widths: [12, 9, 9, 12] },
  ],
  // rain lying in the wheel beds where they dip: x, y (near the track), length along the bed, which bed (0 west/north, 1 east/south,
  // 2 both and the verge between: the one broad pool), how far it spills past the bed
  puddles: [[424, 283, 28, 0, 1.3], [418, 288, 14, 1, 0.8], [401, 322, 9, 1, 0.9], [497, 228, 30, 1, 0.7], [553, 201, 11, 0, 1.1], [566, 196, 7, 0, 0.5], [612, 181, 18, 1, 0.9]],
  // the drag trails: where logs were snigged from the felled oak to the sawpit and from the felling lines to the stack (two grooves each)
  drags: [P([[214, 214], [262, 198], [330, 178], [398, 157], [452, 138]]), P([[440, 70], [478, 84], [516, 100], [548, 112]]), P([[226, 100], [300, 92], [376, 66], [440, 70]])],
  // the felling: the crew worked in from the lane in three ragged lines, and a few old stumps stand west from an earlier cut
  felling: [
    { line: P([[386, 196], [398, 152], [380, 108], [352, 60], [300, 52]]), gap: 26, seed: 1 },
    { line: P([[258, 138], [214, 112], [160, 80], [108, 60]]), gap: 30, seed: 2 },
    { line: P([[202, 268], [150, 252], [104, 266], [58, 298]]), gap: 30, seed: 3, old: true },
    { line: P([[462, 58], [518, 66], [584, 58]]), gap: 30, seed: 4 },
  ],
  grass: [
    P([[252, 168], [282, 160], [302, 170], [306, 186], [292, 198], [270, 206], [250, 198], [244, 182]]), // round the standing tree's west foot
    P([[504, 252], [530, 244], [562, 250], [580, 266], [572, 288], [546, 294], [518, 288], [500, 272]]), // among the stumps, south of the ruts
    P([[372, 82], [400, 72], [434, 80], [446, 102], [430, 120], [396, 124], [370, 110]]), // the north field
    P([[56, 176], [92, 168], [124, 180], [132, 204], [114, 222], [80, 226], [54, 210]]), // at the foot of the dead crown
  ],
  yard: P([[300, 212], [372, 196], [470, 198], [560, 214], [590, 280], [560, 322], [450, 326], [360, 324], [322, 300], [314, 250]]), // the open working ground: nothing is dressed on it
  // the crew at its work, each turned to it (face: 0 S .. 4 N .. 6 W): one Surveyor at the last stake reading the standing tree, one sighting
  // west along the line, the hound at the camp table, the boar at the stack, the Intern minding the kettle
  crew: [{ kind: 'surveyor', at: [354, 228], face: 5 }, { kind: 'surveyor', at: [502, 268], face: 6 }, { kind: 'bailiff', at: [214, 318], face: 3 }, { kind: 'bulwark', at: [538, 160], face: 4 }, { kind: 'intern', at: [318, 258], face: 0 }],
});

/** the survey stakes, a toward b, paced out by hand: roughly even, each a step long or short and a hand off the line (b is the last) */
export function stakes(f = FEATURES) {
  const { a, b, n } = f.line, o = [], L = Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  for (let k = 0; k < n; k++) { const t = k === 0 || k === n - 1 ? k / (n - 1) : (k + (rnd(71, k, 0) - 0.5) * 0.5) / (n - 1), off = k === 0 || k === n - 1 ? 0 : (rnd(72, k, 0) - 0.5) * 3; o.push([Math.round(a[0] + (b[0] - a[0]) * t + nx * off), Math.round(a[1] + (b[1] - a[1]) * t + ny * off)]); }
  return o;
}

const cache = new WeakMap();
/** the wandering polygons, computed once per feature object */
export function outlines(f = FEATURES) {
  if (cache.has(f)) return cache.get(f);
  const strip = (l, ws, s, step = 7, amp = 2.2) => wander(curve(band(curve(l, false, 5), interp(ws, 5)), true, 1), true, step, amp, s);
  const hstrip = (l, ws, s, amp = 1) => hand(band(curve(l, false, 5), interp(ws, 5)), true, s, amp); // the track's edges: a hand's line
  const o = {
    hedges: f.hedges.map((h, i) => ({ ...h, poly: wander(curve(h.outline, true, 5), true, 7, 2.6, 400 + i) })),
    slash: f.slash.map((p, i) => wander(curve(p, true, 5), true, 6, 3, 410 + i)),
    crown: wander(curve(f.oak.crown, true, 5), true, 6, 3.4, 420),
    trunk: band(curve(f.oak.spine, false, 6), interp(f.oak.spine.map(() => f.oak.r * 2), 6)),
    lane: hstrip(f.lane.line, f.lane.widths, 430),
    landing: hand(curve(f.landing, true, 3), true, 431, 1.4),
    ruts: hstrip(f.ruts.line, f.ruts.widths, 432),
    paths: f.paths.map((p, i) => hstrip(p.line, p.widths, 433 + i, 0.8)),
    grass: f.grass.map((g, i) => wander(curve(g, true, 3), true, 5, 3, 440 + i)),
  };
  cache.set(f, o); return o;
}
function interp(ws, seg) { const o = []; for (let i = 0; i < ws.length - 1; i++) for (let k = 0; k < seg; k++) o.push(ws[i] + ((ws[i + 1] - ws[i]) * k) / seg); o.push(ws[ws.length - 1]); return o; }

/**
 * An outline drawn by a hand, not a tool: points every 5-19 px (never a regular beat), most pushed sideways under a pixel, a few
 * pushed 2-3 px for a notch that holds over two points. Deterministic in salt.
 */
export function hand(pts, closed, salt, amp = 1) {
  const o = [], n = pts.length, m = closed ? n : n - 1; let notch = 0, k = 0;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
    for (let t = 0; t < l; k++) {
      if (notch > 0) notch--; else if (rnd(salt, k, 1) < 0.16) notch = 1 + (rnd(salt, k, 2) < 0.5 ? 1 : 0);
      const side = notch > 0 ? (rnd(salt, k - (notch === 2 ? 0 : 1), 3) < 0.5 ? -1 : 1) * (2 + rnd(salt, k, 4)) * amp : (rnd(salt, k, 5) - 0.5) * 1.4 * amp;
      o.push([a[0] + (dx * t) / l - (dy / l) * side, a[1] + (dy * t) / l + (dx / l) * side]);
      t += 5 + Math.floor(rnd(salt, k, 6) * 15);
    }
  }
  if (!closed) o.push(pts[n - 1]);
  return o;
}

const tcache = new WeakMap();
/**
 * The cart track from the hedge mouth up the lane, across the landing and out north-east to the gate: its centre line every 2 px of
 * arc, and the two wheel beds either side. The beds wander together (one sideways drift), their gauge breathes, each bed is 3-5 px wide
 * and its own width. -> { C: [[x, y, s]], A: [[x, y, hw, s]], B: [[x, y, hw, s]] } (hw = half the bed's width)
 */
export function track(f = FEATURES) {
  if (tcache.has(f)) return tcache.get(f);
  const raw = curve([...f.lane.line, ...f.ruts.line.slice(1)], false, 24), C = [], A = [], B = [];
  let s = 0, last = raw[0]; const pts = [raw[0]];
  for (let i = 1; i < raw.length; i++) { const d = Math.sqrt((raw[i][0] - last[0]) ** 2 + (raw[i][1] - last[1]) ** 2); if (d >= 2) { pts.push(raw[i]); last = raw[i]; } }
  for (let i = 0; i < pts.length; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l, ny = dx / l;
    if (i) s += Math.sqrt((pts[i][0] - pts[i - 1][0]) ** 2 + (pts[i][1] - pts[i - 1][1]) ** 2);
    const drift = (vn(s / 52, 0.5, 480) - 0.5) * 7 + (vn(s / 17, 3.5, 481) - 0.5) * 1.6, g = 6.2 + vn(s / 64, 7.5, 482) * 2.6;
    const x = pts[i][0] + nx * drift, y = pts[i][1] + ny * drift;
    C.push([x, y, s]);
    A.push([x - nx * g, y - ny * g, 1.4 + vn(s / 23, 9.5, 483) * 1.2, s]);
    B.push([x + nx * (g + (vn(s / 31, 11.5, 486) - 0.5) * 1.4), y + ny * (g + (vn(s / 31, 11.5, 486) - 0.5) * 1.4), 1.4 + vn(s / 19, 13.5, 484) * 1.2, s]);
  }
  const t = { C, A, B }; tcache.set(f, t); return t;
}
/** the two wheel beds as point lists (kept for painters that only want the lines) */
export function rutTracks(f = FEATURES) { const t = track(f); return [t.A.map((p) => [p[0], p[1]]), t.B.map((p) => [p[0], p[1]])]; }

const SIZE_R = [5, 9, 14]; // three girths, plainly different
/**
 * The stumps, felled along lines by a crew working in from the lane: along each line a stump every `gap` px or so, pushed off the line
 * by a hand's error, a gap where the crew skipped a tree or something else stands. Each stump is its own: girth class (three sizes),
 * height, lean, how it broke (clean, torn hinge), bark stripped or not, the trunk section left lying beside it, and the chalk on its
 * face (none, a tally of 1-4, a number, a cross). Where two stumps within 80 px would share girth, lean and mark, the second is made
 * something else: a root plate, a brush pile, a stack of cordwood. Plain data, the same for every paint seed.
 * -> [{ x, y, r, n, size, lean, top, kind, mark, tally, torn, stripped, log, old }]
 */
export function stumpRows(m, w, h, f = FEATURES) {
  const out = [], sp = { x: 400, y: 350 }, st = stakes(f), crew = f.crew.map((c) => c.at);
  const clear = (x, y, r) => { for (let dy = -r - 6; dy <= r + 6; dy += 3) for (let dx = -r - 6; dx <= r + 6; dx += 3) { const X = Math.round(x + dx), Y = Math.round(y + dy); if (X < 0 || Y < 0 || X >= w || Y >= h) return false; const i = Y * w + X; if (m.wall[i] || m.path[i] || m.water[i] || m.trunk[i] || m.pit[i] || (m.drag[i] && Math.abs(dx) <= r - 2 && Math.abs(dy) <= r * 0.6)) return false; } return true; };
  let n = 1;
  for (const L of f.felling) {
    const c = curve(L.line, false, 16); let acc = L.gap - 1 - rnd(490, L.seed, 0) * 4, j = 0;
    for (let i = 1; i < c.length; i++) {
      const dx = c[i][0] - c[i - 1][0], dy = c[i][1] - c[i - 1][1], l = Math.sqrt(dx * dx + dy * dy) || 1; acc += l;
      if (acc < L.gap) continue; acc = (rnd(491, L.seed, j) - 0.5) * L.gap * 0.5; j++;
      const off = (rnd(492, L.seed, j) - 0.5) * 22, x = Math.round(c[i][0] - (dy / l) * off), y = Math.round(c[i][1] + (dx / l) * off);
      if (rnd(493, L.seed, j) < 0.07) continue; // a tree the crew passed by
      const size = L.old ? (rnd(494, L.seed, j) < 0.5 ? 1 : 0) : Math.floor(rnd(495, L.seed, j) * 2.999), r = SIZE_R[size];
      if ((x - sp.x) ** 2 + (y - sp.y) ** 2 < 60 * 60) continue;
      if (crew.some(([cx, cy]) => (x - cx) ** 2 + (y - cy) ** 2 < 30 * 30)) continue;
      if (st.some(([sx, sy]) => (x - sx) ** 2 + ((y - sy) * 1.4) ** 2 < 22 * 22)) continue;
      if ((x - f.tree.x) ** 2 + ((y - f.tree.y) * 1.3) ** 2 < 44 * 44 || (x - f.oak.stump.x) ** 2 + (y - f.oak.stump.y) ** 2 < 40 * 40) continue;
      if ((x - f.kettle.x) ** 2 + (y - f.kettle.y) ** 2 < 26 * 26 || Math.abs(x - f.table.x) < 34 && Math.abs(y - f.table.y) < 16) continue;
      if (out.some((o) => (o.x - x) ** 2 + ((o.y - y) * 1.3) ** 2 < (o.r + r + 5) ** 2)) continue;
      if (!clear(x, y, r)) continue;
      const q = (k) => rnd(496 + k, L.seed * 64 + j, x);
      const lean = q(1) < 0.4 ? 0 : q(2) < 0.5 ? -1 : 1, top = size === 0 ? 3 + Math.floor(q(3) * 3) : size === 1 ? 4 + Math.floor(q(3) * 4) : 6 + Math.floor(q(3) * 4);
      const mk = q(4), mark = L.old ? (mk < 0.85 ? 'none' : 'tally') : size === 0 ? (mk < 0.25 ? 'tally' : 'none') : mk < 0.26 ? 'num' : mk < 0.46 ? 'tally' : mk < 0.52 ? 'cross' : 'none';
      out.push({ x, y, r, n: 0, size, lean, top, kind: 'stump', mark, tally: 1 + Math.floor(q(5) * 4), torn: !L.old && size > 0 && q(6) < 0.35, stripped: q(7) < 0.25, log: !L.old && size > 0 && q(8) < 0.3 ? (q(9) < 0.5 ? -1 : 1) : 0, old: !!L.old });
    }
  }
  // a chalk number in the order the crew tallied them; then the alike rule (girth, lean and mark within 80 px)
  const key = (o) => `${o.size}/${o.lean}/${o.mark}${o.mark === 'tally' ? o.tally : ''}`, OTHER = ['rootplate', 'brush', 'cord'];
  let other = 0;
  for (let i = 0; i < out.length; i++) {
    const o = out[i]; if (o.mark === 'num' || o.mark === 'tally') o.n = n++;
    if (out.some((p, k) => k < i && p.kind === 'stump' && key(p) === key(o) && (p.x - o.x) ** 2 + (p.y - o.y) ** 2 < 80 * 80)) { o.kind = OTHER[other++ % 3]; o.mark = 'none'; o.log = 0; }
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
  const water = M(), TK = track(f);
  for (const [px, py, len, which, spill] of f.puddles) {
    let s0 = 0, bd = 1e9; for (const [x, y, s] of TK.C) { const d = (x - px) ** 2 + (y - py) ** 2; if (d < bd) { bd = d; s0 = s; } }
    for (const bed of which === 2 ? [TK.A, TK.B] : [which ? TK.B : TK.A]) for (const [bx, by, hw, s] of bed) {
      // no two alike: one end blunt and the other drawn out, the width pinching and swelling, a neck that may part it in two,
      // and the water lying against one bank more than the other
      const u0 = (s - s0) / (len * 0.65); if (u0 <= -1 || u0 >= 1) continue; const sk = (vn(px / 7, py / 7, 3) - 0.5) * 1.2, u = u0 + sk * (1 - u0 * u0) * 0.5;
      const body = Math.max(0, 1 - Math.abs(u) ** (1.4 + vn(px, 2.5, 4) * 1.6)), lumpy = 0.45 + 0.9 * vn(s / 3.2, py / 9, px), neck = vn(s / 5.5, 7.5, py) < 0.26 ? 0.25 : 1;
      const r = (hw + spill) * 1.45 * Math.sqrt(body) * lumpy * neck; if (r < 0.7) continue; const side = (vn(s / 8, 9.5, px + py) - 0.5) * hw * 1.4, cx = bx + side * 0.6, cy = by + side * 0.5;
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) if (x >= 0 && y >= 0 && x < w && y < h && (x + 0.5 - cx) ** 2 + ((y + 0.5 - cy) * 1.15) ** 2 <= r * r) water[y * w + x] = 1;
    }
    if (which === 2) for (let k = 1; k < TK.C.length; k++) { const u = (TK.C[k][2] - s0) / (len / 2.6); if (u <= -1 || u >= 1) continue; const q = [TK.A[k - 1], TK.A[k], TK.B[k], TK.B[k - 1]]; for (let y = Math.floor(Math.min(q[0][1], q[1][1], q[2][1], q[3][1])); y <= Math.max(q[0][1], q[1][1], q[2][1], q[3][1]); y++) for (let x = Math.floor(Math.min(q[0][0], q[1][0], q[2][0], q[3][0])); x <= Math.max(q[0][0], q[1][0], q[2][0], q[3][0]); x++) if (inPoly(q, x + 0.5, y + 0.5)) water[y * w + x] = 1; } // the broad pool lies over the verge too
  }
  const drag = M(); for (const d of f.drags) { const c = curve(d, false, 14); for (const [x, y] of c) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = Math.round(x + dx), Y = Math.round(y + dy); if (X >= 0 && Y >= 0 && X < w && Y < h) drag[Y * w + X] = 1; } }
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
  const r = { hedge, hedgeId, slash, crown, trunk, beyond, tent, stack, treeFoot, pit, lane, ruts, paths, water, grass, yard, wall, path, drag, stones: z, oak: z, core: z, barricade: z, hearth: z };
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
  // at: where each stands at work (the painter and the checks read it); x, y, delay: the same place in the sim's words (all five are there when he
  // arrives); work, face: they are found at their work, turned to it, and do not fight until one of them notices Bram (the sim's rule sim.work)
  r.crew = f.crew.map((c) => ({ kind: c.kind, at: [c.at[0], c.at[1]], x: c.at[0], y: c.at[1], delay: 0, work: true, face: c.face }));
  r.props.push(
    { type: 'tent', x: f.tent.x, y: f.tent.y }, { type: 'table', x: f.table.x, y: f.table.y }, { type: 'kettle', x: f.kettle.x, y: f.kettle.y },
    { type: 'sawpit', x: f.sawpit.x, y: f.sawpit.y }, { type: 'stack', x: f.stack.x, y: f.stack.y }, { type: 'tree', x: f.tree.x, y: f.tree.y },
    { type: 'felled-oak', x: f.oak.spine[0][0], y: f.oak.spine[0][1] }, { type: 'gate', x: f.gate.x, y: (f.gate.y0 + f.gate.y1) >> 1 },
  );
  return r;
}
export { inPoly };
