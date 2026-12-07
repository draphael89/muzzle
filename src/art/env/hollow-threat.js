// The Hollow under threat, and the home that is worth defending. Painted after the oak and the ground, before the sprites sort:
//   the survey line: the Timberline's stakes with their ribbons, dead straight from the barricade south-west to the oak's roots, a
//     slack cord between them on the ground;
//   the oak chalked with an X on its trunk, facing the camera, like the Timberline's standing tree;
//   a sapling at the clearing's edge already cut: a fresh pale stump, its sawdust, the thin trunk lying beside it;
//   the lived-in things: a round door between two roots with the ground worn bare at its step, a woodpile under a lean-to, a washing
//     line with a shirt and a sock on it, a kettle on a flat stone by the fire.
// DOM-free, deterministic in (room, seed).
import { Buf, PART, N_UP, N_SOUTH, N_BILL, nid, rng, seedOf, hash, leg, stampAt, vnoise, despeckle } from './kit.js';
import { stake } from './timber-props.js';
import { surveyLine } from '../../world/rooms/hollow.js';

const memo = new Map();
const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
const FL = (part, n = N_UP, z = 0) => ({ n, z, em: 0, part });

/** stakes, cord, chalk, sapling and the lived-in props: floor marks straight into ctx.floor, sprites into ctx.sprites */
export function paintThreat(ctx) {
  const { room, seed, floor, m, w, h, dress } = ctx, F = room.features, S = ctx.sprites, line = surveyLine(F);
  // the survey line: stake k of the Hollow's line wears its own look (the Timberline's stake drawer, numbered on past its line)
  line.forEach(([x, y], k) => S.push({ id: k === 4 ? 'stake' : `stake-h${k}`, kind: 'stake', anim: stake(seed, 20 + k), gx: x, gy: y }));
  // the cord, slack by a different amount in each span, laid on the ground from foot to foot; never over the lane, the oak or water
  for (let k = 1; k < line.length; k++) {
    const [x0, y0] = line[k - 1], [x1, y1] = line[k], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), L = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2) || 1, sag = (hash(k, 7, 913) - 0.3) * 4;
    for (let q = 3; q <= n - 3; q++) { const t = q / n, b = sag * 4 * t * (1 - t), x = Math.round(x0 + (x1 - x0) * t - ((y1 - y0) / L) * b), y = Math.round(y0 + (y1 - y0) * t + ((x1 - x0) / L) * b), i = y * w + x;
      if (x < 0 || y < 0 || x >= w || y >= h || m.wall[i] || m.water[i] || m.path[i]) continue; floor.set('mist', 6, FL(PART.PAPER)).px(x, y); }
  }
  chalkX(ctx, F.chalk.x, F.chalk.y);
  // and beside the X the same notice as the barricade's, smaller, nailed to the trunk at its two top corners
  // weathered: rain-greyed (paper 5 and 4, a stain running down from the left nail), hung a little crooked off its two nails (the
  // lower half slips a pixel left), the bottom right corner torn away, a shadow under its foot where it stands off the bark
  { const map = ['aaaaaaaaa.', 'bbbbbbbbbc', 'aaaaaaaaac', 'sdd.dddaac', 'saaaaaaaac', 'sddddd.aac', 'saaaaaaaac', 'aaaaaeeeac', 'aaaaeeeeac', 'aaaaaeeec.', 'cccccccc..', 'kkkkkkkk..'];
    const lg = { a: ['paper', 6], b: ['soot', 2], c: ['paper', 5], d: ['paper', 4], e: ['soot', 3], s: ['paper', 5], k: ['bark', 1] }, x0 = F.chalk.x + 13, y0 = F.chalk.y - 4;
    map.forEach((row, j) => [...row].forEach((c, i) => { if (c === '.') return; const x = x0 + i - (j >= 6 ? 1 : 0), y = y0 + j, k = y * w + x; if (!m.core[k]) return; floor.set(lg[c][0], lg[c][1], { n: N_SOUTH, z: floor.z[k], em: 0, part: c === 'k' ? PART.PROP : PART.PAPER }).px(x, y); }));
    for (const x of [x0 + 1, x0 + 7]) floor.set('iron', 2, { n: N_SOUTH, z: floor.z[(y0 + 1) * w + x], em: 0, part: PART.METAL }).px(x, y0 + 1).px(x, y0 + 2); }
  door(ctx, F.door.x, F.door.y);
  sapling(ctx, F.sapling.x, F.sapling.y);
  S.push({ id: 'woodpile', kind: 'woodpile', buf: woodpile(seed), gx: F.woodpile.x, gy: F.woodpile.y });
  const wl = washing(F.washing.a, F.washing.b); S.push({ id: 'washing', kind: 'washing', buf: wl, gx: F.washing.a[0], gy: Math.max(F.washing.a[1], F.washing.b[1]) });
  S.push({ id: 'kettle', kind: 'kettle', buf: kettle(), gx: F.kettle.x, gy: F.kettle.y });
  for (const s of S) if (['woodpile', 'washing', 'kettle', 'sapling'].includes(s.kind) || /^stake-h/.test(s.id)) { const b = s.buf || s.anim.cels[0]; dress.markBuf(b, s.gx, s.gy - (s.z || 0)); }
}

