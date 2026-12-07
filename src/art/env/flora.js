// Flora: the tall dry grass (patch body in the floor, fringe rows as sprites, and its cut / ash / bloom floors), wildflower drifts,
// leaf litter at the feet of walls and roots, clover on the damp edges. Drifts, never confetti: everything comes in heaps.
import { Buf, PART, N_UP, N_BILL, nid, rng, seedOf, hash, LEAF, cluster, stampAt, leg, vnoise, dsin, dcos, distTo } from './kit.js';
import { MAT, CELL } from '../../world/room.js';

const FRINGE_W = 16, FRINGE_R = 4;

// ---------------------------------------------------------------- the tall dry grass
// Standing tufts in ranks, in three flat tones two steps apart (the light, the body, the shade), every blade two pixels wide. A tuft is
// typed: three or four blades fanning from one body, a notch of shade where they part, and a skirt that shows behind the tips of the rank
// in front. The ranks follow the patch's own north edge 6 px apart, so the first stands with its tips out over the lawn; the south edge
// is the stalks seen from the side, on a dark foot. The patch takes one light in three bands: the north-west's bodies in the light, the
// south-east's skirts in shade (so its tips stand on dark).
// (First: 3 to 6 one-pixel blades per cell, each toned by itself over dark thatch: three blind readers called it TV static and a box of
// dashes. Second: a light mass with faint fans on it: "a haystack or a stain". Third: twelve small fans of one-pixel blades in six tones a
// step apart: "a soft yellow sponge ... you can't see any blades". One-pixel marks a step apart average to texture at 1x.)
// Rows top to bottom. T = a blade, U = where the blades meet, D = the shade where they part, B = the body (its last row is the root),
// S = the skirt under the root.
const TUFTS = [
  ['.T......T....', '.TT....TT..T.', '..TT...TT.TT.', '..TTD.TTTDTT.', '..TTUTTUTTT..', '.BBUBBUBBUBB.', '.BBBBBBBBBBB.', '.SSSSSSSSSSS.', '.SSSSSSSSSSS.'],
  ['T....T.....', 'TT..TT...T.', '.TT.TT..TT.', '.TTDTTDDTT.', '.TTUTTUTT..', '.BUBBUBBUB.', '.BBBBBBBBB.', '.SSSSSSSSS.', '.SSSSSSSSS.'],
  ['....T.......', '.T..TT....T.', '.TT..TT..TT.', '..TT.TT..TT.', '..TTDTTDTT..', '..TTUTTUTT..', '.BBUBBUBBUB.', '.BBBBBBBBBB.', '.SSSSSSSSSS.', '.SSSSSSSSSS.'],
  ['T....T...', 'TT..TT.T.', '.TTDTTTT.', '.TTUTTU..', '.BUBBUBB.', '.BBBBBBB.', '.SSSSSSS.', '.SSSSSSS.'],
  ['...T.....T', 'T..TT...TT', 'TT.TT..TT.', '.TTDTTDTT.', '.TTUTTUTT.', '.BBUBUBBB.', '.BBBBBBBB.', '.SSSSSSSS.', '.SSSSSSSS.'],
];
/* what seeds itself out onto the lawn: two or three blades and a foot */
const SPRIGS = [['T...T', 'TT.TT', '.TTT.', '..B..'], ['T..T', 'TT.T', '.TTT', '.BB.'], ['.T...T', '.TT.TT', '..TTT.', '..TTT.', '...B..']];
const G_LIGHT = 5, G_BODY = 3, G_SHADE = 2, RANK = 6, SKIRT = 2;
/* band -> tone of each letter: 1 the north-west in the sun, 0 between, -1 the south-east in the patch's own shade */
const TONES = { 1: { T: G_LIGHT, U: G_LIGHT, D: G_SHADE, B: G_BODY, S: G_BODY }, 0: { T: G_LIGHT, U: G_BODY, D: G_SHADE, B: G_BODY, S: G_BODY }, [-1]: { T: G_LIGHT, U: G_BODY, D: G_SHADE, B: G_BODY, S: G_SHADE } };

