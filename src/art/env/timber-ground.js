// The Timberline's ground: the cutover (dead grass trodden flat, sedge 3/4/5 in a few big shapes), cold mud on the lane, the cart track
// and the footpaths (mire), the ruts with rain standing in them, sawdust where the saws work, and the clear-cut going on past the fence.
// Nothing here is light: pale (bleached, trodden flat), plain and dark (damp, in the lee of walls) are materials.
import { PART, N_UP, N_BILL, nid, vnoise, smooth, seedOf, hash, rng, distTo, stampAt, TUFTS, clamp, dsin, dcos } from './kit.js';
import { breakStairs } from './stair.js';
import { modeFilter, dropIslands, jogRuns, segDist } from './ground.js';
import { R, RAMP_NAMES } from '../palette.js';
import { rutTracks, stakes, track } from '../../world/rooms/timberline.js';
import { curve } from '../../world/rooms/shapes.js';

const FL = (part = PART.FLOOR) => ({ n: N_UP, z: 0, em: 0, part });

// hand-cut scuffs: the ground a boot or a hoof turned over, in a few shapes (any of them mirrored); # = trodden
const SCUFF = [
  ['.###.', '#####', '.###.'], ['.##..', '####.', '.####', '..##.'], ['###', '###', '.#.'], ['..##', '.###', '###.', '##..'],
  ['.####.', '######', '..##..'], ['##.', '###', '.##'], ['.##', '###', '##.', '#..'], ['####', '.###'],
];
const MAXSTAIR = 12; // px: the longest staircase a floor boundary may keep (the old thresholded floor measured 26-38)

/**
 * Sedge value per pixel: 5 plain dead grass, 4 where something happened. Damp in the lee of the hedge, the slash and the crown (a band
 * whose width breathes slowly); trodden bare round the tent door, the kettle, the table, the sawpit, the stack and the oak's butt, solid
 * at the heart and fading by breaking into scuffs, never by getting paler; the drag grooves. Two tones, big clusters. -> Uint8Array
 */
export function cutoverPlan(ctx) {
  const { w, h, m, room, seed } = ctx, s = seedOf(seed, 'cutover'), F = room.features, t = new Uint8Array(w * h).fill(5);
  const wallD = distTo(w, h, (i) => m.hedge[i] || m.slash[i] || m.crown[i]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, D = 7 + 16 * vnoise(x / 64, y / 52, s + 1); if (wallD[i] < D) t[i] = 4;
  }
  // bleached (6): the open ground away from the walls, the track, the paths and the water, where the wind dries the dead grass pale. A few
  // big shapes, one step up from plain, so the field has a light middle and darker edges and is not one tone (four blind readers of four:
  // "one flat colour"). It never meets the damp 4: the plain 5 always lies between (.06 L rule)
  const openD = distTo(w, h, (i) => m.hedge[i] || m.slash[i] || m.crown[i] || m.path[i] || m.pit[i] || m.water[i]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (t[i] === 5 && openD[i] > 11 + 9 * vnoise(x / 30, y / 26, s + 21) && vnoise(x / 80, y / 60, s + 22) * 0.6 + vnoise(x / 30, y / 26, s + 23) * 0.4 > 0.38) t[i] = 6; }
  const r = rng(s + 2), stamp = (x0, y0, k, mir) => { const mp = SCUFF[k]; for (let j = 0; j < mp.length; j++) for (let q = 0; q < mp[0].length; q++) if (mp[j][mir ? mp[0].length - 1 - q : q] === '#') { const X = x0 + q, Y = y0 + j; if (X >= 0 && Y >= 0 && X < w && Y < h) t[Y * w + X] = 3; } };
  // work spots: [x, y, solid rx, ry, fade reach, scuffs]
  const T0 = F.tent, K = F.sawpit, S = F.stack, B = F.oak.spine[0];
  const spots = [[T0.x - 8, T0.y + 6, 13, 6, 26, 46], [F.kettle.x, F.kettle.y + 2, 12, 7, 24, 40], [F.table.x, F.table.y + 4, 8, 4, 16, 16], [K.x, K.y + K.h / 2 + 5, 26, 6, 26, 50], [K.x - K.w / 2 - 6, K.y, 6, 9, 16, 16], [S.x - 6, S.y + 6, 30, 6, 22, 40], [B[0] + 10, B[1] + 8, 14, 6, 22, 30]];
  for (const [cx, cy, rx, ry, reach, n] of spots) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const u = (x - cx) / rx, v = (y - cy) / ry; if (u * u + v * v <= 1 && x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = 3; }
    for (let k = 0; k < n; k++) { // scuffs: thick at the rim, thinning out to the reach
      const a = r() * 6.2832, d = Math.pow(r(), 1.6), x = Math.round(cx + dcos(a) * (rx + d * reach) - 2), y = Math.round(cy + dsin(a) * (ry + d * reach * 0.55) - 1);
      stamp(x, y, r.int(0, SCUFF.length - 1), r() < 0.5);
    }
  }
  modeFilter(t, w, h, 1, 5);
  for (let pass = 0; pass < 3; pass++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (t[i] !== 6) continue; let bad = false; for (let dy = -2; dy <= 2 && !bad; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && t[Y * w + X] === 4) { bad = true; break; } } if (bad) t[i] = 5; }
  return t;
}

