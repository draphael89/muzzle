// Overlay: a screen-sized indexed pixel layer (ramp, step, em; ramp 0 = empty) with a Buf-like drawing API. DOM-free.
// Three of them carry every pixel effect and the UI. Nothing here allocates per call once a circle radius has been used once.
//
//   const ov = new Overlay(w, h);
//   each frame:  ov.begin(camX, camY)          erase last frame's pixels, set the origin: drawing calls then take WORLD px (UI: begin(0, 0))
//                ov.set('glim', 6).hline(..)   any order, later pixels win
//                r = ov.dirty()                union of last frame's and this frame's bounds: {x, y, w, h} (reused object, w = 0: nothing to upload)
// Upload ov.ramp, ov.step, ov.em (row-major, w wide) for that rect.
import { R } from '../art/palette.js';
import { TAU, dsin as fsin, dcos as fcos, datan2 } from '../core/math.js';

export const rid = (r) => { const v = typeof r === 'string' ? R[r] : r; if (!v) throw new Error('unknown ramp ' + r); return v; };

// ordered pixels of a 1 px circle of radius r, clockwise on screen from east: [dx0, dy0, dx1, dy1, ...]. Built once per radius.
const CIRC = [];
export function circle(r) {
  r = r > 0 ? r | 0 : 0; if (r < CIRC.length && CIRC[r] !== undefined) return CIRC[r]; return build(r);
}
function build(r) {
  const pts = []; if (r <= 0) pts.push([0, 0]); else {
    // a pixel is on the rim when it is inside r + .5 and one 4-neighbour further out is not: no doubled corners after the diagonal prune
    const R2 = (r + 0.3) * (r + 0.3), ins = (x, y) => x * x + y * y <= R2, n = r + 1;
    for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) if (ins(x, y) && (!ins(x + 1, y) || !ins(x - 1, y) || !ins(x, y + 1) || !ins(x, y - 1))) pts.push([x, y]);
    const key = new Set(pts.map((p) => p[0] * 4096 + p[1])), has = (x, y) => key.has(x * 4096 + y);
    for (let i = pts.length - 1; i >= 0; i--) { // L-corners: drop the pixel whose two perpendicular neighbours already touch diagonally
      const [x, y] = pts[i], h = has(x - 1, y) || has(x + 1, y), v = has(x, y - 1) || has(x, y + 1), sx = x > 0 ? -1 : 1, sy = y > 0 ? -1 : 1;
      if (h && v && has(x + sx, y) && has(x, y + sy) && !has(x + sx, y + sy)) { key.delete(x * 4096 + y); pts.splice(i, 1); }
    }
    const ang = (p) => { const a = Math.atan2(p[1], p[0]); return a < -1e-9 ? a + TAU : Math.abs(a); };
    pts.sort((p, q) => ang(p) - ang(q));
  }
  const c = new Int16Array(pts.length * 2); pts.forEach((p, i) => { c[i * 2] = p[0]; c[i * 2 + 1] = p[1]; });
  for (let i = CIRC.length; i <= r; i++) CIRC.push(undefined); CIRC[r] = c; return c;
}

// the same circle drawn in by 0..7 px: [dx, dy, ...] per inset, built once per radius and used by brushes and edges
const INSET = [];
export function insets(r) {
  let q = INSET[r]; if (q !== undefined) return q; const c = circle(r); q = []; for (let j = 0; j < 8; j++) { const k = Math.max(0, r - j) / (r || 1), a = new Int16Array(c.length); for (let i = 0; i < c.length; i++) a[i] = Math.round(c[i] * k); q.push(a); }
  while (INSET.length < r) INSET.push(undefined); INSET[r] = q; return q;
}
const XS = new Float64Array(64), SL = new Float64Array(2048), SR = new Float64Array(2048); // polygon crossings, convex spans (layers up to 2048 px high)

