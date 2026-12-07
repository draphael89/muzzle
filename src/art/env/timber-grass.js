// The Timberline's tall dry grass: each patch a few overlapping clumps of different heights (domes of blades, a ragged top, a shadowed
// foot), every blade leaning east with the wind, a few seed heads, and gaps where a boot or a dragged log went through, the grass there
// lying flat. Blades share their clump's tones by height and by side, so a clump reads as one mass with blades at its edge, never as
// hatching. Same contract as flora.paintGrass: blades in GRASS cells, fringe sprites of the blade bases, ctx.grassBlades for the alts.
import { Buf, PART, N_UP, nid, rng, seedOf, hash, vnoise } from './kit.js';
import { MAT, CELL } from '../../world/room.js';
import { outlines } from '../../world/rooms/timberline.js';
import { curve, inPoly } from '../../world/rooms/shapes.js';

const FRINGE_W = 16, FRINGE_R = 4, FRINGE_C = 6;

/** clumps per patch and the lanes a boot cut through each -> { clumps: [{ x, y, rx, ry, h }], cuts: [[x, y]...][] } */
function layout(ctx) {
  const { room, seed } = ctx, o = outlines(room.features), s = seedOf(seed, 'tl-clumps'), clumps = [], cuts = [];
  o.grass.forEach((poly, pi) => {
    const r = rng(s + pi * 17), xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const n = 4 + r.int(0, 2), mine = [];
    for (let k = 0, tries = 0; k < n && tries < 80; tries++) {
      const x = r.range(x0 + 6, x1 - 6), y = r.range(y0 + 5, y1 - 4); if (!inPoly(poly, x, y)) continue;
      const big = k === 0 || r() < 0.3, c = { x, y, rx: big ? r.range(15, 21) : r.range(9, 14), ry: big ? r.range(9, 12) : r.range(6, 8), h: big ? r.range(11, 15) : r.range(6, 10) };
      // each clump its own: green or straw-dry; a tussock thick with spikes or a soft dome; a darker, wetter foot or none
      const kind = r(); c.ramp = kind < 0.55 ? 'grass' : 'fawn'; c.dk = c.ramp === 'grass' && r() < 0.4 ? -1 : 0; c.spikeP = 0.04 + r() * 0.26; c.ragA = 0.08 + r() * 0.34; c.lean = r() < 0.3 ? 2 : 1;
      if (mine.some((q) => Math.abs(q.x - x) < 9 && Math.abs(q.y - y) < 6)) continue; mine.push(c); k++;
    }
    clumps.push(...mine);
    // one trodden lane through the patch: a boot's line from one side to the other
    const a = r() * 3.1416, cx = (x0 + x1) / 2 + r.range(-6, 6), cy = (y0 + y1) / 2 + r.range(-4, 4), L = (x1 - x0) * 0.7;
    cuts.push([[cx - Math.cos(a) * L, cy - Math.sin(a) * L * 0.6], [cx + Math.cos(a) * L * 0.2, cy + Math.sin(a) * L * 0.2], [cx + Math.cos(a + 0.4) * L, cy + Math.sin(a + 0.4) * L * 0.6]]);
  });
  for (const d of room.features.drags) cuts.push(d); // a log dragged through flattens a lane too
  return { clumps, cuts: cuts.map((c) => curve(c, false, 12)) };
}

