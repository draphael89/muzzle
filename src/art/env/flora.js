// Flora: the tall dry grass (patch body in the floor, fringe rows as sprites, and its cut / ash / bloom floors), wildflower drifts,
// leaf litter at the feet of walls and roots, clover on the damp edges. Drifts, never confetti: everything comes in heaps.
import { Buf, PART, N_UP, N_BILL, nid, rng, seedOf, hash, LEAF, cluster, stampAt, leg, vnoise, dsin, dcos, distTo } from './kit.js';
import { MAT, CELL } from '../../world/room.js';

const FRINGE_W = 16, FRINGE_R = 4;

// ---------------------------------------------------------------- the tall dry grass
// Standing tufts over the dark between them, never hatching. Each tuft is typed: a solid fan of blades from one root, toned by height
// (the dark at the root, the body, the blades in the light, a tip or a seed head), so a tuft is a thing with a top and a foot. They stand
// in ragged rows 4 px apart, each row over the feet of the one behind; between them the eye goes down into shade. The whole patch
// takes one light in three bands (its north-west in full sun, its south-east in its own shade). Its north and west edges are tips against
// the lawn, its south edge a row of whole tufts on their dark feet.
// (First: 3 to 6 one-pixel blades per cell, each toned by itself over dark thatch: three blind readers called it TV static and a box of
// dashes. Second: a light mass with faint fans on it: a blind reader called it a haystack or a stain, "not grass you could wade through".)
// Rows top to bottom, the last at the root. e = a seed head, d = a tip, c = a blade in the light, m = the body, b = its foot, a = the dark in it.
const TUFTS = [
  ['..d...d..', '.dc..dc.d', '.ccd.cc.c', '.cmccmccc', '..mmmmmm.', '..bmmbmb.', '...bab...'],
  ['.d..d..', '.c.dc.d', '.cccccc', '.mcmmcm', '..mmmm.', '..bmab.'],
  ['d..d.', 'cc.cd', 'cmccm', '.mmm.', '.bab.'],
  ['..e....', '..e..d.', 'd.c.dc.', 'c.ccc.c', 'cmcmccm', '.mmmmm.', '.mmmmm.', '..bmb..', '..bab..'],
  ['....d..d', '.d.dc.dc', '.ccc.cc.', '.cmccmc.', '..mmmmm.', '..bmmbb.', '...bab..'],
  ['.d.d..', 'dc.c.d', 'ccccmc', '.mmmm.', '.bmab.'],
  ['...d....d..', '.d.c..d.c.d', '.c.cc.c.c.c', '.cmccmcmcc.', '..mmmmmmmm.', '..mmmmmmm..', '...bmbmbb..', '....bab....'],
  ['d.d.', 'ccm.', 'mmm.', '.ab.'],
  ['...e.', '.d.e.', '.c.cd', 'ccmcc', 'mmmmm', '.mmm.', '.bab.'],
  ['d....d.', 'c.d..c.', 'cc.c.cc', 'cmcmmcm', '.mmmmm.', '.bmmbb.', '..bab..'],
  ['..d..', 'd.c.d', 'c.c.c', 'cmcmc', '.mmm.', '.bab.'],
  ['d..d...', 'c.dc..d', '.cc.c.c', '.mccmcm', '..mmmm.', '..bmab.'],
];
const SMALL = [2, 7, 10], TALL = [3, 6, 8]; // by where a tuft may stand: at the rim, and only deep in the patch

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
/** the light on the mass at a pixel: +1 the sunlit north-west, -1 its own shade to the south-east, 0 between (one light, three bands with a wandering edge) */
function band(P, x, y, s) {
  const u = (x - P.x0) / Math.max(1, P.x1 - P.x0), v = (y - P.y0) / Math.max(1, P.y1 - P.y0), t = 1 - (u * 0.45 + v * 0.55) + (vnoise(x / 17, y / 12, s) - 0.5) * 0.5;
  return t > 0.8 ? 1 : t < 0.38 ? -1 : 0;
}
const TONE = { a: -2, b: -1, m: 0, c: 1, d: 2, e: 3 };
/** the tufts: where each is rooted (its root row's left end), which, mirrored or not -> [{ x, y, k, flip, cell }] by root y. Rows 4 px apart, each
 *  tuft a pixel or two off its row and its column; one place in four stays empty, and whole hollows of the mass stand open */