export class Overlay {
  constructor(w, h) {
    this.w = w; this.h = h; const n = w * h;
    this.ramp = new Uint8Array(n); this.step = new Uint8Array(n); this.em = new Uint8Array(n);
    this.cx = 0; this.cy = 0; // world px drawn at overlay pixel (0, 0)
    this.cap = null; // ramp -> brightest step set() may use here (data.js STEP_CAP), or null
    this.r = 1; this.s = 4; this.e = 0; // pen
    this.x0 = w; this.y0 = h; this.x1 = 0; this.y1 = 0; // bounds drawn this frame, half open
    this.px0 = w; this.py0 = h; this.px1 = 0; this.py1 = 0; // last frame
    this.rect_ = { x: 0, y: 0, w: 0, h: 0 };
  }
  resize(w, h) {
    if (w === this.w && h === this.h) return this;
    const n = w * h; this.w = w; this.h = h; this.ramp = new Uint8Array(n); this.step = new Uint8Array(n); this.em = new Uint8Array(n);
    this.x0 = this.y0 = 0; this.x1 = w; this.y1 = h; return this; // whole layer is dirty once
  }
  /** start a frame: erase what the last one drew; (camX, camY) = world px shown at the layer's top-left pixel */
  begin(camX = 0, camY = 0) {
    const w = this.w, x0 = this.x0, x1 = this.x1;
    if (x1 > x0) for (let y = this.y0; y < this.y1; y++) { const o = y * w; this.ramp.fill(0, o + x0, o + x1); }
    this.px0 = x0; this.py0 = this.y0; this.px1 = x1; this.py1 = this.y1;
    this.x0 = w; this.y0 = this.h; this.x1 = 0; this.y1 = 0;
    this.cx = Math.floor(camX); this.cy = Math.floor(camY); return this;
  }
  dirty() {
    const r = this.rect_, a = this.x1 > this.x0, b = this.px1 > this.px0;
    if (!a && !b) { r.x = r.y = r.w = r.h = 0; return r; }
    const x0 = !b ? this.x0 : !a ? this.px0 : Math.min(this.x0, this.px0), y0 = !b ? this.y0 : !a ? this.py0 : Math.min(this.y0, this.py0);
    const x1 = Math.max(a ? this.x1 : 0, b ? this.px1 : 0), y1 = Math.max(a ? this.y1 : 0, b ? this.py1 : 0);
    r.x = x0; r.y = y0; r.w = x1 - x0; r.h = y1 - y0; return r;
  }
  /** pen. em 0..255 (the fx and ui layers are unlit: em there only feeds bloom) */
  set(ramp, step, em = 0) { this.r = typeof ramp === 'string' ? rid(ramp) : ramp; this.s = step < 0 ? 0 : step > 7 ? 7 : step; if (this.cap !== null && this.s > this.cap[this.r]) this.s = this.cap[this.r]; this.e = em; return this; }
  /** the same past the cap: her own blow, the one-tick flash */
  white(ramp, step, em = 0) { this.r = ramp; this.s = step; this.e = em; return this; }
  mark(x0, y0, x1, y1) { // half open, already clipped
    if (x0 < this.x0) this.x0 = x0; if (y0 < this.y0) this.y0 = y0; if (x1 > this.x1) this.x1 = x1; if (y1 > this.y1) this.y1 = y1;
  }
  px(x, y) {
    x = Math.floor(x) - this.cx; y = Math.floor(y) - this.cy; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    const i = y * this.w + x; this.ramp[i] = this.r; this.step[i] = this.s; this.em[i] = this.e;
    if (x < this.x0) this.x0 = x; if (y < this.y0) this.y0 = y; if (x >= this.x1) this.x1 = x + 1; if (y >= this.y1) this.y1 = y + 1;
    return this;
  }
  erase(x, y) { x = Math.floor(x) - this.cx; y = Math.floor(y) - this.cy; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.ramp[y * this.w + x] = 0; return this; }
  at(x, y) { x = Math.floor(x) - this.cx; y = Math.floor(y) - this.cy; return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.ramp[y * this.w + x]; }
  /** inclusive x range */
  hline(x0, x1, y) {
    x0 = Math.floor(x0) - this.cx; x1 = Math.floor(x1) - this.cx; y = Math.floor(y) - this.cy; if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
    if (y < 0 || y >= this.h || x1 < 0 || x0 >= this.w) return this; if (x0 < 0) x0 = 0; if (x1 >= this.w) x1 = this.w - 1;
    const o = y * this.w, a = o + x0, b = o + x1 + 1, r = this.r, s = this.s, e = this.e, A = this.ramp, B = this.step, C = this.em;
    if (b - a > 32) { A.fill(r, a, b); B.fill(s, a, b); C.fill(e, a, b); } else for (let i = a; i < b; i++) { A[i] = r; B[i] = s; C[i] = e; }
    if (x0 < this.x0) this.x0 = x0; if (y < this.y0) this.y0 = y; if (x1 >= this.x1) this.x1 = x1 + 1; if (y >= this.y1) this.y1 = y + 1; return this;
  }
  vline(x, y0, y1) { if (y1 < y0) { const t = y0; y0 = y1; y1 = t; } for (let y = y0; y <= y1; y++) this.px(x, y); return this; }
  rect(x, y, w, h) { for (let j = 0; j < h; j++) this.hline(x, x + w - 1, y + j); return this; }
  frame(x, y, w, h) { return this.hline(x, x + w - 1, y).hline(x, x + w - 1, y + h - 1).vline(x, y, y + h - 1).vline(x + w - 1, y, y + h - 1); }
  /** Bresenham. on/off/phase: dashes along the line (off 0 = solid) */
  line(x0, y0, x1, y1, on = 0, off = 0, phase = 0) {
    x0 = Math.round(x0) - this.cx; y0 = Math.round(y0) - this.cy; x1 = Math.round(x1) - this.cx; y1 = Math.round(y1) - this.cy; const w = this.w, h = this.h;
    const ax = x0 < x1 ? x0 : x1, bx = x0 < x1 ? x1 : x0, ay = y0 < y1 ? y0 : y1, by = y0 < y1 ? y1 : y0; if (bx < 0 || by < 0 || ax >= w || ay >= h) return this;
    const inside = ax >= 0 && ay >= 0 && bx < w && by < h, dx = bx - ax, dy = by - ay, sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, r = this.r, s = this.s, m = this.e, A = this.ramp, B = this.step, C = this.em, n = dx > dy ? dx : dy;
    const per = off > 0 ? on + off : 0; let e = dx - dy, k = per ? ((Math.floor(phase) % per) + per) % per : 0;
    if (inside && per === 0) { // the common case: whole and solid
      let q = y0 * w + x0; const qy = sy * w; for (let i = 0; i <= n; i++) { A[q] = r; B[q] = s; C[q] = m; const e2 = e * 2; if (e2 > -dy) { e -= dy; q += sx; } if (e2 < dx) { e += dx; q += qy; } }
      this.mark(ax, ay, bx + 1, by + 1); return this;
    }
    for (let i = 0; i <= n; i++) {
      if ((per === 0 || k < on) && (inside || (x0 >= 0 && y0 >= 0 && x0 < w && y0 < h))) { const q = y0 * w + x0; A[q] = r; B[q] = s; C[q] = m; } if (per && ++k >= per) k = 0;
      const e2 = e * 2; if (e2 > -dy) { e -= dy; x0 += sx; } if (e2 < dx) { e += dx; y0 += sy; }
    }
    this.mark(ax < 0 ? 0 : ax, ay < 0 ? 0 : ay, bx >= w ? w : bx + 1, by >= h ? h : by + 1); return this;
  }
  /** filled polygon, even-odd, pixel-centre sampling. pts = flat [x0, y0, x1, y1, ...], n = point count */
  poly(pts, n = pts.length >> 1) {
    let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const y = pts[i * 2 + 1]; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    y0 = Math.max(Math.floor(y0), this.cy); y1 = Math.min(Math.ceil(y1), this.cy + this.h - 1);
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5; let m = 0;
      for (let i = 0; i < n; i++) {
        const j = i + 1 === n ? 0 : i + 1, ay = pts[i * 2 + 1], by = pts[j * 2 + 1];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) { const ax = pts[i * 2], v = ax + ((yc - ay) / (by - ay)) * (pts[j * 2] - ax); let k = m++; while (k > 0 && XS[k - 1] > v) { XS[k] = XS[k - 1]; k--; } XS[k] = v; }
      }
      for (let i = 0; i + 1 < m; i += 2) { const a = Math.ceil(XS[i] - 0.5), b = Math.ceil(XS[i + 1] - 0.5) - 1; if (b >= a) this.hline(a, b, y); }
    }
    return this;
  }
  /** the same for a convex polygon (walks each edge once): what beams, lanes and wedges use */
  convex(pts, n = pts.length >> 1) {
    const top = this.cy, bot = this.cy + this.h - 1; let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const y = pts[i * 2 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; }
    let y0 = Math.ceil(lo - 0.5) | 0, y1 = (Math.ceil(hi - 0.5) | 0) - 1; if (y0 < top) y0 = top; if (y1 > bot) y1 = bot; if (y1 < y0) return this;
    for (let y = y0 - top, e = y1 - top; y <= e; y++) { SL[y] = 1e9; SR[y] = -1e9; }
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1; let ax = pts[i * 2], ay = pts[i * 2 + 1], bx = pts[j * 2], by = pts[j * 2 + 1]; if (ay === by) continue; if (ay > by) { let t = ax; ax = bx; bx = t; t = ay; ay = by; by = t; }
      const m = (bx - ax) / (by - ay); let a = Math.ceil(ay - 0.5) | 0, b = (Math.ceil(by - 0.5) | 0) - 1; if (a < y0) a = y0; if (b > y1) b = y1;
      for (let y = a, k = a - top; y <= b; y++, k++) { const v = ax + (y + 0.5 - ay) * m; if (v < SL[k]) SL[k] = v; if (v > SR[k]) SR[k] = v; }
    }
    for (let y = y0; y <= y1; y++) { const k = y - top, a = Math.ceil(SL[k] - 0.5) | 0, b = (Math.ceil(SR[k] - 0.5) | 0) - 1; if (b >= a && SR[k] > -1e8) this.hline(a, b, y); }
    return this;
  }
  ellipse(cx, cy, rx, ry) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      const v = (y + 0.5 - cy) / ry; if (v * v > 1) continue; const h = rx * Math.sqrt(1 - v * v), a = Math.ceil(cx - h - 0.5), b = Math.floor(cx + h - 0.5); if (b >= a) this.hline(a | 0, b | 0, y | 0);
    }
    return this;
  }
  /** the band between two discs */
  annulus(cx, cy, r, k) {
    cx = Math.floor(cx); cy = Math.floor(cy); const R2 = (r + 0.3) * (r + 0.3), K2 = (k + 0.3) * (k + 0.3);
    for (let y = -r; y <= r; y++) { const h = Math.floor(Math.sqrt(R2 - y * y)); if (y >= -k && y <= k) { const q = Math.floor(Math.sqrt(K2 - y * y)); if (h > q) { this.hline(cx - h, cx - q - 1, cy + y); this.hline(cx + q + 1, cx + h, cy + y); } } else this.hline(cx - h, cx + h, cy + y); }
    return this;
  }
  /** solid disc whose edge matches ring(cx, cy, r) */
  disc(cx, cy, r) {
    cx = Math.floor(cx); cy = Math.floor(cy); const R2 = (r + 0.3) * (r + 0.3);
    for (let y = -r; y <= r; y++) { const h = Math.floor(Math.sqrt(R2 - y * y)); this.hline(cx - h, cx + h, cy + y); }
    return this;
  }
  /** 1 px circle; on/off/phase = dashes in pixels along it, clockwise */
  ring(cx, cy, r, on = 0, off = 0, phase = 0) {
    const c = circle(Math.round(r) | 0); return this.run(Math.floor(cx) | 0, Math.floor(cy) | 0, c, 0, c.length >> 1, on, off, Math.floor(phase) | 0);
  }
  /** 1 px arc from angle a0 over a signed sweep */
  arc(cx, cy, r, a0, sweep, on = 0, off = 0, phase = 0) {
    const c = circle(Math.round(r) | 0), n = c.length >> 1; cx = Math.floor(cx) | 0; cy = Math.floor(cy) | 0; phase = Math.floor(phase) | 0; if (sweep < 0) { a0 += sweep; sweep = -sweep; } if (sweep >= TAU) return this.run(cx, cy, c, 0, n, on, off, phase);
    const f = a0 / TAU - Math.floor(a0 / TAU); return this.run(cx, cy, c, Math.round(f * n) | 0, (Math.round((sweep / TAU) * n) | 0) + 1, on, off, phase);
  }
  run(cx, cy, c, start, count, on, off, phase) {
    cx = Math.floor(cx) - this.cx; cy = Math.floor(cy) - this.cy; const n = c.length >> 1, per = off > 0 ? on + off : 0, w = this.w, h = this.h, r = this.r, s = this.s, m = this.e, A = this.ramp, B = this.step, C = this.em;
    let x0 = w, y0 = h, x1 = -1, y1 = -1, i = ((start % n) + n) % n, q = per ? ((Math.floor(phase) % per) + per) % per : 0;
    for (let k = 0; k < count; k++) {
      if (per === 0 || q < on) { const x = cx + c[i * 2], y = cy + c[i * 2 + 1]; if (x >= 0 && y >= 0 && x < w && y < h) { const o = y * w + x; A[o] = r; B[o] = s; C[o] = m; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      if (per && ++q >= per) q = 0; if (++i >= n) i = 0;
    }
    if (x1 >= 0) this.mark(x0, y0, x1 + 1, y1 + 1); return this;
  }
  /** a hand-cut circle: thickness round it from a 64-step profile (brush.js), less `thin`. The pen is the outer edge; inside it the stroke is `drop` steps darker. Where the profile is spent there is nothing: it breaks by itself */
  brush(cx, cy, r, prof, turn, thin, drop) {
    r = r | 0; if (r < 2) return this; const I = insets(r), c = I[0], n = c.length >> 1, u64 = 64 / n, w = this.w, h = this.h, R = this.r, s = this.s, m = this.e, s2 = s - drop < 0 ? 0 : s - drop, A = this.ramp, B = this.step, C = this.em; cx = Math.floor(cx) - this.cx; cy = Math.floor(cy) - this.cy; turn = turn | 0; thin = thin | 0;
    if (cx + r < 0 || cy + r < 0 || cx - r >= w || cy - r >= h) return this; let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 0; i < n; i++) {
      const th = prof[((i * u64) | 0) + turn & 63] - thin; if (th <= 0) continue; const dy = c[i * 2 + 1];
      for (let j = 0; j < th && j < r && j < 8; j++) { const x = cx + I[j][i * 2], y = cy + I[j][i * 2 + 1]; if (x < 0 || y < 0 || x >= w || y >= h) continue; const o = y * w + x; const tone = j * 2 < th ? s : s2; A[o] = R; B[o] = tone; C[o] = m; if (j + 1 < th && dy !== 0) { const v = dy > 0 ? o - w : o + w; if (v >= 0 && v < A.length) { A[v] = R; B[v] = tone; C[v] = m; } if (dy > 0 ? y - 1 < y0 && y > 0 : y + 1 > y1 && y + 1 < h) { if (dy > 0) y0 = y - 1; else y1 = y + 1; } } if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 >= 0) this.mark(x0, y0, x1 + 1, y1 + 1); return this;
  }
  /** a line whose thickness swells: T = 64 steps of 1..3 px, f = steps of it per pixel. One px always, the second below (or right of) it, the third above */
  swellLine(x0, y0, x1, y1, T, f) {
    x0 -= this.cx; y0 -= this.cy; x1 -= this.cx; y1 -= this.cy; const w = this.w, h = this.h, r = this.r, s = this.s, m = this.e, A = this.ramp, B = this.step, C = this.em, dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, n = dx > dy ? dx : dy, o = dx > dy ? w : 1; let e = dx - dy, ax = w, ay = h, bx = -1, by = -1;
    for (let i = 0; i <= n; i++) {
      if (x0 > 0 && y0 > 0 && x0 < w - 1 && y0 < h - 1) { const q = y0 * w + x0, t = T[((i * f) | 0) & 63]; A[q] = r; B[q] = s; C[q] = m; if (t > 1) { A[q + o] = r; B[q + o] = s; C[q + o] = m; } if (t > 2) { A[q - o] = r; B[q - o] = s; C[q - o] = m; } if (x0 < ax) ax = x0; if (x0 > bx) bx = x0; if (y0 < ay) ay = y0; if (y0 > by) by = y0; }
      const e2 = e * 2; if (e2 > -dy) { e -= dy; x0 += sx; } if (e2 < dx) { e += dx; y0 += sy; }
    }
    if (bx >= 0) this.mark(ax - 1, ay - 1, bx + 2, by + 2); return this;
  }
  /** part of a circle with a thickness that swells: T = 64 steps of px, f = steps of it per pixel along the way */
  swell(cx, cy, r, start, count, T, f) {
    const I = insets(r | 0), c = I[0], n = c.length >> 1, w = this.w, h = this.h, R = this.r, s = this.s, m = this.e, A = this.ramp, B = this.step, C = this.em; cx -= this.cx; cy -= this.cy; let x0 = w, y0 = h, x1 = -1, y1 = -1, i = start % n; if (cx + r < 0 || cy + r < 0 || cx - r >= w || cy - r >= h) return this;
    for (let q = 0; q < count; q++) {
      const th = T[((q * f) | 0) & 63]; for (let j = 0; j < th; j++) { const x = cx + I[j][i * 2], y = cy + I[j][i * 2 + 1]; if (x < 0 || y < 1 || x >= w || y >= h - 1) continue; const o = y * w + x; A[o] = R; B[o] = s; C[o] = m; if (j + 1 < th && c[i * 2 + 1] !== 0) { const v = c[i * 2 + 1] > 0 ? o - w : o + w; A[v] = R; B[v] = s; C[v] = m; } if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (++i >= n) i = 0;
    }
    if (x1 >= 0) this.mark(x0, y0 - 1, x1 + 1, y1 + 2); return this;
  }
  /** a comet's tail along a circle: from angle a0 over a signed sweep, 1 px at its tail, w px just before its head; inner half `drop` steps darker */
  swath(cx, cy, r, a0, sweep, wide, drop) {
    r = r | 0; if (r < 2) return this; const c = circle(r), n = c.length >> 1, w = this.w, h = this.h, R = this.r, s = this.s, m = this.e, s2 = s - drop < 0 ? 0 : s - drop, A = this.ramp, B = this.step, C = this.em, back = sweep < 0, a = back ? a0 + sweep : a0, S = back ? -sweep : sweep, start = Math.round((a / TAU - Math.floor(a / TAU)) * n) | 0, cnt = Math.round(((S > TAU ? TAU : S) / TAU) * n) | 0; cx = Math.floor(cx) - this.cx; cy = Math.floor(cy) - this.cy;
    let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let i = 0; i <= cnt; i++) {
      const u0 = cnt ? i / cnt : 1, u = back ? 1 - u0 : u0, th = 1 + (wide - 1) * (u < 0.86 ? u / 0.86 : 1 - (u - 0.86) * 3); let q = start + i; if (q >= n) q -= n; const dx = c[q * 2], dy = c[q * 2 + 1];
      for (let j = 0; j < th && j < r; j++) { const k = (r - j) / r, x = cx + Math.round(dx * k), y = cy + Math.round(dy * k); if (x < 0 || y < 0 || x >= w || y >= h) continue; const o = y * w + x; const tone = j * 2 < th ? s : s2; A[o] = R; B[o] = tone; C[o] = m; if (j + 1 < th && dy !== 0) { const v = dy > 0 ? o - w : o + w; if (v >= 0 && v < A.length) { A[v] = R; B[v] = tone; C[v] = m; } if (dy > 0 ? y - 1 < y0 && y > 0 : y + 1 > y1 && y + 1 < h) { if (dy > 0) y0 = y - 1; else y1 = y + 1; } } if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 >= 0) this.mark(x0, y0, x1 + 1, y1 + 1); return this;
  }
  /** filled pie slice (signed sweep) between radii r0 and r1 */
  sector(cx, cy, r1, a0, sweep, r0 = 0) {
    cx = Math.floor(cx); cy = Math.floor(cy); if (sweep < 0) { a0 += sweep; sweep = -sweep; } const full = sweep >= TAU - 1e-6, R2 = (r1 + 0.3) * (r1 + 0.3), r2 = r0 > 0 ? (r0 + 0.3) * (r0 + 0.3) : -1, n = Math.ceil(r1);
    const ux = fcos(a0), uy = fsin(a0), vx = fcos(a0 + sweep), vy = fsin(a0 + sweep), wide = sweep > TAU / 2;
    if (!full && !wide) { // a convex slice: each row is one span of it, less the hole
      for (let y = -n; y <= n; y++) {
        if (R2 < y * y) continue; const h = Math.floor(Math.sqrt(R2 - y * y)); let a = -h, b = h;
        if (uy > 1e-9) b = Math.min(b, Math.floor((ux * y + 0.35) / uy)); else if (uy < -1e-9) a = Math.max(a, Math.ceil((ux * y + 0.35) / uy)); else if (ux * y < -0.35) continue;
        if (vy > 1e-9) a = Math.max(a, Math.ceil((vx * y - 0.35) / vy)); else if (vy < -1e-9) b = Math.min(b, Math.floor((vx * y - 0.35) / vy)); else if (vx * y > 0.35) continue;
        if (b < a) continue; const q = r2 - y * y; if (q < 0) { this.hline(cx + a | 0, cx + b | 0, cy + y | 0); continue; }
        const k = Math.floor(Math.sqrt(q)); if (a < -k) this.hline(cx + a | 0, cx + Math.min(b, -k - 1) | 0, cy + y | 0); if (b > k) this.hline(cx + Math.max(a, k + 1) | 0, cx + b | 0, cy + y | 0);
      }
      return this;
    }
    for (let y = -n; y <= n; y++) {
      if (R2 < y * y) continue; const h = Math.floor(Math.sqrt(R2 - y * y)); let s = 1e9;
      for (let x = -h; x <= h + 1; x++) {
        let inn = x <= h && x * x + y * y > r2;
        if (inn && !full) { const p = ux * y - uy * x >= -0.35, q = vx * y - vy * x <= 0.35; inn = wide ? p || q : p && q; }
        if (inn) { if (s === 1e9) s = x; } else if (s !== 1e9) { this.hline(cx + s, cx + x - 1, cy + y); s = 1e9; }
      }
    }
    return this;
  }
  /** straight needle shape: w0 px wide at (x0, y0) tapering to w1 at (x1, y1), tip always connected */
  wedge(x0, y0, x1, y1, w0, w1 = 0) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy); if (l < 0.01) return this.px(x0, y0);
    if (w0 > 1.2 || w1 > 1.2) {
      const nx = -dy / l / 2, ny = dx / l / 2, P = WP; P[0] = x0 + 0.5 + nx * w0; P[1] = y0 + 0.5 + ny * w0; P[2] = x1 + 0.5 + nx * w1; P[3] = y1 + 0.5 + ny * w1; P[4] = x1 + 0.5 - nx * w1; P[5] = y1 + 0.5 - ny * w1; P[6] = x0 + 0.5 - nx * w0; P[7] = y0 + 0.5 - ny * w0;
      this.convex(P, 4);
    }
    return this.line(Math.round(x0) | 0, Math.round(y0) | 0, Math.round(x1) | 0, Math.round(y1) | 0);
  }
  /** compiled cel (src/fx/cels.js) with its anchor at (x, y). shade adds to steps; ramp replaces every ramp */
  cel(c, x, y, flip = false, shade = 0, ramp = 0, em = -1) {
    const ox = Math.floor(x) - this.cx, oy = Math.floor(y) - this.cy, w = this.w, h = this.h, X = c.x, Y = c.y, n = c.n, A = this.ramp, B = this.step, C = this.em, cr = c.ramp, cs = c.step, ce = c.em;
    const ax = flip ? ox - c.bx1 : ox + c.bx0, bx = flip ? ox - c.bx0 : ox + c.bx1, ay = oy + c.by0, by = oy + c.by1; if (bx < 0 || by < 0 || ax >= w || ay >= h) return this;
    if (ax >= 0 && ay >= 0 && bx < w && by < h && !flip && shade === 0 && ramp === 0 && em < 0) { // the common case: whole and unchanged, a row run at a time
      const q = c.run, m = q.length; for (let j = 0; j < m; j += 4) { const i = q[j + 2], e = i + q[j + 3]; for (let k = (oy + q[j + 1]) * w + ox + q[j], s = i; s < e; s++, k++) { A[k] = cr[s]; B[k] = cs[s]; C[k] = ce[s]; } }
    }
    else if (ax >= 0 && ay >= 0 && bx < w && by < h && shade === 0 && ramp === 0 && em < 0) for (let i = 0; i < n; i++) { const k = (oy + Y[i]) * w + ox - X[i]; A[k] = cr[i]; B[k] = cs[i]; C[k] = ce[i]; } // whole, mirrored
    else for (let i = 0; i < n; i++) {
      const px = flip ? ox - X[i] : ox + X[i], py = oy + Y[i]; if (px < 0 || py < 0 || px >= w || py >= h) continue;
      const k = py * w + px, s = cs[i] + shade; A[k] = ramp || cr[i]; B[k] = s < 0 ? 0 : s > 7 ? 7 : s; C[k] = em >= 0 ? em : ce[i];
    }
    this.mark(ax < 0 ? 0 : ax, ay < 0 ? 0 : ay, bx >= w ? w : bx + 1, by >= h ? h : by + 1); return this;
  }
  /** copy a Buf so that its anchor lands on (x, y). flat > 0: one flat colour (ramp flat, pen step); rows(mask): skip rows where (y + phase) % per >= on */
  stamp(b, x, y, flip = false, flat = 0, per = 0, on = 0, phase = 0) {
    const ox = Math.floor(x) - this.cx, oy = Math.floor(y) - this.cy, w = this.w, h = this.h; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let j = 0; j < b.h; j++) {
      const Y = oy + j - b.oy; if (Y < 0 || Y >= h) continue; if (per && ((((j + phase) % per) + per) % per) >= on) continue;
      for (let i = 0; i < b.w; i++) {
        const q = j * b.w + i; if (!b.ramp[q]) continue; const X = flip ? ox - (i - b.ox) : ox + i - b.ox; if (X < 0 || X >= w) continue;
        const k = Y * w + X; if (flat) { this.ramp[k] = flat; this.step[k] = this.s; this.em[k] = this.e; } else { this.ramp[k] = b.ramp[q]; this.step[k] = b.step[q]; this.em[k] = b.em[q]; }
        if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
      }
    }
    if (x1 >= 0) this.mark(x0, y0, x1 + 1, y1 + 1); return this;
  }
  /** text with the pen colour. The font is the UI's: it must provide draw(overlay, str, x, y) -> width */
  text(font, str, x, y) { return font.draw(this, str, x, y); }
}
const WP = new Float64Array(8);
export { datan2 };
