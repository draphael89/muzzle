// Composition asserts for a painted room. Each check returns numbers and a pass flag; `checkRoom` paints, optionally plants a fault, and
// runs them all. A check only counts if a planted fault makes it fail: tools/env-preview.mjs --plant <name> proves each one.
import { RAMP_LCH, R } from '../palette.js';
import { lint } from '../buf.js';
import { PART } from './parts.js';
import { paintRoom } from './paint.js';
import { masks } from '../../world/rooms/hollow.js';
import { TILE, CELL, SOLID, MAT } from '../../world/room.js';

const C = (ramp, step) => RAMP_LCH[ramp][step][1], Lof = (ramp, step) => RAMP_LCH[ramp][step][0];
const FORBIDDEN = ['danger', 'gold', 'scarf', 'blaze'].map((n) => R[n]);
const bufsOf = (P) => [P.floor, P.floorAlt.cut, P.floorAlt.ash, P.floorAlt.bloom, ...P.sprites.flatMap((s) => (s.buf ? [s.buf] : s.anim.cels)), ...P.canopy.map((c) => c.buf)];

/** FNV over every channel of every Buf plus the plain data: two paints of one (room, seed) must match */
export function digest(P) {
  let h = 2166136261; const eat = (v) => { h ^= v & 255; h = Math.imul(h, 16777619); };
  for (const b of bufsOf(P)) { eat(b.w); eat(b.h); eat(b.ox); eat(b.oy); for (const k of ['ramp', 'step', 'n', 'z', 'em', 'part']) for (let i = 0; i < b[k].length; i++) eat(b[k][i]); }
  const js = JSON.stringify([P.sprites.map((s) => [s.id, s.gx, s.gy, s.z, s.cell, s.anim?.hold]), P.canopy.map((c) => [c.id, c.gx, c.gy]), P.lights, P.occluders, P.emitters, P.sway]);
  for (let i = 0; i < js.length; i++) eat(js.charCodeAt(i));
  for (const a of [P.dapple.data, P.dappleCover.data]) for (let i = 0; i < a.length; i++) eat(a[i]);
  return h >>> 0;
}

/** the frame as the player sees it with no actors: floor, sprites by gy, canopy. -> { ramp, step } Uint8Arrays (room size) */
export function compose(P) {
  const w = P.w, h = P.h, ramp = P.floor.ramp.slice(), step = P.floor.step.slice(), part = P.floor.part.slice();
  const put = (b, gx, gy) => { for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const s = j * b.w + i; if (!b.ramp[s]) continue; const x = gx + i - b.ox, y = gy + j - b.oy; if (x < 0 || y < 0 || x >= w || y >= h) continue; ramp[y * w + x] = b.ramp[s]; step[y * w + x] = b.step[s]; part[y * w + x] = b.part[s]; } };
  for (const s of P.sprites) put(s.buf || s.anim.cels[0], s.gx, s.gy - (s.z || 0));
  for (const c of P.canopy) put(c.buf, c.gx, c.gy - (c.z || 0));
  return { ramp, step, part };
}

/** longest axis-aligned straight run of a mask's boundary (room border excluded) */
export function straightRuns(mask, w, h) {
  let best = 0, at = null;
  const m = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : mask[y * w + x]);
  for (const [dx, dy] of [[0, -1], [0, 1]]) for (let y = 1; y < h - 1; y++) { let run = 0; for (let x = 1; x < w - 1; x++) { const e = m(x, y) === 1 && m(x + dx, y + dy) === 0; run = e ? run + 1 : 0; if (run > best) { best = run; at = [x - run + 1, y, 'h']; } } }
  for (const [dx, dy] of [[-1, 0], [1, 0]]) for (let x = 1; x < w - 1; x++) { let run = 0; for (let y = 1; y < h - 1; y++) { const e = m(x, y) === 1 && m(x + dx, y + dy) === 0; run = e ? run + 1 : 0; if (run > best) { best = run; at = [x, y - run + 1, 'v']; } } }
  return { best, at };
}

