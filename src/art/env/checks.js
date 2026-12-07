// Composition asserts for a painted room. Each check returns numbers and a pass flag; `checkRoom` paints, optionally plants a fault, and
// runs them all. A check only counts if a planted fault makes it fail: tools/env-preview.mjs --plant <name> proves each one.
import { RAMP_LCH, R } from '../palette.js';
import { lint } from '../buf.js';
import { PART } from './parts.js';
import { paintRoom } from './paint.js';
import { masks } from './rooms.js';
import { TILE, CELL, SOLID, MAT } from '../../world/room.js';
import { curve } from '../../world/rooms/shapes.js';
import { longestStair } from './stair.js';
import { noticeScrap } from './props.js';
import { surveyLine } from '../../world/rooms/hollow.js';

const C = (ramp, step) => RAMP_LCH[ramp][step][1], Lof = (ramp, step) => RAMP_LCH[ramp][step][0];
const FORBIDDEN = ['danger', 'gold', 'scarf', 'blaze'].map((n) => R[n]);
const bufsOf = (P) => [P.floor, P.floorAlt.cut, P.floorAlt.ash, P.floorAlt.bloom, ...P.sprites.flatMap((s) => (s.buf ? [s.buf] : s.anim.cels)), ...P.sprites.flatMap((s) => (s.states ? [s.states.torn, s.states.open] : [])), ...P.canopy.map((c) => c.buf)];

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
  const F = P.floor, sp = room.spawn, tl = room.id === 'timberline';
  const FR = tl ? R.sedge : R.turf, STEPS = tl ? [4, 5, 6] : [3, 4, 5]; // the room's quiet floor ramp and its three values
  // the Timberline's walked ground is the lane and the ruts; its footpaths carry sawdust by the pit on purpose
  const walked = tl ? (i) => m.lane[i] || m.ruts[i] : (i) => m.path[i];
  // 1. dressing: none on the path, the yard's working ground, or within 20 px of the spawn
  //    read two ways: the dress mask the painters keep, and independently the floor's part tags (flora, litter, moss, grass)
  { let n = 0, at = null; const DRESS = [PART.FLORA, PART.LITTER, PART.MOSS, PART.GRASS];
    const isDress = tl ? (i) => (P.dress[i] && !P.propFoot[i] && !m.grass[i]) || (DRESS.includes(F.part[i]) && !m.grass[i]) : (i) => P.dress[i] || DRESS.includes(F.part[i]); // the Timberline's tall-grass patches are terrain, and a prop's foot is not dressing
    for (let i = 0; i < w * h; i++) { if (!isDress(i)) continue; const x = i % w, y = (i / w) | 0; if (walked(i) || m.yard[i] || (x - sp.x) ** 2 + (y - sp.y) ** 2 <= 400) { n++; at = at || [x, y]; } }
    add('no dressing on path / yard / spawn', n === 0, `${n} px${at ? ' first at ' + at : ''}`); }
  // the sawpit is a dug rectangle: its plank edges are meant to be straight
  const nearPit = (i) => { const x = i % w, y = (i / w) | 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && m.pit[yy * w + xx]) return true; } return false; };
  // 2. straight edges >= 26 px on banks, dirt and hedge lines (painted pixels)
  for (const [name, test] of [['bank', (i) => F.part[i] === PART.WATER], ['dirt', (i) => (F.part[i] === PART.DIRT && !(tl && nearPit(i))) || (F.part[i] === PART.ASH && m.hearth[i])], ['hedge line', (i) => F.part[i] === PART.WALL || F.part[i] === PART.CAP || (F.part[i] === PART.BARK && m.hedge[i])]]) {
    const mk = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) mk[i] = test(i) ? 1 : 0; const r = straightRuns(mk, w, h);
    add(`no straight ${name} edge >= 26 px`, r.best < 26, `longest ${r.best} px at ${r.at}`);
  }
  //    and between turf values (3 / 4 / 5): only turf-against-turf edges count; walls and dirt are measured above
  { let best = 0, at = null; for (const st of STEPS) { const mk = new Uint8Array(w * h); for (let k = 0; k < w * h; k++) mk[k] = F.ramp[k] !== FR || F.part[k] !== PART.FLOOR || (tl && room.solid[Math.floor(((k / w) | 0) / TILE) * room.tw + Math.floor((k % w) / TILE)] === SOLID.WALL) ? 2 : F.step[k] === st ? 1 : 0; const r = straightRuns(mk, w, h); if (r.best > best) { best = r.best; at = r.at; } }
    add('no straight turf value edge >= 26 px', best < 26, `longest ${best} px${at ? ' at ' + at : ''}`); }
  // 3. largest bare rectangle outside the yard
  { const bare = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) bare[i] = (F.part[i] === PART.FLOOR || F.part[i] === PART.DIRT) && !P.dress[i] && !m.yard[i] && !m.grass[i] && !(tl && room.solid[Math.floor(((i / w) | 0) / TILE) * room.tw + Math.floor((i % w) / TILE)] !== SOLID.OPEN) ? 1 : 0;
    const box = bareBox(bare, w, h, 97, 65), big = largestBare(bare, w, h); add('no bare 97x65 box outside the yard', !box.fits, `largest bare rect ${big.w}x${big.h} at ${big.x},${big.y}${box.fits ? '; a 97x65 box fits at ' + box.at : ''}`); }
  // 4. chroma budget on the composed frame
  const fr = compose(P);
  { let n = 0; for (let i = 0; i < w * h; i++) if (fr.ramp[i] && C(fr.ramp[i], fr.step[i]) > 0.12) n++; const pct = (100 * n) / (w * h); add('strong chroma (>.12) <= 10% of pixels', pct <= 10, `${pct.toFixed(2)}%`); }
  // 5. forbidden ramps; flame only on fire
  { let bad = 0, fl = 0; for (const b of bufsOf(P)) for (let i = 0; i < b.ramp.length; i++) { if (FORBIDDEN.includes(b.ramp[i])) bad++; if (b.ramp[i] === R.flame && b.part[i] !== PART.FLAME) fl++; } add('no danger / gold / scarf / blaze; flame only on fire', bad === 0 && fl === 0, `${bad} forbidden, ${fl} flame off fire`); }
  // 6. combat floor value: turf neighbours at most .06 L apart (dressing excluded)
  { let mx = 0, at = null; for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const i = y * w + x, j = (y + dy) * w + x + dx; if (y + dy >= h) continue; if (F.part[i] !== PART.FLOOR || F.part[j] !== PART.FLOOR || F.ramp[i] !== FR || F.ramp[j] !== FR || P.dress[i] || P.dress[j]) continue; const d = Math.abs(Lof(FR, F.step[i]) - Lof(FR, F.step[j])); if (d > mx) { mx = d; at = [x, y]; } }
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
  if (tl) { timberChecks(room, P, m, add); return out; }
  // 11. fringe hides the lowest 4-6 px of a body standing in the patch (every sample stands 8 px or more inside the outline in hollow.js: at the frayed rim less is hidden, and that is meant)
  { const res = []; for (const [ax, ay] of [[372, 270], [392, 286], [412, 298], [384, 302], [398, 276]]) res.push(hiddenRows(P, ax, ay)); const lo = Math.min(...res), hi = Math.max(...res);
    add('fringe hides 4-6 px of a body in the patch', lo >= 3 && hi <= 7 && res.filter((v) => v >= 4 && v <= 6).length >= 3, `hidden rows ${res.join(', ')}`); }
  hollowThreatChecks(room, P, m, add);
  return out;
}