/** the wheel beds, the verge between them and the track's own crown, rasterised once: bed 2 core / 3 edge, verge 1. -> Uint8Array */
function trackRaster(ctx) {
  const { w, h, room } = ctx, T = track(room.features), r = new Uint8Array(w * h);
  // the verge: every quad between the two beds
  for (let k = 1; k < T.C.length; k++) {
    const q = [T.A[k - 1], T.A[k], T.B[k], T.B[k - 1]]; const x0 = Math.floor(Math.min(...q.map((p) => p[0]))), x1 = Math.ceil(Math.max(...q.map((p) => p[0]))), y0 = Math.floor(Math.min(...q.map((p) => p[1]))), y1 = Math.ceil(Math.max(...q.map((p) => p[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < w && y < h && inQuad(q, x + 0.5, y + 0.5)) r[y * w + x] = 1;
  }
  // each bed a continuous stroke: distance to its centre line segment by segment, the half-width carried along, so the bed never beads
  // its width wanders along the way (half to one and a half of the data's), and where it narrows under a pixel the cut goes shallow: the
  // edge tone alone, never a gap (two even strokes read as a marker drawn over the ground)
  for (const [bi, bed] of [T.A, T.B].entries()) for (let k = 1; k < bed.length; k++) {
    const [ax, ay, ha, sa] = bed[k - 1], [bx, by, hb, sb] = bed[k], hw = Math.max(ha, hb) * 1.5 + 1;
    for (let y = Math.floor(Math.min(ay, by) - hw); y <= Math.max(ay, by) + hw; y++) for (let x = Math.floor(Math.min(ax, bx) - hw); x <= Math.max(ax, bx) + hw; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue; const px = x + 0.5, py = y + 0.5, vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L2));
      const d = Math.hypot(px - ax - vx * t, py - ay - vy * t), hh = (ha + (hb - ha) * t) * (0.5 + 0.95 * vnoise((sa + (sb - sa) * t) / 37, bi * 5.5 + 0.5, 487)), i = y * w + x;
      if (d < hh - 0.6) r[i] = 2; else if (d < hh + 0.4 && r[i] !== 2) r[i] = 3;
    }
  }
  return r;
}
function inQuad(q, x, y) { let c = false; for (let i = 0, j = 3; i < 4; j = i++) { const [xi, yi] = q[i], [xj, yj] = q[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; }

export function paintCutover(ctx) {
  const { w, h, m, floor, room, seed } = ctx, plan = cutoverPlan(ctx), F = room.features, sm = seedOf(seed, 'mire'); ctx.turf = plan.map((v) => (v === 3 ? 4 : v));
  const edgeD = distTo(w, h, (i) => !(m.path[i] || m.pit[i])), wet = distTo(w, h, (i) => m.water[i]), TR = trackRaster(ctx);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (m.path[i] || m.pit[i]) {
      const onTrack = m.lane[i] || m.ruts[i], foot = m.paths[i] && !onTrack;
      let st = 4, rp = 'mire', part = PART.DIRT;
      if (foot) { st = edgeD[i] < 2.5 ? 4 : 5; } // a footpath: earth worn bare, paler than the cart track's mud
      else if (onTrack) {
        const tr = TR[i];
        /* the wheels' cut: brown like the mud it is cut in, a step under it (mire 2 is the ramp's one slate step: as the bed's core it drew a continuous blue-grey line down brown mud, and a blind reader called the ruts a marker stroke). Slate only where water stands. The cut's far wall faces the light: where the edge has the bed up-left of it, it is the squeezed-up lip, pale in runs */
        if (tr === 2) st = wet[i] < 7 ? 2 : 3;
        else if (tr === 3) { const lip = x > 0 && y > 0 && (TR[i - 1] === 2 || TR[i - w] === 2 || TR[i - w - 1] === 2); st = lip && vnoise(x / 7, y / 6, sm + 31) > 0.4 ? 6 : lip ? 4 : 3; }
        else if (tr === 1) { st = 5; if (vnoise(x / 5, y / 4, sm + 2) > 0.58) { rp = 'sedge'; st = 5; part = PART.FLOOR; } } // the raised verge, where grass still stands in tufts
        else if (edgeD[i] < 1.6 && vnoise(x / 9, y / 9, sm + 8) < 0.55) st = 3; // the wet outer edge, broken
      }
      if (wet[i] < 2.2 && !(rp === 'sedge')) st = Math.min(st, 3);
      floor.set(rp, st, FL(part));
    } else if (plan[i] === 3) floor.set('mire', 6, FL(PART.DIRT)); // trodden bare round the work
    else floor.set('sedge', plan[i], FL());
    floor.px(x, y);
  }
  // rain standing in the beds: the dull sky lying in it, the far bank's dark under its north shore, a glint along the near one
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!m.water[i]) continue; const d = distIn(m.water, w, h, x, y);
    // how far this pixel lies under the north shore: the bank's dark reaches down a strip of its own width per puddle
    let up = 0; while (up < 6 && y - up - 1 >= 0 && m.water[i - (up + 1) * w]) up++;
    const bank = up <= Math.floor(2.4 * vnoise(x / 7, y / 9, sm + 12));
    /* rain standing in a rut mirrors the sky: paler than its mud and under the bleached ground, with the far bank's dark lying in a strip under the north shore and wet mud for a rim. Two blind readers set the range: near-black water read as "blob-like black dashes", mist 5 as "lit from inside" */
    floor.set(d < 1 ? 'mire' : 'mist', d < 1 ? 2 : bank ? 2 : 4, FL(PART.WATER)).px(x, y);
  }
  for (let y = 1; y < h - 1; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (m.water[i] && m.water[i - w] && !m.water[i + w] && distIn(m.water, w, h, x, y - 1) >= 1 && vnoise(x / 4, y, sm + 11) > 0.3) floor.set('mist', 5, FL(PART.WATER)).px(x, y - 1); }
  // the wet rim on the land: one px of dark mud round every puddle
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (m.water[i] || m.wall[i]) continue; if (m.water[i - 1] || m.water[i + 1] || m.water[i - w] || m.water[i + w]) floor.set('mire', 3, FL(PART.SHORE)).px(x, y); }
  prints(ctx, TR);
  dragGrooves(ctx);
}