/** the patch: its pixels, how far each is from the patch's edge (0 outside, capped at 12), and its box */
function patchOf(ctx) {
  if (ctx.grassPatch) return ctx.grassPatch;
  const { room, w, m } = ctx, h = room.h, gm = m.grass, inP = new Uint8Array(w * h), dist = new Uint8Array(w * h);
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (gm[y * w + x] && room.mat[Math.floor(y / CELL) * room.cw + Math.floor(x / CELL)] === MAT.GRASS) { inP[y * w + x] = 1; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  let front = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (inP[i] && (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !inP[i - 1] || !inP[i + 1] || !inP[i - w] || !inP[i + w])) { dist[i] = 1; front.push(i); } }
  for (let d = 2; d <= 12 && front.length; d++) { const next = []; for (const i of front) for (const j of [i - 1, i + 1, i - w, i + w]) if (inP[j] && !dist[j]) { dist[j] = d; next.push(j); } front = next; }
  for (let i = 0; i < w * h; i++) if (inP[i] && !dist[i]) dist[i] = 12;
  return (ctx.grassPatch = { inP, dist, x0, x1, y0, y1 });
}
/** the light on the mass at a place: +1 the sunlit north-west, -1 its own shade to the south-east, 0 between (one light, three bands with a wandering edge) */
function band(P, x, y, s) {
  const u = (x - P.x0) / Math.max(1, P.x1 - P.x0), v = (y - P.y0) / Math.max(1, P.y1 - P.y0), t = 1 - (u * 0.45 + v * 0.55) + (vnoise(x / 23, y / 17, s) - 0.5) * 0.3;
  return t > 0.66 ? 1 : t < 0.37 ? -1 : 0;
}
/** the tufts: where each is rooted (its root row's left end), which, mirrored or not, and its band of light -> [{ x, y, k, flip, band, cell }] by
 *  root y. Rank j stands 2 + 6 j px under the patch's north edge at its own column, a pixel off either way; neighbours' bodies touch. At
 *  the rim one in five is missing, and the lawn shows there. */
export function grassTufts(ctx) {
  const { room, seed, w } = ctx, s = seedOf(seed, 'tufts'), sm = seedOf(seed, 'mass'), P = patchOf(ctx), h = room.h, out = [];
  const top = new Int16Array(w).fill(-1); for (let x = P.x0; x <= P.x1; x++) for (let y = P.y0; y <= P.y1; y++) if (P.inP[y * w + x]) { top[x] = y; break; }
  for (let j = 0; j * RANK <= P.y1 - P.y0 + RANK; j++) {
    for (let x = P.x0 - 5 + Math.floor(hash(j, 7, s) * 6); x <= P.x1; ) {
      const hx = hash(x, j, s), k = Math.floor(hx * TUFTS.length), tw = TUFTS[k][0].length, cx = Math.min(w - 1, Math.max(0, x + (tw >> 1)));
      if (top[cx] < 0) { x += 3; continue; }
      const y = top[cx] + 2 + j * RANK + Math.floor(hash(j, x, s + 6) * 3) - 1, d = y >= 0 && y < h ? P.dist[y * w + cx] : 0;
      if (d && (d > 3 || j === 0 || hash(x, j, s + 2) < 0.8)) out.push({ x, y, k, flip: hash(j, x, s + 3) < 0.5, band: band(P, cx, y, sm), cell: Math.floor(y / CELL) * room.cw + Math.floor(cx / CELL) });
      x += tw - 2 + Math.floor(hash(x, j, s + 4) * 2);
    }
  }
  out.sort((a, b) => a.y - b.y || a.x - b.x);
  return out;
}
/** one tuft's pixels: put(x, y, letter, rows above the root: under 0 in the skirt) */
function tuftPx(t, put, T = TUFTS[t.k], skirt = SKIRT) {
  const n = T.length, tw = T[0].length, root = n - 1 - skirt;
  for (let r = 0; r < n; r++) for (let c = 0; c < tw; c++) { const ch = T[r][t.flip ? tw - 1 - c : c]; if (ch !== '.' && ch !== undefined) put(t.x + c, t.y - (root - r), ch, root - r); }
}

