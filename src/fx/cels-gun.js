// The blunderbuss, round 5: every cel the gun draws, typed by hand as rows of glyphs. DOM-free.
//
//   flash    three cels a shot: a white-hot fan (the shot), the same fan split into three prongs, a few cooling licks. Typed at 0, 22.5 and
//            45 degrees (east, then clockwise on screen); the other 13 of 16 directions are the same rows mirrored (x, y and the diagonal),
//            which is a reflection of the typed pixels, never a rotation or a resample. The white core (glim 7) is what makes it read on
//            burning ground as well as on grass: an orange flash vanishes into fire; only a thin flame fringe is warm.
//   pellet   the hit star at a pellet's contact (glim, Bram's steel).
//   casing   brass, tumbling in the air, then lying 3 x 2 on the floor for the rest of the room.
//   puff     the muzzle's smoke (at most two, 9 px or less), the dry click, and the hanging powder cloud's small puffs.
import { cel, fromPixels } from './cels.js';

const set = (G, anchor, ...maps) => maps.map((m) => cel(m, G, anchor));

// ---------------------------------------------------------------- the muzzle flash
const FG = { W: ['glim', 7, 255], Y: ['flame', 7, 240], y: ['flame', 6, 200], o: ['flame', 5, 160], p: ['flame', 4, 120] };
const sym = (top, mid) => top.concat([mid], top.slice().reverse());
/** east: the muzzle is column 0 of the middle row. A burst, not a cone: a lens of white from the barrel, a long white spike forward and two
 *  prongs swept forward off its shoulders (a cone widest at its front read at 1x as an arrowhead pointing back at Bram) */
const E0 = sym([
  '...........yYp.........',
  '.........yWWy..........',
  '.......yWWy............',
  '.....yWWy..............',
  '....yWy................',
  '.......yWWWy...........',
  '.....yWWWWWWWy.........',
  '...yWWWWWWWWWWWy.......',
  '.yWWWWWWWWWWWWWWWWWYy..'], 'WWWWWWWWWWWWWWWWWWWWWYp');
/** the same burst split: the spike off the barrel, the two prongs on their own */
const E1 = sym([
  '.......................',
  '...........yYp.........',
  '.........yWWy..........',
  '.......yWWy............',
  '.......................',
  '.......................',
  '.......................',
  '.......................',
  '........yWWWWWWWWWYy...'], '.......yWWWWWWWWWWWWYp.');
/** three licks of 3 px or more, cooling */
const E2 = sym([
  '.......................',
  '............yo.........',
  '............p..........',
  '.......................',
  '.......................',
  '.......................',
  '.......................',
  '.......................',
  '..............yy.......'], '.............yYYo......');
/** 22.5 degrees: the muzzle is column ox of row oy */
const A0 = ['........yyyyyyyy......',
  '.......yWWWWWWWYp.....',
  '........yyyyyyyy......',
  '.yyyyy................',
  'yWWWWWWWWWWWWy........',
  '.yWWWWWWWWWWWy........',
  '..yWWWWWWWWWWWy.......',
  '...yWWWWWWWWWWWy......',
  '...yWWWWWWWWWWWWyy....',
  '....yWWWWWWWWWWWWWy...',
  '....yyyWWWWWWWWWWWWY..',
  '...yWyyWWWWWWWWWWWWWy.',
  '...yWWyyyyyyyyyyyWYWYp',
  '....yWWy.........y.y..',
  '.....yWWy.............',
  '......yWWy............',
  '.......yWy............',
  '........yYp...........'];
const A1 = ['............y.......',
  '...........yWWYp....',
  '.........yWWWWy.....',
  '..........yyyy......',
  '....................',
  '....................',
  '.......yyyyy........',
  '......yWWWWWyy......',
  '.......yWWWWWWyyy...',
  '.......yWWWWWWWWWy..',
  '........yyyWWWWWWYy.',
  '...........yyWWWWWWy',
  '.....yy......yyyYyYp',
  '....yWWy............',
  '.....yWWy...........',
  '......yWy...........',
  '.......yYp..........'];
const A2 = ['..............po',
  '...............o',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.............Y..',
  '.............yYo',
  '................',
  '................',
  '................',
  '................',
  '........po......',
  '.........o......'];
/** 45 degrees: the muzzle is (1, 1) */
const D0 = ['.y......yyy.......',
  'yWyyyy.yWWWyy.....',
  '.yWWWWyyyyWWWWWy..',
  '.yWWWWWWyy...yWWY.',
  '.yWWWWWWWWWy..yy.p',
  '.yWWWWWWWWWWy.....',
  '..yWWWWWWWWWy.....',
  '.yyWWWWWWWWWy.....',
  'yWyyWWWWWWWWy.....',
  'yWyyWWWWWWWWWy....',
  'yWW.WWWWWWWWWy....',
  '.yW.yWWWWWWWWWy...',
  '.yW..yyyyWWWWWWy..',
  '..Wy.....yyWWWWy..',
  '..WWy......yWWWY..',
  '..yWy.......yyYWy.',
  '...Y...........yY.',
  '....p............p'];
