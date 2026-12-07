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
/** the notice mark over one of a crew who has just seen Bram (enemy_wake): a stroke and a dot in the stars' butter yellow */
export const NOTICE = set(PG, 'c', ['PP', 'PP', 'Pp', 'Pp', 'p.', '..', 'Pp', 'pq']);

// ---------------------------------------------------------------- tumbling scraps (lit particles: drawn one pixel at a time)
const MG = { W: ['paper', 7], w: ['paper', 6], v: ['paper', 4], n: ['paper', 2], k: ['soot', 3], '4': ['grass', 6], '5': ['grass', 5], '6': ['grass', 4], L: ['leaf', 6], l: ['leaf', 5], m: ['leaf', 3], J: ['jade', 6, 160], j: ['jade', 5, 120], h: ['jade', 3, 60], a: ['ash', 6], b: ['ash', 4], c: ['ash', 2] };
/** paper scraps: a bureaucrat's forms. Tumbling cels, last = lying */
export const PAPER = set(MG, 'c', ['wwW', 'vwk', 'nv.'], ['Wwwv'], ['w.', 'Wv', 'vn'], ['W', 'w', 'v'], ['.wW', 'kwv', 'vn.'], ['Wwwv', 'nvvn']);
/** the Authority's notice, torn off its barricade (notice_torn): face on, turning, edge on, its blank back, and lying on the ground (last) */
export const SHEET = set(MG, 'c',
  ['.wwwwwwwwww.', 'wkkkkkkkkkkv', 'wwwwwwwwwwwv', 'wnnwnnnnnwwv', 'wwwwwwwwwwwv', 'wnnnnwnnnwwv', 'wwwwwwwwwwwv', 'wnnwnnnnnwwv', 'wwwwwwkkkwwv', 'wwwwwkkkkkwv', 'wwwwwwkkkwwv', 'wwwwwwwwwww.', '.www.wwwww..', '..w...ww....'],
  ['..wwwww.', '.wkkkkkv', 'wwwwwwwv', 'wnnnnnwv', 'wwwwwwwv', 'wnnnwnwv', 'wwwwwwwv', 'wnnnnwwv', 'wwwkkwwv', 'wwkkkkwv', 'wwwwwww.', '.ww.www.', '..w..w..'],
  ['.W.', 'Ww.', 'Wwv', '.wv', '.Wv', 'Wwv', 'Ww.', '.wv', '.Wv', '.w.', '..v'],
  ['.wwwww..', 'vwwwwww.', 'vwwwwwww', 'vvwwwwww', 'vwwwwwww', 'vvwwwwww', 'vwwwwwww', 'vvwwwwww', 'vwwwwwww', '.vwwwwww', '.vvwwww.', '..v.ww..'],
  ['.wwwwwwwwww.', 'wkkkkkkkkkwv', 'wnnnwnnnwwwv', 'wwwwwkkkwwwv', 'vwwwwwwwwwv.', '.vvv.vvvv...']);
export const CLIP = set(MG, 'c', ['4', '5'], ['45'], ['5', '4'], ['54'], ['456']);
export const LEAF = set(MG, 'c', ['.L', 'Lm'], ['Llm'], ['L.', 'lm'], ['lL'], ['Llm']);
export const PETAL = set(MG, 'c', ['.J', 'Jh'], ['Jjh'], ['J.', 'jh'], ['jJ'], ['.jJ', 'hh.']);
export const ASHBIT = set(MG, 'c', ['a', 'b'], ['ab'], ['b', 'a'], ['bc']);

// ---------------------------------------------------------------- powder smoke, dust and the scorch (round 4: typed, not computed)
// Each puff is a short sequence typed by hand: it arrives full, swells, opens round air, curls, breaks into arcs and commas, leaves specks.
// Two flat tones (o lit, x the shade under a lobe and inside a curl); the blast cloud alone has a third (m) for the creases of its mass.
// Variety in the game comes from the size class, mirroring and the cel a puff starts on, never from noise.
const SM = { o: ['smoke', 6], m: ['smoke', 5], x: ['smoke', 4] };
/** about 5 px: the dry click, a scuff, powder off a foe, the little ones a muzzle throws ahead */
export const PUFF_S = set(SM, 'c',
  ['.oo.', 'oooo', '.ox.'],
  ['.oo.o.', 'oooooo', 'ooooox', '.ooxx.'],
  ['oo....', 'oo..oo', '....ox'],
  ['oo....', 'oo....', '......', '....ox', '....xx'],
  ['oo...', 'ox...']);
