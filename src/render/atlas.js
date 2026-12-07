// Sprite atlas: two RGBA8 array textures (G-buffer halves), skyline-packed, grown page by page, evicted by least recently used page.
// A handle outlives eviction: drawing it again uploads it again from its Buf. Nothing here knows about sprites or frames beyond a counter.
import { textureArray } from './gl.js';
import { packRect, tight } from './pack.js';

const PAGE = 1024, START = 2, HARD = 8;

export function createAtlas(gl) {
  const byBuf = new WeakMap(), box = { x: 0, y: 0, w: 0, h: 0 };
  let a0, a1, pages, s0 = new Uint8Array(256 * 256 * 4), s1 = new Uint8Array(256 * 256 * 4), frame = 0, nextId = 1, cur = 0;
  const stats = { pages: 0, handles: 0, uploads: 0, uploadedPx: 0, evictions: 0, dropped: 0 };
  const newPage = () => ({ sky: [{ x: 0, y: 0, w: PAGE }], used: -1, items: [] });

  function init() { a0 = textureArray(gl, PAGE, PAGE, START); a1 = textureArray(gl, PAGE, PAGE, START); pages = Array.from({ length: START }, newPage); cur = 0; stats.pages = START; }
  function grow(n) {
    const b0 = textureArray(gl, PAGE, PAGE, n), b1 = textureArray(gl, PAGE, PAGE, n); b0.copyFrom(a0); b1.copyFrom(a1); a0.free(); a1.free(); a0 = b0; a1 = b1;
    while (pages.length < n) pages.push(newPage()); stats.pages = n; api.tex0 = a0; api.tex1 = a1;
  }
  function clearPage(p) { for (const h of p.items) h.page = -1; stats.handles -= p.items.length; p.items.length = 0; p.sky.length = 1; p.sky[0] = { x: 0, y: 0, w: PAGE }; p.used = -1; stats.evictions++; }

  const at = { x: 0, y: 0 };
  /** skyline bottom-left packer (~95% density): finds the lowest valley wide enough for W x H, preferring narrower valleys on ties */
  function fitPage(p, w, h) {
    const sky = p.sky, W = Math.min(PAGE, w + 1), H = Math.min(PAGE, h + 1);
    let bestI = -1, bestY = PAGE + 1, bestW = PAGE + 1;
    for (let i = 0; i < sky.length; i++) {
      const sx = sky[i].x; if (sx + W > PAGE) break;
      let y = sky[i].y, left = W, j = i;
      while (left > 0 && j < sky.length) { if (sky[j].y > y) y = sky[j].y; if (y + H > PAGE) break; left -= sky[j].w; j++; }
      if (left > 0 || y + H > PAGE) continue;
      if (y + H < bestY || (y + H === bestY && sky[i].w < bestW)) { bestI = i; bestY = y + H; bestW = sky[i].w; }
    }
    if (bestI < 0) return false;
    const x = sky[bestI].x, y = bestY - H;
    at.x = x; at.y = y;
    sky.splice(bestI, 0, { x, y: bestY, w: W });
    for (let i = bestI + 1; i < sky.length; i++) {
      const prev = sky[i - 1], n = sky[i];
      if (n.x < prev.x + prev.w) {
        const shrink = prev.x + prev.w - n.x; n.x += shrink; n.w -= shrink;
        if (n.w <= 0) { sky.splice(i, 1); i--; } else break;
      } else break;
    }
    for (let i = 0; i < sky.length - 1; i++) if (sky[i].y === sky[i + 1].y) { sky[i].w += sky[i + 1].w; sky.splice(i + 1, 1); i--; }
    return true;
  }

  /** try pages matching pred, preferring write-head -> live pages -> empty pages */
  function fitAny(w, h, pred) {
    if (pred(pages[cur], cur) && fitPage(pages[cur], w, h)) return cur;
    let empty = -1;
    for (let k = 0; k < pages.length; k++) {
      if (k === cur) continue;
      const p = pages[k]; if (!pred(p, k)) continue;
      if (p.items.length === 0) { if (empty < 0) empty = k; continue; }
      if (fitPage(p, w, h)) return k;
    }
    if (empty >= 0 && fitPage(pages[empty], w, h)) { cur = empty; return empty; }
    return -1;
  }

  /** cluster new uploads on write-head, active-this-frame, or empty pages — never scatter across older rooms' pages */
  const open = (p, k) => k === cur || p.items.length === 0 || p.used === frame;
  const live = (p) => p.used >= frame - 16;

  function place(h) {
    const w = h.w, hh = h.h;
    // 1. Pack onto write-head, active-this-frame, or empty pages (high density + strict temporal locality)
    let k = fitAny(w, hh, open); if (k >= 0) return k;
    let free = 0, v = -1;
    for (let i = 0; i < pages.length; i++) if (pages[i].used < frame) { free++; if (v < 0 || pages[i].used < pages[v].used) v = i; }
    // 2. Before growing or evicting, reuse leftover valleys on recently-active pages of the same room/fight (keeping >=2 untouched pages)
    if (pages.length < HARD || free >= 3) { k = fitAny(w, hh, live); if (k >= 0) return k; }
    // 3. Grow cleanly up to HARD pages before evicting warm sprites
    if (pages.length < HARD) { grow(pages.length + 1); const np = pages.length - 1; cur = np; fitPage(pages[np], w, hh); return np; }
    // 4. Evict the stalest page untouched this frame so new room/actor sets pack contiguously onto a fresh write-head
    if (v >= 0) { clearPage(pages[v]); cur = v; fitPage(pages[v], w, hh); return v; }
    // 5. Fallback when all HARD pages are locked on this very frame: try any remaining valley anywhere
    return fitAny(w, hh, () => true);
  }

  const api = {
    tex0: null, tex1: null, stats,
    init() { init(); api.tex0 = a0; api.tex1 = a1; },
    begin(n) { frame = n; stats.uploads = 0; stats.uploadedPx = 0; },
    /** the handle of a Buf: {w,h,ox,oy} of the trimmed rect, {x,y,page} once resident */
    handle(buf) {
      let h = byBuf.get(buf); if (h) return h;
      tight(buf, box); if (box.w > PAGE || box.h > PAGE) throw new Error(`sprite ${box.w}x${box.h} is larger than an atlas page`);
      h = { id: nextId++, buf, page: -1, x: 0, y: 0, w: box.w, h: box.h, sx: box.x, sy: box.y, ox: buf.ox - box.x, oy: buf.oy - box.y, sway: false }; byBuf.set(buf, h); return h;
    },
    /** make a handle drawable this frame; false when it is empty or there is truly no room */
    ensure(h) {
      if (!h.w) return false;
      if (h.page < 0) {
        const k = place(h); if (k < 0) { stats.dropped++; return false; }
        const n = h.w * h.h * 4; if (s0.length < n) { s0 = new Uint8Array(n); s1 = new Uint8Array(n); }
        h.sway = packRect(h.buf, h.sx, h.sy, h.w, h.h, s0, s1); h.page = k; h.x = at.x; h.y = at.y; pages[k].items.push(h); stats.handles++; stats.uploads++; stats.uploadedPx += h.w * h.h;
        a0.put(h.x, h.y, k, h.w, h.h, s0); a1.put(h.x, h.y, k, h.w, h.h, s1);
      }
      pages[h.page].used = frame; return true;
    },
    /** forget every placement (room change, context loss, tests); handles stay valid */
    evictAll(recreate = false) { for (const p of pages) clearPage(p); cur = 0; if (recreate) { init(); api.tex0 = a0; api.tex1 = a1; } },
    /** repaint a Buf that changed in place */
    touch(buf) { const h = byBuf.get(buf); if (h) { byBuf.delete(buf); h.page = -1; } },
  };
  return api;
}