/** the edges, last of all the floor work: no boundary between floor tones may keep a staircase of equal steps */
export function quietEdges(ctx) {
  const { w, h, floor, dress } = ctx;
  const key = (i) => { const p = floor.part[i]; return (p === PART.FLOOR || p === PART.DIRT) && !dress.m[i] ? floor.ramp[i] * 8 + floor.step[i] : 0; };
  const copy = (d, s2) => { if (!key(d) || !key(s2)) return; for (const k of ['ramp', 'step', 'n', 'z', 'em', 'part']) floor[k][d] = floor[k][s2]; };
  ctx.stairLeft = breakStairs(key, copy, w, h, MAXSTAIR);
}

/** the drag grooves: where logs were snigged, their two edges scraped the dead grass down to the earth; broken where the log rode up */
function dragGrooves(ctx) {
  const { w, h, m, floor, room, seed } = ctx, s = seedOf(seed, 'cutover'), F = room.features;
  // the scrape the log leaves: a band of bared earth, broken where the turf held
  //   its half-width wanders from 1 to 4 px along the way, so neither edge runs straight
  const dd = new Float32Array(w * h).fill(99);
  for (const d of F.drags) { const c = curve(d, false, 40); for (const [cx, cy] of c) for (let y = Math.floor(cy - 5); y <= cy + 5; y++) for (let x = Math.floor(cx - 5); x <= cx + 5; x++) { if (x < 0 || y < 0 || x >= w || y >= h) continue; const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), i = y * w + x; if (q < dd[i]) dd[i] = q; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (dd[i] > 5 || m.path[i] || m.wall[i] || m.water[i] || floor.part[i] !== PART.FLOOR || floor.ramp[i] !== R.sedge) continue; if (dd[i] < 0.4 + 2.4 * vnoise(x / 13, y / 11, s + 7) + 2.6 * Math.max(0, vnoise(x / 3, y / 2.5, s + 9) - 0.35)) floor.set('mire', 6, FL(PART.DIRT)).px(x, y); }
  for (const d of F.drags) for (const off of [-2.5, 2.5]) {
    const c = curve(d, false, 30); let on = true, run = 0;
    for (let k = 1; k < c.length; k++) {
      const dx = c[k][0] - c[k - 1][0], dy = c[k][1] - c[k - 1][1], l = Math.sqrt(dx * dx + dy * dy) || 1;
      if (--run <= 0) { on = !on || hash(k, off > 0 ? 1 : 2, s + 3) < 0.75; run = on ? 8 + Math.floor(hash(k, 3, s + 4) * 22) : 2 + Math.floor(hash(k, 5, s + 4) * 5); }
      if (!on) continue; const wob = (vnoise(k / 9, off, s + 5) - 0.5) * 1.2;
      const x = Math.round(c[k][0] - (dy / l) * (off + wob)), y = Math.round(c[k][1] + (dx / l) * (off + wob));
      for (const X of [x, x + 1]) { const i = y * w + X; if (X < 0 || y < 0 || X >= w || y >= h || m.path[i] || m.wall[i] || m.water[i] || (floor.part[i] !== PART.FLOOR && floor.part[i] !== PART.DIRT) || (floor.ramp[i] !== R.sedge && floor.ramp[i] !== R.mire)) continue; floor.set('mire', 4, FL(PART.DIRT)).px(X, y); }
    }
  }
}