/** the Timberline's own checks: the way through, the crew's ground, the first screen, a quiet floor, ribbon and chalk colours */
export const VIEW = { w: 480, h: 270 };
const LANDMARKS = { 'felled oak': /^(felled|oak-stump)/, 'stump field': /^stump/, 'log stack': /^stack/, sawpit: /^sawpit/, 'standing tree': /^tree/, 'site tent': /^(tent|lantern|table)/, kettle: /^kettle/, 'survey line': /^stake/, gate: /^gate/ };
export function firstScreen(room) { const sp = room.spawn; return { x: Math.max(0, Math.min(room.w - VIEW.w, sp.x - VIEW.w / 2)), y: Math.max(0, Math.min(room.h - VIEW.h, sp.y - VIEW.h / 2)), w: VIEW.w, h: VIEW.h }; }
function timberChecks(room, P, m, add) {
  const w = P.w, h = P.h, F = P.floor, sp = room.spawn, tw = room.tw, th = room.th;
  // 12. every exit is reachable from the spawn on foot (OPEN tiles, 4-neighbour)
  { const seen = new Uint8Array(tw * th), q = [], s0 = Math.floor(sp.y / TILE) * tw + Math.floor(sp.x / TILE); seen[s0] = 1; q.push(s0);
    while (q.length) { const t = q.pop(), x = t % tw, y = (t / tw) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= tw || yy >= th) continue; const k = yy * tw + xx; if (!seen[k] && room.solid[k] === SOLID.OPEN) { seen[k] = 1; q.push(k); } } }
    const res = room.exits.map((e) => { let ok = false; for (let y = e.y; y < e.y + e.h && !ok; y += 2) for (let x = e.x; x < e.x + e.w && !ok; x += 2) { const k = Math.floor(Math.min(h - 1, y) / TILE) * tw + Math.floor(Math.min(w - 1, x) / TILE); if (seen[k]) ok = true; } return e.to + (ok ? ' ok' : ' CUT'); });
    add('every exit reachable from the spawn', res.every((r) => r.endsWith('ok')), res.join(', ')); }
  // 13. the crew stand on open ground: the 3x3 tiles round each spot are OPEN, 120 px or more from the spawn
  { const res = room.crew.map((c) => { const [x, y] = c.at, d = Math.round(Math.sqrt((x - sp.x) ** 2 + (y - sp.y) ** 2)); let open = true; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const tx = Math.floor(x / TILE) + dx, ty = Math.floor(y / TILE) + dy; if (tx < 0 || ty < 0 || tx >= tw || ty >= th || room.solid[ty * tw + tx] !== SOLID.OPEN) open = false; } return { k: c.kind, d, ok: open && d >= 120, open }; });
    add('crew on open ground, >= 120 px from the spawn', res.length === 5 && res.every((r) => r.ok), res.map((r) => `${r.k} ${r.d}px${r.open ? '' : ' BLOCKED'}`).join(', ')); }
  // 14. the first screen holds the lane and at least three landmarks (a sprite's foot inside the view; the stump field needs three stumps)
  { const v = firstScreen(room), inV = (s) => s.gx >= v.x && s.gx < v.x + v.w && s.gy >= v.y && s.gy < v.y + v.h, seen = [];
    for (const [name, re] of Object.entries(LANDMARKS)) { const n = P.sprites.filter((s) => re.test(s.id) && inV(s)).length; if (n >= (name === 'stump field' ? 3 : 1)) seen.push(name); }
    let lane = 0; for (let y = v.y; y < v.y + v.h; y++) for (let x = v.x; x < v.x + v.w; x++) if (m.lane[y * w + x] && F.part[y * w + x] === PART.DIRT) lane++;
    add('first screen: the lane and >= 3 landmarks', lane >= 400 && seen.length >= 3, `lane ${lane} px; ${seen.length}: ${seen.join(', ')}`); }
  // 15. quiet floor: lone pixels (no 4-neighbour of the same colour) on the walkable floor, dressing excluded, under 0.5%
  { let n = 0, lone = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if ((F.part[i] !== PART.FLOOR && F.part[i] !== PART.DIRT) || P.dress[i]) continue; n++;
      const same = (j) => F.ramp[j] === F.ramp[i] && F.step[j] === F.step[i]; if (!same(i - 1) && !same(i + 1) && !same(i - w) && !same(i + w)) lone++; }
    const pct = (100 * lone) / (n || 1); add('quiet floor: lone pixels < 0.5% of the walkable floor', pct < 0.5, `${lone} of ${n} (${pct.toFixed(3)}%)`); }
  // 16. survey ribbons are not red, orange or magenta (hue 300-75 with chroma > .04)
  { let bad = 0, n = 0; for (const s of P.sprites) { if (!/^stake/.test(s.id)) continue; for (const b of s.anim ? s.anim.cels : [s.buf]) for (let i = 0; i < b.ramp.length; i++) { if (!b.ramp[i] || b.ramp[i] === R.wood) continue; const [, c, hh] = RAMP_LCH[b.ramp[i]][b.step[i]], hue = ((hh % 360) + 360) % 360; if (c <= 0.04) continue; n++; if (hue >= 300 || hue < 75) bad++; } }
    add('ribbons not red / orange / magenta', bad === 0 && n > 0, `${bad} warm of ${n} ribbon px`); }
  // 17. chalk and canvas stay under Bram's white: mist, canvas and paper darker than even his shaded white (blaze 4) anywhere in the room
  { const top = Lof(R.blaze, 4) - 0.005, LIGHT = [R.mist, R.canvas, R.paper]; let mx = 0, who = '';
    for (const s of P.sprites) for (const b of s.anim ? s.anim.cels : [s.buf]) for (let i = 0; i < b.ramp.length; i++) if (LIGHT.includes(b.ramp[i])) { const L = Lof(b.ramp[i], b.step[i]); if (L > mx) { mx = L; who = s.id; } }
    for (let i = 0; i < w * h; i++) if (LIGHT.includes(F.ramp[i])) { const L = Lof(F.ramp[i], F.step[i]); if (L > mx) { mx = L; who = 'floor'; } }
    add("chalk and canvas under Bram's white (< his shaded white)", mx <= top, `brightest ${mx.toFixed(3)} (${who}); Bram's white ${Lof(R.blaze, 6).toFixed(3)}, shaded ${Lof(R.blaze, 4).toFixed(3)}`); }
  // 18. no staircase edges on the floor: the longest run of regular steps along any tone boundary (walked floor and dirt, dressing excluded)
  //     under 16 px. The floor before this pass measured 26-38 px on seeds 1-8 (its rut banks), so it trips this.
  { const key = (i) => (F.part[i] === PART.FLOOR || F.part[i] === PART.DIRT) && !P.dress[i] ? F.ramp[i] * 8 + F.step[i] : 0, st = longestStair(key, w, h);
    add('no staircase edge on the floor >= 16 px', st.px < 16, `longest ${st.px} px (${st.steps} steps of ${st.run}) at ${st.at}`); }
  // 19. stumps not alike: no two stumps within 80 px share size class, lean and mark (root plates, brush and cordwood are not stumps)
  { const S = (room.stumps || []).filter((q) => q.kind === 'stump'); let bad = null, n = 0;
    for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) { const A = S[a], B = S[b]; if (Math.hypot(A.x - B.x, A.y - B.y) > 80) continue; n++; if (A.size === B.size && A.lean === B.lean && A.mark === B.mark) bad = bad || `${A.x},${A.y} and ${B.x},${B.y}`; }
    add('no two stumps within 80 px alike (size, lean, mark)', S.length >= 8 && !bad, `${S.length} stumps, ${n} close pairs${bad ? '; alike: ' + bad : ''}`); }
  // 20. the lane's width varies: across its centre line the widest is at least 1.4x the narrowest
  //     measured between the 10th and 90th percentile, so a bend or the fork alone cannot pass it
  { const ws = trackWidths(room, P, m).map((t) => t.wd).sort((a, b) => a - b), lo = ws[Math.floor(ws.length * 0.1)], hi = ws[Math.floor(ws.length * 0.9)];
    add('lane width varies >= 40% along its length', ws.length >= 20 && hi >= 1.4 * lo, `${ws.length} samples, p10 ${lo} px, p90 ${hi} px (x${(hi / lo).toFixed(2)}); full range ${ws[0]}-${ws[ws.length - 1]}`); }
}

