// The Timberline's ground: the cutover (dead grass trodden flat, sedge 3/4/5 in a few big shapes), cold mud on the lane, the cart track
// and the footpaths (mire), the ruts with rain standing in them, sawdust where the saws work, and the clear-cut going on past the fence.
// Nothing here is light: pale (bleached, trodden flat), plain and dark (damp, in the lee of walls) are materials.
import { PART, N_UP, N_BILL, nid, vnoise, smooth, seedOf, hash, rng, distTo, stampAt, TUFTS, clamp } from './kit.js';
import { modeFilter, dropIslands, jogRuns, segDist } from './ground.js';
import { R } from '../palette.js';
import { rutTracks, stakes } from '../../world/rooms/timberline.js';
import { curve } from '../../world/rooms/shapes.js';

const FL = (part = PART.FLOOR) => ({ n: N_UP, z: 0, em: 0, part });

/** sedge value per pixel: 4 damp, 5 plain, 6 bleached and trodden. Big shapes, neighbours one step apart. -> Uint8Array */
export function cutoverPlan(ctx) {
  const { w, h, m, room, seed } = ctx, s = seedOf(seed, 'cutover'), F = room.features, v = new Float32Array(w * h);
  const wallD = distTo(w, h, (i) => m.hedge[i] || m.slash[i] || m.crown[i]), mudD = distTo(w, h, (i) => m.path[i]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, n = vnoise(x / 70, y / 48, s) * 0.62 + vnoise(x / 28, y / 24, s + 1) * 0.38;
    const wob = (vnoise(x / 16, y / 16, s + 7) - 0.5) * 10 + (vnoise(x / 6, y / 6, s + 8) - 0.5) * 3;
    // trodden pale beside the mud (feet and wheels spill off the track), and over the working ground in drifts
    const trod = (1 - smooth(2, 26, mudD[i] + wob)) * 0.7 + smooth(0.55, 0.8, vnoise(x / 34, y / 26, s + 3)) * 0.5 * (m.yard[i] ? 1 : 0.5);
    // damp and dark in the lee of the hedge, the slash and the crown, and in a low band under the wood's edge
    const damp = (1 - smooth(4, 40, wallD[i] + wob * 1.4)) * 0.9 + smooth(296, 334, y + wob * 1.5) * 0.3;
    v[i] = (n - 0.5) * 0.5 + trod * 0.6 - damp * 0.75;
    void F;
  }
  const t = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) t[i] = v[i] > 0.24 ? 6 : v[i] > -0.26 ? 5 : 4;
  modeFilter(t, w, h, 3, 3);
  dropIslands(t, w, h, 1400);
  for (let pass = 0; pass < 2; pass++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (t[i] !== 6) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && t[Y * w + X] === 4) t[Y * w + X] = 5; }
  }
  jogRuns(t, w, h, 16);
  return t;
}

