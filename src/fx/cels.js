// Authored effect cels: typed by hand as pixel maps, compiled once to the sparse form Overlay.cel() draws. DOM-free.
// A cel is { n, w, h, ox, oy, run, bx0, bx1, by0, by1, x, y, ramp, step, em } (see Overlay.cel in overlay.js).
// Glyph maps are per family, so a family's colours are read in one place: [ramp, step, em].
import { R } from '../art/palette.js';

/** pixel list -> cel. px = flat [x, y, ramp, step, em, ...] relative to the anchor */
export function fromPixels(px) {
  const m = px.length / 5, idx = []; for (let i = 0; i < m; i++) idx.push(i);
  idx.sort((a, b) => px[a * 5 + 1] - px[b * 5 + 1] || px[a * 5] - px[b * 5]);
  const x = [], y = [], ramp = [], step = [], em = [];
  for (const i of idx) { x.push(px[i * 5]); y.push(px[i * 5 + 1]); ramp.push(px[i * 5 + 2]); step.push(px[i * 5 + 3]); em.push(px[i * 5 + 4]); }
  const run = []; for (let i = 0; i < x.length; i++) { const q = run.length - 4; if (i && y[i] === y[i - 1] && x[i] === x[i - 1] + 1) run[q + 3]++; else run.push(x[i], y[i], i, 1); }
  const bx0 = x.length ? Math.min(0, ...x) : 0, bx1 = x.length ? Math.max(0, ...x) : 0, by0 = y.length ? Math.min(0, ...y) : 0, by1 = y.length ? Math.max(0, ...y) : 0;
  return { n: x.length, w: bx1 - bx0 + 1, h: by1 - by0 + 1, ox: -bx0, oy: -by0, run: Int16Array.from(run), bx0, bx1, by0, by1, x: Int8Array.from(x), y: Int8Array.from(y), ramp: Uint8Array.from(ramp), step: Uint8Array.from(step), em: Uint8Array.from(em) };
}
/** rows of glyphs -> cel. anchor 'c' = middle column and row, 'b' = middle column, bottom row; or explicit ox, oy */
export function cel(rows, G, anchor = 'c', ox, oy) {
  const h = rows.length, w = Math.max(...rows.map((q) => q.length)), px = [];
  ox ??= w >> 1; oy ??= anchor === 'b' ? h - 1 : h >> 1;
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === '.') continue; const q = G[ch]; if (!q) throw new Error(`fx cel: unknown glyph "${ch}"`); px.push(i - ox, j - oy, R[q[0]], q[1], q[2] || 0); }
  });
  return fromPixels(px);
}
const set = (G, anchor, ...maps) => maps.map((m) => cel(m, G, anchor));

// ---------------------------------------------------------------- hostile shots — the most important read in the game
// Gate 1 (2026-12-06): an outside reader called the old gold diamond "dodge" and the old round pink orb "strike back" in six frames of
// six. Round and pink is the genre's parry ball; pointed and fire-coloured is a hazard. So the looks were turned round, and a blind
// screen of three repaints read this pair surest. The shapes do the work: a thing with spikes and a dark heart is not to be touched;
// a clean pale ball, bigger, lit like a pearl, inside a turning gold ring, is the one to hit. Low emissive: a shot is a drawn thing,
// not a lamp, so it gets no soft halo.
const DG = { r: ['danger', 1, 40], s: ['danger', 2, 70], m: ['danger', 4, 140], M: ['danger', 5, 180], N: ['danger', 6, 210], W: ['danger', 7, 255] };
const DB = { r: ['danger', 0, 20], s: ['danger', 1, 30], m: ['danger', 3, 50], M: ['danger', 4, 70], N: ['danger', 5, 100] };
/** the burr (kind hard: dodge it): a dark heart, a hot rim, eight spikes; two cels a turn apart, so it spins */
export const BURR = set(DB, 'c',
  ['......N......', '......M......', '..N..mMm..N..', '...M.MMM.M...', '....MMMMM....', '..mMMsrsMMm..', 'NMMMMrrrMMMMN', '..mMMsrsMMm..', '....MMMMM....', '...M.MMM.M...', '..N..mMm..N..', '......M......', '......N......'],
  ['.............', '.N...m.m...N.', '..M..MMM..M..', '...MMMMMMM...', '...MMMMMMM...', '.mMMMsrsMMMm.', '..MMMrrrMMM..', '.mMMMsrsMMMm.', '...MMMMMMM...', '...MMMMMMM...', '..M..MMM..M..', '.N...m.m...N.', '.............']);
