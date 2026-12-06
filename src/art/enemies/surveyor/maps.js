// The Surveyor's drawn maps: anything the eye reads at once is typed here, one map per view.
// A map is { m: rows, a: [col, row] } where `a` is the map pixel that lands on its anchor (see figure.js for each part's anchor).
import { checkMap } from '../../rig/index.js';
import { K } from './kit.js';

// ---- housing: the alidade box with its carry handle and the graduated circle on the instrument's RIGHT side. ----------------------
// Anchor: the bottom-centre pixel of the box, which sits on the collar (or the spindle when the head rises).
export const HOUSING = {
  S: { a: [7, 9], m: [
    '....bBBBBBb...',
    '....b.....b...',
    '..TTTTTTTTTTT.',
    '.TTTTTTTTTTTTp',
    'BbPPPPPPPPPPPp',
    'BbPPPPPPPPPPpp',
    'BbPPPPPPPPPPpp',
    'BbPPPPPPPPPPpp',
    'bbPPPPPPPPPPpp',
    '.bpppppppppppp',
  ] },
  E: { a: [5, 9], m: [
    '..bBBBBBb...',
    '..b.....b...',
    '.TTBBBbTTTT.',
    'TTBTTTTbTTTp',
    'PBPPPPPPbPpp',
    'PBPPPPPPbPpp',
    'PBPPPPPPbPpp',
    'PPbPPPPbPPpp',
    'PPPbbbbPPPpp',
    '.ppppppppppp',
  ] },
  N: { a: [6, 9], m: [
    '...bBBBBBb....',
    '...b.....b....',
    '.TTTTTTTTTTT..',
    'TTTTTTTTTTTTpb',
    'PPPPPPPPPPPpBb',
    'PPPPPPPPPPPpBb',
    'PPPPPPPPPPppBb',
    'PPPPPPPPPPppbb',
    'PPPPPPPPPPppbb',
    'pppppppppppppb',
  ] },
  SE: { a: [7, 9], m: [
    '.....bBBBBb...',
    '....b.....b...',
    '...TTTTTTTTTT.',
    '.BBTTTTTTTTTTp',
    'BPPbPPPPPPPPpp',
    'BPPbPPPPPPPPpp',
    'BPPbPPPPPPPPpp',
    'bPPbPPPPPPPPpp',
    '.bbbPPPPPPPppp',
    '...bpppppppppp',
  ] },
  NE: { a: [6, 9], m: [
    '...bBBBBb.....',
    '...b.....b....',
    '.TTTTTTTTTT...',
    'TTTTTTTTTTTBB.',
    'PPPPPPPPPpBPPb',
    'PPPPPPPPPpBPPb',
    'PPPPPPPPPpBPPb',
    'PPPPPPPPPpbPPb',
    'PPPPPPPPPpbbb.',
    'ppppppppppb...',
  ] },
};