/** hoof and boot prints where the ground is soft: by the puddles and along the shoulders of the track, in the mud, never in the beds */
function prints(ctx, TR) {
  const { w, h, m, floor, room, seed } = ctx, s = seedOf(seed, 'prints'), T = track(room.features), wet = (x, y) => { for (let d = 1; d < 9; d++) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (m.water[(y + dy) * w + x + dx]) return d; return 99; };
  const HOOF = [['#.#', '###'], ['##.', '#.#'], ['.##', '#.#']], BOOT = [['##', '##', '#.'], ['.#', '##', '##']];
  const ok = (x, y) => x > 1 && y > 1 && x < w - 2 && y < h - 2 && (m.lane[y * w + x] || m.ruts[y * w + x]) && !m.water[y * w + x] && TR[y * w + x] !== 2 && TR[y * w + x] !== 3 && floor.ramp[y * w + x] === R.mire;
  for (let k = 0; k < T.C.length; k += 3) {
    const [cx, cy, sv] = T.C[k], soft = wet(Math.round(cx), Math.round(cy)) < 9 ? 0.55 : 0.12; if (hash(k, 1, s) > soft) continue;
    const side = hash(k, 2, s) < 0.5 ? -1 : 1, p = T.C[Math.min(T.C.length - 1, k + 1)], dx = p[0] - cx, dy = p[1] - cy, l = Math.sqrt(dx * dx + dy * dy) || 1;
    const off = hash(k, 3, s) < 0.5 ? 0 : side * (11 + hash(k, 4, s) * 5), x0 = Math.round(cx - (dy / l) * off), y0 = Math.round(cy + (dx / l) * off), mp = (off === 0 ? HOOF : BOOT)[Math.floor(hash(k, 5, s) * (off === 0 ? 3 : 2))];
    let fits = true; for (let j = 0; j < mp.length; j++) for (let q = 0; q < mp[0].length; q++) if (mp[j][q] === '#' && !ok(x0 + q, y0 + j)) fits = false;
    if (!fits) continue; void sv;
    for (let j = 0; j < mp.length; j++) for (let q = 0; q < mp[0].length; q++) if (mp[j][q] === '#') floor.set('mire', 3, FL(PART.DIRT)).px(x0 + q, y0 + j);
  }
}

