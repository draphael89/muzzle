// Ground: the mown turf in a few big values, packed dirt, tufts. Nothing here is light: worn (pale), plain and lush (deep) are materials.
import { PART, N_UP, N_BILL, nid, vnoise, smooth, clamp, seedOf, hash, rng, distTo, stampAt, TUFTS } from './kit.js';
import { R } from '../palette.js';

/** turf value per pixel: 3 lush, 4 plain, 5 worn. Big shapes, neighbours one step apart. -> Uint8Array */
export function turfPlan(ctx) {
  const { w, h, m, fld, room, seed } = ctx, s = seedOf(seed, 'turf'), v = new Float32Array(w * h), sp = room.spawn, F = room.features;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, n = vnoise(x / 64, y / 52, s) * 0.62 + vnoise(x / 26, y / 26, s + 1) * 0.38;
    // worn where feet go: the spawn, the hearth, the yard and the walk between them
    // every distance that sets a value boundary wobbles, so no contour runs straight (the 26 px rule covers turf values too)
    const wob = (vnoise(x / 16, y / 16, s + 7) - 0.5) * 10 + (vnoise(x / 6, y / 6, s + 8) - 0.5) * 3;
    const dSp = Math.sqrt((x - sp.x) ** 2 + ((y - sp.y) * 1.3) ** 2), dYard = fld.quiet[i] + wob;
    const lane = segDist(x, y, F.fire.x + 30, F.fire.y + 10, 420, 200) + wob;
    const pad = vnoise(x / 22, y / 18, s + 3); // the yard is worn in pads where the drills stand, not as one slab
    const worn = Math.max((1 - smooth(0, 20, dYard)) * (0.45 + 0.75 * pad), (1 - smooth(4, 22, lane)) * 0.75); void dSp;
    const lush = smooth(0.25, 0.8, fld.data[i]) + 0.25 * (1 - smooth(60, 150, y + wob * 1.5)) * (1 - smooth(300, 420, x + wob * 1.5));
    v[i] = (n - 0.5) * 0.45 + worn * 0.62 - lush * 0.8;
  }
  const t = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) t[i] = v[i] > 0.38 ? 5 : v[i] > -0.3 ? 4 : 3;
  // grow the shapes big: majority filter, then forbid 3 beside 5
  modeFilter(t, w, h, 3, 3);
  dropIslands(t, w, h, 1400);
  for (let pass = 0; pass < 2; pass++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (t[i] !== 5) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && t[Y * w + X] === 3) t[Y * w + X] = 4; }
  }
  jogRuns(t, w, h, 16);
  void m;
  return t;
}
/** no value boundary runs straight for more than `max` px: put a 2 px jog in it, moving the boundary into whichever side keeps
 *  the same pair of values (so 3 never meets 5). Horizontal runs first, then vertical, twice over. */