// ---- tilted housings (typed from a stepped draft, then corrected by hand; the dial stays round because a circle does) ------------
export const HOUSING_ASKEW = {
  S: { a: [7, 9], m: [
    '......bBBBBBb...',
    '......b.....b...',
    '....TTTTTTTTTTT.',
    '...TTTTTTTTTTTTp',
    '..BbPPPPPPPPPPPp',
    '..BbPPPPPPPPPPpp',
    '.BbPPPPPPPPPPpp.',
    '.BbPPPPPPPPPPpp.',
    '.bbPPPPPPPPPPpp.',
    '.bpppppppppppp..',
  ] },
  N: { a: [6, 9], m: [
    '.....bBBBBBb....',
    '.....b.....b....',
    '...TTTTTTTTTTT..',
    '..TTTTTTTTTTTTpb',
    '..PPPPPPPPPPPpBb',
    '..PPPPPPPPPPPpBb',
    '.PPPPPPPPPPppBb.',
    '.PPPPPPPPPPppbb.',
    '.PPPPPPPPPPppbb.',
    'pppppppppppppb..',
  ] },
  SE: { a: [7, 9], m: [
    '.......bBBBBb...',
    '......b.....b...',
    '.....TTTTTTTTTT.',
    '...BBTTTTTTTTTTp',
    '..BPPbPPPPPPPPpp',
    '..BPPbPPPPPPPPpp',
    '.BPPbPPPPPPPPpp.',
    '.bPPbPPPPPPPPpp.',
    '..bbbPPPPPPPppp.',
    '...bpppppppppp..',
  ] },
  NE: { a: [6, 9], m: [
    '.....bBBBBb.....',
    '.....b.....b....',
    '...TTTTTTTTTT...',
    '..TTTTTTTTTTTBB.',
    '..PPPPPPPPPpBPPb',
    '..PPPPPPPPPpBPPb',
    '.PPPPPPPPPpBPPb.',
    '.PPPPPPPPPpbPPb.',
    '.PPPPPPPPPpbbb..',
    'ppppppppppb.....',
  ] },
  E: { a: [5, 11], m: [
    '.......bBb..',
    '....bBBb..b.',
    '..bBb...TTT.',
    '..b.TTTTTTTp',
    '.TTBBBbTTPpp',
    'TTBPPPPbPPpp',
    'PBPPPPPPbPpp',
    'PBPPPPPPbPpp',
    'PBPPPPPPbppp',
    'PPbPPPPbpppp',
    'PPPbbbbppp..',
    '.ppppp......',
  ] },
};
// the housing on its side on the ground (die, last cels): handle out to the left, dial face up, the barrel stub and dead lens right
export const HOUSING_FALLEN = { a: [6, 7], m: [
  '....TTTTTTTT....',
  '..TTTBBBBbTTp...',
  '.bTTBPPPPPbPpp..',
  'bBbPBPPPPPbPpbb.',
  'b.bPBPPPPPbPpEeb',
  'bBbPPbPPPbPPpEEb',
  '..bPPPbbbPPpp.b.',
  '...pppppppppp...',
] };

// ---- barrel: the telescope along the facing, with the one lens. Anchor: the barrel's trunnion (the point it pivots on). ----------
// Lens glyphs: E rim, e glass, g glint. `ext` is the same barrel with its draw tube run out (aim).
export const BARREL = {
  S: { a: [3, 3], m: [
    '..TTT..',
    '.bBBBb.',
    'bBEEEbb',
    'BEgeeEb',
    'bEeeeEb',
    'bbEEEbb',
    '.bbbbb.',
  ] },
  S_ext: { a: [3, 3], m: [
    '..TTT..',
    '..TTT..',
    '.bBBBb.',
    'bBEEEbb',
    'BEgeeEb',
    'bEeeeEb',
    'bbEEEbb',
    '.bbbbb.',
  ] },
  E: { a: [7, 1], m: [
    '..............bB..',
    'bTTTTTTTTTTTTBBBTg',
    'IPPPPPPPPPPPPbBBPe',
    'bpppppppppppppbbpE',
    '..............bb..',
  ] },
  E_ext: { a: [7, 1], m: [
    '.................bB..',
    'bTTTTTTTTTTTTTTTBBBge',
    'IPPPPPPPPPPPPPPPbBBee',
    'bppppppppppppppppbbEE',
    '.................bb..',
  ] },
  E_up: { a: [7, 4], m: [
    '..............bB..',
    '.............bBBTg',
    '.........TTTTbBBPe',
    '....TTTTTPPPPpbbpE',
    'bTTTPPPPPpppp.bb..',
    'IPPPPpppp.........',
    'bppp..............',
  ] },
  N: { a: [2, 1], m: [
    '.bb.',
    'bIIb',
    '.bb.',
  ] },
  N_ext: { a: [2, 2], m: [
    '.TT.',
    '.bb.',
    'bIIb',
    '.bb.',
  ] },
  SE: { a: [3, 2], m: [
    '..TTTT....',
    '..PTTTTb..',
    '...PPPbBBb',
    '....pbEEEb',
    '.....BgeEb',
    '.....bEEEb',
    '......bbb.',
  ] },
  SE_ext: { a: [3, 2], m: [
    '..TTTT......',
    '..PTTTTT....',
    '...PPPTTb...',
    '.....PPbBBb.',
    '......pbEEEb',
    '.......BgeEb',
    '.......bEEEb',
    '........bbb.',
  ] },
  NE: { a: [2, 5], m: [
    '......bB.',
    '.....bBEb',
    '....TTbgE',
    '...TTPPb.',
    '..TTPPp..',
    '.IIPp....',
    '.II......',
  ] },
  NE_ext: { a: [2, 6], m: [
    '........bB.',
    '.......bEeb',
    '......TTegE',
    '.....TTPPb.',
    '....TTPPp..',
    '...TTPPp...',
    '.IIPPp.....',
    '.II........',
  ] },
};

