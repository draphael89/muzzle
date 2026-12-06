// The living floor's cell states, as the renderer reads them. DOM-free: the sim imports these constants.
// The sim owns `grid = { cw, ch, mat: Uint8Array, state: Uint8Array, dirty: {x0,y0,x1,y1} | null }`, one byte per 4 px cell
// (mat values are MAT in src/world/room.js). `dirty` is an INCLUSIVE cell rect, empty when x1 < x0 (the sim's contract,
// docs/agents/sim.md). The renderer uploads it on the next frame and then empties it IN PLACE (x0 = cw, y0 = ch, x1 = y1 = -1, the
// same as the sim's grid.clean()), so nobody allocates a rect: producers only grow it (markDirty / setCell / the sim's touch).
// A new grid object is always uploaded whole.
export const CELL = 4;
export const STATE = Object.freeze({ NONE: 0, CUT: 1, ASH: 2, BLOOM: 3, OIL: 4, BURN: 16 });
/** state 16..255 = burning, with (state - 16) * 2 ticks left: burnState(ticks) builds it, burnLeft(state) reads it back */
export const burnState = (ticksLeft) => Math.min(255, 16 + Math.max(0, Math.ceil(ticksLeft / 2)));
export const burnLeft = (s) => (s >= 16 ? (s - 16) * 2 : 0);
export const isBurning = (s) => s >= 16;
/** a fringe sprite keyed to a cell in one of these states is not drawn */
export const gone = (s) => s === STATE.CUT || s === STATE.ASH || s >= 16;

export function makeGrid(cw, ch, mat) { return { cw, ch, mat: mat ? mat.slice() : new Uint8Array(cw * ch), state: new Uint8Array(cw * ch), dirty: { x0: 0, y0: 0, x1: cw - 1, y1: ch - 1 } }; }
/** grow the (inclusive) dirty rect to include cell (cx, cy) */
export function markDirty(g, cx, cy) {
  const d = g.dirty; if (!d) { g.dirty = { x0: cx, y0: cy, x1: cx, y1: cy }; return; } // only the first time: afterwards the renderer empties it in place
  if (cx < d.x0) d.x0 = cx; if (cy < d.y0) d.y0 = cy; if (cx > d.x1) d.x1 = cx; if (cy > d.y1) d.y1 = cy;
}
export function setCell(g, cx, cy, s) { if (cx < 0 || cy < 0 || cx >= g.cw || cy >= g.ch) return; const i = cy * g.cw + cx; if (g.state[i] === s) return; g.state[i] = s; markDirty(g, cx, cy); }