/** blades rooted in GRASS cells, one per px of each other row under a clump -> [{ x, y, h, lean, side, lie, head, dark, lit, cell }] */
export function timberBlades(ctx) {
  const { room, seed, m, w } = ctx, s = seedOf(seed, 'tl-grass'), { clumps, cuts } = layout(ctx), out = [];
  const isG = (x, y) => { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return cx >= 0 && cy >= 0 && cx < room.cw && cy < room.ch && room.mat[cy * room.cw + cx] === MAT.GRASS && m.grass[y * w + x]; };
  const cutD = (x, y) => { let d = 99; for (const c of cuts) for (const [px, py] of c) { const q = (px - x) ** 2 + (py - y) ** 2; if (q < d) d = q; } return Math.sqrt(d); };
  for (let y = 0; y < room.h; y += 2) for (let x = 0; x < room.w; x++) {
    if (!isG(x, y)) continue;
    let best = null, c = 0; for (const k of clumps) { const u = (x - k.x) / k.rx, v = (y - k.y) / k.ry, q = 1 - (u * u + v * v); if (q > 0 && q * k.h > c * (best ? best.h : 0)) { c = q; best = k; } }
    const lie = cutD(x, y) < 2.6 + vnoise(x / 4, y / 4, s + 3) * 1.4;
    if (!best) { if (lie && hash(x, y, s) < 0.3) out.push({ x, y, h: 2 + Math.floor(hash(x, y, s + 1) * 3), k: -1, lean: 1, side: 0, lie, head: false, dark: false, lit: false, cell: Math.floor(y / CELL) * room.cw + Math.floor(x / CELL) }); continue; }
    const dome = Math.sqrt(c), rag = 1 - best.ragA + best.ragA * vnoise(x / 2.5, best.y, s + 4), spike = hash(x, y, s + 5) < best.spikeP ? 2 + Math.floor(hash(x, y, s + 6) * 4) : 0;
    const h = Math.max(2, Math.round(best.h * (0.3 + 0.7 * dome) * rag) + spike);
    out.push({ x, y, h, k: clumps.indexOf(best), ramp: best.ramp, dk: best.dk, lean: best.lean + (hash(x, y, s + 7) < 0.3 ? 1 : 0) - (best.lean === 2 && hash(x, y, s + 11) < 0.3 ? 1 : 0), side: x < best.x - best.rx * 0.25 ? 1 : x > best.x + best.rx * 0.35 ? -1 : 0, lie, head: spike > 0 && hash(x, y, s + 8) < 0.5, dark: hash(x >> 1, y >> 2, s + 9) < 0.16, lit: hash(x >> 1, y >> 2, s + 10) < 0.13, cell: Math.floor(y / CELL) * room.cw + Math.floor(x / CELL) });
  }
  const top = new Map(), bot = new Map(), kk = (bl) => bl.k * 4096 + bl.x;
  for (const bl of out) { if (bl.k < 0 || bl.lie) continue; const key = kk(bl); top.set(key, Math.min(top.has(key) ? top.get(key) : 1e9, bl.y - bl.h)); bot.set(key, Math.max(bot.get(key) || 0, bl.y)); }
  for (const bl of out) { const key = kk(bl); bl.top = top.has(key) ? top.get(key) : bl.y - bl.h; bl.bot = bot.has(key) ? bot.get(key) : bl.y; }
  out.sort((a, b) => a.y - b.y || a.x - b.x);
  return out;
}

/** one blade into b with its root at (x, y) of b's space */
function blade(b, bl, x, y) {
  const o = { em: 0, part: PART.GRASS };
  if (bl.lie) { // flattened: a short stroke on the ground, combed east
    /* one stalk in four, each its own length and one row up or down from its neighbours: laid every other row at one length, the lane
       read as ruled hatching */
    if (hash(bl.x, bl.y, 77) < 0.74) return; const l = 2 + Math.floor(hash(bl.x, bl.y, 78) * 4), dy = hash(bl.x >> 2, bl.y, 79) < 0.5 ? 0 : 1; for (let k = 0; k < l; k++) b.set('grass', k === l - 1 ? 6 : 4, { ...o, n: N_UP, z: 0 }).px(x + k, y + dy);
    return;
  }
  for (let k = 0; k <= bl.h; k++) {
    const t = k / bl.h, px = x + Math.round(bl.lean * t * t * 1.6), py = y - k;
    // the clump is one mass: a pixel's tone is where it sits in the clump's silhouette in this column (foot, body, lit crown), not where it
    // sits on its own blade, so rows of blades never stripe
    const f = bl.bot > bl.top ? (bl.bot - (bl.y - k)) / (bl.bot - bl.top) : t;
    /* three tones a clear step apart (shade, body, lit crown), the shade deeper up the east flank and the light further down the west:
       five tones one step apart ran together into a soft olive blob, and a reader took the clumps for a blurred layer */
    const lo = bl.side < 0 ? 0.46 : 0.28, hi = bl.side > 0 ? 0.52 : bl.side < 0 ? 0.86 : 0.72;
    let st = f < lo ? 2 : f < hi ? 4 : 6;
    if (bl.dark && t > 0.3 && t < 0.85 && f > lo) st = 3; // a blade standing out of the mass in shadow: one step under the body (two read as specks of dirt)
    if (bl.lit && t > 0.45 && f > 0.4) st = 6;
    const rp = bl.ramp || 'grass', off = bl.dk || 0;
    b.set(f < 0.1 ? 'grass' : rp, Math.max(2, Math.min(7, st + (f < 0.1 ? 0 : off))), { ...o, n: f < 0.15 ? N_UP : nid(-0.15, 0.35, 0.92), z: k }).px(px, py);
  }
  if (bl.head) { const hx = x + Math.round(bl.lean * 1.6), hy = y - bl.h; b.set(bl.ramp === 'fawn' ? 'fawn' : 'grass', 6, { ...o, n: N_UP, z: bl.h + 1 }).px(hx + 1, hy - 1).px(hx + 1, hy); }
}