/** two chalk strokes, 2 px thick, on the trunk's face (mist 6: pale, under Bram's white, and a step lighter breaks that check; in the oak's shade three blind readers took it for a ghosted icon, which is still open); only where the trunk is */
function chalkX(ctx, cx, cy) {
  // drawn by a hand, not ruled: the first stroke long and leaning, the second shorter and steeper, crossing off centre; the chalk
  // thins as it runs out, skips the bark's grooves (darker floor steps), and is paler on the ridges it rubbed hardest
  const { floor, m, w } = ctx;
  const strokes = [[cx - 8, cy - 8, cx + 6, cy + 6, [2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 2, 1, 1, 1]], [cx + 6, cy - 7, cx - 4, cy + 7, [2, 2, 2, 2, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1, 1]]];
  for (const [x0, y0, x1, y1, th] of strokes) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let q = 0; q <= n; q++) {
      const x = Math.round(x0 + ((x1 - x0) * q) / n), y = Math.round(y0 + ((y1 - y0) * q) / n), t = th[Math.min(q, th.length - 1)];
      for (let k = 0; k < t; k++) { const X = x + k, i = y * w + X; if (!m.core[i]) continue; const groove = floor.step[i] <= 2;
        if (groove && q > 1 && q < n - 1 && k === 0 && t === 1) continue; // a skip where the stick jumped a groove
        floor.set('mist', groove || q === 0 || q === n ? 5 : 6, { n: nid(0, 0.95, 0.2), z: floor.z[i], em: 0, part: PART.PAPER }).px(X, y); }
    }
  }
}

/** a round-topped door in the trunk's foot, between two roots: dark planks, a brass knob, a stone step, the ground worn bare before it */
function door(ctx, x0, foot) {
  const { floor, dress, w } = ctx;
  const map = ['..aaaa..', '.abbbba.', 'abbcbbba', 'abbcbbba', 'abbcbbba', 'abbcbdba', 'abbcbbba', 'abbcbbba', 'abbcbbba', 'abbcbbba'];
  const lg = { a: ['wood', 2], b: ['wood', 4], c: ['wood', 3], d: ['brass', 5] };
  map.forEach((row, j) => [...row].forEach((c, i) => { if (c === '.') return; const [rp, st] = lg[c], x = x0 - 4 + i, y = foot - map.length + j; floor.set(rp, st, { n: N_SOUTH, z: map.length - j, em: 0, part: c === 'd' ? PART.METAL : PART.PROP }).px(x, y); dress.mark(x, y); }));
  // the step stone, then the worn patch: bare earth in a ragged half-oval, thinning into the turf
  for (let i = -4; i <= 4; i++) { floor.set('stone', i === -4 || i === 4 ? 3 : 4, FL(PART.STONE)).px(x0 + i, foot); dress.mark(x0 + i, foot); }
  for (let y = foot + 1; y <= foot + 6; y++) for (let x = x0 - 9; x <= x0 + 9; x++) {
    const u = (x - x0) / 9, v = (y - foot) / 6, d = u * u + v * v; if (d > 0.95 + (vnoise(x / 3, y / 2, 41) - 0.5) * 0.5) continue; const i = y * w + x; if (floor.part[i] !== PART.FLOOR && floor.part[i] !== PART.FLORA) continue;
    floor.set('loam', d < 0.45 ? 4 : 5, FL(PART.DIRT)).px(x, y); dress.mark(x, y);
  }
}

