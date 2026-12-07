// Props of the Hollow: the campfire (ring, pit, flames), the Run Stump and its ledger, the sitting log, the pitch barrel, the lantern,
// the Authority's barricade and its survey stake. Each draw returns a Buf anchored at its ground point. Memoised by key.
import { Buf, PART, N_UP, N_SOUTH, N_BILL, nid, rng, seedOf, fromMap, leg, stampAt, hash, dsin, dcos, despeckle } from './kit.js';
import { R } from '../palette.js';

const memo = new Map();
const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
const P = (part, n = N_BILL, extra = {}) => ({ n, z: -1, em: 0, part, ...extra });

// ---------------------------------------------------------------- campfire
// flames: ragged tongues, three flat tones (a deep, b body, c core), emissive. Never round. 6 cels.
const FLAME_CELS = [
  ['......a.......', '.....aa.......', '.....ab...a...', '....aab..aa...', '.a..abb..ab...', '.aa.abba.abb..', '.ab.abbaabba..', '..abbbcbbbba..', '..abbccbbcbaa.', '.aabbcccbccba.', '.abbccccccbba.', 'aabcccccccbbaa', 'abbccccccccbba', '.abbcccccccbaa', '..abbbcccbbba.'],
  ['.........a....', '........aa....', '...a....ab....', '...aa..abb....', '...ab..abba...', '..abb.aabba.a.', '..abbaabcbaaa.', '.aabbbbccbbba.', '.abbcbbccbbba.', '.abccbccccbba.', 'aabcccccccbbaa', 'abbccccccccbba', 'abbcccccccccba', '.abbccccccbba.', '..aabbcccbbaa.'],
  ['.....a........', '.....aa....a..', '....aba...aa..', '....abba..ab..', '.a..abba.abb..', '.aa.abcbaabba.', '.abaabcbbbcba.', '..abbccbbccba.', '.aabcccbcccbaa', '.abbccccccccba', 'aabcccccccccba', 'abbcccccccccba', 'abbccccccccbba', '.abbbcccccbba.', '..aabbbcbbbaa.'],
  ['........a.....', '...a....aa....', '...aa..aba....', '..aba..abb..a.', '..abb.aabba.a.', '.aabbaabcba.a.', '.abbbabccbaab.', '.abcbbbccbbbba', '.abccbcccccbba', 'aabcccccccccba', 'abbcccccccccba', 'abccccccccccba', 'abbcccccccccba', '.abbccccccbba.', '..abbbcccbbaa.'],
  ['..a...........', '..aa......a...', '..ab.....aa...', '.aab..a..ab...', '.abb..aa.abb..', '.abba.abaabba.', '.abbbaabbbcba.', '..abcbbcbccba.', '.aabccbcccbbaa', '.abbccccccccba', 'aabcccccccccba', 'abbccccccccbba', 'abbcccccccccba', '.abbcccccccba.', '..aabbcccbbba.'],
  ['.......a......', '......aa..a...', '..a...ab..aa..', '..aa.aab..ab..', '..ab.abb.abb..', '.aab.abbaabba.', '.abbaabcbbbba.', '.abbbbccbcbba.', 'aabccbccccbbaa', 'abbcccccccccba', 'abcccccccccbba', 'abbcccccccccba', 'abbccccccccbba', '.abbcccccccba.', '..abbbcccbbaa.'],
];
export function flame() {
  return once('flame', () => {
    const lg = leg({ a: 'flame 3 170', b: 'flame 5 220', c: 'flame 7 255' }, P(PART.FLAME));
    const cels = FLAME_CELS.map((m) => fromMap(m, lg, 7, m.length - 1));
    return { cels, hold: [6, 5, 7, 5, 6, 5] };
  });
}
/** fire ring stones split into the back half (behind the flames) and the front half (in front of them and of the actors' feet) */
export function fireRing(seed) {
  return once('ring' + seed, () => {
    const r = rng(seedOf(seed, 'ring')), back = new Buf(40, 24, 20, 14), front = new Buf(40, 24, 20, 14), n = 9, R0 = 12;
    const stones = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + r.range(-0.12, 0.12); stones.push({ x: dcos(a) * R0, y: dsin(a) * R0 * 0.82, w: r.int(6, 8), h: r.int(4, 5), v: r.int(0, 2) }); }
    stones.sort((p, q) => p.y - q.y);
    for (const s of stones) {
      const b = s.y < 0 ? back : front, cx = 20 + s.x, cy = 14 + s.y;
      for (let y = Math.floor(cy - s.h - 2); y <= cy + 1; y++) for (let x = Math.floor(cx - s.w / 2); x <= cx + s.w / 2; x++) {
        const u = (x + 0.5 - cx) / (s.w / 2), vt = (y + 0.5 - (cy - s.h + 1)) / (s.h / 2 + 0.5), vb = (y + 0.5 - cy) / 2.2;
        const inTop = u * u + vt * vt <= 1, inBody = Math.abs(u) <= 1 - Math.max(0, (y - cy) * 0.25) && y >= cy - s.h + 1 && y <= cy + 1;
        if (!inTop && !inBody) continue; void vb;
        let st, n2 = N_SOUTH; const z = Math.max(0, Math.round(cy + 1 - y));
        if (inTop && y <= cy - s.h + 2) { st = u < -0.2 && vt < 0.2 ? 6 : 5; n2 = u < -0.2 ? nid(-0.4, -0.3, 0.86) : N_UP; } else st = y >= cy ? 2 : u > 0.3 ? 3 : 4;
        if (s.y < 0 && y >= cy - 1 && u > -0.6) st = Math.min(st, 3); // soot on the inside faces of the back stones
        b.set(s.v === 2 ? 'mist' : 'stone', st - (s.v === 1 ? 1 : 0), { n: n2, z, em: 0, part: PART.STONE }).px(x, y);
      }
    }
    return { back, front };
  });
}
/** the pit: ash, two charred sticks crossing, glowing ends. Baked into the floor (flat). */
export function firePit(floor, cx, cy, dress) {
  const o = (part, em = 0) => ({ n: N_UP, z: 0, em, part });
  for (let y = cy - 9; y <= cy + 8; y++) for (let x = cx - 10; x <= cx + 10; x++) {
    const u = (x + 0.5 - cx) / 10, v = (y + 0.5 - cy) / 8.5; if (u * u + v * v > 1) continue;
    floor.set('ash', u * u + v * v < 0.35 ? 3 : 4, o(PART.ASH)).px(x, y); dress.mark(x, y);
  }
  // sticks: soot with ember ends
  const sticks = [[[cx - 7, cy + 3], [cx + 5, cy - 2]], [[cx - 5, cy - 3], [cx + 7, cy + 2]]];
  for (const [[x0, y0], [x1, y1]] of sticks) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let q = 0; q <= n; q++) { const x = Math.round(x0 + ((x1 - x0) * q) / n), y = Math.round(y0 + ((y1 - y0) * q) / n);
      floor.set('soot', q < 2 || q > n - 2 ? 4 : 2, o(PART.PROP)).px(x, y).px(x, y + 1);
      if (q === 0 || q === n) floor.set('flame', 2, o(PART.FLAME, 120)).px(x, y); }
  }
}