/** about 9 px: the muzzle's one cloud */
export const PUFF_M = set(SM, 'c',
  ['..oo.oo.', '.oooooo.', 'oooooooo', '.xooooxx', '..xx.x..'],
  ['......oo....', '..ooo.oooo..', '.ooooooooooo', 'oooooooooooo', '.oooooooooooo', 'oooooooooooox', '.xxoooooooxx.', '...xxx.xxx...'],
  ['..ooo...oo...', '.ooooo.ooooo.', 'ooooo...ooooo', 'ooooo...ooooo', '.oooo...oooox', '.xxoo...ooxx.', '...xx....xx..'],
  ['..ooo...oo..', '.oooo..oooo.', '.ooo....ooo.', '............', '.oo.....oox.', 'ooox...ooxx.', '.xx.....xx..'],
  ['..oo....oo..', '.ooo....ooo.', '.oo......oo.', '............', '............', '.oo.....ox..', '.xx.....xx..'],
  ['..oo........', '..oo........', '............', '............', '.........ox.', '.........xx.']);
/** about 14 px: a foe going down, the second puff of a big blast */
export const PUFF_L = set(SM, 'c',
  ['...oo.ooo..', '.ooooooooo.', 'oooooooooooo', 'oooooooooooo', '.xoooooooxxx', '..xxx.xxxx..'],
  ['.......oo.......', '...ooo.oooo.oo..', '..oooooooooooooo', '.oooooooooooooo.', 'oooooooooooooooo', '.ooooooooooooooo', 'oooooooooooooooo', 'ooooooooooooooox', '.xxooooooooooxx.', '...xxxx.xxxxx...'],
  ['...ooo....oooo..', '..ooooo..oooooo.', '.oooooo...oooooo', 'oooooo.....ooooo', 'oooooo.....ooooo', '.ooooo.....oooox', '.xxoooo...oooxx.', '...xxxx...xxx...'],
  ['....ooo....ooo..', '..ooooo...ooooo.', '..oooo.....oooo.', '..oo.........oo.', '................', 'oo............oo', 'ooo..........oox', '.xxoo......ooxx.', '...xxx....xxx...'],
  ['....oo......oo..', '...ooo.....ooo..', '...oo.......oo..', '................', '................', 'oo............oo', 'oox..........oox', '.xx..........xx.'],
  ['....oo..........', '....oo..........', '................', '................', '................', '.............ox.', '.............xx.']);
/** about 26 px: the one cloud a blast leaves. It holds together as one mass with a clear outline, then opens and breaks into three lumps that shrink and go.
 *  Smoke ends by breaking into lumps, never by thinning to an outline: a puff that opened into a 1 px loop was the last thing seen of every blast */
export const CLOUD = set(SM, 'b',
  ['.......ooooo......', '......ooooooo.....', '.....ooooooooo....', '.....ooooooooo....', '...oommooooommooo.', '..ooooommmmmoooooo', '.ooooooooooooooooo', '.xooooooooooooooox', '..xooooooooooooox.', '...xxoooooooooxx..', '.....xxxxxxxxx....'],
  ['.........oooooo........', '......oooooooooo.......', '.....oooomooooomooo....', '.....oooooooooooooooo..', '.....oooooooooooommm...', '...oommmmoooooommooooo.', '..ooooooommmmmmoooooooo', '.oooooooooooooooooooooo', '.oooooooooooooooooooooo', '.xoooooooooooooooooooox', '..xoooooooooooooooooox.', '...xoooooooooooooooox..', '....xxxxooooooooxxxx...', '........xxxxxxxx.......'],
  ['..........ooooooo..........', '........ooooooooooo........', '......oooommooooommooo.....', '......oooooooooooooooooo...', '.....ooooooooooooooooooo...', '.....mmmooooooooooommmmo...', '...ooooommooooooommooooooo.', '..oooooooooooooooooooooooo.', '.oooooooooommmmmmoooooooooo', '.ooooooooooooooooooooooooox', '.ooooooooooooooooooooooooo.', '.xooooooooooooooooooooooox.', '..xooooooooooooooooooooox..', '...xooooooooooooooooooox...', '....xxxooooooooooooooxxx...', '.......xxxxxxxxxxxxx.......'],
  ['..........ooooooo..........', '........ooooooooooo........', '......oooommoooooo..ooo....', '......oooooooooooo.....oo..', '.....oooooooooooo.......o..', '.....mmmooooooooo......oo..', '...ooooommooooooomm..ooooo.', '..oooooooooooooooooooooooo.', '.ooooo....ommmmmmoooooooooo', '.oooo......oooooooooooooomx', '.oooo......ooooooooooooomx.', '.xoooo....ooooooooooooomx..', '..xooooooooooooooooooommx..', '...xooooooooooooooooomx....', '....xxxoooooooooooommx.....', '.......xxxxxxxxxxxx........'],
  ['..........ooooo............', '........oooooooo...........', '.......ooommooooo....ooo...', '.......oooooooooo...ooooo..', '........ooooooo.....oooooo.', '..ooo.....ooo.......ooommo.', '.ooooo...............oooo..', 'oooommo....................', 'oooooooo.......oooo........', '.xoooooo......oooooo.......', '..xoooo......ooommoox......', '...xxx........xoooox.......', '...............xxxx........'],
  ['..........oooo.............', '.........oooooo.......oo...', '.........oommoo......oooo..', '..........oooo.......oomo..', '......................oo...', '..oo.......................', '.oooo......................', '.oomo...........ooo........', '.xoox..........ooooo.......', '..xx...........xomox.......', '................xxx........'],
  ['..........oo...............', '..........oo..........oo...', '......................oo...', '...........................', '...........................', '..oo.......................', '..ox.............oo........', '.................xx........']);