/** the cut sapling: a small pale stump (fresh), a fan of sawdust on its east side, the thin trunk lying beside it with its leaves */
function sapling(ctx, sx, sy) {
  const { floor, dress, w, sprites } = ctx;
  sprites.push({ id: 'sapling-stump', kind: 'sapling', buf: saplingStump(), gx: sx, gy: sy });
  for (const [dx, dy, st] of [[4, 0, 6], [5, 0, 7], [5, 1, 6], [6, 1, 6], [7, 1, 7], [6, 2, 6], [7, 2, 6], [8, 2, 6], [4, 1, 6]]) { const x = sx + dx, y = sy + dy; floor.set('wood', st, FL(PART.LITTER)).px(x, y); dress.mark(x, y); }
  // the trunk, felled east along the hedge foot: 3 px of bark, its cut end pale, twigs off it, the crown's leaves still green
  const L = 30, x0 = sx - 3, y0 = sy + 5; // felled west, away from the line
  for (let q = 0; q < L; q++) { const x = x0 - q, y = y0 + Math.round(q * 0.18); for (let k = 0; k < 3; k++) { const st = q === 0 ? (k === 1 ? 6 : 5) : k === 0 ? 4 : k === 1 ? 3 : 2; floor.set(q === 0 ? 'wood' : 'bark', st, FL(PART.PROP, k === 0 ? N_UP : N_SOUTH, 3 - k)).px(x, y + k); dress.mark(x, y + k); } }
  for (const [q, dy, len] of [[10, -1, 3], [17, 3, 3], [22, -1, 4], [25, 3, 3]]) for (let k = 0; k < len; k++) { const x = x0 - q - k, y = y0 + Math.round((q + k) * 0.18) + dy + (dy < 0 ? -k : k) * 0.5 | 0; floor.set('bark', 3, FL(PART.PROP)).px(x, y); dress.mark(x, y); }
  for (const [dx, dy, st] of [[29, -2, 4], [30, -2, 5], [31, -1, 4], [30, -1, 4], [32, 0, 5], [31, 0, 4], [30, 0, 3], [31, 1, 4], [32, 1, 4], [33, 1, 5], [31, 2, 3], [32, 2, 4], [30, 3, 4], [31, 3, 5], [33, -1, 4], [34, 0, 4]]) {
    const x = x0 - dx, y = y0 + 5 + dy - 5 + Math.round(dx * 0.18); floor.set('leaf', st, FL(PART.FOLIAGE, N_UP, 2)).px(x, y); dress.mark(x, y);
  }
}
function saplingStump() {
  return once('sapling-stump', () => {
    const map = ['.aaaa.', 'accbba', 'acccba', '.aaaa.', 'eeeeee', 'effffe', '.eeee.'];
    return stampFrom(map, { a: ['bark', 4, 6], b: ['wood', 5, 6], c: ['wood', 6, 6], e: ['bark', 3, 3], f: ['bark', 2, 3] }, 3, 6);
  });
}

/** split logs stacked under a lean-to of three planks on two posts, the ends facing the camera */
function woodpile(seed) {
  return once('woodpile' + seed, () => {
    const r = rng(seedOf(seed, 'woodpile')), b = new Buf(28, 26, 14, 24), foot = 24;
    for (const px of [2, 24]) for (let k = 0; k <= 18 - (px > 10 ? 4 : 0); k++) for (let q = 0; q < 2; q++) b.set('wood', q === 0 ? 4 : 2, { n: N_SOUTH, z: k, em: 0, part: PART.PROP }).px(px + q, foot - k);
    // the roof: planks sloping from the back-left down to the front-right, their edges lit
    for (let x = 0; x < 28; x++) { const yt = foot - 21 + Math.round(x * 0.16); for (let k = 0; k < 4; k++) b.set('wood', k === 0 ? 6 : k === 3 ? 2 : (x % 9 === 0 ? 3 : 4), { n: k === 0 ? N_UP : N_SOUTH, z: foot - yt - k + 2, em: 0, part: PART.PROP }).px(x, yt + k); }
    // the stack: split log ends (half rounds and quarters), each its own tone, bark on the round side
    // the stack's depth behind the ends: dark bark, so the ends sit in it as a pile and never as a grid
    for (let y = foot - 13; y <= foot; y++) for (let x = 4; x <= 23; x++) { const top = foot - 13 + Math.round(Math.abs(x - 13) * 0.25); if (y < top) continue; b.set('bark', y > foot - 2 ? 2 : 3, { n: N_SOUTH, z: foot - y, em: 0, part: PART.PROP }).px(x, y); }
    const ends = []; let y = foot - 3;
    for (let row = 0; row < 3; row++, y -= 4) { let x = 6 + r.int(0, 2) + (row % 2) * 2; while (x < 22 - row * 2) { const rr = 2 + (r() < 0.6 ? 1 : 0); ends.push([x, y + r.int(-1, 0), rr]); x += rr * 2 + r.int(0, 1); } }
    for (const [ex, ey, rr] of ends) { const t = r() < 0.3 ? ['dun', 5] : r() < 0.5 ? ['wood', 5] : ['wood', 6], cu = r() < 0.5 ? -1 : 0;
      for (let j = -rr; j <= rr; j++) for (let i = -rr; i <= rr; i++) { const d = i * i + j * j; if (d > rr * rr + 1) continue; const rim = d > (rr - 1) * (rr - 1) + 1; b.set(rim ? 'bark' : t[0], rim ? (i + j < 0 ? 4 : 3) : i === cu && j === cu ? t[1] - 1 : t[1], { n: N_SOUTH, z: foot - ey - j, em: 0, part: PART.PROP }).px(ex + i, ey + j); } }
    return despeckle(b);
  });
}