// ---------------------------------------------------------------- the Run Stump and its ledger
export function runStump(seed) {
  return once('stump' + seed, () => {
    const r = rng(seedOf(seed, 'stump')), W = 34, H = 30, b = new Buf(W, H, 17, 24), cx = 17, R0 = 13, top = 10; // top face height
    // root flare at the foot
    for (const [a, l] of [[-2.7, 7], [-0.4, 6], [0.5, 8], [2.4, 6], [1.6, 5]]) for (let k = 0; k < l; k++) {
      const x = Math.round(cx + dcos(a) * (R0 - 1 + k)), y = Math.round(24 + dsin(a) * (R0 * 0.55 + k * 0.5)); const wd = Math.max(1, 3 - (k >> 1));
      for (let q = 0; q < wd; q++) b.set('bark', q === 0 ? 4 : 3, { n: nid(dcos(a), dsin(a) + 0.4, 0.5), z: Math.max(0, 2 - (k >> 2)), em: 0, part: PART.PROP }).px(x, y - q);
    }
    // side: a cylinder face from the foot ring up to the top ring, grooves every ~7 px following the trunk
    for (let x = cx - R0; x <= cx + R0; x++) {
      const u = (x + 0.5 - cx) / R0; if (Math.abs(u) > 1) continue; const dy = Math.round(Math.sqrt(1 - u * u) * R0 * 0.55);
      const yTop = 24 - top + dy, yFoot = 24 + dy, groove = (x - cx + 40 + (r() < 0.2 ? 1 : 0)) % 7 === 0 && Math.abs(u) < 0.92;
      for (let y = yTop; y <= yFoot; y++) {
        let st = u < -0.45 ? 5 : u < 0.4 ? 4 : 3; if (groove && y > yTop + 1) st -= 2; if (y >= yFoot - 1) st = Math.min(st, 2);
        b.set('bark', st, { n: nid(u * 0.95, Math.sqrt(1 - u * u), 0.1), z: yFoot - y, em: 0, part: PART.PROP }).px(x, y);
      }
    }
    // top: sawn face with growth rings and a radial check, a bark rim
    for (let y = 24 - top - R0; y <= 24 - top + R0; y++) for (let x = cx - R0; x <= cx + R0; x++) {
      const u = (x + 0.5 - cx) / R0, v = (y + 0.5 - (24 - top)) / (R0 * 0.55); const d = Math.sqrt(u * u + v * v); if (d > 1) continue;
      let rp = 'wood', st = 5;
      if (d > 0.88) { rp = 'bark'; st = u + v < -0.3 ? 6 : 4; }
      else { const ring = Math.floor(d * 6.2 + (hash(Math.round(u * 8), Math.round(v * 8), 3) < 0.15 ? 1 : 0)); st = ring % 2 ? 4 : 5; if (d < 0.12) st = 3; if (u + v < -0.9 && ring % 2 === 0) st = 6; }
      b.set(rp, st, { n: N_UP, z: top, em: 0, part: PART.PROP }).px(x, y);
    }
    // the check: a crack from the heart toward the south-east
    for (let k = 2; k < 10; k++) b.set('wood', 2, { n: N_UP, z: top, em: 0, part: PART.PROP }).px(cx + Math.round(k * 0.8), 24 - top + Math.round(k * 0.35));
    // the ledger: an open book, leather boards, two pages with ruled lines, a plum ribbon
    const bx = cx - 9, by = 24 - top - 6;
    const book = [
      '.aaaaaaaaaaaaaaaaa.',
      'abcccccccbcccccccba',
      'abcdddddcbcddddccba',
      'abccccccdbcccccccba',
      'abcddddccbcdddddcba',
      'abccccccbbcccdddcba',
      'abcdddccbbcccccccba',
      'abbbbbbbbbbbbbbbbba',
      '.aaaaaaaaaaaaaaaaa.',
    ];
    stampAt(b, book, leg({ a: 'leather 2', b: 'leather 4', c: 'paper 6', d: 'paper 4' }, { n: N_UP, z: top + 1, em: 0, part: PART.PAPER }), bx, by);
    stampAt(b, ['e', 'e', 'f'], leg({ e: 'plum 4', f: 'plum 3' }, { n: N_UP, z: top + 1, em: 0, part: PART.PAPER }), bx + 13, by + 8);
    return b;
  });
}

