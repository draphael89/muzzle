// Round 5 (ranks): the typed cels of the three animal enemies' attacks and warnings. Typed by hand, compiled once (cels.js). DOM-free.
// Families: danger (warnings and the pistols: hostile), glim (Bram's steel meeting the shield), loam (dust and clods), soot (the slam's
// crack), oil (the Intern's blots and drops), iron/brass (the tank's shards), smoke (the pistol's puff comes from cels.js).
// Direction: the crack is typed for S, SE, E; N and NE are the S and SE maps laid out bottom-up at load (authoring, as tongues.js leans
// its rows), and the west side is the east mirrored when drawn (the only transform finished pixels ever get).
import { cel } from './cels.js';

const set = (G, anchor, ...maps) => maps.map((m) => cel(m, G, anchor));

/** 8-connected pieces of a cel, smallest first: the checks and the stager use it */
export function pieces(c, keep = null) {
  const at = new Map(); for (let i = 0; i < c.n; i++) if (!keep || keep[i]) at.set(c.x[i] * 256 + c.y[i], i);
  const seen = new Set(), out = [];
  for (const [, i] of at) {
    if (seen.has(i)) continue; let n = 0; const st = [i]; seen.add(i);
    while (st.length) { const k = st.pop(); n++; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = at.get((c.x[k] + dx) * 256 + c.y[k] + dy); if (q !== undefined && !seen.has(q)) { seen.add(q); st.push(q); } } }
    out.push(n);
  }
  return out.sort((a, b) => a - b);
}

/** stage a cel's break-up: the pixels farthest from its anchor go first, in `stages` steps; after each, any piece under 3 px goes too, so
 *  no stage shows a stray pixel. Writes c.stage[i] = the last stage pixel i lives to (0 .. stages-1) */
function staged(c, stages = 4) {
  const n = c.n, d = new Float32Array(n), alive = new Uint8Array(n).fill(1), stage = new Uint8Array(n); let top = 0;
  for (let i = 0; i < n; i++) { const h = (Math.imul((c.x[i] + 64) * 73856093 ^ (c.y[i] + 64) * 19349663, 0x9e3779b1) >>> 8) / 16777216; d[i] = Math.sqrt(c.x[i] * c.x[i] + c.y[i] * c.y[i]) + h * 2; if (d[i] > top) top = d[i]; }
  const at = new Map(); for (let i = 0; i < n; i++) at.set(c.x[i] * 256 + c.y[i], i);
  for (let st = 1; st < stages; st++) {
    for (let i = 0; i < n; i++) if (alive[i] && d[i] > top * (1 - st / stages)) alive[i] = 0;
    const seen = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (!alive[i] || seen[i]) continue; const pc = [i], sk = [i]; seen[i] = 1;
      while (sk.length) { const k = sk.pop(); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = at.get((c.x[k] + dx) * 256 + c.y[k] + dy); if (q !== undefined && alive[q] && !seen[q]) { seen[q] = 1; sk.push(q); pc.push(q); } } }
      if (pc.length < 3) for (const k of pc) alive[k] = 0;
    }
    for (let i = 0; i < n; i++) if (alive[i]) stage[i] = st;
  }
  c.stage = stage; c.stages = stages; return c;
}

// ---------------------------------------------------------------- warnings (danger)
const DW = { m: ['danger', 4, 120], M: ['danger', 5, 170], N: ['danger', 6, 210], W: ['danger', 7, 255] };
/** the Intern's whistle: a jet of hot steam from the valve, bottom anchored on the valve; three cels it cycles through, faster toward the blast */
export const STEAM = set(DW, 'b',
  ['..m.m..', '.mMmMm.', '..MNM..', '...N...', '..MNM..', '...N...', '..MNM..', '...N...'],
  ['.mm...mm.', 'mMMm.mMMm', '.mMMmMMm.', '..mMNMm..', '...MNM...', '....N....', '...MNM...', '....N....', '...MNM...', '....N....', '...MNM...', '....N....', '....N....', '....N....'],
  ['.mm..mm..', 'mMMmmMMm.', '.mmMMmm..', '.........', '.........', '....M....', '...MNM...', '....N....', '...MNM...', '....N....', '...MNM...', '....N....', '....N....', '....N....']);
/** the Bailiff's whistle: sound arcs beside his head, east side (mirror for the west); anchored 3 px left of the first arc, mid height.
 *  Three cels that grow with the tell: one arc, two, three */
export const WHISTLE = [
  cel(['N.', '.N', '.N', 'N.'], DW, 'c', -3, 2),
  cel(['...M.', 'N...M', '.N..M', '.N..M', 'N...M', '...M.'], DW, 'c', -3, 3),
  cel(['......m.', '...M...m', 'N...M..m', '.N..M..m', '.N..M..m', 'N...M..m', '...M...m', '......m.'], DW, 'c', -3, 4),
];
/** the Bulwark's shield rim catching the light as he plants: two ticks */
export const GLINT = set(DW, 'c', ['..N..', '.NWN.', 'NWWWN', '.NWN.', '..N..'], ['mm.mm', 'm...m', '.....', 'm...m', 'mm.mm']);

// ---------------------------------------------------------------- the pistols (danger: a warning gone off). Frame 0 biggest, a white heart
/** one pistol: a 9 px star with a white heart, then four 3 px rays thrown off it */
export const PISTOL = set(DW, 'c',
  ['....N....', '....W....', '..N.W.N..', '...WWW...', 'NWWWWWWWN', '...WWW...', '..N.W.N..', '....W....', '....N....'],
  ['....m....', '....M....', '....M....', '.........', 'mMM...MMm', '.........', '....M....', '....M....', '....m....']);