export function paintCutover(ctx) {
  const { w, h, m, floor, room, seed } = ctx, plan = cutoverPlan(ctx), F = room.features, sm = seedOf(seed, 'mire'); ctx.turf = plan;
  const edgeD = distTo(w, h, (i) => !(m.path[i] || m.pit[i])), wet = distTo(w, h, (i) => m.water[i]);
  const [tA, tB] = rutTracks(F), rutD = (x, y) => Math.min(polyDist(tA, x, y), polyDist(tB, x, y));
  const crownLine = curve(F.ruts.line, false, 6), laneLine = curve(F.lane.line, false, 6);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (m.path[i] || m.pit[i]) {
      // cold mud: plain 4, the trodden crown of the lane and the track a step paler, dark at the edges and where water stands
      let st = 4; const e = edgeD[i] + (vnoise(x / 6, y / 6, sm) - 0.5) * 3;
      const onTrack = segPolyDist(crownLine, x, y) < 22, onLane = segPolyDist(laneLine, x, y) < 30;
      const crown = onTrack ? segPolyDist(crownLine, x, y) : onLane ? segPolyDist(laneLine, x, y) : 99;
      if (crown < 3 + vnoise(x / 10, y / 10, sm + 3) * 4) st = 5;
      const rd = onTrack ? rutD(x, y) : 99;
      if (rd < 2.6 + vnoise(x / 8, y / 8, sm + 4) * 0.8) st = rd < 1.3 + vnoise(x / 5, y / 5, sm + 6) * 0.9 ? 2 : 3; // the wheels' cut, darkest in its bed
      if ((e < 1.6 && vnoise(x / 7, y / 7, sm + 8) < 0.62) || wet[i] < 2.5) st = Math.min(st, 3); // the wet edge, broken where grass was trodden in
      if (m.paths[i] && !m.lane[i] && !m.ruts[i]) st = e < 2.2 ? 5 : 6; // a footpath is trodden grass worn to the earth, paler than the cart track
      if (edgeD[i] < 4 && (m.lane[i] || m.ruts[i]) && !m.paths[i] && !m.pit[i] && wet[i] > 3 && vnoise(x / 9, y / 6, sm + 9) > 0.64) { floor.set('sedge', plan[i] === 6 ? 5 : plan[i], FL()).px(x, y); continue; } // dead grass creeping in over the verge in tongues
      floor.set('mire', st, FL(PART.DIRT));
    } else floor.set('sedge', plan[i], FL());
    floor.px(x, y);
  }
  // rain standing in the ruts: the overcast sky in it (pale grey-blue), deeper in the middle, a dark wet rim
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!m.water[i]) continue; const d = distIn(m.water, w, h, x, y);
    floor.set(d < 1.5 ? 'mire' : 'mist', d < 1.5 ? 2 : d < 3 ? 2 : 3, FL(PART.WATER)).px(x, y); // dark water: a mud shore, the dull sky only faint in the deepest middle
  }
  // glints: one short pale streak per puddle, along its length
  for (const [px, py, rx] of F.puddles) { const l = Math.max(2, Math.round(rx * 0.35)), x0 = Math.round(px - rx * 0.3 + (px % 5) - 2); for (let q = 0; q < l; q++) if (m.water[(py - 1) * w + x0 + q] && distIn(m.water, w, h, x0 + q, py - 1) >= 2) floor.set('mist', 5, FL(PART.WATER)).px(x0 + q, py - 1); }
  // the wet rim on the land: one px of dark mud round every puddle
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (m.water[i] || m.wall[i]) continue; if (m.water[i - 1] || m.water[i + 1] || m.water[i - w] || m.water[i + w]) floor.set('mire', 3, FL(PART.SHORE)).px(x, y); }
  // stones the wheels turned up: a few, in pairs of pixels, lit on top, a dark crumb under; never in water or the pit
  for (let gy = 6; gy < h - 4; gy += 11) for (let gx = 4; gx < w - 4; gx += 13) {
    const x = gx + Math.floor(hash(gx, gy, sm + 20) * 9), y = gy + Math.floor(hash(gy, gx, sm + 21) * 7), i = y * w + x;
    if (!(m.lane[i] || m.ruts[i]) || hash(x, y, sm + 22) > 0.09 || wet[i] < 3 || edgeD[i] < 3 || m.pit[i]) continue; const wd = hash(x, y, sm + 23) < 0.4 ? 3 : 2;
    for (let q = 0; q < wd; q++) { floor.set('stone', 4, FL(PART.STONE)).px(x + q, y); floor.set('stone', 2, FL(PART.STONE)).px(x + q, y + 1); floor.set('mire', 2, FL(PART.DIRT)).px(x + q + 1, y + 2); }
  }
  lyingGrain(ctx);
}

function polyDist(pts, x, y) { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return d; }
const segPolyDist = polyDist;
/** distance from (x, y) inside a mask to its edge, small radius (cheap) */
function distIn(mask, w, h, x, y) { for (let r = 1; r <= 5; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h || !mask[Y * w + X]) return r - 1; } return 5; }

// dead grass lying flat, seen from above: strokes combed one way by feet and wheels (south-east to north-west), 2 px thick
const LIE = [
  ['##...', '.###.', '...##'], ['##..', '.##.', '..##'], ['###..', '..###'], ['.##..', '..###', '....#'], ['##....', '.####.', '....##'],
  ['#...', '##..', '.##.', '..##'], ['##.', '.##', '..#'],
];
/**
 * The cutover's own grain, painted into the material: clumps of flattened dead grass one step off the ground under them, in drifts
 * (heaps where a slow field is high, nothing between), tongues of the neighbouring value pushed across every value edge so the edge is
 * drawn in grass, never a contour. Everything stays within one step of its neighbours: a stroke that would set 3 beside 5 is skipped.
 */