// ---- collar: the rotating drum under the housing, with its brass band. Anchor: bottom centre (sits on the plate). ----------------
export const COLLAR = {
  S: { a: [3, 2], m: ['bBBBBbb', 'TPPPPpp', 'pppppIp'] },
  E: { a: [3, 2], m: ['bBBBBbb', 'TPPPPpp', 'ppppppI'] },
  N: { a: [3, 2], m: ['bBBBBbb', 'TPPPPpp', 'pppppIp'] },
  SE: { a: [3, 2], m: ['bBBBBbb', 'TPPPPpp', 'ppppIpp'] },
  NE: { a: [3, 2], m: ['bBBBBbb', 'TPPPPpp', 'ppIpppp'] },
};
// ---- plate: the tribrach, a three-lobed plate with its levelling screws. Anchor: top centre. -------------------------------------
export const PLATE = {
  S: { a: [5, 0], m: ['.TTTTTTTTT.', 'BPPPPPPPPpb', '.bpp.B.ppb.'] },
  E: { a: [5, 0], m: ['..TTTTTTT..', 'BPPPPPPPPpb', '.bpp.b.ppb.'] },
  N: { a: [5, 0], m: ['.TTTTTTTTT.', 'bPPPPPPPPpb', '.bpp.B.ppb.'] },
  SE: { a: [5, 0], m: ['.TTTTTTTTT.', 'BPPPPPPPPpb', '..bpp.ppb..'] },
  NE: { a: [5, 0], m: ['.TTTTTTTTT.', 'bPPPPPPPPpB', '..bpp.ppb..'] },
};

// ---- small parts ---------------------------------------------------------------------------------------------------------------
export const CLAMP = { m: ['Bb', 'Bb'], a: [0, 0] }; // the brass leg-lock at each knee (anchor: its top-left on the knee)
export const SHOE = { // the iron spike shoe with its brass foot-step; anchor = the spike tip (sole row)
  l: { a: [1, 2], m: ['bI', 'bI', '.I'] },
  r: { a: [0, 2], m: ['Ib', 'Ib', 'I.'] },
  c: { a: [1, 2], m: ['bbI', 'III', '.I.'] },
};
export const BOB = { m: ['b.', 'bb', 'bb', 'b.'], a: [0, 0] };
export const TAG = { // anchor = the string's top pixel. A punched card on a long string, so it dangles and never reads as a hand.
  hang: { a: [1, 0], m: ['.I.', '.I.', '.I.', 'WWW', 'WIw', 'Www', 'ww.'] },
  swing: { a: [0, 0], m: ['I...', 'I...', '.I..', '.WWW', '.WIw', 'WWw.', 'ww..'] },
  swingB: { a: [3, 0], m: ['...I', '...I', '..I.', 'WWW.', 'WIw.', '.Www', '..ww'] },
  back: { a: [1, 0], m: ['.I.', '.I.', '.I.', 'WWw', 'Www', '.w.'] },
};


// ---- die pieces (filled in with the die clip) ------------------------------------------------------------------------------------
export const PIECE = {
  spring: { a: [1, 3], m: ['Bbb', '.bB', 'bBb', '.Bb'] },
  springLo: { a: [1, 1], m: ['BbBb', 'bBbB'] },
  page: { a: [2, 2], m: ['WWWw', 'WIIw', 'Wwww'] },
  pageTilt: { a: [2, 2], m: ['WWw.', 'WIww', '.Www'] },
  pageFlat: { a: [2, 1], m: ['WWWww', 'wwwww'] },
  plate: { a: [5, 1], m: ['.TTTTTTTTT.', 'BPPPPPPPPpb', '.bpp...ppb.'] },
};

for (const [n, set] of Object.entries({ HOUSING, HOUSING_ASKEW, BARREL, COLLAR, PLATE, SHOE, TAG })) for (const [k, v] of Object.entries(set)) checkMap(K, `${n}.${k}`, v.m);
for (const [n, v] of Object.entries({ CLAMP, BOB, HOUSING_FALLEN })) checkMap(K, n, v.m);
for (const [k, v] of Object.entries(PIECE)) checkMap(K, `PIECE.${k}`, v.m);