export function paintGrass(ctx) {
  const { room, floor, w } = ctx, P = patchOf(ctx), s = seedOf(ctx.seed, 'mass'), tufts = grassTufts(ctx), h = room.h, inP = P.inP;
  const o = { n: N_UP, em: 0, part: PART.GRASS };
  // the shade under it all. None in the outermost two pixels: the lawn shows between the rim's tufts, so the edge is theirs
  for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0; x <= P.x1; x++) if (inP[y * w + x] && P.dist[y * w + x] > 2) floor.set('grass', G_SHADE, { ...o, z: 0 }).px(x, y);
  // the tufts, back rank first; only what stands inside the patch goes in the floor (the tips over its edge are the fringe's)
  for (const t of tufts) { const tone = TONES[t.band]; tuftPx(t, (x, y, ch, up) => { if (x >= 0 && y >= 0 && x < w && y < h && inP[y * w + x]) floor.set('grass', tone[ch], { ...o, z: Math.max(0, up) }).px(x, y); }); }
  // the south face: the last four rows over the south edge are the stalks seen from the side, two pixels each, body or shade, on a dark foot;
  // and the east edge keeps one column of shade
  for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0; x <= P.x1; x++) {
    const i = y * w + x; if (!inP[i]) continue;
    let below = 0; while (below < 4 && y + below + 1 < h && inP[i + (below + 1) * w]) below++;
    if (below < 4) floor.set('grass', below === 0 || hash(x >> 1, 3, s + 13) > 0.56 ? G_SHADE : G_BODY, { ...o, z: 0 }).px(x, y);
    else if (x + 1 >= w || !inP[i + 1]) floor.set('grass', G_SHADE, { ...o, z: 0 }).px(x, y);
  }
  // the rim: the patch seeds itself out onto the turf in sprigs, thick by the patch and thinning to nothing ten px out, more of them to the
  // north and west where the wind takes the seed (flat in the floor and outside the grass cells: nothing to hide in, nothing to mow)
  const turf = (x, y) => { const i = y * w + x, cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return x >= 0 && y >= 0 && x < w && y < h && !ctx.m.grass[i] && !inP[i] && room.mat[cy * room.cw + cx] === MAT.TURF && !ctx.m.path[i] && !ctx.m.hearth[i] && !ctx.m.water[i] && !ctx.m.yard[i]; };
  const sr = seedOf(ctx.seed, 'grass-rim'); let sprigs = 0;
  for (let y = P.y0 - 14; y <= P.y1 + 8; y += 5) for (let x = P.x0 - 16; x <= P.x1 + 14; x += 6) {
    const rx = x + Math.floor(hash(x, y, sr) * 5), ry = y + Math.floor(hash(y, x, sr) * 4), G = SPRIGS[Math.floor(hash(rx, ry, sr + 2) * SPRIGS.length)], gw = G[0].length, gh = G.length;
    if (!turf(rx, ry) || !turf(rx + gw - 1, ry) || !turf(rx, ry - gh + 1) || !turf(rx + gw - 1, ry - gh + 1)) continue;
    let near = 99; for (let d = 1; d <= 11 && near === 99; d++) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d], [d, -d], [-d, -d]]) { const qx = rx + (gw >> 1) + dx, qy = ry + dy; if (qx >= 0 && qy >= 0 && qx < w && qy < h && inP[qy * w + qx]) { near = d; break; } }
    if (near === 99) continue; const south = ry > (P.y0 + P.y1) / 2 && rx > P.x0 + 8 && rx < P.x1 - 8;
    if (hash(rx, ry, sr + 1) > (south ? 0.3 : 0.86) - near * 0.065) continue;
    /* by the patch a sprig's blades are in the light; four px out and more it is all body, and sinks into the lawn */
    tuftPx({ x: rx, y: ry, flip: hash(ry, rx, sr + 3) < 0.5 }, (px, py, ch) => { if (turf(px, py)) { floor.set('grass', ch === 'T' && near <= 3 ? G_LIGHT : ch === 'T' ? G_BODY : near <= 3 ? G_BODY : G_SHADE, { ...o, z: 0 }).px(px, py); ctx.dress.mark(px, py); } }, G, 0); sprigs++;
  }
  ctx.grassTufts = tufts; ctx.grassSprigs = sprigs;
  // what the alts know of the grass: where its blades stood (the stubble, the scorched stems, the clover)
  ctx.grassBlades = []; for (const t of tufts) tuftPx(t, (x, y, ch, up) => { if (up === 0 && x >= 0 && y >= 0 && x < w && y < h && inP[y * w + x] && hash(x, y, s + 9) < 0.3) ctx.grassBlades.push({ x, y: t.y, cell: t.cell }); });
}