// ---------------------------------------------------------------- the sitting log
export function sitLog(seed, len = 34) {
  return once('log' + seed + len, () => {
    const r = rng(seedOf(seed, 'log')), W = len + 6, b = new Buf(W, 18, W >> 1, 14), y0 = 14, R0 = 4.5; // radius in px
    for (let x = 2; x < W - 4; x++) {
      const sag = Math.round(((x - W / 2) / W) * 2); // a 2 px tilt so no edge runs straight
      for (let k = 0; k <= 9; k++) {
        const y = y0 - k + sag - (x % 13 === 0 ? 0 : 0), u = (k - 4.5) / R0; if (Math.abs(u) > 1) continue;
        let st = u > 0.45 ? 5 : u > -0.2 ? 4 : 3; if (k <= 1) st = 2;
        b.set('bark', st, { n: nid(0, -u, Math.sqrt(1 - u * u) + 0.1), z: k, em: 0, part: PART.PROP }).px(x, y);
      }
    }
    // grooves along the log, broken
    for (const k of [3, 6, 8]) { let x = 3 + r.int(0, 4); while (x < W - 6) { const l = r.int(5, 11); for (let q = 0; q < l && x < W - 6; q++, x++) { const sag = Math.round(((x - W / 2) / W) * 2); b.nudge(x, y0 - k + sag, -2); } x += r.int(3, 6); } }
    // moss on the top, a cut end with rings facing east
    for (let x = 6; x < 14; x++) { const sag = Math.round(((x - W / 2) / W) * 2); b.set('clover', x < 9 ? 4 : 3, { n: N_UP, z: 9, em: 0, part: PART.MOSS }).px(x, y0 - 9 + sag).px(x + 1, y0 - 8 + sag); }
    const ex = W - 5, sagE = Math.round(((ex - W / 2) / W) * 2);
    for (let k = 0; k <= 9; k++) for (let q = 0; q < 4; q++) {
      const u = (k - 4.5) / 4.6, v = (q - 1.5) / 2; if (u * u + v * v > 1.05) continue; const d = Math.sqrt(u * u + v * v);
      b.set(d > 0.8 ? 'bark' : 'wood', d > 0.8 ? 3 : d > 0.45 ? 5 : d > 0.2 ? 4 : 6, { n: nid(0.9, 0.3, 0.2), z: k, em: 0, part: PART.PROP }).px(ex + q, y0 - k + sagE);
    }
    return b;
  });
}