/** a burr that hit a wall or ran out: the body opens, the spikes fly, four specks are left */
export const BURR_POP = set(DB, 'c',
  ['......N......', '.............', '..N..mMm..N..', '....M...M....', '...M.....M...', '..m.......m..', 'N.M...s...M.N', '..m.......m..', '...M.....M...', '....M...M....', '..N..mMm..N..', '.............', '......N......'],
  ['......m......', '.N.........N.', '.............', '.............', '....m...m....', '.............', 'm...........m', '.............', '....m...m....', '.............', '.............', '.N.........N.', '......m......'],
  ['.............', 's...........s', '.............', '.............', '.............', '.............', '.............', '.............', '.............', '.............', '.............', 's...........s', '.............']);
const WH = { d: ['glim', 3, 40], g: ['glim', 4, 60], G: ['glim', 5, 70], Y: ['glim', 6, 90], W: ['glim', 7, 110] };
/** the ball (kind gold: strike it back): round, pale, a white glint upper left, a blue shade lower right, no dark edge. Bigger than the burr's body */
export const BALL = cel(['...gGGg...', '.gGYYYYGg.', '.GYWWYYYG.', 'gYWWWYYYGg', 'GYWWYYYYGg', 'GYYYYYYGGd', 'gYYYYYGGgd', '.GYYYGGgd.', '.gGGGggdd.', '...gddd...'], WH, 'c');
/** a ball that hit a wall, ran out or was scuffed: it hollows to a shell, the shell breaks, four specks are left */
export const BALL_POP = set(WH, 'c',
  ['...gGGg...', '.gG....Gg.', '.G.W....G.', 'g........g', 'G........g', 'G........d', 'g........d', '.G......d.', '.gG....dd.', '...gddd...'],
  ['...g..g...', '.g......g.', '..........', 'g........g', '..........', '..........', 'g........d', '..........', '.g......d.', '...g..d...'],
  ['..........', '.g......g.', '..........', '..........', '..........', '..........', '..........', '..........', '.d......d.', '..........']);

// ---------------------------------------------------------------- stars (glim: hits; gold -> glim: the parry)
const SG = { W: ['glim', 7, 255], w: ['glim', 6, 200], i: ['glim', 4, 140], j: ['glim', 3, 80], Y: ['gold', 7, 255], y: ['gold', 6, 230], g: ['gold', 5, 200], d: ['gold', 3, 120] };
/** the parry star: a big 4-point star at the contact, gold to white, three cels */
export const PARRY_STAR = set(SG, 'c',
  ['.......y.......', '.......y.......', '.......g.......', '......gYg......', '......yWy......', '.....gYWYg.....', '..g.gYWWWYg.g..', 'yygYYWWWWWYYgyy', '..g.gYWWWYg.g..', '.....gYWYg.....', '......yWy......', '......gYg......', '.......g.......', '.......y.......', '.......y.......'],
  ['.......w.......', '.......d.......', '.......y.......', '.......W.......', '......yWy......', '...d..W.W..d...', '......y.y......', 'wdyWWW...WWWydw', '......y.y......', '...d..W.W..d...', '......yWy......', '.......W.......', '.......y.......', '.......d.......', '.......w.......'],
  ['.......i.......', '...............', '.......w.......', '...............', '.......W.......', '....j.....j....', '...............', 'i.w.W.....W.w.i', '...............', '....j.....j....', '.......W.......', '...............', '.......w.......', '...............', '.......i.......']);
/** a hit star: small, cool, three cels (big for the third swing) */
export const HIT_STAR = set(SG, 'c',
  ['...w...', '...W...', '..wWw..', 'wWWWWWw', '..wWw..', '...W...', '...w...'],
  ['...i...', '...w...', '.......', 'iw...wi', '.......', '...w...', '...i...'],
  ['...j...', '.......', '.......', 'j.....j', '.......', '.......', '...j...']);
export const HIT_STAR_BIG = set(SG, 'c',
  ['....w....', '....W....', '.i..W..i.', '..wWWWw..', 'wWWWWWWWw', '..wWWWw..', '.i..W..i.', '....W....', '....w....'],
  ['....i....', '....w....', '.........', '.i.w.w.i.', 'iw.....wi', '.i.w.w.i.', '.........', '....w....', '....i....'],
  ['....j....', '.........', '..j...j..', '.........', 'j.......j', '.........', '..j...j..', '.........', '....j....']);
/** the lens flash of a hostile volley: danger, it is a warning that has gone off */
export const LENS_FLASH = set(DG, 'c',
  ['...N...', '..mWm..', '.mWWWm.', 'NWWWWWN', '.mWWWm.', '..mWm..', '...N...'],
  ['...m...', '.......', '..NWN..', 'm.WWW.m', '..NWN..', '.......', '...m...'],
  ['.......', '.......', '...s...', '..s.s..', '...s...', '.......', '.......']);