/**
 * The fringe: what of the grass stands in front of a body in it. One sprite per 4 px row and 16 px band, sorted at the row's foot: a copy
 * of the floor's own grass from that foot up to a ragged line 5 to 7 px above it (so with nobody there the picture is the floor's, and a
 * body in the patch loses its lowest rows behind grass that matches), and the tips of the tufts rooted in the row that stand out over
 * the patch's edge (so a cut or burnt cell takes its tips with it). Call it when the floor is finished.
 */
export function grassFringe(ctx) {
  const { room, floor, w } = ctx, P = patchOf(ctx), h = room.h, inP = P.inP, s = seedOf(ctx.seed, 'fringe'), tufts = ctx.grassTufts || [];
  const C = ['ramp', 'step', 'n', 'z', 'em', 'part'], bands = new Map();
  const key = (x, y) => Math.floor(y / FRINGE_R) * 1000 + Math.floor(x / FRINGE_W);
  for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0; x <= P.x1; x++) if (inP[y * w + x]) { const k = key(x, y); if (!bands.has(k)) bands.set(k, []); }
  for (const t of tufts) { const k = key(t.x + (TUFTS[t.k][0].length >> 1), t.y); if (bands.has(k)) bands.get(k).push(t); }
  for (const [k, list] of bands) {
    const ry = Math.floor(k / 1000), bx = k % 1000, x0 = bx * FRINGE_W - 6, gy = ry * FRINGE_R + FRINGE_R - 1, cy = Math.floor(gy / CELL);
    const b = new Buf(FRINGE_W + 12, 24, 0, 0); b.ox = FRINGE_W / 2 + 6; b.oy = 23; let any = false;
    for (let x = bx * FRINGE_W; x < bx * FRINGE_W + FRINGE_W; x++) {
      if (x < 0 || x >= w) continue;
      const up = 2 + Math.floor(hash(x >> 1, ry, s) * 3) + (hash(x, ry, s + 1) < 0.25 ? 1 : 0), top = gy - (FRINGE_R - 1) - up;
      for (let y = gy; y >= top && y >= 0; y--) { const i = y * w + x; if (y >= h || !inP[i] || floor.part[i] !== PART.GRASS) continue; const j = (y - gy + b.oy) * b.w + (x - x0); for (const c of C) b[c][j] = floor[c][i]; any = true; }
    }
    for (const t of list) tuftPx(t, (x, y, ch, up) => { if (up < 2 || x < 0 || y < 0 || x >= w || y >= h || inP[y * w + x]) return; const lx = x - x0, ly = y - gy + b.oy; if (lx < 0 || ly < 0 || lx >= b.w || ly >= b.h) return; b.set('grass', TONES[t.band][ch], { n: N_UP, z: up, em: 0, part: PART.GRASS }).px(lx, ly); any = true; }); /* only the blades stand out over the edge (two rows up and more): a body or a skirt past the outline would be a block on the lawn */
    const cells = []; for (let q = 0; q < FRINGE_W / CELL; q++) { const cx = bx * (FRINGE_W / CELL) + q; if (cx >= 0 && cx < room.cw && cy >= 0 && cy < room.ch && room.mat[cy * room.cw + cx] === MAT.GRASS) cells.push(cy * room.cw + cx); }
    if (!any || !cells.length) continue;
    ctx.sprites.push({ id: `fringe-${ry}-${bx}`, kind: 'fringe', buf: b, gx: x0 + b.ox, gy, cell: cells[0], cells, cast: false, blob: false });
  }
}