// ---------------------------------------------------------------- the pitch barrel
export function pitchBarrel(seed) {
  return once('barrel' + seed, () => {
    const b = new Buf(18, 26, 9, 23), cx = 9, R0 = 7, H = 17;
    for (let x = cx - R0; x <= cx + R0 - 1; x++) {
      const u = (x + 0.5 - cx) / R0; if (Math.abs(u) > 1) continue; const dy = Math.round(Math.sqrt(1 - u * u) * 2.5), bulge = Math.abs(u) > 0.9 ? 0 : 0;
      for (let k = 0; k <= H; k++) {
        const y = 23 + dy - k - bulge; let rp = 'wood', st = u < -0.4 ? 5 : u < 0.35 ? 4 : 3;
        if ((x - cx + 20) % 4 === 0) st -= 1; // stave joints
        if (k === 2 || k === 3 || k === H - 3 || k === H - 4 || k === 9) { rp = 'iron'; st = u < -0.4 ? 5 : u < 0.35 ? 4 : 3; }
        if (k <= 1) st = Math.min(st, 2);
        b.set(rp, st, { n: nid(u * 0.95, Math.sqrt(1 - u * u), 0.15), z: k, em: 0, part: rp === 'iron' ? PART.METAL : PART.PROP }).px(x, y);
      }
    }
    // the open top: a wooden rim and dark pitch with a teal sheen
    for (let y = 23 - H - 3; y <= 23 - H + 3; y++) for (let x = cx - R0; x < cx + R0; x++) {
      const u = (x + 0.5 - cx) / R0, v = (y + 0.5 - (23 - H)) / 2.6; const d = u * u + v * v; if (d > 1) continue;
      if (d > 0.62) b.set('wood', u + v < 0 ? 6 : 4, { n: N_UP, z: H, em: 0, part: PART.PROP }).px(x, y);
      else b.set('oil', u < -0.2 && v < 0.2 ? 6 : 2, { n: N_UP, z: H - 1, em: 0, part: PART.PROP }).px(x, y);
    }
    // drips of pitch down the south face
    for (const [x, l] of [[cx - 2, 5], [cx + 3, 3]]) for (let k = 0; k < l; k++) b.set('oil', k === l - 1 ? 3 : 2, { n: N_SOUTH, z: H - 3 - k, em: 0, part: PART.PROP }).px(x, 23 - H + 3 + k + 2);
    return b;
  });
}