const D1 = ['..........y.....',
  '.........yWyy...',
  '.........yWWWy..',
  '..........yyyWY.',
  '.............y.p',
  '......yyy.......',
  '.....yWWWy......',
  '.....yWWWWy.....',
  '.....yWWWWWy....',
  '.yy...yWWWWWy...',
  'yWWy...yWWWWWy..',
  '.yWy....yWWWWWy.',
  '.yWy.....yWWWY..',
  '..yWy.....yWYWy.',
  '...Y.......y.yY.',
  '....p..........p'];
const D2 = ['................',
  '................',
  '................',
  '................',
  '.............ppo',
  '................',
  '................',
  '................',
  '................',
  '................',
  '..........Yy....',
  '...........o....',
  '................',
  '....p...........',
  '....po..........'];
const BASE = [[cel(E0, FG, 'c', 0, 9), cel(E1, FG, 'c', 0, 9), cel(E2, FG, 'c', 0, 9)], [cel(A0, FG, 'c', 1, 4), cel(A1, FG, 'c', 0, 4), cel(A2, FG, 'c', 0, 2)], [cel(D0, FG, 'c', 1, 1), cel(D1, FG, 'c', 0, 0), cel(D2, FG, 'c', 0, 0)]];
/** a typed cel reflected: across the diagonal (tr), then left-right (mx), then up-down (my). Reflection only: pixels keep their glyph */
function reflect(c, tr, mx, my) {
  const px = []; for (let i = 0; i < c.n; i++) { let x = c.x[i], y = c.y[i]; if (tr) { const t = x; x = y; y = t; } if (mx) x = -x; if (my) y = -y; px.push(x, y, c.ramp[i], c.step[i], c.em[i]); }
  return fromPixels(px);
}
/** FLASH16[k][cel] for k = round(angle / 22.5) mod 16, angle clockwise on screen from east */
export const FLASH16 = Array.from({ length: 16 }, (_, k) => {
  const my = k > 8, k1 = my ? 16 - k : k, mx = k1 > 4, k2 = mx ? 8 - k1 : k1, tr = k2 > 2, b = tr ? 4 - k2 : k2;
  return BASE[b].map((c) => (tr || mx || my ? reflect(c, tr, mx, my) : c));
});

// ---------------------------------------------------------------- the pellet's hit star (glim only: Bram's steel)
const SG = { W: ['glim', 7, 255], w: ['glim', 6, 210], i: ['glim', 5, 150] };
/** a hard white plus, then its four arms flung off as 3 px pieces */
export const PELLET_STAR = set(SG, 'c',
  ['...w...', '...W...', '..wWw..', 'wWWWWWw', '..wWw..', '...W...', '...w...'],
  ['..www..', '.......', 'w.....w', 'w.....w', 'w.....w', '.......', '..iii..']);

// ---------------------------------------------------------------- the casing (brass: trim, never gold)
const BG = { H: ['brass', 7], A: ['brass', 4] };
/** tumbling in the air: four cels, end on and side on, never under 6 px (a smaller casing is a speck at 1x) */
export const CASE_AIR = set(BG, 'c', ['HHH', 'AAA'], ['HA', 'HA', 'AA'], ['AAA', 'HHH'], ['AH', 'AH', 'AA']);
/** lying on the floor, 3 x 2 or near it: lit top, shaded side */
export const CASE_REST = set(BG, 'c', ['HHH', 'AAA'], ['HHA', 'AAA'], ['AHH', 'AAA'], ['HA', 'HA', 'AA']);

// ---------------------------------------------------------------- smoke: two tones, lit top (o), cool underside (x)
const SM = { o: ['smoke', 6], x: ['smoke', 4] };
/** the muzzle's puff: 9 px at most. Lands as a lump, swells into two lobes, parts, ends as two commas of 3 px or more. Never a ring */
export const GUN_PUFF = set(SM, 'c',
  ['.oo..', 'ooooo', '.xxx.'],
  ['..oo.o..', '.oooooo.', 'oooooooo', 'xooooxx.', '.xx.xx..'],
  ['.oo...oo.', 'oooo.oooo', 'oxxo.ooxx', '.xx...xx.'],
  ['.o.....o.', 'oo....oo.', 'x......x.']);
/** ticks each GUN_PUFF cel holds */
export const GUN_PUFF_HOLD = [3, 5, 6, 6];
/** the dry click: a pinch of smoke, smaller than any shot's */
export const DRY_PUFF = set(SM, 'c', ['.o.', 'oox'], ['oo.', '.xx']);
export const DRY_HOLD = [4, 4];

// the hanging powder cloud: small separate puffs on the zone's footprint, in the muzzle smoke's own two tones (it is the shot's smoke,
// hanging), deep notches in the top and a scalloped underside so each reads as a puff and not a pebble. Three sizes, 5, 8 and 11 px across
const ZG = { o: ['smoke', 6], x: ['smoke', 4] };
export const ZONE_PUFF = set(ZG, 'c',
  ['.o.o.', 'ooooo', 'xoxox', '.x.x.'],
  ['..oo..o.', '.ooooooo', 'oooooooo', 'xooxooox', '.xx.xx..'],
  ['...oo..oo..', '..ooooooooo', '.oooooooooo', 'ooooooooooo', 'xoooxooooxx', '.xxx.xxxx..']);
/** px each ZONE_PUFF size covers, for the cover budget */
export const ZONE_PUFF_AREA = ZONE_PUFF.map((c) => c.n);