/** two posts and a sagging line with a shirt and a sock pegged on it; anchored at the first post's foot */
function washing(a, bp) {
  return once('washing' + a + bp, () => {
    const dx = bp[0] - a[0], dy = bp[1] - a[1], top = Math.min(0, dy) - 22, W = dx + 6, H = Math.abs(dy) + 26, b = new Buf(W, H, 2, -top), P0 = [2, -top], P1 = [2 + dx, -top + dy];
    const post = (x, y) => { for (let k = 0; k <= 18; k++) for (let q = 0; q < 2; q++) b.set('wood', q === 0 ? 5 : 3, { n: N_SOUTH, z: k, em: 0, part: PART.PROP }).px(x + q, y - k); };
    post(P0[0], P0[1]); post(P1[0], P1[1]);
    const lineY = (x) => { const t = (x - P0[0]) / (P1[0] - P0[0]); return Math.round(P0[1] - 17 + dy * t + 6 * 4 * t * (1 - t)); };
    for (let x = P0[0] + 1; x < P1[0]; x++) b.set('canvas', 4, { n: N_BILL, z: 17, em: 0, part: PART.PROP }).px(x, lineY(x));
    // a shirt: shoulders on the line, sleeves out, a darker fold down its middle (indigo, faded)
    const sx = P0[0] + Math.round(dx * 0.3), sy = lineY(sx) + 1;
    stampAt(b, ['aabbbbbaa', 'abbbbbbba', 'abbbcbbba', '.bbbcbbb.', '.bbbcbbb.', '.bbbcbbb.', '.bbbbbbb.'], leg({ a: 'indigo 5', b: 'indigo 6', c: 'indigo 4' }, { n: N_BILL, z: 14, em: 0, part: PART.PROP }), sx - 3, sy);
    // a long sock, toe kicked out
    const kx = P0[0] + Math.round(dx * 0.66), ky = lineY(kx) + 1;
    stampAt(b, ['aa', 'ab', 'ab', 'ab', 'ab', 'abbb', '.bbb'], leg({ a: 'fawn 6', b: 'fawn 5' }, { n: N_BILL, z: 14, em: 0, part: PART.PROP }), kx, ky);
    return b;
  });
}

/** a black kettle on a flat stone, its spout to the fire */
function kettle() {
  return once('hollow-kettle', () => stampFrom(['...a....', '..aba...', '.abbba.c', 'abbbbbac', 'abbbbbc.', '.aaaaa..', 'dddddddd', '.eeeeee.'],
    { a: ['iron', 2, 4], b: ['iron', 3, 4], c: ['iron', 2, 4], d: ['stone', 4, 1], e: ['stone', 3, 0] }, 4, 7));
}

function stampFrom(map, lg, ox, oy) {
  const b = new Buf(map[0].length, map.length, ox, oy);
  map.forEach((row, j) => [...row].forEach((c, i) => { if (c === '.') return; const [rp, st, z] = lg[c]; b.set(rp, st, { n: j < 2 ? N_UP : N_SOUTH, z: Math.max(0, z + (map.length - 1 - j) - 2), em: 0, part: PART.PROP }).px(i, j); }));
  return b;
}
void hash;
