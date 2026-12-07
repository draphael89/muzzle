// Flora: the tall dry grass (patch body in the floor, fringe rows as sprites, and its cut / ash / bloom floors), wildflower drifts,
// leaf litter at the feet of walls and roots, clover on the damp edges. Drifts, never confetti: everything comes in heaps.
import { Buf, PART, N_UP, N_BILL, nid, rng, seedOf, hash, LEAF, cluster, stampAt, leg, vnoise, dsin, dcos, distTo } from './kit.js';
import { MAT, CELL } from '../../world/room.js';

const FRINGE_W = 16, FRINGE_R = 4, FRINGE_C = 6;

/** blades of tall grass rooted in GRASS cells. -> [{ x, y (root), h, lean, tone, head }] sorted by root y */
export function grassBlades(ctx) {
  const { room, seed } = ctx, s = seedOf(seed, 'grass'), r = rng(s), out = [];
  const isG = (cx, cy) => cx >= 0 && cy >= 0 && cx < room.cw && cy < room.ch && room.mat[cy * room.cw + cx] === MAT.GRASS;
  for (let cy = 0; cy < room.ch; cy++) for (let cx = 0; cx < room.cw; cx++) {
    if (!isG(cx, cy)) continue;
    let edge = 0; for (let k = 1; k <= 2; k++) if (!isG(cx - k, cy) || !isG(cx + k, cy) || !isG(cx, cy - k) || !isG(cx, cy + k)) { edge = 3 - k; break; }
    // tussocks: dense tall clumps, thin short gaps where the thatch shows, and the edge cells low and sparse so the patch slopes
    // down into the turf instead of standing as a cut block
    const tus = vnoise(cx / 1.7, cy / 1.7, s + 9), n = edge === 2 ? 1 + Math.round(tus * 2) : tus < 0.3 ? 2 : 3 + Math.round(tus * 3);
    for (let k = 0; k < n; k++) {
      const x = cx * CELL + r.int(0, 3) + (k & 1) * 4, y = cy * CELL + r.int(0, 7), hh = Math.round((edge ? 3 + r.int(0, 4) - edge : 7 + r.int(0, 5)) * (0.45 + 1.0 * tus) * (0.85 + 0.3 * vnoise(x / 5, y / 5, s)));
      out.push({ x, y, h: hh, lean: r.int(-2, 2), tone: r() < 0.22 ? 1 : r() < 0.5 ? 0 : 2, head: r() < 0.18, cell: cy * room.cw + cx });
    }
  }
  out.sort((a, b) => a.y - b.y || a.x - b.x);
  return out;
}
/** draw one blade into b with its root at (x, y) of b's space; clip(x, y) optional */
function blade(b, bl, x, y) {
  // lit as the ground is: dry grass in the sun is the brightest thing in the clearing, and a billboard normal turns its back on a sun in the north-west
  const o = { em: 0, part: PART.GRASS };
  for (let k = 0; k <= bl.h; k++) {
    const t = k / bl.h, px = x + Math.round(bl.lean * t * t * 1.5), py = y - k;
    const st = k < 2 ? 3 : t > 0.8 ? [5, 6, 5][bl.tone] : t > 0.4 ? [4, 5, 4][bl.tone] : [3, 4, 3][bl.tone];
    b.set('grass', st, { ...o, n: N_UP, z: k }).px(px, py);
    if (k < bl.h * 0.45) b.set('grass', st - 1, { ...o, n: nid(0.5, 0.8, 0.2), z: k }).px(px + 1, py); // blades are 2 px at the root
  }
  if (bl.head) { const hx = x + Math.round(bl.lean * 1.5), hy = y - bl.h; b.set('grass', 6, { ...o, n: N_UP, z: bl.h }).px(hx, hy - 1).px(hx, hy); b.set('grass', 5, { ...o, n: N_UP, z: bl.h }).px(hx + 1, hy); }
}

