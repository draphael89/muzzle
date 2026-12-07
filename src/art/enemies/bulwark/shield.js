// The shield: cast iron, riveted, NO / TRESPASSING stencilled on its face and worn to marks. The widest flat thing anyone carries.
// It is typed four times, once per way the camera can meet it: the FACE (S), the face turned (SE, its near end's thickness on the left),
// the EDGE (E, a thin bar with the rivet heads standing proud), the BACK turned (NE, straps, rivet tails, its near end on the right)
// and the BACK square on (N). A STATE re-draws one of those for a pose in whole pixels: rows kept from a typed list (a tilt foreshortens
// it), a shear on a clean slope (1 px across per q rows: the rock, the lean), the foot buried in the ground. Nothing is rotated or
// sampled: every output pixel is one typed pixel, so the rivets keep their rhythm on every slope.
import { checkMap, stamp } from '../../rig/index.js';
import { K, P } from './kit.js';

// the face, 18 x 18: the lit top edge (the slab's thickness seen from above), a bevelled rim with a rivet every third pixel (two have
// popped), the rim's shadow inside along the top and left, its lit inner wall on the right, NO and TRESPASSING as worn marks, a dent
// low on the right with its lit lip, and the foot in shade.
const FACE = [
  '.IIIIIIIIIIIIIIII.',
  'IRiiRiiRiiRiiRiiRj',
  'IijjjjjjjjjjjjjIij',
  'IijiiiiiiiiiiiiIij',
  'IRjiiiiiiiiiiiiIRj',
  'IijiiiwwiwwiiiiIij',
  'IijiiiwiiwwiiiiIij',
  'IRjiiiiiiiiiiiiIRj',
  'IijiwwiwiwwiwwiIij',
  'IijiwiwwiwiiwwiIij',
  'IRjiiiiiiiiiiiiIij',
  'IijiiiiiiijjiiiIij',
  'IijjiiiiijjIiiijij',
  'IRjjjiiiiiiIIijjRj',
  'Ijjjjjjjiiiijjjjjj',
  'Ijjjjjjjjjjjjjjjjj',
  'jrjjrjjrjjrjjjjjrj',
  '.jjjjjjjjjjjjjjjj.',
];
// turned to SE: the face narrowed to 13 (the rivets bunch towards its far, right end), the near end's thickness as two columns on the left
const FACE_SE = [
  '.iIIIIIIIIIIII.',
  'jiIRiiRiiRiRiRj',
  'jiIijjjjjjjjIij',
  'jiIijiiiiiiiIij',
  'jiIRjiiiiiiiIRj',
  'jiIijiwwiwiiIij',
  'jiIijiwiwwiiIij',
  'jiIRjiiiiiiiIRj',
  'jiIijwwiwiwwIij',
  'jiIijwiwwiwiIij',
  'jiIRjiiiiiiiIij',
  'jiIijiiiijjiIij',
  'jiIijjiiijIiiij',
  'jiIRjjjiiiIIjRj',
  'jijjjjjjiiijjjj',
  'jijjjjjjjjjjjjj',
  'jjjrjjrjjrjrjrj',
  '.jjjjjjjjjjjjj.',
];
// the edge, 6 x 19: the slab seen end on. The bevelled rim stands out front and back at the top and the foot, so the profile is
// wider at both ends than through the middle (a slab, not a pole); the lit top, the back's lit edge, the bar, its shade, the rivet
// heads proud of the front face, and a kink where the dent pushes the face out.
const EDGE = [
  '.IIII.',
  'IIiijR',
  'Iiijj.',
  '.Iijj.',
  '.IijjR',
  '.Iijj.',
  '.Iijj.',
  '.IijjR',
  '.Iijj.',
  '.Iijj.',
  '.Iijjj',
  '.Iijj.',
  '.Iijj.',
  '.IijjR',
  '.Ijjj.',
  'Iijjj.',
  'IijjjR',
  'ijjjj.',
  '.jjjj.',
];
// the back, square on (N): plain iron, the rivet tails in the same rhythm, two leather straps with brass buckles, the foot in shade
const BACK = [
  '.IIIIIIIIIIIIIIII.',
  'Ijiijiijiijiijiijj',
  'Iiiiiiiiiiiiiiiiij',
  'Iiiiiiiiiiiiiiiiij',
  'Ijiiiiiiiiiiiiiijj',
  'Iiiiiiiiiiiiiiiiij',
  'Iiikkkkkkkkkkkkiij',
  'Ijibkkkkkkkkkkkijj',
  'Iiiiiiiiiiiiiiiiij',
  'Iiiiiiiiiiiiiiiiij',
  'Ijiiiiiiiiiiiiiijj',
  'Iiikkkkkkkkkkkkiij',
  'Iiibkkkkkkkkkkkiij',
  'Ijiiiiiiiiiiiiiijj',
  'Iiiiiiiiiiiiiiijjj',
  'Ijjiiiiiiijjjjjjjj',
  'Ijjjjjjjjjjjjjjjjj',
  '.jjjjjjjjjjjjjjjj.',
];
// the back turned to NE: narrowed to 13 (the rivet tails spread towards its near, right end), the near end's thickness on the right
const BACK_NE = [
  '.IIIIIIIIIIIIi.',
  'Ijijijiijiijjij',
  'Iiiiiiiiiiiijij',
  'Iiiiiiiiiiiijij',
  'Ijiiiiiiiiiijij',
  'Iiiiiiiiiiiijij',
  'Iikkkkkkkkkijij',
  'Ijbkkkkkkkkijij',
  'Iiiiiiiiiiiijij',
  'Iiiiiiiiiiiijij',
  'Ijiiiiiiiiiijij',
  'Iikkkkkkkkkijij',
  'Iibkkkkkkkkijij',
  'Ijiiiiiiiiiijij',
  'Iiiiiiiiiiijjij',
  'Ijjiiiiijjjjjjj',
  'jjjjjjjjjjjjjjj',
  '.jjjjjjjjjjjjj.',
];
// the face seen from above, held flat overhead in profile (E): the shield's width now runs into the screen and is foreshortened to
// 8 rows; its long axis runs along the screen. The rim's lit top edge is the far long side, NO and TRESPASSING are two upright runs
// of marks, the dent is the hollow on the right, the near long side is the shaded thickness.
const FACE_TOP = [
  '.IIIIIIIIIIIIIIII.',
  'IRiiRiiRiiRiiRiiRj',
  'Iijiiiiwwiwiiiiiij',
  'IijiiiiwiiwwiijIij',
  'IijiiiiwwiwiiijIij',
  'IRjiiiiiiiwwiiiiRj',
  'jrjjrjjrjjrjjjjjrj',
  '.jjjjjjjjjjjjjjjj.',
];
// the face hauled up in the plant (S): tipped back square to the camera at the top of the haul, so it shows its whole length (23 rows)
// where carried upright it shows 18. The same rim, rivets every third row, NO and TRESPASSING, the dent low on the right, the foot.
const FACE_UP = [
  '.IIIIIIIIIIIIIIII.',
  'IRiiRiiRiiRiiRiiRj',
  'IijjjjjjjjjjjjjIij',
  'IijiiiiiiiiiiiiIij',
  'IRjiiiiiiiiiiiiIRj',
  'IijiiiiiiiiiiiiIij',
  'IijiiiwwiwwiiiiIij',
  'IRjiiiwiiwwiiiiIRj',
  'IijiiiiiiiiiiiiIij',
  'IijiiiiiiiiiiiiIij',
  'IRjiwwiwiwwiwwiIRj',
  'IijiwiwwiwiiwwiIij',
  'IijiiiiiiiiiiiiIij',
  'IRjiiiiiiiiiiiiIij',
  'IijiiiiiiiiiiiiIij',
  'IijiiiiiiijjiiiIij',
  'IRjjiiiiijjIiiijRj',
  'IijjjiiiiiiIIijjij',
  'Iijjjjjiiiiijjjjij',
  'IRjjjjjjjjjjjjjjRj',
  'Ijjjjjjjjjjjjjjjjj',
  'jrjjrjjrjjrjjjjjrj',
  '.jjjjjjjjjjjjjjjj.',
];
// the same, turned to SE (its near end's thickness on the left)
const FACE_SE_UP = [
  '.iIIIIIIIIIIII.',
  'jiIRiiRiiRiRiRj',
  'jiIijjjjjjjjIij',
  'jiIijiiiiiiiIij',
  'jiIRjiiiiiiiIRj',
  'jiIijiiiiiiiIij',
  'jiIijiwwiwiiIij',
  'jiIRjiwiwwiiIRj',
  'jiIijiiiiiiiIij',
  'jiIijiiiiiiiIij',
  'jiIRjwwiwiwwIRj',
  'jiIijwiwwiwiIij',
  'jiIijiiiiiiiIij',
  'jiIRjiiiiiiiIij',
  'jiIijiiiiiiiIij',
  'jiIijiiiijjiIij',
  'jiIRjjiiijIiiRj',
  'jiIijjjiiiIIjij',
  'jiIijjjjiiiijij',
  'jiIRjjjjjjjjjRj',
  'jijjjjjjjjjjjjj',
  'jjjrjjrjjrjrjrj',
  '.jjjjjjjjjjjjj.',
];
// the edge raised in the plant (E): tipped toward the blow, so the rim's lit top shows as two rows over the bar
const EDGE_UP = [
  '.IIIII.',
  'IIIIIIR',
  'Iiiijj.',
  '.Iiijj.',
  '.IiijjR',
  '.Iiijj.',
  '.Iiijj.',
  '.IiijjR',
  '.Iiijj.',
  '.Iiijj.',
  '.Iiijjj',
  '.Iiijj.',
  '.Iiijj.',
  '.IiijjR',
  '.Iijjj.',
  'Iiijjj.',
  'IiijjjR',
  'ijjjjj.',
  '.jjjjj.',
];
export const BASE = { FACE, FACE_SE, EDGE, BACK, BACK_NE, FACE_TOP, FACE_UP, FACE_SE_UP, EDGE_UP };
/** the base rows that are the rim's lit top (the hot swap's rows); every other base has only row 0 */
const RIM = { EDGE_UP: [0, 1] };
for (const [n, m] of Object.entries(BASE)) checkMap(K, `shield ${n}`, m);