/** the strokes inside the powder cloud on the ground: three open curves, each in two shapes it turns between (pairs). Never a ring */
const WS = { o: ['smoke', 5], x: ['smoke', 4] };
export const WISP = set(WS, 'c',
  ['.oo...', 'o..oox'], ['..oo..', '.o..ox', 'o.....'],
  ['oo....', '..oo..', '....xx'], ['.oo...', '...ox.', '....x.'],
  ['...oo.', 'oxo..o'], ['..ooo', 'xo...']);

const DU = { d: ['loam', 6], e: ['loam', 5] };
/** dust off a foot or a roll: three cels, a few ticks */
export const DUST = set(DU, 'b', ['.dd.', 'ddde', '.ee.'], ['dd....', 'de..dd', '....ee'], ['dd....', 'de....']);
/** dust kicked to the left (mirror for right): the shove, the roll's push-off */
export const KICK = set(DU, 'b', ['..dd.', 'dddde', '.eee.'], ['dd......', 'de..dd..', '....de..'], ['dd......', 'de......']);

// the scorch: burnt grass, a ragged patch in tones a step or two under the turf, with a few flecks thrown out. Typed, and broken from the
// edge in, in four whole stages computed once from the typed shape: pixels nearest the edge go first, and no stage leaves a stray pixel
const AS = { '4': ['ash', 4], '5': ['ash', 5], '6': ['ash', 6] };
const scorchCel = (rows) => {
  const c = cel(rows, AS, 'c'), n = c.n, ord = new Uint8Array(n), at = new Map();
  for (let i = 0; i < n; i++) at.set(c.x[i] * 256 + c.y[i], i);
  for (let i = 0; i < n; i++) { let d = 0; for (let r = 1; r < 8; r++) { let all = true; for (let dy = -r; dy <= r && all; dy++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) <= r && !at.has((c.x[i] + dx) * 256 + c.y[i] + dy)) { all = false; break; } if (!all) break; d = r; } ord[i] = d; }
  // the last stage each pixel lives to (0..3): the edge goes first, in 2 px blocks; after each stage any piece under 3 px goes too, so no
  // stage ever shows a stray pixel
  const top = Math.max(...ord), stage = new Uint8Array(n), alive = new Uint8Array(n).fill(1);
  const jit = (i) => { const h = Math.imul(((c.x[i] + 64) >> 1) * 73856093 ^ ((c.y[i] + 64) >> 1) * 19349663, 0x9e3779b1) >>> 0; return (h >>> 8) / 16777216; };
  for (let st = 1; st <= 3; st++) {
    for (let i = 0; i < n; i++) if (alive[i] && ord[i] + jit(i) * 1.3 < st * (top + 1.3) / 4) alive[i] = 0;
    const seen = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (!alive[i] || seen[i]) continue; const piece = [i], stack = [i]; seen[i] = 1;
      while (stack.length) { const k = stack.pop(); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = at.get((c.x[k] + dx) * 256 + c.y[k] + dy); if (q !== undefined && alive[q] && !seen[q]) { seen[q] = 1; stack.push(q); piece.push(q); } } }
      if (piece.length < 3) for (const k of piece) alive[k] = 0;
    }
    for (let i = 0; i < n; i++) if (alive[i]) stage[i] = st;
  }
  c.stage = stage; return c;
};
export const SCORCH = [
  scorchCel(['....66..66......', '..666.6656.6....', '.665..55566.6...', '66.5554.55.56...', '.6655.4555.66...', '..6.6655.66.....', '....6...6.......']),
  scorchCel(['.....6..666.......', '..66.5565..6.6...', '.665..455.5566....', '6655.4445.55.66...', '.6.555.4.55666....', '..665.5566.66.....', '...6...6..6.......']),
  scorchCel(['.......66..666.........', '....66.655.556.66......', '..665.55445.55.566.....', '.66.5554.445.555.66....', '6655.54444.4455.5566...', '.6.555.44445.555.66....', '..6655.555.5566.6......', '....66.6..666..........']),
];
/** flecks of burnt grass thrown outward: 3 px each, break first */
export const FLECK = set(AS, 'c', ['66', '6.'], ['.6', '66'], ['666'], ['6', '6', '6'], ['56', '.6']);