/** the floor where tall grass was mown, burnt, or regrown after victory. Only GRASS cells differ from the floor. */
export function grassAlts(ctx) {
  const { room, floor, seed, w, h } = ctx, s = seedOf(seed, 'alts'), r = rng(s);
  const cut = floor.clone(), ash = floor.clone(), bloom = floor.clone();
  const gm = ctx.m.grass, isG = (x, y) => { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return x >= 0 && y >= 0 && x < w && y < h && room.mat[cy * room.cw + cx] === MAT.GRASS && gm[y * w + x]; };
  const edge = distTo(w, h, (i) => !gm[i]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!isG(x, y)) continue; const i = y * w + x, v = vnoise(x / 7, y / 7, s);
    cut.set('grass', v > 0.62 ? 4 : 3, { n: N_UP, z: 0, em: 0, part: PART.STUBBLE }).px(x, y);
    /* burnt ground is a quiet mid-dark floor, lighter than any body's darks (tools/edges.mjs: at steps 2-3 with step 1 stubs Bram lost a quarter of his edge on it against 6 % on green) */
    /* three blind readers called the old even mottle of these two tones a flat decal with a hard edge. The tones stay (a body a step darker, ash 5, cost Bram 5.9 points of edge against a mark of 5: tools/edges.mjs); the shapes change. Pale ash lies in long drifts along the ranks the grass stood in, and the fire's last line at the rim is charred in broken tongues (4 over 5), never a line all the way round */
    const rim = 0.6 + 3.2 * vnoise(x / 5, y / 4, s + 21), tongue = vnoise(x / 3, y / 3, s + 22);
    const a = edge[i] < rim && tongue > 0.3 ? 4 : edge[i] < rim + 2 && tongue > 0.42 ? 5 : vnoise(x / 15, y / 5, s) > 0.58 ? 7 : 6;
    ash.set('ash', a, { n: N_UP, z: 0, em: 0, part: PART.ASH }).px(x, y);
    bloom.set('clover', v > 0.58 ? 4 : 3, { n: N_UP, z: 0, em: 0, part: PART.BLOOM }).px(x, y);
    void i;
  }
  // stubble: short pale stalks where each blade stood, and a few cut stems lying
  cut.clip = ash.clip = (x, y) => isG(x, y);
  for (const bl of ctx.grassBlades) {
    if (hash(bl.x, bl.y, s + 4) < 0.4) { cut.set('grass', 6, { n: N_BILL, z: 1, em: 0, part: PART.STUBBLE }).px(bl.x, bl.y - 1); cut.set('grass', 5, { n: N_BILL, z: 0, em: 0, part: PART.STUBBLE }).px(bl.x, bl.y); }
    if (hash(bl.x, bl.y, s) < 0.12) { cut.set('grass', 6, { n: N_UP, z: 0, em: 0, part: PART.STUBBLE }).px(bl.x + 1, bl.y + 1).px(bl.x + 2, bl.y + 1).px(bl.x + 3, bl.y + 2); }
    // ash: scorched stems as flat dark marks one step under the floor (upright stubs caught the sun and the fire as a second, louder
    // texture: tools/edges.mjs), a few pale flecks of burnt straw
    if (hash(bl.x, bl.y, s + 1) < 0.1) ash.set('ash', 4, { n: N_UP, z: 0, em: 0, part: PART.ASH }).px(bl.x, bl.y - 1).px(bl.x, bl.y).px(bl.x + 1, bl.y);
  }
  /* where each tuft stood: one in four leaves a charred crown (a low clump of stubs in the rim's tone), one in four a softer one */
  for (const t of ctx.grassTufts || []) {
    const hk = hash(t.x, t.y, s + 31); if (hk > 0.5) continue; const tw = TUFTS[t.k][0].length, x0 = t.x + 2, n = Math.max(3, tw - 5 - Math.floor(hash(t.y, t.x, s + 32) * 3));
    ash.set('ash', hk < 0.25 ? 4 : 5, { n: N_UP, z: 0, em: 0, part: PART.ASH });
    for (let q = 0; q < n; q++) { ash.px(x0 + q, t.y); if (q > 0 && q < n - 1 && hash(x0 + q, t.y, s + 33) < 0.6) ash.px(x0 + q, t.y - 1); }
  }
  cut.clip = ash.clip = null;
  // bloom: clover clusters and small flowers in drifts over the whole regrown patch
  const flow = leg({ a: 'petal 4', b: 'petal 6', c: 'petal 7' }, { n: N_BILL, z: 1, em: 0, part: PART.BLOOM });
  const heath = leg({ a: 'heather 3', b: 'heather 5', c: 'heather 6' }, { n: N_BILL, z: 1, em: 0, part: PART.BLOOM });
  bloom.clip = (x, y) => isG(x, y);
  for (const bl of ctx.grassBlades) {
    if (hash(bl.x, bl.y, s + 3) < 0.35) cluster(bloom, LEAF.small[Math.floor(hash(bl.y, bl.x, s) * 4)], bl.x - 1, bl.y - 2, 'clover', 5, { n: nid(-0.2, -0.2, 0.95), z: 1, em: 0, part: PART.BLOOM }, hash(bl.x, 1, s) < 0.5);
  }
  for (let k = 0; k < 6; k++) { // drifts of flowers
    const b = ctx.grassBlades[r.int(0, ctx.grassBlades.length - 1)], lg = k % 3 === 2 ? heath : flow;
    for (let q = 0; q < 6; q++) stampAt(bloom, ['.c.', 'cba', '.a.'], lg, b.x + r.int(-7, 7), b.y + r.int(-4, 4));
  }
  bloom.clip = null;
  return { cut, ash, bloom };
}