export function jogRuns(t, w, h, max) {
  for (let pass = 0; pass < 2; pass++) for (const vert of [false, true]) {
    const U = vert ? h : w, V = vert ? w : h, at = (u, v) => (vert ? u * w + v : v * w + u); // u runs along the boundary, v across it
    for (let v = 1; v < V - 2; v++) { let run = 0, pa = -1, pb = -1;
      for (let u = 0; u < U - 1; u++) { const a = t[at(u, v)], b = t[at(u, v + 1)];
        if (a === b) { run = 0; continue; } if (a !== pa || b !== pb) run = 0; pa = a; pb = b; run++;
        if (run < max) continue;
        if (t[at(u, v + 2)] === b && t[at(u + 1, v + 2)] === b && t[at(u + 1, v + 1)] === b) { t[at(u, v + 1)] = a; t[at(u + 1, v + 1)] = a; run = 0; }
        else if (t[at(u, v - 1)] === a && t[at(u + 1, v - 1)] === a && t[at(u + 1, v)] === a) { t[at(u, v)] = b; t[at(u + 1, v)] = b; run = 0; } } }
  }
}
export function segDist(x, y, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy, k = clamp(((x - ax) * vx + (y - ay) * vy) / l, 0, 1); return Math.sqrt((x - ax - vx * k) ** 2 + (y - ay - vy * k) ** 2); }
/** connected regions smaller than `min` px take the value of the region around them */
export function dropIslands(t, w, h, min) {
  const seen = new Int32Array(w * h).fill(-1), st = [];
  for (let i0 = 0; i0 < w * h; i0++) {
    if (seen[i0] >= 0) continue; const v = t[i0], list = []; st.push(i0); seen[i0] = i0; const around = [0, 0, 0, 0, 0, 0, 0, 0];
    while (st.length) { const i = st.pop(); list.push(i); const x = i % w, y = (i / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (t[j] === v) { if (seen[j] < 0) { seen[j] = i0; st.push(j); } } else around[t[j]]++; } }
    if (list.length < min) { let b = -1; for (let k = 0; k < 8; k++) if (around[k] && (b < 0 || around[k] > around[b])) b = k; if (b >= 0) for (const i of list) t[i] = b; }
  }
  return t;
}
/** majority filter of radius r, `n` passes: small islands melt into their surroundings */
export function modeFilter(t, w, h, r, n) {
  const o = new Uint8Array(t.length);
  for (let p = 0; p < n; p++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = [0, 0, 0, 0, 0, 0, 0, 0];
      for (let dy = -r; dy <= r; dy++) { const Y = clamp(y + dy, 0, h - 1); for (let dx = -r; dx <= r; dx++) c[t[Y * w + clamp(x + dx, 0, w - 1)]]++; }
      let b = t[y * w + x]; for (let k = 0; k < 8; k++) if (c[k] > c[b]) b = k; o[y * w + x] = b;
    }
    t.set(o);
  }
  return t;
}

export function paintGround(ctx) {
  const { w, h, m, floor, room, seed } = ctx, plan = turfPlan(ctx), F = room.features, sd = seedOf(seed, 'dirt'); ctx.turf = plan;
  // dirt: base loam 4; worn pale where feet go (a lane from the stump past the fire, the path's crown); dark at the edges and round the fire
  const edgeD = distTo(w, h, (i) => !(m.path[i] || m.hearth[i]));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (m.path[i] || m.hearth[i]) {
      let st = 4; const e = edgeD[i] + (vnoise(x / 6, y / 6, sd) - 0.5) * 3;
      if (m.hearth[i]) {
        const df = Math.sqrt((x - F.fire.x) ** 2 + ((y - F.fire.y) * 1.25) ** 2), lane = segDist(x, y, F.stump.x + 6, F.stump.y + 8, F.fire.x - 4, F.fire.y + 18);
        if (lane < 9 + vnoise(x / 9, y / 9, sd + 1) * 6 && df > 20) st = 5;
        if (df < 19 + vnoise(x / 5, y / 5, sd + 2) * 4) st = 3;
      } else {
        const crown = pathCrown(F.path.line, x, y); if (crown < 5 + vnoise(x / 10, y / 10, sd + 3) * 5) st = 5;
      }
      if (e < 2.2) st = Math.min(st, 3);
      floor.set('loam', st, { n: N_UP, z: 0, em: 0, part: PART.DIRT });
    } else floor.set('turf', plan[i], { n: N_UP, z: 0, em: 0, part: PART.FLOOR });
    floor.px(x, y);
  }
  meadowGrain(ctx);
  dirtGrain(ctx, edgeD);
}

// stones on the dirt: a = the top in the light, b = its side, c = the dark it sits in
const PEBBLES = [['ab', 'cc'], ['.a.', 'abb', 'ccc'], ['aab', 'ccc'], ['ab.', 'abb', '.cc'], ['aa', 'bb', 'cc']];
/**
 * The dirt's own grain, in the material (never dressing: the path stays walked ground): the turf comes over the edge of the path and the
 * hearth in tongues, so neither has a drawn outline; stones lie where feet kick them, in drifts along the edges and a few on the crown;
 * and feet have scuffed the bare earth in short strokes one step off it. (Before: three smooth bands. A blind reader: "one flat brown
 * fill with a clean, smooth outline and almost no texture, pebbles or wear. It looks unpainted next to the textured grass.")
 */