function polyDist(pts, x, y) { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return d; }
/** distance from (x, y) inside a mask to its edge, small radius (cheap) */
function distIn(mask, w, h, x, y) { for (let r = 1; r <= 5; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h || !mask[Y * w + X]) return r - 1; } return 5; }
void polyDist; void rutTracks; void stampAt; void TUFTS; void jogRuns; void dropIslands; void smooth;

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
  // the open ground is not mown: tussocks of dead grass the felling spared stand all over it, in loose families, thinner where feet go
  for (let y = 8; y < h - 6; y += 15) for (let x = 4 + ((y * 3) % 19); x < w - 4; x += 21) {
    const jx = x + Math.floor((hash(x, y, s + 31) - 0.5) * 14), jy = y + Math.floor((hash(y, x, s + 32) - 0.5) * 10); if (jx < 0 || jy < 0 || jx >= w || jy >= h) continue;
    const fam = vnoise(jx / 46, jy / 34, s + 33); if (hash(jx, jy, s + 34) > 0.15 + fam * 0.5) continue; clump(jx, jy, 1 + Math.floor(fam * 4 * hash(jx, jy, s + 35)));
  }
  // the felling's litter: snapped twigs and bark chips flung out from the stumps and the oak, thicker near them, none on the track or yard
  { const src = [...room.stumps.map((q) => [q.x, q.y, 40]), ...room.features.oak.spine.map((p) => [p[0], p[1], 60])], rr = rng(s + 21);
    const twig = (x0, y0, a, l, tone) => { const pts = []; for (let k = 0; k < l; k++) { const x = Math.round(x0 + dcos(a) * k), y = Math.round(y0 + dsin(a) * k * 0.7); if (!free(x, y) || dress.m[y * w + x]) return; pts.push([x, y]); }
      pts.forEach(([x, y], k) => { floor.set(k === l - 1 ? 'wood' : 'bark', k === l - 1 ? 5 : tone, { n: N_UP, z: 0, em: 0, part: PART.LITTER }).px(x, y); dress.mark(x, y); }); };
    for (let y = 10; y < h - 10; y += 9) for (let x = 6 + ((y * 5) % 13); x < w - 6; x += 13) {
      const jx = x + rr.int(-5, 5), jy = y + rr.int(-4, 4); let near = 0; for (const [sx, sy, R0] of src) { const d = Math.hypot(jx - sx, jy - sy); if (d < R0) near = Math.max(near, 1 - d / R0); }
      /* slash lies all over a clear-cut: the open ground carried one scrap in sixteen cells and read as 'base colour that was never painted' (outside read, and every blind reader since), so one in eight, and a third of the twigs are longer boughs */
      if (rr() > 0.12 + near * 0.5) continue;
      if (rr() < 0.6) twig(jx, jy, rr() * 6.2832, rr() < 0.33 ? 6 + rr.int(0, 3) : 3 + rr.int(0, 3), rr() < 0.5 ? 2 : 3);
      else { const tone = rr() < 0.5 ? 3 : 4; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]].slice(0, 2 + rr.int(0, 1))) if (free(jx + dx, jy + dy) && !dress.m[(jy + dy) * w + jx + dx]) { floor.set('bark', tone, { n: N_UP, z: 0, em: 0, part: PART.LITTER }).px(jx + dx, jy + dy); dress.mark(jx + dx, jy + dy); } }
    } }
  // last, the shade and lifts above can line up into a ruled edge: jog the floor's own values once more (only sedge against sedge changes)
  { const sedge = R.sedge, t = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) t[i] = floor.part[i] === PART.FLOOR && floor.ramp[i] === sedge && !dress.m[i] ? floor.step[i] : 0;
    const t0 = t.slice(); jogRuns(t, w, h, 16);
    for (let i = 0; i < w * h; i++) if (t[i] !== t0[i] && t[i] && t0[i]) floor.step[i] = t[i]; }
  void clamp;
}