// ---------------------------------------------------------------- drifts at the feet of walls
const LITTER = [['.bb', 'bba', '.a.'], ['bb.', 'abb', '.aa'], ['.b.', 'bba', 'aa.'], ['bbb', '.aa']];
const FLOWER = ['.c.', 'cba', '.a.'];
const FLOWER2 = ['c.c', '.b.', 'a.a'];
const FERNS = [
  ['....c......', '..c.bc..c..', '...cbb.cb..', '.c..bbcb..c', '..cbbabbcb.', 'c.bbaabbb..', '.bbaaabbbc.', '..aa.a.aa..'],
  ['...c...c.', '.c.bc.cb.', '..cbbcb.c', 'c.bbabbcb', '.bbaabba.', '..aa.aa..'],
  ['..c..c..', 'c.bccb.c', '.cbbbbc.', 'cbbaabbc', '.baaaab.', '..a..a..'],
];

/**
 * Drifts: leaves heaped against the roots and hedges, wildflowers (heather, butter petals) in long drifts along the wall feet,
 * clover on the damp edges. Each kind has its own seed stream. Nothing goes on the path, the yard's working ground, or near the spawn.
 */
export function paintDrifts(ctx) {
  const { w, h, m, floor, fld, seed, dress, room } = ctx, sp = room.spawn;
  const free = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return false; const i = y * w + x; return (floor.part[i] === PART.FLOOR || floor.part[i] === PART.SHORE || floor.part[i] === PART.FLORA) && !m.path[i] && !m.yard[i] && !m.hearth[i] && (x - sp.x) ** 2 + (y - sp.y) ** 2 > 22 * 22; };
  const put = (mp, lg, x, y, mirror) => { for (let j = 0; j < mp.length; j++) for (let q = 0; q < mp[0].length; q++) if (mp[j][q] !== '.' && !free(x + q, y + j)) return false; stampAt(floor, mp, lg, x, y, { mirror }); for (let j = 0; j < mp.length; j++) for (let q = 0; q < mp[0].length; q++) if (mp[j][q] !== '.') dress.mark(x + q, y + j); return true; };
  // where the wall foot is: floor pixels with a wall pixel within 3 px to the north (or west/east for the side hedges)
  const feet = []; for (let y = 2; y < h - 2; y += 2) for (let x = 2; x < w - 2; x += 2) { const i = y * w + x; if (!free(x, y)) continue; let near = false; for (let d = 1; d <= 5 && !near; d++) near = m.wall[i - d * w] || m.wall[i - d] || m.wall[i + d] || (room.features && m.wall[i + d * w]); if (near) feet.push([x, y]); }
  // the verge: a ragged band of low growth along every hedge foot (and a thinner one at the roots), so walls stand in their own
  // undergrowth instead of on a cut line. Leaf clusters, darker near the wall, lighter and sparser outward, with gaps.
  { const s = seedOf(seed, 'verge'), r = rng(s), dH = distTo(w, h, (i) => m.hedge[i]), dO = distTo(w, h, (i) => m.oak[i]);
    const cand = [];
    for (let y = 0; y < h; y += 3) for (let x = (y * 2) % 4; x < w; x += 4) {
      const jx = x + r.int(-1, 1), jy = y + r.int(-1, 1); if (jx < 0 || jy < 0 || jx >= w || jy >= h) continue; const i = jy * w + jx; if (!free(jx, jy)) continue;
      const depthH = 4 + 12 * vnoise(jx / 23, jy / 23, s), depthO = 2 + 7 * vnoise(jx / 15, jy / 15, s + 1), dh = dH[i], dO2 = dO[i];
      const k = dh < depthH ? dh / depthH : dO2 < depthO ? dO2 / depthO : -1; if (k < 0 || vnoise(jx / 9, jy / 9, s + 2) < 0.28 + k * 0.25) continue; cand.push([jx, jy, k, dh < depthH]);
    }
    cand.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const [x, y, k, byHedge] of cand) {
      const set = k < 0.35 && byHedge ? LEAF.mid : LEAF.small, mp = set[r.int(0, set.length - 1)], ramp = byHedge ? (k < 0.45 ? 'hedge' : 'clover') : 'clover', top = byHedge ? (k < 0.45 ? 5 : 4) : 4;
      let ok = true; for (let j = 0; j < mp.length && ok; j++) for (let q = 0; q < mp[0].length; q++) if (mp[j][q] !== '.' && !(free(x + q - 2, y + j - 2) || m.hedge[(y + j - 2) * w + x + q - 2])) { ok = false; break; }
      if (!ok) continue;
      cluster(floor, mp, x - 2, y - 2, ramp, top, { n: nid(-0.2, -0.1, 0.95), z: 2, em: 0, part: PART.FLORA }, r() < 0.5);
      for (let j = 0; j < mp.length; j++) for (let q = 0; q < mp[0].length; q++) if (mp[j][q] !== '.') dress.mark(x + q - 2, y + j - 2);
    }
  }
  // leaf litter: heaps against the oak's roots and the hedges, thick at the foot and thinning outward
  { const s = seedOf(seed, 'litter'), r = rng(s);
    const lgs = [leg({ a: 'loam 4', b: 'wood 5' }, { n: N_UP, z: 0, em: 0, part: PART.LITTER }), leg({ a: 'bark 4', b: 'loam 6' }, { n: N_UP, z: 0, em: 0, part: PART.LITTER }), leg({ a: 'grass 3', b: 'grass 5' }, { n: N_UP, z: 0, em: 0, part: PART.LITTER })];
    let made = 0, tries = 0;
    while (made < 14 && tries++ < 400) {
      const [hx, hy] = feet[r.int(0, feet.length - 1)]; if (fld.data[hy * w + hx] < 0.5) continue;
      const nearOak = m.oak[Math.max(0, hy - 5) * w + hx] || m.oak[Math.max(0, hy - 3) * w + hx], n = r.int(14, 28); let placed = 0;
      for (let q = 0; q < n; q++) { const a = r.range(0, Math.PI * 2), d0 = r.range(0, 1), d = d0 * d0 * 12, x = Math.round(hx + dcos(a) * d * 1.6), y = Math.round(hy + Math.abs(dsin(a)) * d * 0.6); if (put(LITTER[r.int(0, 3)], lgs[nearOak ? r.int(0, 1) : r.int(0, 2)], x, y, r() < 0.5)) placed++; }
      if (placed > 6) made++;
    }
  }
  // ferns at the feet of roots and hedges, in twos and threes
  { const s = seedOf(seed, 'ferns'), r = rng(s); let made = 0, tries = 0;
    while (made < 10 && tries++ < 400) {
      const [fx, fy] = feet[r.int(0, feet.length - 1)]; if (fld.data[fy * w + fx] < 0.62) continue; const n = r.int(1, 3); let placed = 0;
      for (let q = 0; q < n; q++) { const mp = FERNS[r.int(0, FERNS.length - 1)], x = fx + q * r.int(7, 10) - 4, y = fy - mp.length + 3 + r.int(0, 2); if (put(mp, leg({ a: 'clover 2', b: 'clover 3', c: 'clover 4' }, { n: N_BILL, z: 2, em: 0, part: PART.FLORA }), x, y, r() < 0.5)) placed++; }
      if (placed) made++;
    }
  }
  // clover: low leafy mats on damp edges (near water and under the oak)
  { const s = seedOf(seed, 'clover'), r = rng(s);
    for (let k = 0; k < 40; k++) {
      const x0 = r.int(0, w - 1), y0 = r.int(0, h - 1), f = fld.data[y0 * w + x0]; if (f < 0.5 || !free(x0, y0)) continue;
      const n = r.int(4, 9); for (let q = 0; q < n; q++) { const x = x0 + r.int(-9, 9), y = y0 + r.int(-4, 4); if (!free(x, y) || !free(x + 3, y + 3) || !free(x, y + 3) || !free(x + 3, y)) continue; cluster(floor, LEAF.small[r.int(0, 3)], x, y, 'clover', r() < 0.4 ? 4 : 3, { n: nid(-0.2, -0.2, 0.95), z: 1, em: 0, part: PART.FLORA }, r() < 0.5); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) dress.mark(x + i, y + j); }
    }
  }
  // wildflowers: long drifts along the wall feet, heather in the oak's shade (west), butter petals in the sun (east and south)
  { const s = seedOf(seed, 'flowers'), r = rng(s), pet = leg({ a: 'petal 3', b: 'petal 5', c: 'petal 6' }, { n: N_BILL, z: 1, em: 0, part: PART.FLORA }), hea = leg({ a: 'heather 2', b: 'heather 4', c: 'heather 5' }, { n: N_BILL, z: 1, em: 0, part: PART.FLORA }), stem = leg({ a: 'clover 2', b: 'clover 3' }, { n: N_BILL, z: 0, em: 0, part: PART.FLORA });
    let made = 0, tries = 0;
    while (made < 20 && tries++ < 700) {
      const [fx, fy] = feet[r.int(0, feet.length - 1)]; if (fld.data[fy * w + fx] < 0.55) continue;
      const lgF = fx < 300 ? (r() < 0.75 ? hea : pet) : (r() < 0.8 ? pet : hea), n = r.int(7, 14), dirx = r() < 0.5 ? 1 : -1;
      let placed = 0; for (let q = 0; q < n; q++) { const x = fx + dirx * Math.round(q * r.range(2, 3.6)) + r.int(-1, 1), y = fy + r.int(-1, 3) + Math.round(r.range(0, 1) ** 2 * 4); if (put(['a', 'b'], stem, x + 1, y + 2)) { if (put(q % 3 === 2 ? FLOWER2 : FLOWER, lgF, x, y, r() < 0.5)) placed++; } }
      if (placed > 3) made++;
    }
  }
  void Buf;
}