function lyingGrain(ctx) {
  const { w, h, m, floor, seed } = ctx, s = seedOf(seed, 'lying'), base = floor.step.slice();
  const sedge = (i) => floor.ramp[i] === R.sedge && floor.part[i] === PART.FLOOR;
  const ok = (x, y, st) => { if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return false; const i = y * w + x; if (!sedge(i)) return false; for (const j of [i - 1, i + 1, i - w, i + w]) if (sedge(j) && Math.abs(floor.step[j] - st) > 1) return false; return true; };
  const stamp = (mp, x0, y0, st, mirror) => { const px = []; for (let j = 0; j < mp.length; j++) for (let q = 0; q < mp[0].length; q++) if (mp[j][mirror ? mp[0].length - 1 - q : q] === '#') { if (!ok(x0 + q, y0 + j, st)) return false; px.push((y0 + j) * w + x0 + q); } for (const i of px) floor.step[i] = st; return true; };
  const across = (x, y, r) => { const b = base[y * w + x]; for (let d = 1; d <= r; d++) for (const [dx, dy] of [[0, -d], [0, d], [-d, 0], [d, 0], [-d, -d], [d, d]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = Y * w + X; if (sedge(k) && base[k] !== b) return base[k]; } return 0; };
  for (let y = 2; y < h - 4; y += 5) for (let x = (((y / 5) | 0) % 2) * 3; x < w - 6; x += 7) {
    const jx = x + Math.floor(hash(x, y, s) * 5), jy = y + Math.floor(hash(y, x, s + 1) * 4), i = jy * w + jx; if (!sedge(i)) continue;
    const b = base[i], drift = smooth(0.58, 0.86, vnoise(jx / 46, jy / 34, s + 2) * 0.75 + vnoise(jx / 14, jy / 12, s + 3) * 0.25), edge = across(jx, jy, 5);
    let p, st;
    // tongues across a value edge only where a drift lies: no even row of ticks along every contour
    if (edge) { p = 0.55 * drift; st = edge; } else { p = drift * (m.yard[i] ? 0.2 : 0.4); st = b >= 6 ? 5 : b <= 4 ? 5 : hash(jx, jy, s + 4) < 0.55 ? 6 : 4; }
    if (hash(jx, jy, s + 5) > p) continue;
    const mp = LIE[Math.floor(hash(jx, jy, s + 6) * LIE.length)]; stamp(mp, jx - (mp[0].length >> 1), jy - (mp.length >> 1), st, hash(jx, jy, s + 7) < 0.25);
  }
}

/**
 * Dressing on the cutover: a ragged contact shade at the feet of walls, dead tussocks in clumps near the edges and round stumps, and
 * wear in the normals only. Never on the mud, the working ground, or near the spawn.
 */
export function dressCutover(ctx) {
  const { w, h, m, floor, fld, seed, dress, room } = ctx, s = seedOf(seed, 'tussock'), sp = room.spawn;
  const wallD = distTo(w, h, (i) => m.wall[i] && !m.beyond[i]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (floor.part[i] !== PART.FLOOR && floor.part[i] !== PART.DIRT) continue;
    const k = 1.5 + vnoise(x / 5, y / 5, s + 1) * 2.2; if (wallD[i] <= k) floor.step[i] = Math.max(floor.ramp[i] === R.sedge ? 4 : 3, floor.step[i] - 1);
  }
  for (let pass = 0; pass < 2; pass++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (floor.ramp[i] !== R.sedge || floor.step[i] !== 4 || floor.part[i] !== PART.FLOOR) continue;
    for (const j of [i - 1, i + 1, i - w, i + w]) if (floor.ramp[j] === R.sedge && floor.part[j] === PART.FLOOR && floor.step[j] === 6) { floor.step[i] = 5; break; }
  }
  const free = (x, y) => { const i = y * w + x; return x >= 0 && y >= 0 && x < w && y < h && floor.part[i] === PART.FLOOR && !m.path[i] && !m.yard[i] && !m.beyond[i] && (x - sp.x) ** 2 + (y - sp.y) ** 2 > 24 * 24; };
  const tuft = (x, y, mp, b0, mirror) => {
    const mw = mp[0].length, mh = mp.length; for (let j = 0; j < mh; j++) for (let q = 0; q < mw; q++) if (mp[j][q] !== '.' && !free(x + q, y + j)) return false;
    const o = { n: N_BILL, z: 0, em: 0, part: PART.FLORA }, lg = { a: ['sedge', Math.max(2, b0 - 2), o], b: ['sedge', Math.max(3, b0 - 1), o], c: ['sedge', Math.min(7, b0 + 1), o] };
    stampAt(floor, mp, lg, x, y, { mirror }); for (let j = 0; j < mh; j++) for (let q = 0; q < mw; q++) if (mp[j][q] !== '.') { dress.mark(x + q, y + j); floor.z[(y + j) * w + x + q] = mh - 1 - j; }
    return true;
  };
  const clump = (jx, jy, n) => { for (let k = 0; k < n; k++) { const tx = jx + Math.round((hash(jx, k, s + 9) - 0.5) * (6 + n * 2)), ty = jy + Math.round((hash(jy, k, s + 10) - 0.5) * (4 + n)); if (tx < 0 || ty < 0 || tx >= w || ty >= h || floor.ramp[ty * w + tx] !== R.sedge || floor.part[ty * w + tx] !== PART.FLOOR) continue; tuft(tx, ty, TUFTS[Math.floor(hash(tx, ty, s + 4) * TUFTS.length)], floor.step[ty * w + tx], hash(tx, ty, s + 5) < 0.5); } };
  for (let y = 0; y < h; y += 14) for (let x = (y * 7) % 17; x < w; x += 17) {
    const jx = x + Math.floor(hash(x, y, s) * 10), jy = y + Math.floor(hash(y, x, s + 2) * 9); if (jx >= w || jy >= h) continue;
    const f = fld.data[jy * w + jx] * smooth(0.45, 0.75, vnoise(jx / 40, jy / 40, s + 13)); if (hash(jx, jy, s + 3) > f * f * 0.9) continue; clump(jx, jy, 3 + Math.floor(f * 6 * hash(jx, jy, s + 8)));
  }
  // round the foot of each stump: the grass the saw spared, a tussock or two on the shaded side
  for (const st of room.stumps) if (hash(st.x, st.y, s + 11) < 0.55) clump(st.x + st.r - 2, st.y + 2, 2 + Math.floor(hash(st.y, st.x, s + 12) * 3));
  // a few quiet ones in the open so no big slab is left bare
  const r = rng(s + 7);
  for (let y = 16; y < h; y += 56) for (let x = 12; x < w; x += 78) { if (hash(x, y, s + 13) < 0.45) continue; const jx = x + r.int(-14, 14) + (((y / 42) | 0) % 2) * 26, jy = y + r.int(-10, 10); if (jx < 0 || jy < 0 || jx >= w || jy >= h || floor.ramp[jy * w + jx] !== R.sedge || floor.part[jy * w + jx] !== PART.FLOOR) continue; tuft(jx, jy, TUFTS[[3, 1, 5][r.int(0, 2)]], floor.step[jy * w + jx], r() < 0.5); }
  const tilt = [nid(-0.35, 0, 0.94), nid(0, -0.35, 0.94), nid(0.3, 0.2, 0.93), nid(-0.2, 0.3, 0.93)];
  for (let i = 0; i < w * h; i++) if ((floor.part[i] === PART.FLOOR || floor.part[i] === PART.DIRT) && floor.n[i] === N_UP && hash(i, 77, s) < 1 / 165) floor.n[i] = tilt[Math.floor(hash(i, 78, s) * 4)];
  // last, the shade and lifts above can line up into a ruled edge: jog the floor's own values once more (only sedge against sedge changes)
  { const sedge = R.sedge, t = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) t[i] = floor.part[i] === PART.FLOOR && floor.ramp[i] === sedge && !dress.m[i] ? floor.step[i] : 0;
    const t0 = t.slice(); jogRuns(t, w, h, 16);
    for (let i = 0; i < w * h; i++) if (t[i] !== t0[i] && t[i] && t0[i]) floor.step[i] = t[i]; }
  void clamp;
}