/**
 * Sawdust and chips: every fresh cut sheds a drift that the west wind has laid out east, all of them leaning the same way. A drift is a
 * tongue, widest and palest at its source, tapering downwind with a ragged edge; chips of bark and wood lie round the stumps cut last.
 * Never on the yard's working ground (the crew sweep it) unless the source stands on it.
 */
export function paintSawdust(ctx) {
  const { w, h, m, floor, room, seed, dress } = ctx, F = room.features, s = seedOf(seed, 'sawdust'), K = F.sawpit, S = F.stack, B = F.oak.spine[0];
  const sp = room.spawn;
  const fresh = room.stumps.filter((st) => st.kind === 'stump' && !st.old && st.size > 0 && (st.torn || st.log)); ctx.freshStumps = fresh;
  /* the ground at every stump's foot: trodden and damp, a step darker, on the side away from the light and ragged at its rim, so a
     stump stands in the ground and does not sit on it (outside read: nothing shaded the stumps' feet). Its own ramp a step down, classed
     as litter so the floor checks leave it alone */
  for (const st of room.stumps) { if (st.kind !== 'stump') continue; const rx = st.r + 3.5, ry = rx * 0.55, cx = st.x + 1.5, cy = st.y + 1.5;
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue; const i = y * w + x, p = floor.part[i]; if ((p !== PART.FLOOR && p !== PART.DIRT) || m.wall[i] || m.water[i] || m.yard[i] || m.path[i] || m.lane[i] || m.ruts[i] || m.beyond[i] || dress.m[i] || (x - sp.x) ** 2 + (y - sp.y) ** 2 <= 440) continue;
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry; if (u * u + v * v + (vnoise(x / 3, y / 3, s + 40) - 0.5) * 0.7 > 1) continue;
      floor.set(RAMP_NAMES[floor.ramp[i] - 1], Math.max(1, floor.step[i] - 1), FL(PART.LITTER)).px(x, y); dress.mark(x, y);
    } }
  // [x, y, length, width at source, rise per px (the wind's slant), strength]
  const tongues = [[K.x + K.w / 2 - 4, K.y + 2, 24, 10, -0.12, 1], [S.x - 24, S.y + 5, 18, 6, -0.14, 0.8], [B[0] + 18, B[1] + 2, 20, 7, -0.12, 0.9],
    ...fresh.map((st) => [st.x + st.r - 2, st.y + 2, 6 + st.r * 0.8, 3 + st.r * 0.35, -0.13, 0.8])];
  const put = (x, y, st) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; if (m.wall[i] || m.water[i] || m.pit[i] || m.trunk[i] || !(floor.part[i] === PART.FLOOR || floor.part[i] === PART.DIRT || floor.part[i] === PART.LITTER)) return; floor.set('wood', st, FL(PART.LITTER)).px(x, y); dress.mark(x, y); };
  for (const [x0, y0, L, W0, rise, k] of tongues) { // a drift: a heap at the cut and smaller heaps blown off it, each further east and a little north
    const n = 3 + Math.floor(L / 9);
    for (let q = 0; q < n; q++) {
      const t = q / (n - 1), cx = x0 + L * t + (hash(q, x0, s + 2) - 0.5) * 3, cy = y0 + L * t * rise + (hash(q, y0, s + 3) - 0.5) * 2, rx = W0 * k * (1 - 0.62 * t) * 0.9 + 1, ry = Math.max(1.2, rx * 0.5);
      for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, e = u * u + v * v + (vnoise(x / 2.5, y / 2.5, s + q) - 0.5) * 0.5; if (e > 1 || m.yard[y * w + x]) continue;
        put(x, y, q === 0 && v < -0.1 && u < 0.4 ? 7 : 6);
      }
    }
  }
  // chips round the stumps cut last: 2 px flakes of wood and bark on the downwind side
  for (const st of fresh) { const r = rng(seedOf(s, st.x, st.y)); for (let k = 0; k < 4 + st.size * 3; k++) { const a = r.range(-1.3, 1.1), d = st.r + 2 + r() * 8, x = Math.round(st.x + dcos(a) * d), y = Math.round(st.y + 2 + dsin(a) * d * 0.5); const wd = r() < 0.5; for (let q = 0; q < 2; q++) { const X = wd ? x + q : x, Y = wd ? y : y + q; const i = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || m.yard[i] || m.wall[i] || m.path[i] || m.water[i] || floor.part[i] !== PART.FLOOR) continue; floor.set(k % 3 ? 'wood' : 'bark', k % 3 ? 5 : 3, FL(PART.LITTER)).px(X, Y); dress.mark(X, Y); } } }
  // bark scraps along the drag trails, off the working ground
  for (const d of F.drags) { const c = curve(d, false, 30); for (let k = 3; k < c.length; k += 3 + Math.floor(hash(k, 9, s + 6) * 14)) { if (hash(k, c.length, s + 7) > 0.3) continue; const x = Math.round(c[k][0] + (hash(k, 1, s + 8) - 0.5) * 12), y = Math.round(c[k][1] + (hash(k, 2, s + 8) - 0.5) * 7), i = y * w + x; if (m.yard[i] || m.wall[i] || m.path[i] || floor.part[i] !== PART.FLOOR || floor.part[i + 1] !== PART.FLOOR) continue; floor.set('bark', 3, FL(PART.LITTER)).px(x, y).px(x + 1, y); floor.set('bark', 2, FL(PART.LITTER)).px(x + 1, y + 1); dress.mark(x, y); dress.mark(x + 1, y); dress.mark(x + 1, y + 1); } }
  // despeckle the drift edges: a lone sawdust pixel takes the commonest floor neighbour
  for (let pass = 0; pass < 2; pass++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (floor.part[i] !== PART.LITTER || floor.ramp[i] !== R.wood) continue; let n = 0, other = -1;
    for (const j of [i - 1, i + 1, i - w, i + w]) if (floor.part[j] === PART.LITTER) n++; else other = j;
    if (n < 1 && other >= 0) { for (const k of ['ramp', 'step', 'n', 'z', 'em', 'part']) floor[k][i] = floor[k][other]; dress.m[i] = 0; }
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
/**
 * One span of the survey cord, lying on the ground from stake foot to stake foot: a two-ply line, pale with a twist of the Authority's
 * teal every fourth pixel, and the ground a step darker along its south side, so it is a thing with a thickness and not a ruled line
 * (outside read: 'a raw line primitive'). It goes under whatever grows where it lies. skip(i) = where it may not be drawn.
 */
export function cord(ctx, x0, y0, x1, y1, sag, pale, skip) {
  const { w, h, floor } = ctx, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), L = Math.hypot(x1 - x0, y1 - y0) || 1, on = new Set();
  const at = (q) => { const t = q / n, b = sag * 4 * t * (1 - t); return [Math.round(x0 + (x1 - x0) * t - ((y1 - y0) / L) * b), Math.round(y0 + (y1 - y0) * t + ((x1 - x0) / L) * b)]; };
  const ok = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !skip(y * w + x) && floor.part[y * w + x] !== PART.FLORA;
  for (let q = 2; q <= n - 2; q++) { const [x, y] = at(q); if (ok(x, y)) on.add(y * w + x); }
  /* the shade first, under the line: the floor's own ramp a step down, classed with the cord so the floor checks leave it alone */
  for (const i of on) { const j = i + w; if (j >= w * h || on.has(j) || skip(j)) continue; const p = floor.part[j]; if (p !== PART.FLOOR && p !== PART.DIRT) continue;
    floor.set(RAMP_NAMES[floor.ramp[j] - 1], Math.max(1, floor.step[j] - 1), { n: N_UP, z: 0, em: 0, part: PART.PAPER }).px(j % w, (j / w) | 0); }
  for (let q = 2; q <= n - 2; q++) { const [x, y] = at(q); if (!on.has(y * w + x)) continue; const k = q % 4;
    floor.set(k === 3 ? 'patina' : 'mist', k === 3 ? 5 : k === 1 ? pale - 1 : pale, { n: N_UP, z: 0, em: 0, part: PART.PAPER }).px(x, y); }
}

export function paintString(ctx) {
  const { m, room } = ctx, st = stakes(room.features);
  /* never quite taut: each span lies slack by its own amount, bellied to one side */
  for (let k = 1; k < st.length; k++) cord(ctx, st[k - 1][0], st[k - 1][1], st[k][0], st[k][1], (hash(k, 3, 611) - 0.35) * 5, 5, (i) => m.wall[i] || m.water[i]);
}