/** the Hollow under threat: the barricade's states, the notices' paper, the survey line, and the ground the lesson and the crew need */
function hollowThreatChecks(room, P, m, add) {
  const w = P.w, F = P.floor, f = room.features;
  // 21. the barricade's three states share anchor and size, and each differs from the others by at least 60 px
  { const s = P.sprites.find((q) => q.id === 'barricade'), st = s && s.states, names = ['shut', 'torn', 'open'];
    if (!st || !names.every((k) => st[k])) add('barricade states: same anchor and size, each >= 60 px from the others', false, 'no states');
    else { const same = names.every((k) => st[k].w === st.shut.w && st[k].h === st.shut.h && st[k].ox === st.shut.ox && st[k].oy === st.shut.oy) && s.buf === st.shut;
      const diff = (a, b) => { let n = 0; for (let i = 0; i < a.ramp.length; i++) if (a.ramp[i] !== b.ramp[i] || (a.ramp[i] && a.step[i] !== b.step[i])) n++; return n; };
      const d = [diff(st.shut, st.torn), diff(st.torn, st.open), diff(st.shut, st.open)];
      add('barricade states: same anchor and size, each >= 60 px from the others', same && Math.min(...d) >= 60, `${same ? 'one anchor and size' : 'anchor or size differs'}; shut/torn ${d[0]}, torn/open ${d[1]}, shut/open ${d[2]} px`); } }
  // 22. paper and chalk under Bram's shaded white: the notices (every state, the scrap), the trunk's X, the cord
  { const top = Lof(R.blaze, 4) - 0.005, LIGHT = [R.mist, R.canvas, R.paper]; let mx = 0, who = '';
    const look = (b, id) => { for (let i = 0; i < b.ramp.length; i++) if (LIGHT.includes(b.ramp[i])) { const L = Lof(b.ramp[i], b.step[i]); if (L > mx) { mx = L; who = id; } } };
    for (const s of P.sprites) { for (const b of s.anim ? s.anim.cels : [s.buf]) look(b, s.id); if (s.states) for (const k of Object.keys(s.states)) look(s.states[k], s.id + '.' + k); }
    look(F, 'floor'); look(noticeScrap(), 'noticeScrap');
    add("notices and chalk under Bram's white", mx <= top && mx > 0, `brightest ${mx.toFixed(3)} (${who}); limit ${top.toFixed(3)}`); }
  // 25. the states and the scrap (the scrap is not in the painted room): no reserved ramp, lone pixels under 4% of their solid pixels
  { const s = P.sprites.find((q) => q.id === 'barricade'), list = [...Object.entries(s?.states || {}), ['scrap', noticeScrap()]]; let bad = 0, worst = 0, wn = '';
    for (const [k, b] of list) { let solid = 0, lone = 0; const same = (i, j) => b.ramp[j] === b.ramp[i] && b.step[j] === b.step[i];
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const i = y * b.w + x; if (!b.ramp[i]) continue; solid++; if (FORBIDDEN.includes(b.ramp[i])) bad++;
        const nb = [x > 0 && i - 1, x < b.w - 1 && i + 1, y > 0 && i - b.w, y < b.h - 1 && i + b.w].filter((j) => j !== false); if (!nb.some((j) => same(i, j))) lone++; }
      const pct = (100 * lone) / (solid || 1); if (pct > worst) { worst = pct; wn = k; } }
    add('barricade states and scrap: no reserved ramp, lone pixels < 4%', bad === 0 && worst < 4, `${bad} reserved; worst lone ${worst.toFixed(1)}% (${wn})`); }
  // 23. the survey line is dead straight: every stake foot within 1.5 px of the line from the barricade to the oak, the last at the roots
  { const L = surveyLine(f), [ax, ay] = L[0], [bx, by] = L[L.length - 1], len = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2), st = P.sprites.filter((q) => q.kind === 'stake');
    const off = st.map((q) => Math.abs((q.gx - ax) * (by - ay) - (q.gy - ay) * (bx - ax)) / len), worst = Math.max(...off);
    let near = 99; for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) if (m.oak[(by + dy) * w + bx + dx]) near = Math.min(near, Math.sqrt(dx * dx + dy * dy));
    add('survey line: stakes dead straight, the last at the oak', st.length >= 5 && worst <= 1.5 && near <= 6, `${st.length} stakes, worst ${worst.toFixed(2)} px off the line; last stake ${near.toFixed(1)} px from the roots`); }
  // 24. the new things keep off the lesson's ground and the crew's entry: no foot in the lane mouth (474..516, 60..86), none within 24 px
  //     of the dummy (416,168) or the pitcher (488,232), and nothing that stops a body (stake, woodpile) on the hearth
  { const NEW = ['stake', 'woodpile', 'washing', 'kettle', 'sapling'], bad = [];
    for (const q of P.sprites) { if (!NEW.includes(q.kind)) continue; const x = q.gx, y = q.gy;
      if (x >= 474 && x <= 516 && y >= 60 && y <= 86) bad.push(q.id + ' in the lane mouth'); for (const [px, py, nm] of [[416, 168, 'dummy'], [488, 232, 'pitcher']]) if ((x - px) ** 2 + (y - py) ** 2 < 24 * 24) bad.push(`${q.id} by the ${nm}`);
      if ((q.kind === 'stake' || q.kind === 'woodpile') && m.hearth[Math.round(y) * w + Math.round(x)]) bad.push(q.id + ' on the hearth'); }
    add("new props clear of the lesson's ground and the crew's entry", bad.length === 0, bad.length ? bad.join(', ') : `${P.sprites.filter((q) => NEW.includes(q.kind)).length} props clear`); }
}