/**
 * One state of the shield, re-drawn from a typed base. s = { map, rows (kept rows, top first; omit for all), cols (kept columns),
 * shear: [q, dir] (row r of the result moves dir px for every q rows it sits above the foot: the top leans dir), bury (rows lost into
 * the ground at the foot) }. Returns { m, hot } where hot lists the result's rows that are the rim's lit top edge.
 */
export function shieldMap(s) {
  const base = BASE[s.map];
  let rows = (s.rows || base.map((_, i) => i)).map((i) => ({ i, r: base[i] }));
  if (s.cols) rows = rows.map(({ i, r }) => ({ i, r: s.cols.map((c) => r[c]).join('') }));
  if (s.bury) rows = rows.slice(0, rows.length - s.bury);
  const H = rows.length, [q, dir] = s.shear || [0, 0], shift = (j) => (q ? dir * Math.floor((H - 1 - j) / q) : 0);
  const lo = Math.min(...rows.map((_, j) => shift(j))), hi = Math.max(...rows.map((_, j) => shift(j))), W = rows[0].r.length + hi - lo;
  const m = rows.map(({ r }, j) => '.'.repeat(shift(j) - lo) + r + '.'.repeat(hi - shift(j))).map((r) => r.padEnd(W, '.'));
  const rim = RIM[s.map] || [0];
  return { m, hot: rows.flatMap(({ i }, j) => (rim.includes(i) ? [j] : [])), dx: lo };
}

const memo = new Map();
/** stamp a shield state with its top-left (before any shear offset) at local (x, y). hot = the rim burns (plant cels 2 and 3). */
export function drawShield(t, s, x, y, hot = false, mirror = false) {
  const key = JSON.stringify(s); if (!memo.has(key)) memo.set(key, shieldMap(s));
  const { m, hot: hr, dx } = memo.get(key), parts = { R: P.rivet, r: P.rivet, w: P.stencil };
  m.forEach((row, j) => stamp(K, t, [row], x + dx, y + j, { part: hr.includes(j) ? P.rim : P.shield, parts, swap: hot && hr.includes(j) ? { I: 'X' } : null, mirror }));
  return { w: m[0].length, h: m.length };
}