function dirtGrain(ctx, edgeD) {
  const { w, h, m, floor, room, seed } = ctx, s = seedOf(seed, 'dirtgrain'), F = room.features;
  const dirt = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (m.path[y * w + x] || m.hearth[y * w + x]) && floor.part[y * w + x] === PART.DIRT;
  const byFire = (x, y) => (x - F.fire.x) ** 2 + ((y - F.fire.y) * 1.25) ** 2 < 24 * 24;
  // tongues of turf over the edge, in the value of the turf beside them
  for (let y = 2; y < h - 4; y += 4) for (let x = ((y >> 2) % 2) * 2; x < w - 5; x += 5) {
    const jx = x + Math.floor(hash(x, y, s) * 4), jy = y + Math.floor(hash(y, x, s + 1) * 3); if (!dirt(jx, jy) || edgeD[jy * w + jx] > 3.4 || hash(jx, jy, s + 2) > 0.62) continue;
    let tv = 0; for (let d = 1; d <= 5 && !tv; d++) for (const [dx, dy] of [[0, -d], [0, d], [-d, 0], [d, 0]]) { const X = jx + dx, Y = jy + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = Y * w + X; if (floor.ramp[k] === R.turf && floor.part[k] === PART.FLOOR) { tv = floor.step[k]; break; } }
    if (!tv) continue;
    const mp = BLADES[Math.floor(hash(jx, jy, s + 3) * BLADES.length)], mw = mp[0].length, mir = hash(jx, jy, s + 4) < 0.5;
    for (let j = 0; j < mp.length; j++) for (let q = 0; q < mw; q++) if (mp[j][mir ? mw - 1 - q : q] === '#') { const X = jx + q - (mw >> 1), Y = jy + j - mp.length + 1; if (dirt(X, Y) && edgeD[Y * w + X] < 5) floor.set('turf', tv, { n: N_UP, z: 0, em: 0, part: PART.FLOOR }).px(X, Y); }
  }
  // stones
  for (let y = 3; y < h - 3; y += 6) for (let x = (((y / 6) | 0) % 2) * 4; x < w - 4; x += 8) {
    const jx = x + Math.floor(hash(x, y, s + 5) * 7), jy = y + Math.floor(hash(y, x, s + 6) * 5); if (!dirt(jx, jy) || byFire(jx, jy)) continue;
    const e = edgeD[jy * w + jx], drift = vnoise(jx / 30, jy / 26, s + 7), p = e < 2 ? 0 : e < 7 ? 0.08 + 0.5 * smooth(0.3, 0.7, drift) : 0.02 + 0.08 * smooth(0.45, 0.8, drift);
    if (hash(jx, jy, s + 8) > p) continue;
    const mp = PEBBLES[Math.floor(hash(jx, jy, s + 9) * PEBBLES.length)], mw = mp[0].length, mir = hash(jx, jy, s + 10) < 0.5; let fits = true;
    for (let j = 0; j < mp.length && fits; j++) for (let q = 0; q < mw; q++) if (!dirt(jx + q, jy + j)) { fits = false; break; }
    if (!fits) continue;
    for (let j = 0; j < mp.length; j++) for (let q = 0; q < mw; q++) { const ch = mp[j][mir ? mw - 1 - q : q]; if (ch === '.') continue;
      if (ch === 'c') floor.set('loam', 2, { n: N_UP, z: 0, em: 0, part: PART.DIRT }); else floor.set('stone', ch === 'a' ? 6 : 4, { n: N_UP, z: 1, em: 0, part: PART.STONE });
      floor.px(jx + q, jy + j); }
  }
  // scuffs: where a foot turned, a short stroke one step off the earth under it
  const r = rng(s + 11); let made = 0;
  for (let k = 0; k < 900 && made < 16; k++) {
    let x = r.int(0, w - 1), y = r.int(0, h - 1); if (!dirt(x, y) || edgeD[y * w + x] < 4.5 || byFire(x, y)) continue;
    const base = floor.step[y * w + x], st = base >= 5 ? 4 : base + 1, len = r.int(6, 12), bend = r.range(-0.1, 0.1); let a = r.range(0, Math.PI), n = 0;
    for (let q = 0; q < len; q++) { const wd = q < 2 || q > len - 3 ? 1 : 2; for (let t = 0; t < wd; t++) { const X = Math.round(x - Math.sin(a) * t), Y = Math.round(y + Math.cos(a) * t); if (dirt(X, Y) && floor.ramp[Y * w + X] === R.loam && floor.step[Y * w + X] === base && edgeD[Y * w + X] > 3) { floor.step[Y * w + X] = st; n++; } } x += Math.cos(a); y += Math.sin(a); a += bend; }
    if (n > 4) made++;
  }
}