/**
 * Sawdust: pale drifts heaped round the sawpit and the stack, blown thin downwind (east), never a fill: clusters of 3 px and more,
 * wood 6 with a lit crest of wood 7 here and there, on the cutover and the mud alike.
 */
export function paintSawdust(ctx) {
  const { w, h, m, floor, room, seed, dress } = ctx, F = room.features, s = seedOf(seed, 'sawdust');
  const heaps = [...room.stumps.filter((st) => hash(st.x, st.y, s + 30) < 0.35 && !m.yard[st.y * w + st.x]).map((st) => [st.x + st.r + 3, st.y + 3, 6 + st.r * 0.4, 3, 0.55]), [F.sawpit.x + 30, F.sawpit.y + 8, 18, 12, 1], [F.sawpit.x - 30, F.sawpit.y + 6, 14, 10, 0.8], [F.sawpit.x + 6, F.sawpit.y + 18, 22, 6, 0.6], [F.stack.x - 10, F.stack.y + 8, 30, 9, 0.6], [F.oak.spine[0][0] + 4, F.oak.spine[0][1] + 6, 20, 8, 0.8]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (m.wall[i] || m.water[i] || m.pit[i] || m.trunk[i] || !(floor.part[i] === PART.FLOOR || floor.part[i] === PART.DIRT)) continue;
    let v = 0; for (const [hx, hy, rx, ry, k] of heaps) { const dx = (x - hx) / rx, dy = (y - hy) / ry; v = Math.max(v, k * (1 - (dx * dx + dy * dy))); }
    if (v <= 0) continue; const n = vnoise(x / 7, y / 5, s) * 0.6 + vnoise(x / 3, y / 3, s + 1) * 0.4;
    if (v * 1.25 + (n - 0.5) * 0.7 < 0.42) continue;
    floor.set('wood', v + (n - 0.5) * 0.4 > 0.72 && n > 0.55 ? 7 : 6, FL(PART.LITTER)).px(x, y); dress.mark(x, y);
  }
  // despeckle the drift edges: a sawdust pixel with fewer than 2 sawdust neighbours goes back to what was there before is not known, so
  // it takes the commonest neighbour of the floor
  for (let pass = 0; pass < 2; pass++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (floor.part[i] !== PART.LITTER || floor.ramp[i] !== R.wood) continue; let n = 0, other = -1;
    for (const j of [i - 1, i + 1, i - w, i + w]) if (floor.part[j] === PART.LITTER && floor.ramp[j] === R.wood) n++; else other = j;
    if (n < 2 && other >= 0) { for (const k of ['ramp', 'step', 'n', 'z', 'em', 'part']) floor[k][i] = floor[k][other]; dress.m[i] = 0; }
  }
}

