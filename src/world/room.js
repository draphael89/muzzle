// The room a fight happens in, as plain data. DOM-free and deterministic: the sim, the painter and the tools all read this one shape.
//   w, h      room size in ground px, multiples of TILE
//   solid     Uint8Array (w/TILE x h/TILE): what blocks bodies and shots, per tile (see SOLID)
//   mat       Uint8Array (w/CELL x h/CELL): what the floor is made of, per 4 px cell (see MAT). The sim copies it and owns the live state.
//   spawn     { x, y } where Bram enters
//   exits     [{ x, y, w, h, to }] ground rects
//   props     [{ type, x, y, ... }] things the painter dresses and the sim may give a body (dummy, pitcher, barrel, crate)
//   lights    optional authored lights; the painter adds its own
export const TILE = 16, CELL = 4;

/** per-tile blocking. LOW stops bodies but not shots or sight. WATER stops nothing (it slows, and puts out fire). */
export const SOLID = Object.freeze({ OPEN: 0, WALL: 1, LOW: 2, WATER: 3 });
/** per-cell floor material. Only GRASS (tall dry grass) burns. */
export const MAT = Object.freeze({ TURF: 0, GRASS: 1, DIRT: 2, STONE: 3, WATER: 4, VOID: 5 });

export function makeRoom(id, tw, th) {
  const w = tw * TILE, h = th * TILE;
  return { id, w, h, tw, th, cw: w / CELL, ch: h / CELL, solid: new Uint8Array(tw * th), mat: new Uint8Array((w / CELL) * (h / CELL)), spawn: { x: w >> 1, y: h >> 1 }, exits: [], props: [], lights: [] };
}
export const tileAt = (room, x, y) => { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); return tx < 0 || ty < 0 || tx >= room.tw || ty >= room.th ? SOLID.WALL : room.solid[ty * room.tw + tx]; };
export const matAt = (room, x, y) => { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return cx < 0 || cy < 0 || cx >= room.cw || cy >= room.ch ? MAT.VOID : room.mat[cy * room.cw + cx]; };
export function fillTiles(room, tx, ty, tw, th, v) { for (let y = ty; y < ty + th; y++) for (let x = tx; x < tx + tw; x++) if (x >= 0 && y >= 0 && x < room.tw && y < room.th) room.solid[y * room.tw + x] = v; }
/** fill cells inside a ground-px rect */
export function fillMat(room, x, y, w, h, v) {
  const x0 = Math.max(0, Math.floor(x / CELL)), y0 = Math.max(0, Math.floor(y / CELL)), x1 = Math.min(room.cw, Math.ceil((x + w) / CELL)), y1 = Math.min(room.ch, Math.ceil((y + h) / CELL));
  for (let cy = y0; cy < y1; cy++) for (let cx = x0; cx < x1; cx++) room.mat[cy * room.cw + cx] = v;
}

/**
 * The grey-box yard every proof and test runs in until real rooms exist: 34 x 20 tiles, a hedge wall all round, two patches of tall
 * dry grass, a strip of water down the west side, two low stumps. Same bytes every call.
 */
export function greybox() {
  const r = makeRoom('greybox', 34, 20);
  fillTiles(r, 0, 0, 34, 1, SOLID.WALL); fillTiles(r, 0, 19, 34, 1, SOLID.WALL); fillTiles(r, 0, 0, 1, 20, SOLID.WALL); fillTiles(r, 33, 0, 1, 20, SOLID.WALL);
  fillTiles(r, 3, 2, 2, 16, SOLID.WATER); fillMat(r, 48, 32, 32, 256, MAT.WATER);
  fillTiles(r, 14, 6, 1, 1, SOLID.LOW); fillTiles(r, 22, 13, 1, 1, SOLID.LOW);
  fillMat(r, 176, 48, 112, 64, MAT.GRASS); fillMat(r, 320, 176, 144, 80, MAT.GRASS);
  fillMat(r, 96, 144, 160, 24, MAT.DIRT);
  r.spawn = { x: 150, y: 200 };
  r.props.push({ type: 'dummy', x: 300, y: 150 }, { type: 'pitcher', x: 420, y: 96 });
  return r;
}