// ---------------------------------------------------------------- the lantern
export function lantern() {
  return once('lantern', () => {
    const m = [
      '...a...',
      '...a...',
      '...a...',
      '..aaa..',
      '.abbba.',
      'abbbbba',
      '.acdca.',
      '.acdca.',
      '.adeda.',
      '.acdca.',
      '.acdca.',
      'abbbbba',
      '.aabaa.',
      '...a...',
    ];
    const lg = { a: ['iron', 2, P(PART.METAL)], b: ['iron', 4, P(PART.METAL)], c: ['petal', 6, P(PART.GLOW, N_BILL, { em: 200 })], d: ['petal', 7, P(PART.GLOW, N_BILL, { em: 235 })], e: ['flame', 6, P(PART.FLAME, N_BILL, { em: 255 })] };
    return fromMap(m, lg, 3, 13);
  });
}

// ---------------------------------------------------------------- the Authority's barricade
// Three states on one anchor and one size: shut (the notice nailed on), torn (the notice ripped away: two nails, a pinned corner curling,
// the cleaner wood where it hung), open (the crew has come through: the middle planks broken inward and hanging, a 24 px gap with the
// lane showing through it, splinters on the ground). barricade() is the shut picture; barricadeStates() all three.
// The notice: a pale official sheet about 14 x 18, a dark heading bar, three lines of grey "text", the Authority's round stamp; soot is
// the ramp the barricade's lettering used. noticeScrap() is the torn sheet on its own, for the effects layer to throw.
const SHEET = [
  '.aaaaaaaaaaaa.',
  'abbbbbbbbbbbbc',
  'abbbbbbbbbbbbc',
  'aaaaaaaaaaaaac',
  'aaaaaaaaaaaaac',
  'addd.dddd.ddac',
  'aaaaaaaaaaaaac',
  'adddddd.dddaac',
  'aaaaaaaaaaaaac',
  'addd.ddddddaac',
  'aaaaaaaaaaaaac',
  'aaaaaaaaeeeaac',
  'aaaaaaaeaaaeac',
  'adddaaaeafaeac',
  'aaaaaaaeaaaeac',
  'aaaaaaaaeeeaac',
  'aaaaaaaaaaaaac',
  '.cccccccccccc.',
];
const SHEET_LEG = { a: 'paper 6', b: 'soot 2', c: 'paper 4', d: 'paper 3', e: 'soot 3', f: 'soot 3' };
export function barricadeStates(seed, w = 68) {
  return once('barricade-states' + seed + w, () => {
    const r = rng(seedOf(seed, 'barricade')), H = 34, b = new Buf(w + 4, H + 4, (w + 4) >> 1, H + 1), foot = H + 1;
    const plankOf = (x0, x1, yA, yB, th, ramp = 'wood') => { // a plank from (x0, yA) to (x1, yB), th px thick, warped and chipped so no edge runs straight
      const n = x1 - x0; let jog = 0, nextJog = r.int(9, 15);
      for (let q = 0; q <= n; q++) {
        if (q === nextJog) { jog = jog ? 0 : (r() < 0.5 ? -1 : 1); nextJog += r.int(9, 15); }
        const x = x0 + q, yc = Math.round(yA + ((yB - yA) * q) / n) + jog, chipT = (q < 2 || q > n - 2) && r() < 0.5;
        for (let k = 0; k < th; k++) { if (chipT && k === 0) continue; const st = k === 0 ? 6 : k === th - 1 ? 3 : 5; b.set(ramp, st, { n: k === 0 ? nid(0, -0.3, 0.95) : N_SOUTH, z: foot - (yc + k), em: 0, part: PART.PROP }).px(x, yc + k); }
        if (q % 11 === 5) b.set('wood', 4, { n: N_SOUTH, z: foot - yc - 2, em: 0, part: PART.PROP }).px(x, yc + 2); // grain
      }
    };
    // posts
    for (const px of [2, w - 4]) for (let k = 0; k <= H; k++) for (let q = 0; q < 5; q++) {
      const top = k > H - 2 && (q === 0 || q === 4); if (top) continue;
      const st = q === 0 ? 5 : q === 4 ? 2 : k < 2 ? 2 : 3; b.set('wood', st, { n: q === 0 ? nid(-0.8, 0.5, 0.2) : N_SOUTH, z: k, em: 0, part: PART.PROP }).px(px + q, foot - k);
    }
    plankOf(3, w - 1, foot - 26, foot - 27, 5);
    plankOf(3, w - 1, foot - 16, foot - 14, 5);
    plankOf(5, w - 3, foot - 24, foot - 8, 4); // the brace
    plankOf(3, w - 1, foot - 7, foot - 6, 4);
    // nails at the plank ends
    for (const [x, y] of [[4, foot - 25], [w - 3, foot - 26], [4, foot - 15], [w - 3, foot - 13], [4, foot - 6], [w - 3, foot - 5]]) b.set('iron', 2, { n: N_SOUTH, z: foot - y, em: 0, part: PART.METAL }).px(x, y);
    despeckle(b, (i) => b.part[i] === PART.METAL);
    const cx = b.ox, nx = cx - 7, ny = foot - 29, nails = [[nx + 1, ny + 1], [nx + 12, ny + 1]];
    const nail = (o, x, y) => o.set('iron', 2, { n: N_SOUTH, z: foot - y + 1, em: 0, part: PART.METAL }).px(x, y);
    const paperZ = (o) => { for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const i = y * o.w + x; if (o.ramp[i] && o.part[i] === PART.PAPER) o.z[i] = foot - y + 1; } };
    // shut: the sheet nailed over the top two planks
    const shut = b.clone(); stampAt(shut, SHEET, leg(SHEET_LEG, { n: N_SOUTH, z: 24, em: 0, part: PART.PAPER }), nx, ny); paperZ(shut); for (const [x, y] of nails) nail(shut, x, y);
    // torn: the wood where the sheet hung a shade cleaner, both nails left, the top-left corner still pinned and curling forward
    const torn = b.clone();
    for (let y = ny + 1; y < ny + 17; y++) for (let x = nx + 1; x < nx + 13; x++) { const i = y * torn.w + x; if (torn.ramp[i] === R.wood && torn.step[i] >= 3 && torn.step[i] <= 5 && hash(x, y, 5) < 0.85) torn.step[i] += 1; }
    stampAt(torn, ['aaaaaab', 'aaaaab.', 'aaaab..', 'aacb...', 'acb....', 'cb.....'], leg({ a: 'paper 6', b: 'paper 4', c: 'paper 3' }, { n: N_SOUTH, z: 24, em: 0, part: PART.PAPER }), nx, ny);
    stampAt(torn, ['aab', '.ab', '..b'], leg({ a: 'paper 6', b: 'paper 4' }, { n: N_SOUTH, z: 24, em: 0, part: PART.PAPER }), nx + 10, ny);
    paperZ(torn); for (const [x, y] of nails) nail(torn, x, y);
    // open: the planks broken through between cx-12 and cx+12, their ends hanging inward, pale where they split, splinters at the foot
    const open = torn.clone(), g0 = cx - 12, g1 = cx + 12;
    for (let y = 0; y < foot - 1; y++) for (let x = g0; x <= g1; x++) open.ramp[y * open.w + x] = 0;
    for (let y = 0; y < open.h; y++) for (const [x, d] of [[g0 - 1, -1], [g1 + 1, 1]]) { const i = y * open.w + x; if (!open.ramp[i] || open.part[i] !== PART.PROP) continue; const ln = hash(y, x, 9) < 0.5 ? 1 : 2; for (let q = 0; q < ln; q++) { const j = i - d * q; open.ramp[j] = 0; } for (const k of [i - d * ln, i - d * (ln + 1)]) if (open.ramp[k] && open.part[k] === PART.PROP) open.step[k] = 6; }
    const stub = (x0, y0, x1, y1, th) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let q = 0; q <= n; q++) { const x = Math.round(x0 + ((x1 - x0) * q) / n), y = Math.round(y0 + ((y1 - y0) * q) / n); for (let k = 0; k < th; k++) open.set('wood', q >= n - 1 ? 6 : k === 0 ? 6 : k === th - 1 ? 3 : 5, { n: N_SOUTH, z: foot - y - k, em: 0, part: PART.PROP }).px(x + k, y); } };
    stub(g0 - 4, foot - 27, g0 + 3, foot - 16, 4); // the top plank's left end, hanging
    stub(g1 - 2, foot - 16, g1 - 7, foot - 7, 4); // the middle plank's right end
    stub(g0 - 2, foot - 7, g0 + 4, foot - 2, 3); // the bottom plank, kicked in
    for (const [x, y, l] of [[g0 + 6, foot, 3], [g0 + 12, foot - 1, 2], [g1 - 7, foot, 4], [g1 - 2, foot - 1, 2], [cx - 1, foot, 2]]) for (let q = 0; q < l; q++) open.set('wood', 5, { n: N_UP, z: 0, em: 0, part: PART.PROP }).px(x + q, y);
    return { shut, torn, open };
  });
}
export function barricade(seed, w = 68) { return barricadeStates(seed, w).shut; }
/** the torn notice on its own, about 12 x 14, its bottom edge ragged where it ripped; anchored at its centre */
export function noticeScrap() {
  return once('notice-scrap', () => {
    const map = [
      '.aaaaaaaaaa.',
      'abbbbbbbbbbc',
      'aaaaaaaaaaac',
      'add.ddddd.ac',
      'aaaaaaaaaaac',
      'adddd.dddaac',
      'aaaaaaaaaaac',
      'add.dddddaac',
      'aaaaaaeeeaac',
      'aaaaaeeeeeac',
      'aaaaaaeeeaac',
      'aaaaaaaaaaa.',
      '.aaa.aaaaa..',
      '..a...aa....',
    ];
    const b = new Buf(12, 14, 6, 7); stampAt(b, map, leg(SHEET_LEG, { n: N_SOUTH, z: 0, em: 0, part: PART.PAPER }), 0, 0); return b;
  });
}