/** the clear-cut past the north fence: no one walks there, but the rows go on: small far stumps baked into the floor */
export function paintBeyond(ctx) {
  const { w, m, floor, room, seed } = ctx, F = room.features, s = seedOf(seed, 'beyond'), r = rng(s);
  for (let k = 0; k < 15; k++) {
    const x = 18 + k * 44 + r.int(-3, 3), y = 10 + (k % 2) * 3 + r.int(0, 3), rr = r.int(3, 5); if (m.slash[y * w + x] || m.crown[y * w + x] || r() < 0.2) continue;
    for (let j = -3; j <= 3; j++) for (let q = -rr; q <= rr; q++) {
      const X = x + q, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= F.fenceY - 4 || m.slash[Y * w + X] || m.crown[Y * w + X]) continue;
      const u = q / rr, top = u * u + ((j + 1) / 1.8) ** 2 <= 1, side = Math.abs(u) <= 1 && j >= -1 && j <= 1;
      if (top) floor.set('wood', u < -0.3 ? 6 : 5, { n: N_UP, z: 3, em: 0, part: PART.PROP }).px(X, Y - 2);
      else if (side) floor.set('bark', u < -0.4 ? 4 : u < 0.4 ? 3 : 2, { n: nid(u, 0.8, 0.3), z: 1 - j, em: 0, part: PART.PROP }).px(X, Y);
    }
  }
}

/** the survey string: a taut line of pale cord on the ground from stake to stake (the order laid over everything) */
export function paintString(ctx) {
  const { w, h, m, floor, room } = ctx, st = stakes(room.features);
  for (let k = 1; k < st.length; k++) {
    const [x0, y0] = st[k - 1], [x1, y1] = st[k], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let q = 3; q <= n - 3; q++) { const x = Math.round(x0 + ((x1 - x0) * q) / n), y = Math.round(y0 + ((y1 - y0) * q) / n); if (x < 0 || y < 0 || x >= w || y >= h || m.wall[y * w + x] || m.water[y * w + x]) continue; floor.set('mist', 5, { n: N_UP, z: 0, em: 0, part: PART.PAPER }).px(x, y); }
  }
}
