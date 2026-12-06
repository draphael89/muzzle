// Water: the brook (shallows, body, deep run), its banks (a little earth face on the north bank, wet mud on the south),
// flow glints as short authored dashes along the current, stepping stones, pebbles in drifts, reeds that sway.
import { Buf, PART, N_UP, N_SOUTH, N_BILL, nid, distTo, vnoise, seedOf, rng, hash, stampAt, leg, despeckle } from './kit.js';
import { curve } from '../../world/rooms/shapes.js';

const PEBBLES = [['.c.', 'cba', '.a.'], ['cb', 'ba'], ['.cc.', 'cbba', '.aa.'], ['c.', 'ba']];

export function paintWater(ctx) {
  const { w, h, m, floor, seed, room, dress } = ctx, s = seedOf(seed, 'brook'), r = rng(s), F = room.features.brook;
  const inW = distTo(w, h, (i) => !(m.water[i] || m.stones[i]));
  const land = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !m.water[y * w + x] && !m.stones[y * w + x] && !m.wall[y * w + x];
  // body: three broad tones by depth, edges wandering
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!m.water[i]) continue;
    const d = inW[i] + (vnoise(x / 9, y / 9, s) - 0.5) * 3;
    const st = d < 3 ? 5 : d < 7.5 ? 4 : 3;
    floor.set('creek', st, { n: N_UP, z: 0, em: 0, part: PART.WATER }).px(x, y);
  }
  // north bank: where land lies just above water, the land's edge shows a 2-3 px earth face, then a dark wet line
  for (let x = 0; x < w; x++) for (let y = 1; y < h; y++) {
    const i = y * w + x; if (!m.water[i] || !land(x, y - 1)) continue;
    const k = 2 + (vnoise(x / 7, 3, s + 1) > 0.55 ? 1 : 0);
    for (let q = 0; q < k && y + q < h && m.water[i + q * w]; q++) floor.set('loam', q === 0 ? 3 : 2, { n: N_SOUTH, z: k - q, em: 0, part: PART.SHORE }).px(x, y + q);
    if (y + k < h && m.water[i + k * w]) floor.set('creek', 2, { n: N_UP, z: 0, em: 0, part: PART.WATER }).px(x, y + k);
  }
  // south and side banks: wet mud one px on the land, a second px here and there
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!land(x, y) || floor.part[i] !== PART.FLOOR) continue;
    const wet = [[0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < w && Y < h && m.water[Y * w + X]; });
    if (wet) floor.set('loam', 3, { n: N_UP, z: 0, em: 0, part: PART.SHORE }).px(x, y);
    else if (y > 0 && m.water[i - 2 * w] && vnoise(x / 5, y / 5, s + 2) > 0.5) floor.set('loam', 4, { n: N_UP, z: 0, em: 0, part: PART.SHORE }).px(x, y);
  }
  // flow glints: short dashes along the current, in the body only, never touching a bank
  const line = curve(F.line, false, 8);
  for (let k = 2; k < line.length - 1; k++) {
    if (r() > 0.55) continue; const [ax, ay] = line[k], [bx, by] = line[k + 1], l = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2) || 1, tx = (bx - ax) / l, ty = (by - ay) / l;
    const off = r.range(-6, 6), cx = ax - ty * off, cy = ay + tx * off, len = r.int(3, 7);
    for (let q = 0; q < len; q++) { const x = Math.round(cx + tx * q), y = Math.round(cy + ty * q); if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = y * w + x; if (!m.water[i] || inW[i] < 3) continue; floor.set('creek', q === 1 ? 7 : 6, { n: N_UP, z: 0, em: 0, part: PART.WATER }).px(x, y); }
  }
  // stepping stones: a lit top, a short wet face, a dark ring where they meet the water
  for (const [cx, cy, rx, ry] of F.stones) {
    const o = { em: 0, part: PART.STONE };
    for (let y = Math.floor(cy - ry - 3); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const u = (x + 0.5 - cx) / (rx + 1), v = (y + 0.5 - cy) / (ry + 1); if (u * u + v * v <= 1 && m.water[y * w + x]) floor.set('creek', 2, { n: N_UP, z: 0, em: 0, part: PART.WATER }).px(x, y);
    }
    for (let y = Math.floor(cy - ry - 3); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx, vTop = (y + 0.5 - (cy - 2)) / ry, vFoot = (y + 0.5 - cy) / ry;
      const top = u * u + vTop * vTop <= 1, body = u * u + vFoot * vFoot <= 1 && y >= cy - 2;
      if (top) { const lit = u + vTop < -0.55, dark = u + vTop > 0.75; floor.set('stone', lit ? 6 : dark ? 4 : 5, { ...o, n: lit ? nid(-0.4, -0.4, 0.82) : N_UP, z: 3 }).px(x, y); }
      else if (body) floor.set('stone', y >= cy ? 2 : 3, { ...o, n: N_SOUTH, z: Math.max(0, Math.round(cy - y + 1)) }).px(x, y);
    }
    // a little moss on the north-west shoulder of each stone
    floor.set('clover', 3, { n: nid(-0.3, -0.3, 0.9), z: 3, em: 0, part: PART.MOSS }).px(Math.round(cx - rx * 0.4), Math.round(cy - ry - 1)).px(Math.round(cx - rx * 0.4) + 1, Math.round(cy - ry - 1));
  }
  // pebbles in drifts on the banks and in the shallows
  const pl = leg({ a: 'stone 2', b: 'stone 4', c: 'stone 5' }, { n: N_BILL, z: 1, em: 0, part: PART.STONE });
  for (let n = 0; n < 9; n++) {
    const k = r.int(4, line.length - 6), [px, py] = line[k], side = r() < 0.5 ? -1 : 1, [qx, qy] = line[k + 1], l = Math.sqrt((qx - px) ** 2 + (qy - py) ** 2) || 1, nx = -(qy - py) / l, ny = (qx - px) / l;
    const reach = r.range(10, 15), cnt = r.int(3, 6);
    for (let q = 0; q < cnt; q++) {
      const x = Math.round(px + nx * side * (reach + r.range(-3, 3)) + (qx - px) / l * r.range(-6, 6)), y = Math.round(py + ny * side * (reach + r.range(-3, 3)) + (qy - py) / l * r.range(-6, 6));
      if (x < 1 || y < 1 || x >= w - 4 || y >= h - 4 || m.wall[y * w + x] || m.stones[y * w + x]) continue;
      const mp = PEBBLES[r.int(0, PEBBLES.length - 1)]; stampAt(floor, mp, pl, x, y); dress.mark(x, y);
    }
  }
  // reeds along the banks, in clumps
  const clumps = [[30, 244, 1], [64, 266, 1], [12, 222, 0], [124, 310, -1], [72, 300, 0], [142, 344, 1], [104, 336, 0]];
  clumps.forEach(([x, y, dir], ci) => {
    // move onto the nearest land within a few px of water
    let bx = x, by = y, bd = 1e9; for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) { const X = x + dx, Y = y + dy; if (!land(X, Y) || m.wall[Y * w + X]) continue; const near = !land(X, Y + 2) || !land(X + 2, Y) || !land(X - 2, Y); if (near && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; bx = X; by = Y; } }
    const cl = reedClump(seedOf(s, 'reed', ci), dir);
    ctx.sprites.push({ id: `reeds-${ci}`, kind: 'reeds', anim: cl, gx: bx, gy: by, cast: false });
  });
}