// ---------------------------------------------------------------- fire on grass: three heights x four flicker cels, bottom anchored
const FG = { Y: ['flame', 7, 230], y: ['flame', 6, 190], o: ['flame', 5, 150], p: ['flame', 4, 120], r: ['flame', 2, 80], d: ['flame', 1, 40] };
export const FLAME = [
  set(FG, 'b', ['.r..', '.pr.', 'pyo.', '.yp.'], ['..r.', '.rp.', '.oyp', '.py.'], ['.r..', 'rp..', 'oyo.', '.yp.'], ['..d.', '.pr.', 'poy.', '.yo.']),
  set(FG, 'b', ['..r..', '..pr.', '.rp..', '.poo.', 'poyop', '.oYy.', '.pyo.'], ['.r...', '.pr..', '..pr.', '.opp.', 'poyo.', '.yYo.', '.oyp.'], ['...r.', '..r..', '.rpp.', '.poyr', 'poYo.', '.yYo.', '.pyo.'], ['..d..', '.r.r.', '.pr..', 'rpop.', '.oyop', '.yYy.', '.oyp.']),
  set(FG, 'b', ['..r...', '..pr..', '.rp...', '.ppr..', '.pop.r', 'ropop.', '.pyyop', 'poYYo.', '.oYYp.', '.pyyo.'], ['...r..', '.r.p..', '.pr...', '..ppr.', '.popp.', 'poyo.r', '.oyYop', 'poYyo.', '.oYYp.', '.pyyo.'], ['.r....', '..r.r.', '..pp..', '.rpop.', 'poyp..', '.pyop.', 'poYyor', '.oYYop', '.yYYo.', '.pyyo.'], ['..d...', '.r..r.', '..ppr.', '.ppo..', 'rpoyp.', '.oyyop', 'poYYo.', '.oYYp.', '.oYyo.', '.pyyo.']),
];
/** the brighter lick when cells catch */
export const LICK = set(FG, 'b', ['..y..', '.yYy.', '.oYo.', 'poYop', '.oyo.'], ['.y...', '..y..', '.yYo.', '.oYo.', 'poyop'], ['..r..', '.p.p.', '..o..', '.poo.']);

// ---------------------------------------------------------------- the blunderbuss
const BG = { H: ['brass', 6], A: ['brass', 5], I: ['brass', 3] };
/** the brass casing: tumbling cels, then lying */
export const CASING = set(BG, 'c', ['HA', 'AI'], ['HAI'], ['H', 'A', 'I'], ['IA', 'AH'], ['HAA']);

// ---------------------------------------------------------------- stun stars (petal: butter yellow, never gold)
const PG = { P: ['petal', 7, 160], p: ['petal', 6, 110], q: ['petal', 4, 40] };
export const STUN_STAR = set(PG, 'c', ['.p.', 'pPp', '.p.'], ['p.p', '.P.', 'p.p']);

// ---------------------------------------------------------------- tumbling scraps (lit particles: drawn one pixel at a time)
const MG = { W: ['paper', 7], w: ['paper', 6], v: ['paper', 4], n: ['paper', 2], k: ['soot', 3], '4': ['grass', 6], '5': ['grass', 5], '6': ['grass', 4], L: ['leaf', 6], l: ['leaf', 5], m: ['leaf', 3], J: ['jade', 6, 160], j: ['jade', 5, 120], h: ['jade', 3, 60], a: ['ash', 6], b: ['ash', 4], c: ['ash', 2] };
/** paper scraps: a bureaucrat's forms. Tumbling cels, last = lying */
export const PAPER = set(MG, 'c', ['wwW', 'vwk', 'nv.'], ['Wwwv'], ['w.', 'Wv', 'vn'], ['W', 'w', 'v'], ['.wW', 'kwv', 'vn.'], ['Wwwv', 'nvvn']);
export const CLIP = set(MG, 'c', ['4', '5'], ['45'], ['5', '4'], ['54'], ['456']);
export const LEAF = set(MG, 'c', ['.L', 'Lm'], ['Llm'], ['L.', 'lm'], ['lL'], ['Llm']);
export const PETAL = set(MG, 'c', ['.J', 'Jh'], ['Jjh'], ['J.', 'jh'], ['jJ'], ['.jJ', 'hh.']);
export const ASHBIT = set(MG, 'c', ['a', 'b'], ['ab'], ['b', 'a'], ['bc']);