/** both pistols at once: 11 px */
export const PISTOL2 = set(DW, 'c',
  ['.....N.....', '.....W.....', '..N..W..N..', '...N.W.N...', '....WWW....', 'NWWWWWWWWWN', '....WWW....', '...N.W.N...', '..N..W..N..', '.....W.....', '.....N.....'],
  ['.....m.....', '.....M.....', '.....M.....', '...........', '...........', 'mMM.....MMm', '...........', '...........', '.....M.....', '.....M.....', '.....m.....']);

// ---------------------------------------------------------------- Bram's steel on the shield (glim)
const GS = { W: ['glim', 7, 255], w: ['glim', 6, 200], i: ['glim', 4, 140] };
/** the spang on the shield's face: a hard white star, then a hollow cross of 3 px arms */
export const SPANG = set(GS, 'c',
  ['...w...', '.w.W.w.', '..wWw..', 'wWWWWWw', '..wWw..', '.w.W.w.', '...w...'],
  ['...i...', '...w...', '...w...', 'iww.wwi', '...w...', '...w...', '...i...']);

// ---------------------------------------------------------------- the slam (loam dust and clods, a soot crack)
const DU = { d: ['loam', 6], e: ['loam', 5], f: ['loam', 4] };
/** the slam's dust: bigger than a footfall's (7 px), bottom anchored, three cels; the last is two 3 px commas */
export const DUST_L = set(DU, 'b',
  ['..dd...', '.dddd..', 'dddddde', '.eeeee.'],
  ['.dd.d..', 'd..dd.d', 'd.....e', '.ee.ee.'],
  ['dd.....', '.d...e.', '....ee.']);
/** a clod of turf: tumbling cels, last = lying (3 px, so it drops out whole) */
export const CLOD = set(DU, 'c', ['de', 'ef'], ['ed', 'fe'], ['dde'], ['d', 'e', 'f'], ['dd', 'ef']);

const CK = { x: ['loam', 2], o: ['soot', 2] }; // a split in the turf shows dark earth, not ink
const CRACK_E = ['..............x.....', '.............x......', '.......xx...x.......', '....xxx..x.x........', '.ooooo....x.........', 'oooooooxxxxxxxx..xx.', '.xxx....xx....xxx.x.', '....xx....x.........', '......x....xx.......', '.......x.....x......', '........xx..........'];
/** the S crack is the E crack's rows and columns swapped (authored at load: a typed map read the other way, not a rotated drawing) */
const CRACK_S = Array.from({ length: CRACK_E[0].length }, (_, x) => CRACK_E.map((r) => r[x] || '.').join(''));
const CRACK_SE = ['ooxx........', 'xoox........', '.xoox..x....', '..xoox.x....', '...x..xx....', '..x.x..xxx..', '.....x...x..', '......xx..xx', '...x...x....', '....xxx.x...', '.........x..'];
const crack = (rows, ax, ay) => staged(cel(rows, CK, 'c', ax, ay), 4);
/** the crack the slam leaves at the rim, per view: 0 S, 1 SE, 2 E, 3 NE, 4 N (5..7 draw 3..1 mirrored). Anchor = the point of impact */
export const CRACK = [
  crack(CRACK_S, 5, 0), crack(CRACK_SE, 0, 0), crack(CRACK_E, 0, 5), crack(CRACK_SE.slice().reverse(), 0, CRACK_SE.length - 1), crack(CRACK_S.slice().reverse(), 5, CRACK_S.length - 1),
];

// ---------------------------------------------------------------- oil (the Intern) and the tank's pieces
const OL = { k: ['oil', 0], o: ['oil', 4], s: ['oil', 6], S: ['oil', 7] }; // a slate-blue rim and a teal sheen: wet, never the brown-black of scorch
/** a blot of oil on a 4 px cell: dark, round-ended, one teal sheen; four shapes so a trail does not repeat. Anchored on the cell's corner */
export const BLOT = [
  cel(['.oo.', 'oSso', 'okko', '.ok.'], OL, 'c', 0, 0),
  cel(['.ooo.', 'okSso', '.okk.', '..o..'], OL, 'c', 0, 0),
  cel(['oo..', 'osSoo', '.okko', '..oo.'], OL, 'c', 0, 0),
  cel(['.o..', 'oko.', 'oSso', '.okoo', '..o..'], OL, 'c', 0, 0),
];
/** a thrown drop: flying, then the small blot it leaves (4 px: it drops out whole) */
export const DROP = set(OL, 'c', ['s', 'o', 'k'], ['kso'], ['so', 'ko']);
const SH = { I: ['iron', 6], i: ['iron', 4], j: ['iron', 2], B: ['brass', 6], b: ['brass', 4] };
/** a piece of the tank: two iron plates and a brass band, tumbling then lying (every cel 3 px or more and none a 1 px line: a flock of 3 x 1 dashes over the smoke read as marks on the screen) */
export const SHARD = [
  set(SH, 'c', ['Ii', 'ij'], ['Iij', '.jj'], ['Ii', 'ij', 'j.'], ['IIi.', 'Iiij', '.ijj']),
  set(SH, 'c', ['.I', 'Ij', 'j.'], ['Iij', 'j..'], ['iI', 'jj'], ['.IIi', 'IiIj', 'ijj.']),
  set(SH, 'c', ['Bb', 'b.'], ['Bbb', '..b'], ['Bb', 'b.', 'b.'], ['BBBb', 'b..b']),
];