// blade clumps seen from above: grass that stands a little longer (darker) or lies a little flatter (paler) than the mown turf round it
const BLADES = [
  ['.#.', '.#.', '###'], ['#.#', '###'], ['.#..', '.##.', '####'], ['..#', '.##', '##.'], ['#..', '##.', '.##'], ['.##.', '####'],
  ['#.#.', '####', '.##.'], ['.#.#', '.###', '###.'], ['#..#.', '##.##', '.###.'],
];
/**
 * The turf's own grain, painted into the material (not dressing): blade clumps one step off the turf under them, gathered in drifts
 * (heaps where the drift field is high, nothing between), tongues of the neighbouring value pushed across every value edge so the
 * edge is drawn in grass and never a contour line, and a few worn scuffs on the yard where the drills stand. Everything stays within
 * one step of its neighbours (.06 L): a clump that would set 3 beside 5 is not painted at all.
 */
function meadowGrain(ctx) {
  const { w, h, m, floor, fld, seed } = ctx, s = seedOf(seed, 'grain'), base = floor.step.slice();
  const turf = (i) => floor.ramp[i] === R.turf && floor.part[i] === PART.FLOOR;
  const ok = (x, y, st) => { // st may go here: turf, and no 4-neighbour more than one step away
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return false; const i = y * w + x; if (!turf(i)) return false;
    for (const j of [i - 1, i + 1, i - w, i + w]) if (turf(j) && Math.abs(floor.step[j] - st) > 1) return false; return true;
  };
  const stamp = (mp, x0, y0, st, mirror) => {
    const px = []; for (let j = 0; j < mp.length; j++) for (let q = 0; q < mp[0].length; q++) if (mp[j][mirror ? mp[0].length - 1 - q : q] === '#') { if (!ok(x0 + q, y0 + j, st)) return false; px.push((y0 + j) * w + x0 + q); }
    for (const i of px) floor.step[i] = st; return true;
  };
  // the nearest other value within r px (a value edge): -> its step, or 0
  const across = (x, y, r) => { const b = base[y * w + x]; for (let d = 1; d <= r; d++) for (const [dx, dy] of [[0, -d], [0, d], [-d, 0], [d, 0], [-d, -d], [d, d], [d, -d], [-d, d]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = Y * w + X; if (turf(k) && base[k] !== b) return base[k]; } return 0; };
  for (let y = 2; y < h - 4; y += 5) for (let x = (((y / 5) | 0) % 2) * 3; x < w - 5; x += 6) {
    const jx = x + Math.floor(hash(x, y, s) * 5), jy = y + Math.floor(hash(y, x, s + 1) * 4), i = jy * w + jx; if (!turf(i)) continue;
    const b = base[i], yard = m.yard[i], drift = smooth(0.5, 0.8, vnoise(jx / 44, jy / 36, s + 2) * 0.75 + vnoise(jx / 15, jy / 13, s + 3) * 0.25);
    const edge = across(jx, jy, 5), wild = fld.data[i];
    // at a value edge: a tongue of the other side, often; in the open: a clump in the drifts, rarer on the yard
    let p, st;
    if (edge) { p = 0.12 + 0.5 * drift; st = edge; }
    else { p = drift * (yard ? 0.34 : 0.62) + smooth(0.3, 0.9, wild) * 0.3; st = b >= 5 ? 4 : b <= 3 ? 4 : hash(jx, jy, s + 4) < 0.62 ? 3 : 5; }
    if (hash(jx, jy, s + 5) > p) continue;
    const mp = BLADES[Math.floor(hash(jx, jy, s + 6) * BLADES.length)];
    stamp(mp, jx - (mp[0].length >> 1), jy - mp.length + 1, st, hash(jx, jy, s + 7) < 0.5);
  }
  // scuffs on the yard: short curved strokes, 3 px wide, where feet turn by the drills: a step paler on plain turf, and on the worn
  // pads a step deeper (grass pushed over, showing its darker side)
  const r = rng(s + 9), Y = m.yard; let made = 0;
  for (let k = 0; k < 400 && made < 9; k++) {
    let x = r.int(0, w - 1), y = r.int(0, h - 1); if (!Y[y * w + x]) continue;
    const len = r.int(9, 18), a0 = r.range(-0.6, 0.6) + (r() < 0.5 ? 0 : Math.PI / 2), bend = r.range(-0.08, 0.08), st = base[y * w + x] >= 5 ? 4 : base[y * w + x] + 1; let a = a0, n = 0;
    for (let q = 0; q < len; q++) { const wd = q < 2 || q > len - 3 ? 2 : 3; for (let t = 0; t < wd; t++) { const X = Math.round(x - Math.sin(a) * (t - 1)), Yy = Math.round(y + Math.cos(a) * (t - 1)); if (Y[Yy * w + X] && ok(X, Yy, st)) { floor.step[Yy * w + X] = st; n++; } } x += Math.cos(a); y += Math.sin(a); a += bend; }
    if (n) made++;
  }
}
function pathCrown(line, x, y) { let d = 1e9; for (let i = 1; i < line.length; i++) d = Math.min(d, segDist(x, y, line[i - 1][0], line[i - 1][1], line[i][0], line[i][1])); return d; }

/**
 * After walls and water: a thin contact shade at the feet of walls, tufts by `field`, a few quiet tufts in the open so no big bare slab
 * is left, and wear in the normals only (about one pit per 165 px^2) so raking light finds it and flat light does not.
 */
export function dressGround(ctx) {
  const { w, h, m, floor, fld, seed, dress, room } = ctx, s = seedOf(seed, 'tufts'), sp = room.spawn;
  const wallD = distTo(w, h, (i) => m.wall[i]);
  // contact shade: 1-3 px, ragged, one step, on floor pixels only
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (floor.part[i] !== PART.FLOOR && floor.part[i] !== PART.DIRT) continue;
    const k = 1.5 + vnoise(x / 5, y / 5, s + 1) * 2.2; if (wallD[i] <= k) floor.step[i] = Math.max(floor.ramp[i] === R.turf ? 3 : 2, floor.step[i] - 1); // turf keeps to steps 3-5
  }
  // the shade must not set turf 3 against turf 5 (.06 L rule): lift those back to 4
  for (let pass = 0; pass < 2; pass++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (floor.ramp[i] !== R.turf || floor.step[i] !== 3 || floor.part[i] !== PART.FLOOR) continue;
    for (const j of [i - 1, i + 1, i - w, i + w]) if (floor.ramp[j] === R.turf && floor.part[j] === PART.FLOOR && floor.step[j] === 5) { floor.step[i] = 4; break; }
  }
  const free = (x, y) => { const i = y * w + x; return x >= 0 && y >= 0 && x < w && y < h && floor.part[i] === PART.FLOOR && !m.path[i] && !m.yard[i] && Math.sqrt((x - sp.x) ** 2 + (y - sp.y) ** 2) > 22; };
  const tuft = (x, y, mp, base, mirror) => {
    const mw = mp[0].length, mh = mp.length; for (let j = 0; j < mh; j++) for (let q = 0; q < mw; q++) if (mp[j][q] !== '.' && !free(x + q, y + j)) return false;
    const o = { n: N_BILL, z: 0, em: 0, part: PART.FLORA }, lg = { a: ['turf', Math.max(2, base - 1), o], b: ['turf', Math.min(5, base + 1), o], c: ['turf', Math.min(6, base + 2), o] };
    stampAt(floor, mp, lg, x, y, { mirror }); for (let j = 0; j < mh; j++) for (let q = 0; q < mw; q++) if (mp[j][q] !== '.') { dress.mark(x + q, y + j); floor.z[(y + j) * w + x + q] = mh - 1 - j; }
    return true;
  };
  // edge tufts in tussocks: a clump centre by wildness, then 3-8 tufts tight around it, nothing between clumps
  for (let y = 0; y < h; y += 14) for (let x = (y * 7) % 17; x < w; x += 17) {
    const jx = x + Math.floor(hash(x, y, s) * 10), jy = y + Math.floor(hash(y, x, s + 2) * 9); if (jx >= w || jy >= h) continue;
    const f = fld.data[jy * w + jx]; if (hash(jx, jy, s + 3) > f * f * 0.95) continue;
    const n = 2 + Math.floor(f * 6 * hash(jx, jy, s + 8));
    for (let k = 0; k < n; k++) {
      const tx = jx + Math.round((hash(jx, k, s + 9) - 0.5) * (6 + n * 2)), ty = jy + Math.round((hash(jy, k, s + 10) - 0.5) * (4 + n));
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
      const mp = TUFTS[Math.floor(hash(tx, ty, s + 4) * TUFTS.length)]; tuft(tx, ty, mp, floor.step[ty * w + tx], hash(tx, ty, s + 5) < 0.5);
    }
  }
  // quiet tufts: sparse, small, so the open floor never shows a slab bigger than 96 x 64 with nothing on it
  const r = rng(s + 7);
  for (let y = 16; y < h; y += 42) for (let x = 12; x < w; x += 58) {
    const jx = x + r.int(-14, 14) + (((y / 42) | 0) % 2) * 26, jy = y + r.int(-10, 10); if (jx < 0 || jy < 0 || jx >= w || jy >= h) continue;
    // not one tuft per cell: a lone tuft here, a little knot of two to four there, by a slow field, so the open floor has drifts
    const n = 1 + Math.floor(vnoise(jx / 70, jy / 50, s + 11) ** 1.5 * 4.5);
    for (let k = 0; k < n; k++) { const tx = k ? jx + r.int(-6 - 2 * n, 6 + 2 * n) : jx, ty = k ? jy + r.int(-3 - n, 3 + n) : jy; if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
      tuft(tx, ty, TUFTS[k ? r.int(0, TUFTS.length - 1) : [3, 1, 5][r.int(0, 2)]], floor.step[ty * w + tx], r() < 0.5); }
  }
  // wear in the normals only
  const tilt = [nid(-0.35, 0, 0.94), nid(0, -0.35, 0.94), nid(0.3, 0.2, 0.93), nid(-0.2, 0.3, 0.93)];
  for (let i = 0; i < w * h; i++) if ((floor.part[i] === PART.FLOOR || floor.part[i] === PART.DIRT) && floor.n[i] === N_UP && hash(i, 77, s) < 1 / 165) floor.n[i] = tilt[Math.floor(hash(i, 78, s) * 4)];
}