// ---------------------------------------------------------------- the survey stake with its ribbon (3 cels)
export function surveyStake() {
  return once('stake', () => {
    const cels = [0, 1, 2].map((c) => {
      const b = new Buf(14, 22, 4, 20);
      for (let k = 0; k <= 15; k++) for (let q = 0; q < 2; q++) { if (k === 15 && q === 1) continue; b.set('brass', q === 0 ? (k > 12 ? 6 : 5) : 3, { n: q === 0 ? nid(-0.8, 0.4, 0.3) : N_SOUTH, z: k, em: 0, part: PART.METAL }).px(3 + q, 20 - k); }
      b.set('brass', 5, { n: N_UP, z: 0, em: 0, part: PART.METAL }).px(2, 20); b.set('brass', 3, { n: N_UP, z: 0, em: 0, part: PART.METAL }).px(5, 20); // the foot flares
      // a numbered tag, then the ribbon tied below the head and flying east
      b.set('paper', 6, { n: N_SOUTH, z: 9, em: 0, part: PART.PAPER }).rect(5, 10, 3, 2); b.set('soot', 3, { n: N_SOUTH, z: 9, em: 0, part: PART.PAPER }).px(6, 10).px(6, 11);
      const tails = [[[5, 7], [6, 7], [7, 7], [8, 8], [9, 8], [10, 9]], [[5, 7], [6, 7], [7, 6], [8, 6], [9, 7], [10, 7]], [[5, 7], [6, 8], [7, 8], [8, 9], [9, 10], [10, 10]]][c];
      for (const [x, y] of tails) { b.set('patina', 5, { n: N_BILL, z: 20 - y, em: 0, part: PART.PROP }).px(x, y); b.set('patina', 3, { n: N_BILL, z: 19 - y, em: 0, part: PART.PROP }).px(x, y + 1); }
      return b;
    });
    return { cels, hold: [20, 16, 22] };
  });
}

export const PROPS = { flame, fireRing, firePit, runStump, sitLog, pitchBarrel, lantern, barricade, barricadeStates, noticeScrap, surveyStake };