export function grassTufts(ctx) {
  const { room, seed, w } = ctx, s = seedOf(seed, 'tufts'), P = patchOf(ctx), out = [];
  for (let y = P.y0 + 3, j = 0; y <= P.y1 + 1; y += FRINGE_R, j++) {
    for (let x = P.x0 - 3 + ((j * 5) % 8); x <= P.x1; ) {
      const hx = hash(x, y, s), jy = Math.floor(hash(y, x, s + 6) * 3) - 1, cx = Math.min(w - 1, Math.max(0, x + 3)), cyy = Math.min(room.h - 1, Math.max(0, y + jy)), d = P.dist[cyy * w + cx];
      if (!d) { x += 3; continue; }
      const hollow = vnoise(x / 15, y / 10, s + 5) < 0.13 && d > 3; // a gap in the stand: the shade between shows
      const k = d <= 3 ? SMALL[Math.floor(hx * SMALL.length)] : d >= 7 && hash(x, y, s + 1) < 0.34 ? TALL[Math.floor(hx * TALL.length)] : Math.floor(hx * TUFTS.length);
      const tw = TUFTS[k][0].length;
      if (!hollow && hash(x, y, s + 2) < (d <= 3 ? 0.7 : 0.88)) out.push({ x, y: y + jy, k, flip: hash(y, x, s + 3) < 0.5, cell: Math.floor((y + jy) / CELL) * room.cw + Math.floor((x + (tw >> 1)) / CELL) });
      x += tw - 1 + Math.floor(hash(x, y, s + 4) * 2.4);
    }
  }
  out.sort((a, b) => a.y - b.y || a.x - b.x);
  return out;
}
/** one tuft's pixels: put(x, y, tone letter, rows above the root) */
function tuftPx(t, put) {
  const T = TUFTS[t.k], n = T.length, tw = T[0].length;
  for (let r = 0; r < n; r++) for (let c = 0; c < tw; c++) { const ch = T[r][t.flip ? tw - 1 - c : c]; if (ch !== '.' && ch !== undefined) put(t.x + c, t.y - (n - 1 - r), ch, n - 1 - r); }
}
const grassStep = (o, ch) => Math.max(2, Math.min(7, 4 + o + (ch ? TONE[ch] : 0)));

