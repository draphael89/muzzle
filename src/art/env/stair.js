// Staircases on tone boundaries: the mark of a thresholded smooth field or a ruled diagonal. A boundary is followed column by column
// (and, transposed, row by row); its runs of equal height are measured; a staircase is a chain of complete runs of the same length, each
// ending in a one-pixel jog the same way. A hand draws long runs with a few notches of different lengths. DOM-free, deterministic.

/**
 * key(i) -> a tone id (> 0) for a pixel that counts, 0 for one that does not. -> [{ px, steps, run, jog, x, y, v, cells: [[x, y, len]] }]
 * (x, y in room px of the stair's first run; v = found in the transposed scan; cells = each run's start column/row and length, scan coords)
 */
export function findStairs(key, w, h, minSteps = 3) {
  const out = [];
  const scan = (W, H, kAt, v) => {
    const keys = new Set(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = kAt(x, y); if (k) keys.add(k); }
    for (const K of keys) for (const down of [true, false]) {
      const E = new Uint8Array(W * H);
      for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) { const a = kAt(x, y), b = kAt(x, y + 1); if (!a || !b) continue; if (down ? a === K && b !== K : a !== K && b === K) E[y * W + x] = 1; }
      const used = new Uint8Array(W * H);
      for (let x0 = 0; x0 < W; x0++) for (let y0 = 0; y0 < H; y0++) {
        if (!E[y0 * W + x0] || used[y0 * W + x0]) continue; if (x0 && (E[y0 * W + x0 - 1] || (y0 && E[(y0 - 1) * W + x0 - 1]) || (y0 < H - 1 && E[(y0 + 1) * W + x0 - 1]))) continue;
        const ys = []; let x = x0, y = y0;
        while (x < W && E[y * W + x] && !used[y * W + x]) { used[y * W + x] = 1; ys.push(y); x++; if (x >= W) break; if (E[y * W + x]) continue; if (y > 0 && E[(y - 1) * W + x]) { y--; continue; } if (y < H - 1 && E[(y + 1) * W + x]) { y++; continue; } break; }
        if (ys.length < 6) continue;
        const runs = []; let st = 0; for (let i = 1; i <= ys.length; i++) if (i === ys.length || ys[i] !== ys[i - 1]) { runs.push({ len: i - st, jog: i < ys.length ? ys[i] - ys[i - 1] : 0, x: x0 + st, y: ys[st] }); st = i; }
        for (let i = 1; i < runs.length - 1; ) {
          let j = i; while (j + 1 < runs.length - 1 && runs[j + 1].len === runs[i].len && runs[j].jog === runs[i - 1].jog && runs[j + 1].jog === runs[i - 1].jog) j++;
          const steps = j - i + 1;
          if (steps >= minSteps && runs[i - 1].jog === runs[i].jog) out.push({ px: steps * runs[i].len, steps, run: runs[i].len, jog: runs[i].jog, x: v ? runs[i].y : runs[i].x, y: v ? runs[i].x : runs[i].y, v, cells: runs.slice(i, j + 1).map((r) => [r.x, r.y, r.len]) });
          i = j + 1;
        }
      }
    }
  };
  scan(w, h, (x, y) => key(y * w + x), false);
  scan(h, w, (x, y) => key(x * w + y), true);
  return out;
}

/** the longest staircase -> { px, steps, run, at } */
export function longestStair(key, w, h) {
  let best = { px: 0, steps: 0, run: 0, at: null };
  for (const s of findStairs(key, w, h)) if (s.px > best.px) best = { px: s.px, steps: s.steps, run: s.run, at: [s.x, s.y, s.v ? 'v' : 'h'] };
  return best;
}

/**
 * Break every staircase longer than maxPx the way a hand would: lengthen one run in the middle of it by a pixel (the boundary moves one
 * pixel), so the steps are no longer equal. copy(dst, src) moves a pixel's look from src to dst (room indices). Repeats until clean or
 * `passes` run out. -> the longest staircase left (px)
 */
export function breakStairs(key, copy, w, h, maxPx, passes = 6) {
  for (let p = 0; p < passes; p++) {
    const list = findStairs(key, w, h).filter((s) => s.px > maxPx); if (!list.length) return 0;
    for (const s of list) {
      // break every few steps, not once: a long stair would otherwise split into two that are still too long
      const every = Math.max(2, Math.floor(maxPx / s.run) - 1);
      for (let k = 1; k < s.cells.length; k += every) {
        const [x, y, len] = s.cells[k], c = x + len, at = (X, Y) => (s.v ? X * w + Y : Y * w + X), W = s.v ? h : w, H = s.v ? w : h;
        if (c >= W) continue;
        if (s.jog > 0) { if (y + 2 < H) copy(at(c, y + 1), at(c, y + 2)); }
        else if (y - 1 >= 0) copy(at(c, y), at(c, y - 1));
      }
    }
  }
  return findStairs(key, w, h).filter((s) => s.px > maxPx).reduce((m, s) => Math.max(m, s.px), 0);
}