/** does a W x H box of `bare` pixels fit anywhere? integral image. -> { fits, at } */
export function bareBox(bare, w, h, BW, BH) {
  const I = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += bare[y * w + x] ? 0 : 1; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
  for (let y = 0; y + BH <= h; y++) for (let x = 0; x + BW <= w; x++) { const s = I[(y + BH) * (w + 1) + x + BW] - I[y * (w + 1) + x + BW] - I[(y + BH) * (w + 1) + x] + I[y * (w + 1) + x]; if (s === 0) return { fits: true, at: [x, y] }; }
  return { fits: false, at: null };
}
/** largest bare rectangle by area (histogram method) */
export function largestBare(bare, w, h) {
  const hist = new Int32Array(w); let best = { a: 0, w: 0, h: 0, x: 0, y: 0 };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) hist[x] = bare[y * w + x] ? hist[x] + 1 : 0;
    const st = []; for (let x = 0; x <= w; x++) { const v = x < w ? hist[x] : 0; let start = x; while (st.length && st[st.length - 1][1] >= v) { const [sx, sv] = st.pop(); const a = sv * (x - sx); if (a > best.a) best = { a, w: x - sx, h: sv, x: sx, y: y - sv + 1 }; start = sx; } st.push([start, v]); }
  }
  return best;
}