export function paintGrass(ctx) {
  const { room, floor, w } = ctx, P = patchOf(ctx), s = seedOf(ctx.seed, 'mass'), tufts = grassTufts(ctx), h = room.h, inP = P.inP;
  const o = { n: N_UP, em: 0, part: PART.GRASS };
  // the shade between the tufts, in the patch's three bands of light
  for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0; x <= P.x1; x++) if (inP[y * w + x] && (P.dist[y * w + x] > 3 || hash(x >> 1, y >> 1, s + 11) < (P.dist[y * w + x] - 1) * 0.3)) floor.set('grass', grassStep(band(P, x, y, s), 'a'), { ...o, z: 0 }).px(x, y); /* none at the very rim: the lawn shows between the outermost tufts, so the edge is theirs */
  // the tufts, back row first; only what stands inside the patch goes in the floor (the tips over its north edge are the fringe's)
  for (const t of tufts) tuftPx(t, (x, y, ch, up) => { if (x >= 0 && y >= 0 && x < w && y < h && inP[y * w + x]) floor.set('grass', grassStep(band(P, x, t.y, s), ch), { ...o, z: up }).px(x, y); });
  // the foot: the south and east edges stand in their own shade (two rows at the south, one column at the east)
  for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0; x <= P.x1; x++) {
    const i = y * w + x; if (!inP[i]) continue;
    const s1 = y + 1 >= h || !inP[i + w], s2 = y + 2 >= h || !inP[i + 2 * w], e1 = x + 1 >= w || !inP[i + 1];
    if (floor.part[i] !== PART.GRASS) continue;
    if (s1 || s2 || e1) floor.set('grass', Math.min(s1 ? 2 : 3, floor.step[i]), { ...o, z: 0 }).px(x, y);
  }
  // the rim: the patch seeds itself out onto the turf in small tufts, thick by the patch and thinning a few px out, so it has no edge cut by
  // a rule (flat in the floor and outside the grass cells: nothing to hide in, nothing to mow)
  const turf = (x, y) => { const i = y * w + x, cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return x >= 0 && y >= 0 && x < w && y < h && !ctx.m.grass[i] && !inP[i] && room.mat[cy * room.cw + cx] === MAT.TURF && !ctx.m.path[i] && !ctx.m.hearth[i] && !ctx.m.water[i] && !ctx.m.yard[i]; };
  const sr = seedOf(ctx.seed, 'grass-rim');
  for (let y = P.y0 - 6; y <= P.y1 + 5; y += 4) for (let x = P.x0 - 8; x <= P.x1 + 8; x += 7) {
    const rx = x + Math.floor(hash(x, y, sr) * 6), ry = y + Math.floor(hash(y, x, sr) * 4); if (!turf(rx, ry) || !turf(rx + 3, ry)) continue;
    let near = 99; for (let d = 1; d <= 6 && near === 99; d++) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d], [d, -d], [-d, -d]]) { const qx = rx + 2 + dx, qy = ry + dy; if (qx >= 0 && qy >= 0 && qx < w && qy < h && inP[qy * w + qx]) { near = d; break; } }
    if (near === 99 || hash(rx, ry, sr + 1) > 0.78 - near * 0.11 || vnoise(rx / 11, ry / 11, sr + 4) < 0.42) continue; // in a few runs along the edge, not all the way round
    const t = { x: rx, y: ry, k: SMALL[Math.floor(hash(rx, ry, sr + 2) * SMALL.length)], flip: hash(ry, rx, sr + 3) < 0.5 };
    tuftPx(t, (px, py, ch) => { if (ch !== 'a' && ch !== 'b' && turf(px, py)) { floor.set('grass', ch === 'd' || ch === 'e' ? 5 : ch === 'c' ? 4 : 3, { ...o, z: 0 }).px(px, py); ctx.dress.mark(px, py); } });
  }
  ctx.grassTufts = tufts;
  // what the alts know of the grass: where its blades stood (the stubble, the scorched stems, the clover)
  ctx.grassBlades = []; for (const t of tufts) tuftPx(t, (x, y, ch, up) => { if (up === 1 && (ch === 'm' || ch === 'b') && x >= 0 && y >= 0 && x < w && y < h && inP[y * w + x] && hash(x, y, s + 9) < 0.55) ctx.grassBlades.push({ x, y: t.y, cell: t.cell }); });
}

/**
 * The fringe: what of the grass stands in front of a body in it. One sprite per 4 px row and 16 px band, sorted at the row's foot: a copy
 * of the floor's own grass from that foot up to a ragged line 5 to 7 px above it (so with nobody there the picture is the floor's, and a
 * body in the patch loses its lowest rows behind grass that matches), and the tips of the tufts rooted in the row that stand out over
 * the patch's edge (so a cut or burnt cell takes its tips with it). Call it when the floor is finished.
 */
export function grassFringe(ctx) {
  const { room, floor, w } = ctx, P = patchOf(ctx), h = room.h, inP = P.inP, s = seedOf(ctx.seed, 'fringe'), sm = seedOf(ctx.seed, 'mass'), tufts = ctx.grassTufts || [];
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
    for (const t of list) tuftPx(t, (x, y, ch, up) => { if (x < 0 || y < 0 || x >= w || y >= h || inP[y * w + x]) return; const lx = x - x0, ly = y - gy + b.oy; if (lx < 0 || ly < 0 || lx >= b.w || ly >= b.h) return; b.set('grass', grassStep(band(P, x, t.y, sm), ch), { n: N_UP, z: up, em: 0, part: PART.GRASS }).px(lx, ly); any = true; });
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
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!isG(x, y)) continue; const i = y * w + x, v = vnoise(x / 7, y / 7, s);
    cut.set('grass', v > 0.62 ? 4 : 3, { n: N_UP, z: 0, em: 0, part: PART.STUBBLE }).px(x, y);
    /* burnt ground is a quiet mid-dark floor, lighter than any body's darks (tools/edges.mjs: at steps 2-3 with step 1 stubs Bram lost a quarter of his edge on it against 6 % on green) */
    ash.set('ash', v > 0.6 ? 7 : 6, { n: N_UP, z: 0, em: 0, part: PART.ASH }).px(x, y);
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