export function paintGrass(ctx) {
  const { room, floor, w } = ctx, blades = grassBlades(ctx), inCell = (x, y) => { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return cx >= 0 && cy >= 0 && cx < room.cw && cy < room.ch && room.mat[cy * room.cw + cx] === MAT.GRASS; };
  // thatch under the blades
  const gm = ctx.m.grass, s9 = seedOf(ctx.seed, 'thatch');
  for (let y = 0; y < room.h; y++) for (let x = 0; x < w; x++) if (inCell(x, y) && gm[y * w + x]) floor.set('grass', vnoise(x / 6, y / 4, s9) < 0.34 ? 2 : 3, { n: N_UP, z: 0, em: 0, part: PART.GRASS }).px(x, y);
  // the body: every blade, clipped to grass cells so a cut or burnt cell leaves nothing standing in the floor
  const inPatch = (x, y) => inCell(x, y) && gm[y * w + x] === 1;
  const save = floor.clip; floor.clip = (x, y) => inPatch(x, y);
  for (const bl of blades) if (gm[bl.y * w + bl.x]) blade(floor, bl, bl.x, bl.y);
  // the rim: the patch seeds itself out onto the turf in short tufts, thicker by the patch and thinning a few px out, so it has no
  // edge cut by a rule (flat in the floor and outside the grass cells: nothing to hide in, nothing to mow)
  const turf = (x, y) => { const i = y * w + x, cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return x >= 0 && y >= 0 && x < w && y < room.h && !gm[i] && room.mat[cy * room.cw + cx] === MAT.TURF && !ctx.m.path[i] && !ctx.m.hearth[i] && !ctx.m.water[i] && !ctx.m.yard[i]; };
  floor.clip = turf; const sr = seedOf(ctx.seed, 'grass-rim');
  for (const bl of blades) {
    if (!gm[bl.y * w + bl.x] || hash(bl.x, bl.y, sr) > 0.55) continue;
    let best = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let r = 1; r <= 7; r++) { const x = bl.x + dx * r, y = bl.y + dy * r; if (x < 0 || y < 0 || x >= w || y >= room.h) break; if (!gm[y * w + x]) { if (!best || r < best.r) best = { r, dx, dy }; break; } }
    if (!best) continue;
    const out = 1 + Math.floor(hash(bl.y, bl.x, sr + 1) ** 1.6 * 9), x = bl.x + best.dx * (best.r + out), y = bl.y + best.dy * (best.r + out), n = out < 4 ? 3 : 2;
    for (let k = 0; k < n; k++) { const tb = { h: Math.max(2, 5 - Math.floor(out / 3) + Math.floor(hash(x, k, sr + 2) * 2)), lean: k - 1, tone: (k + out) % 3, head: false }, bx = x + k * 2 - 1, by = y + (k & 1);
      if (!turf(bx, by)) continue; blade(floor, tb, bx, by); for (let q = 0; q <= tb.h; q++) for (const e of [0, 1]) { const mx = bx + e + Math.round(tb.lean * (q / tb.h) ** 2 * 1.5); if (turf(mx, by - q)) ctx.dress.mark(mx, by - q); } }
  }
  floor.clip = save;
  // fringe rows: the bases of the blades rooted in one 4 px row and one 16 px band, as sprites sorted at the row's foot. Only the
  // lowest FRINGE_C px of each blade are in the sprite (the rest stays in the floor, behind), so a body in the patch loses 3-6 px.
  const bands = new Map();
  for (const bl of blades) { if (!gm[bl.y * w + bl.x]) continue; const ry = Math.floor(bl.y / FRINGE_R), bx = Math.floor(bl.x / FRINGE_W), k = ry * 1000 + bx; if (!bands.has(k)) bands.set(k, []); bands.get(k).push(bl); }
  for (const [k, list] of bands) {
    const ry = Math.floor(k / 1000), bx = k % 1000, x0 = bx * FRINGE_W - 4, gy = ry * FRINGE_R + FRINGE_R - 1, cy = Math.floor(gy / CELL);
    const b = new Buf(FRINGE_W + 10, 24, 0, 0); b.ox = FRINGE_W / 2 + 4; b.oy = 23;
    // the base of every blade, and whatever of a blade stands outside the patch's cells (the ragged top edge), so a cut cell
    // takes its tips with it
    b.clip = (x, y) => y >= b.oy - FRINGE_C || !inPatch(x + x0, y - b.oy + gy);
    for (const bl of list) blade(b, bl, bl.x - x0, b.oy - (gy - bl.y));
    b.clip = null;
    const cells = []; for (let q = 0; q < FRINGE_W / CELL; q++) { const cx = bx * (FRINGE_W / CELL) + q; if (room.mat[cy * room.cw + cx] === MAT.GRASS) cells.push(cy * room.cw + cx); }
    if (!cells.length) continue;
    ctx.sprites.push({ id: `fringe-${ry}-${bx}`, kind: 'fringe', buf: b, gx: x0 + b.ox, gy, cell: cells[0], cells, cast: false, blob: false });
  }
  ctx.grassBlades = blades;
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
