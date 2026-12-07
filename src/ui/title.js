// The wordmark: MUZZLE in wood-type slab letters, the kind a powder mill prints on a keg. It hangs over the Hollow on load and is shot
// to pieces the moment Bram moves or swings (docs/brief/01-concept.md: no menu, the game is live from the first frame).
// Cream face, a vermilion drop shade, a soot edge: Bram's own colours. Nothing fades: the letters break into blocks that fly and shrink.
//   const title = createTitle();   title.go(tick)  when the player first acts   title.draw(ui, tick, viewW)   title.done
import { rnd } from '../core/rng.js';

const H = 22, S = 6; // letter height, stem width
/** a letter as a set of rows, built from slabs and stepped diagonals on a 1 px grid (no rotation, no scaling) */
function glyph(w, build) {
  const m = new Uint8Array(w * H), bar = (x, y, bw, bh) => { for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) if (i >= 0 && j >= 0 && i < w && j < H) m[j * w + i] = 1; },
    cut = (x, y, bw = 1, bh = 1) => { for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) if (i >= 0 && j >= 0 && i < w && j < H) m[j * w + i] = 0; },
    diag = (x0, y0, x1, y1, bw) => { for (let y = y0; y <= y1; y++) bar(Math.round(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)), y, bw, 1); };
  build(bar, cut, diag); return { w, m };
}
const GLYPHS = {
  M: glyph(24, (bar, cut, diag) => { bar(1, 0, S, H); bar(17, 0, S, H); diag(5, 0, 9, 13, 6); diag(13, 0, 9, 13, 6); bar(0, 0, 8, 3); bar(16, 0, 8, 3); bar(0, 19, 8, 3); bar(16, 19, 8, 3); cut(10, 0, 4, 3); cut(11, 3, 2, 2); }),
  U: glyph(20, (bar, cut) => { bar(1, 0, S, 19); bar(13, 0, S, 19); bar(2, 16, 16, 6); bar(0, 0, 8, 3); bar(12, 0, 8, 3); cut(2, 20, 1, 2); cut(3, 21); cut(17, 20, 1, 2); cut(16, 21); cut(7, 15, 6, 1); cut(8, 16, 4, 1); }),
  Z: glyph(19, (bar, cut, diag) => { bar(0, 0, 19, 5); bar(0, 17, 19, 5); diag(12, 5, 0, 16, 7); bar(0, 5, 3, 3); bar(16, 14, 3, 3); cut(0, 7, 1, 1); cut(18, 14, 1, 1); }),
  L: glyph(17, (bar, cut) => { bar(1, 0, S, H); bar(0, 0, 8, 3); bar(0, 17, 17, 5); bar(14, 13, 3, 4); cut(14, 13, 1, 1); }),
  E: glyph(18, (bar, cut) => { bar(1, 0, S, H); bar(0, 0, 18, 5); bar(0, 17, 18, 5); bar(1, 9, 13, 4); bar(15, 5, 3, 3); bar(15, 14, 3, 3); bar(12, 7, 2, 8); cut(15, 7, 1, 1); cut(15, 14, 1, 1); cut(12, 7, 1, 1); cut(12, 14, 1, 1); }),
};
const WORD = 'MUZZLE', GAP = 3, DROP = 2;
const LET = []; { let x = 0; for (const c of WORD) { const g = GLYPHS[c]; LET.push({ g, x }); x += g.w + GAP; } }
export const TITLE_W = LET[LET.length - 1].x + LET[LET.length - 1].g.w + DROP + 1, TITLE_H = H + DROP + 2;
const BASE = [0, 1, 0, -1, 0, 1]; // each letter sits a pixel off the line, as hand-set wood type does

// the layers, baked once into a small pixel table: 0 nothing, 1 soot edge, 2 shade (dark), 3 shade, 4 face low, 5 face, 6 face top light
const W = TITLE_W + 2, HH = TITLE_H + 2, PIX = new Uint8Array(W * HH);
{
  const face = new Uint8Array(W * HH), at = (x, y) => (x < 0 || y < 0 || x >= W || y >= HH ? 0 : face[y * W + x]);
  LET.forEach((L, k) => { for (let y = 0; y < H; y++) for (let x = 0; x < L.g.w; x++) if (L.g.m[y * L.g.w + x]) face[(y + 2 + BASE[k]) * W + x + L.x + 1] = k + 1; });
  for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) {
    const f = at(x, y), i = y * W + x;
    if (f) { const top = !at(x, y - 1), low = !at(x, y + 1) || !at(x, y + 2) || !at(x + 1, y); PIX[i] = top ? 6 : low ? 4 : 5; continue; }
    if (at(x - 1, y - 1) || at(x - 2, y - 2) || at(x - 1, y - 2) || at(x - 2, y - 1)) { PIX[i] = at(x - 2, y - 2) && !at(x - 1, y - 1) ? 2 : 3; continue; }
  }
  for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) { // the soot edge: any empty pixel touching ink
    if (PIX[y * W + x]) continue; let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < W && yy < HH && PIX[yy * W + xx] > 1) n++; } if (n) PIX[y * W + x] = 1;
  }
}
const TONE = [null, ['soot', 0], ['scarf', 2], ['scarf', 4], ['paper', 5], ['blaze', 6], ['blaze', 7]];
const BLOCK = 4, LIFE = 34;

export function createTitle() {
  const T = { t0: -1, done: false, w: TITLE_W, h: TITLE_H };
  /** the player has acted: the letters go */
  T.go = (tick) => { if (T.t0 < 0) T.t0 = tick; };
  T.reset = () => { T.t0 = -1; T.done = false; };
  /** draw into the ui overlay, centred in a view vw wide, top at y */
  T.draw = (ui, tick, vw, y = 30) => {
    if (T.done) return;
    const x0 = ((vw - W) >> 1), bob = T.t0 < 0 ? [0, 0, 1, 1, 1, 0, 0, -1][(tick >> 5) & 7] : 0, a = T.t0 < 0 ? -1 : tick - T.t0;
    if (a > LIFE + 14) { T.done = true; return; }
    for (let by = 0; by < HH; by += BLOCK) for (let bx = 0; bx < W; bx += BLOCK) {
      // each 4 px block leaves on its own tick, flung up and out from the middle of the word, falls, and shrinks to nothing
      let dx = 0, dy = bob, sh = 0;
      if (a >= 0) {
        const h1 = rnd(bx, by, 11), h2 = rnd(bx, by, 23), wait = Math.floor(h1 * 9 + Math.abs(bx - W / 2) * 0.05), t = a - wait; if (t > 0) {
          const out = (bx + 2 - W / 2) / (W / 2), vx = out * 1.6 + (h2 - 0.5) * 1.2, vy = -1.4 - h1 * 1.6; dx = Math.round(vx * t); dy = Math.round(vy * t + 0.11 * t * t);
          sh = t > LIFE * (0.45 + h2 * 0.4) ? 4 : t > LIFE * (0.25 + h2 * 0.3) ? 2 : t > 6 ? 1 : 0; if (sh >= 4) continue;
        }
      }
      for (let j = sh >> 1; j < BLOCK - ((sh + 1) >> 1); j++) for (let i = sh >> 1; i < BLOCK - ((sh + 1) >> 1); i++) {
        const xx = bx + i, yy = by + j; if (xx >= W || yy >= HH) continue; const v = PIX[yy * W + xx]; if (!v || (sh && v === 1)) continue;
        const c = TONE[v]; ui.set(c[0], c[1]).px(x0 + xx + dx, y + yy + dy);
      }
    }
  };
  return T;
}