export function checks(room, P) {
  const w = P.w, h = P.h, m = masks(room), out = [], add = (name, pass, info) => out.push({ name, pass, info });
  const F = P.floor, sp = room.spawn;
  // 1. dressing: none on the path, the yard's working ground, or within 20 px of the spawn
  //    read two ways: the dress mask the painters keep, and independently the floor's part tags (flora, litter, moss, grass)
  { let n = 0, at = null; const DRESS = [PART.FLORA, PART.LITTER, PART.MOSS, PART.GRASS];
    for (let i = 0; i < w * h; i++) { if (!P.dress[i] && !DRESS.includes(F.part[i])) continue; const x = i % w, y = (i / w) | 0; if (m.path[i] || m.yard[i] || (x - sp.x) ** 2 + (y - sp.y) ** 2 <= 400) { n++; at = at || [x, y]; } }
    add('no dressing on path / yard / spawn', n === 0, `${n} px${at ? ' first at ' + at : ''}`); }
  // 2. straight edges >= 26 px on banks, dirt and hedge lines (painted pixels)
  for (const [name, test] of [['bank', (i) => F.part[i] === PART.WATER], ['dirt', (i) => F.part[i] === PART.DIRT || (F.part[i] === PART.ASH && m.hearth[i])], ['hedge line', (i) => F.part[i] === PART.WALL || F.part[i] === PART.CAP || (F.part[i] === PART.BARK && m.hedge[i])]]) {
    const mk = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) mk[i] = test(i) ? 1 : 0; const r = straightRuns(mk, w, h);
    add(`no straight ${name} edge >= 26 px`, r.best < 26, `longest ${r.best} px at ${r.at}`);
  }
  //    and between turf values (3 / 4 / 5): only turf-against-turf edges count; walls and dirt are measured above
  { let best = 0, at = null; for (const st of [3, 4, 5]) { const mk = new Uint8Array(w * h); for (let k = 0; k < w * h; k++) mk[k] = F.ramp[k] !== R.turf || F.part[k] !== PART.FLOOR ? 2 : F.step[k] === st ? 1 : 0; const r = straightRuns(mk, w, h); if (r.best > best) { best = r.best; at = r.at; } }
    add('no straight turf value edge >= 26 px', best < 26, `longest ${best} px${at ? ' at ' + at : ''}`); }
  // 3. largest bare rectangle outside the yard
  { const bare = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) bare[i] = (F.part[i] === PART.FLOOR || F.part[i] === PART.DIRT) && !P.dress[i] && !m.yard[i] && !m.grass[i] ? 1 : 0;
    const box = bareBox(bare, w, h, 97, 65), big = largestBare(bare, w, h); add('no bare 97x65 box outside the yard', !box.fits, `largest bare rect ${big.w}x${big.h} at ${big.x},${big.y}${box.fits ? '; a 97x65 box fits at ' + box.at : ''}`); }
  // 4. chroma budget on the composed frame
  const fr = compose(P);
  { let n = 0; for (let i = 0; i < w * h; i++) if (fr.ramp[i] && C(fr.ramp[i], fr.step[i]) > 0.12) n++; const pct = (100 * n) / (w * h); add('strong chroma (>.12) <= 10% of pixels', pct <= 10, `${pct.toFixed(2)}%`); }
  // 5. forbidden ramps; flame only on fire
  { let bad = 0, fl = 0; for (const b of bufsOf(P)) for (let i = 0; i < b.ramp.length; i++) { if (FORBIDDEN.includes(b.ramp[i])) bad++; if (b.ramp[i] === R.flame && b.part[i] !== PART.FLAME) fl++; } add('no danger / gold / scarf / blaze; flame only on fire', bad === 0 && fl === 0, `${bad} forbidden, ${fl} flame off fire`); }
  // 6. combat floor value: turf neighbours at most .06 L apart (dressing excluded)
  { let mx = 0, at = null; for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const i = y * w + x, j = (y + dy) * w + x + dx; if (y + dy >= h) continue; if (F.part[i] !== PART.FLOOR || F.part[j] !== PART.FLOOR || F.ramp[i] !== R.turf || F.ramp[j] !== R.turf || P.dress[i] || P.dress[j]) continue; const d = Math.abs(Lof(R.turf, F.step[i]) - Lof(R.turf, F.step[j])); if (d > mx) { mx = d; at = [x, y]; } }
    add('combat floor neighbours <= .06 L apart', mx <= 0.06 + 1e-9, `max ${mx.toFixed(3)}${at ? ' at ' + at : ''}`); }
  // 7. area budget over walkable floor: quiet / secondary / accent
  { let q = 0, s = 0, a = 0; for (let ty = 0; ty < room.th; ty++) for (let tx = 0; tx < room.tw; tx++) { if (room.solid[ty * room.tw + tx] === SOLID.WALL) continue;
      for (let y = ty * TILE; y < ty * TILE + TILE; y++) for (let x = tx * TILE; x < tx * TILE + TILE; x++) { const i = y * w + x, rp = fr.ramp[i], st = fr.step[i];
        if ((fr.part[i] === PART.FLOOR || fr.part[i] === PART.DIRT) && !P.dress[i]) q++; else if (C(rp, st) > 0.1 || [R.heather, R.petal, R.flame, R.patina, R.brass, R.paper].includes(rp)) a++; else s++; } }
    const t = q + s + a, Q = (100 * q) / t, S = (100 * s) / t, A = (100 * a) / t; add('walkable area about 70 / 20 / 10 (quiet 60-82, accent <= 12)', Q >= 60 && Q <= 82 && A <= 12, `quiet ${Q.toFixed(1)}%, secondary ${S.toFixed(1)}%, accent ${A.toFixed(1)}%`); }
  // 8. canopy stays within 64 px of the edge or over walls
  { let n = 0, out2 = 0; for (const c of P.canopy) { const b = c.buf; for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { if (!b.ramp[j * b.w + i]) continue; n++; const x = c.gx + i - b.ox, y = c.gy - (c.z || 0) + j - b.oy; if (x < 0 || y < 0 || x >= w || y >= h) continue; const edge = Math.min(x, y, w - 1 - x, h - 1 - y); if (edge > 64 && !m.wall[y * w + x]) out2++; } }
    const pct = (100 * out2) / (n || 1); add('canopy within 64 px of the edge or over walls (<= 1%)', pct <= 1, `${pct.toFixed(2)}% of ${n} px`); }
  // 9. floorAlt differs from floor only in GRASS cells
  { let n = 0; for (const k of ['cut', 'ash', 'bloom']) { const b = P.floorAlt[k]; for (let i = 0; i < w * h; i++) { const x = i % w, y = (i / w) | 0; if (room.mat[Math.floor(y / CELL) * room.cw + Math.floor(x / CELL)] === MAT.GRASS) continue; for (const c of ['ramp', 'step', 'n', 'z', 'em', 'part']) if (b[c][i] !== F[c][i]) { n++; break; } } }
    add('floorAlt equals floor outside GRASS cells', n === 0, `${n} px differ`); }
  // 10. tall wall pixels stand on WALL tiles: the foot of a raised pixel (y + z) lies on, or within 6 px of, a WALL tile, so what
  //     looks solid and what collides agree to under half a tile
  { let n = 0, bad = 0; const isW = (x, y) => { x = Math.max(0, Math.min(w - 1, x)); y = Math.max(0, Math.min(h - 1, y)); return room.solid[Math.floor(y / TILE) * room.tw + Math.floor(x / TILE)] === SOLID.WALL; };
    for (let i = 0; i < w * h; i++) { const p = F.part[i]; if (!(p === PART.WALL || p === PART.CAP || p === PART.ROOT || p === PART.BARK || p === PART.MOSS) || F.z[i] < 4) continue; n++;
      const x = i % w, y = Math.min(h - 1, ((i / w) | 0) + F.z[i]); if (!(isW(x - 6, y - 6) || isW(x + 6, y - 6) || isW(x - 6, y + 6) || isW(x + 6, y + 6))) bad++; }
    const pct = (100 * bad) / (n || 1); add('wall pixels (z >= 4) stand within 6 px of a WALL tile (>= 97%)', pct <= 3, `${pct.toFixed(2)}% of ${n} off`); }
  // 11. fringe hides the lowest 4-6 px of a body standing in the patch
  { const res = []; for (const [ax, ay] of [[372, 270], [392, 286], [412, 298], [384, 302], [402, 264]]) res.push(hiddenRows(P, ax, ay)); const lo = Math.min(...res), hi = Math.max(...res);
    add('fringe hides 4-6 px of a body in the patch', lo >= 3 && hi <= 7 && res.filter((v) => v >= 4 && v <= 6).length >= 3, `hidden rows ${res.join(', ')}`); }
  return out;
}