/** a clump of 4-7 reeds and a cattail or two, 3 cels of sway (only the upper blades move, by whole pixels) */
export function reedClump(seed, dir = 0) {
  const r = rng(seed), n = r.int(4, 7), blades = [];
  for (let k = 0; k < n; k++) blades.push({ x: r.int(-6, 6), h: r.int(10, 20), lean: (dir || (r() < 0.5 ? -1 : 1)) * r.range(0.05, 0.3), green: r() < 0.55, head: k < 2 && r() < 0.6 });
  blades.sort((a, b) => a.h - b.h);
  const cels = [0, 1, 2].map((c) => {
    const b = new Buf(26, 26, 13, 24), sway = [0, 1, 0][c] + (c === 2 ? -1 : 0);
    for (const bl of blades) {
      const rp = bl.green ? 'clover' : 'grass';
      for (let k = 0; k <= bl.h; k++) {
        const t = k / bl.h, x = Math.round(13 + bl.x + bl.lean * k + (t > 0.55 ? sway * (t - 0.55) * 2.6 : 0)), y = 24 - k;
        const st = k < 3 ? (bl.green ? 2 : 3) : t > 0.8 ? (bl.green ? 4 : 6) : bl.green ? 3 : 5;
        b.set(rp, st, { n: N_BILL, z: k, em: 0, part: PART.FLORA }).px(x, y);
        if (k < bl.h * 0.4) b.set(rp, st - 1, { n: N_BILL, z: k, em: 0, part: PART.FLORA }).px(x + 1, y);
      }
      if (bl.head) { const hx = Math.round(13 + bl.x + bl.lean * bl.h + sway * 1.2), hy = 24 - bl.h; b.set('wood', 2, { n: N_BILL, z: bl.h, em: 0, part: PART.FLORA }).rect(hx, hy + 1, 2, 4); b.set('wood', 3, { n: N_BILL, z: bl.h, em: 0, part: PART.FLORA }).px(hx, hy + 1).px(hx, hy + 2); }
    }
    return despeckle(b);
  });
  return { cels, hold: [38, 26, 34] };
}
void hash;