/** the longest staircase on the floor's tone boundaries (see stair.js) */
export const stairs = longestStair;

/** the track's width (lane, then ruts) measured across its centre line every 4 px: painted mud, water and the verge inside the track. */
export function trackWidths(room, P, m) {
  const w = P.w, h = P.h, F = P.floor, f = room.features, line = [...curve(f.lane.line, false, 12), ...curve(f.ruts.line, false, 12).slice(1)];
  const inT = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return false; const i = y * w + x, p = F.part[i]; return p === PART.DIRT || p === PART.WATER || p === PART.SHORE || (m.path[i] && (p === PART.FLOOR || p === PART.STONE)); };
  const out = []; let acc = 0;
  for (let k = 1; k < line.length; k++) {
    const [ax, ay] = line[k - 1], [bx, by] = line[k], dx = bx - ax, dy = by - ay, l = Math.sqrt(dx * dx + dy * dy) || 1;
    for (let t = acc; t < l; t += 4) {
      const cx = ax + (dx * t) / l, cy = ay + (dy * t) / l, nx = -dy / l, ny = dx / l; if (cy > h - 18 || cx > w - 30 || cx < 0) continue;
      if (!inT(Math.round(cx), Math.round(cy))) continue;
      const reach = (s) => { let d = 0, miss = 0; for (let q = 1; q < 90; q++) { if (inT(Math.round(cx + nx * q * s), Math.round(cy + ny * q * s))) { d = q; miss = 0; } else if (++miss > 2) break; } return d; };
      out.push({ x: Math.round(cx), y: Math.round(cy), wd: reach(1) + reach(-1) + 1 });
    }
    acc = (acc - l) % 4; if (acc < 0) acc += 4;
  }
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