/** rows of a 20 px wide body standing at (ax, ay) that the fringe sprites in front of it cover (half its width or more) */
export function hiddenRows(P, ax, ay) {
  let rows = 0;
  for (let k = 0; k < 16; k++) {
    const y = ay - k; let cov = 0;
    for (let x = ax - 10; x < ax + 10; x++) for (const s of P.sprites) { if (s.kind !== 'fringe' || s.gy <= ay) continue; const b = s.buf, i = x - s.gx + b.ox, j = y - s.gy + b.oy; if (i >= 0 && j >= 0 && i < b.w && j < b.h && b.ramp[j * b.w + i]) { cov++; break; } }
    if (cov >= 10) rows = k + 1; else break;
  }
  return rows;
}

/** lint every prop buf and cel */
export function propLint(P) {
  const rows = [];
  for (const s of P.sprites) { if (s.kind === 'fringe' || s.kind === 'hedge') continue; const cels = s.buf ? [s.buf] : s.anim.cels; cels.forEach((b, k) => { const l = lint(b); rows.push({ id: s.id + (cels.length > 1 ? '#' + k : ''), px: l.px, colours: l.colours, meanCluster: l.meanCluster, orphanPct: l.orphanPct, spurPct: l.spurPct }); }); }
  return rows;
}

export function checkRoom(room, seed, opt = {}) {
  const P = paintRoom(room, seed); if (opt.plant) opt.plant(P, room);
  const res = checks(room, P), fail = res.filter((r) => !r.pass);
  if (opt.print) { console.log(`-- checks ${room.id} seed ${seed}`); for (const r of res) console.log(`  ${r.pass ? 'ok  ' : 'FAIL'} ${r.name}: ${r.info}`); }
  return { res, fail, P };
}