export function paintTimberGrass(ctx) {
  const { room, floor, w, m } = ctx, blades = timberBlades(ctx), gm = m.grass;
  const inCell = (x, y) => { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return cx >= 0 && cy >= 0 && cx < room.cw && cy < room.ch && room.mat[cy * room.cw + cx] === MAT.GRASS; };
  const inPatch = (x, y) => inCell(x, y) && gm[y * w + x] === 1;
  // the ground under the patch: dead thatch, flat, a shade darker where the clumps stand over it
  const tall = new Uint8Array(room.w * room.h); for (const bl of blades) if (!bl.lie && bl.h > 4) tall[bl.y * w + bl.x] = 1;
  for (let y = 0; y < room.h; y++) for (let x = 0; x < w; x++) if (inPatch(x, y)) { let near = 0; for (let d = 0; d <= 2 && !near; d++) if (y - d >= 0 && tall[(y - d) * w + x]) near = 1; floor.set(near ? 'grass' : 'sedge', near ? 2 : ctx.turf ? ctx.turf[y * w + x] : 5, { n: N_UP, z: 0, em: 0, part: PART.GRASS }).px(x, y); }
  const save = floor.clip; floor.clip = (x, y) => inPatch(x, y);
  for (const bl of blades) blade(floor, bl, bl.x, bl.y);
  floor.clip = save;
  // fringe rows: the lowest FRINGE_C px of each standing blade rooted in one 4 px row and one 16 px band, sorted at the row's foot, plus
  // any blade pixels standing outside the patch (the ragged top), so a cut cell takes its tips with it
  const bands = new Map();
  for (const bl of blades) { if (bl.lie) continue; const ry = Math.floor(bl.y / FRINGE_R), bx = Math.floor(bl.x / FRINGE_W), k = ry * 1000 + bx; if (!bands.has(k)) bands.set(k, []); bands.get(k).push(bl); }
  for (const [k, list] of bands) {
    const ry = Math.floor(k / 1000), bx = k % 1000, x0 = bx * FRINGE_W - 4, gy = ry * FRINGE_R + FRINGE_R - 1, cy = Math.floor(gy / CELL);
    const b = new Buf(FRINGE_W + 10, 24, 0, 0); b.ox = FRINGE_W / 2 + 4; b.oy = 23;
    b.clip = (x, y) => y >= b.oy - FRINGE_C || !inPatch(x + x0, y - b.oy + gy);
    for (const bl of list) blade(b, bl, bl.x - x0, b.oy - (gy - bl.y));
    b.clip = null;
    const cells = []; for (let q = 0; q < FRINGE_W / CELL; q++) { const cx = bx * (FRINGE_W / CELL) + q; if (room.mat[cy * room.cw + cx] === MAT.GRASS) cells.push(cy * room.cw + cx); }
    if (!cells.length) continue;
    ctx.sprites.push({ id: `fringe-${ry}-${bx}`, kind: 'fringe', buf: b, gx: x0 + b.ox, gy, cell: cells[0], cells, cast: false, blob: false });
  }
  ctx.grassBlades = blades.filter((bl) => !bl.lie && hash(bl.x, bl.y, 991) < 0.22); // the alts' stubble: where a few of them stood
}
