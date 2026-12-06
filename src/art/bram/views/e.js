// Bram facing E (profile, to screen right): whole poses typed by hand, one per cel. Nothing here slides a standing drawing.
// x right, y DOWN, (0, 0) = the ground between his feet. The beat of each clip (holds, how many cels, the swing's arc) is in ../clips.js
// and is the same for every view; this file supplies only where the joints are.
// head [x, y, map]: the neck point and a tilt (Ed nose down, Eu nose up). torso [x, y, map]: top centre and a lean (l1, l2, b1, lo).
// legs: far one first; hip, knee, ankle, and how the paw meets the ground. armC: the cleaver arm at rest and the angle its blade is carried
// at. gun: shoulder and the point the paw swings round. tails: the scarf's two ribbons, five points each.
// swing: the cleaver arm thrown for the aim: shoulder, pivot, the blade's angle from the aim, how far the paw is thrown, the smear's stage.
import { RUN, runRibbon } from './beat.js';

const leg = (hip, k, a, f = 'flat', far = false) => ({ hip, k, a, f, far });

/** tilted heads. Ed = nose down (a lunge, a landing), Eu = nose up (a coil, a blow taken). ax, ay = the neck point. Typed, never rotated */
export const HEADS = {
  Ed: { ax: 5, ay: 11, m: [
    '..wMM..........',
    '.wMMMM.........',
    '.WMMMMWWWW.....',
    'WWWMMMMWWWWW...',
    'WWwwMMMMWWWWWW.',
    'WwwwwMMMMMWWWWW',
    'wwwwwwwMMMMWWWW',
    'wwwwwwwwMMeMMWW',
    'wwwwwwwwwwMMMMn',
    '.mwwwwwwwwwMMnn',
    '..mmwwwwwwwwmmn',
    '....mmwwwwwmm..',
    '......mmmmm....',
  ] },
  Eu: { ax: 5, ay: 10, m: [
    '...wM....WWW...',
    '..wMMM.WWWWWWW.',
    '.wMMMMWWWWWWWWW',
    '.WMMMMMWWWWWWWW',
    'WWWwMMMMMMWWWWn',
    'WWwwwwMMMMeMMnn',
    'WwwwwwwwwMMMmmn',
    'wwwwwwwwwwwwmm.',
    'wwwwwwwwwwwmm..',
    '.mwwwwwwwwmm...',
    '..mmwwwwwmm....',
    '....mmmmm......',
  ] },
};
/** leaning torsos, 15 wide so each is stamped from the same column (ax 7 = the spine at the belt). l1, l2 = leaning 1, 2 px into the
 *  run; b1 = leaning back; lo = crouched (a row shorter, the rump a pixel wider); up = the standing torso on the same column */
export const TORSOS = {
  l1: { ax: 7, m: [
    '.....lllllll...',
    '...LLllllllkk..',
    '..LLlllllllkkk.',
    '..Llllllllllkk.',
    '.Lllllllllllkk.',
    '.Llllllllllljj.',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
  l2: { ax: 7, m: [
    '......lllllll..',
    '....LLllllllkk.',
    '...LLlllllllkkk',
    '..Llllllllllkk.',
    '..Lllllllllllkk',
    '..Llllllllllljj',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
  b1: { ax: 7, m: [
    '...lllllll.....',
    '.LLllllllkk....',
    'LLlllllllkkk...',
    'Llllllllllkk...',
    '.Lllllllllllkk.',
    '.Llllllllllljj.',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
  lo: { ax: 7, m: [
    '......lllllll..',
    '....LLllllllkk.',
    '...LLlllllllkkk',
    '..Lllllllllllkk',
    '..Llllllllllljj',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    'FFfffffffffffff',
    '.Fffffffffffffk',
    '..fffffffffkkk.',
  ] },
};

// ---- run: eight cels, two strides. 0 contact, 1 down (the lowest: the weight lands), 2 passing, 3 up (the highest), then the other leg.
// The chest drops 3 px on the down; the gun follows it within a pixel, so the aim holds steady; the cleaver arm pumps behind him; the
// ribbons carry a wave that leaves the knot and reaches the tips three cels later, and their far half feels the bob a cel or two late.
// One leg through a stride. 0..3 it carries him (heel strike, weight, under the body, push off), 4..7 it swings through.
const STRIDE = [
  [[1, -11], [4, -8], [6, -3], 'heel'],
  [[1, -8], [5, -6], [3, -3], 'flat'],
  [[0, -10], [2, -6], [-1, -3], 'flat'],
  [[-1, -12], [-2, -8], [-5, -4], 'toe'],
  [[-1, -11], [-4, -8], [-8, -6], 'air'],
  [[0, -8], [-1, -5], [-5, -7], 'air'],
  [[0, -10], [4, -7], [1, -5], 'tuck'],
  [[1, -12], [5, -9], [7, -6], 'heel'],
];
// the cleaver arm, from the chest: elbow, paw, and the blade's angle. Carried high and behind, clear of the legs on every cel
const CARRY = [
  [[-5, -16], [-6, -13], 145], [[-5, -16], [-6, -13], 148], [[-6, -16], [-7, -14], 153], [[-6, -17], [-8, -15], 160],
  [[-7, -17], [-9, -16], 165], [[-6, -17], [-8, -15], 162], [[-6, -16], [-7, -14], 155], [[-5, -16], [-6, -13], 148],
];
// the ribbons: where each point rides and how far it is lifted (+ = down) on each cel. One wave runs down both; the lower is two cels behind
const T1 = [[-5, -24], [-8, -25], [-11, -26], [-14, -26], [-17, -25]], T2 = [[-5, -22], [-8, -21], [-11, -19], [-13, -17], [-15, -15]];
export const run = RUN.bob.map((b, i) => {
  const L = (ph, far) => { const [hip, k, a, f] = STRIDE[ph]; return leg(hip, k, a, f, far); }, [e, h, deg] = CARRY[i];
  return {
    head: [3, -22 + b, 'E'], collar: [1, -23 + b], torso: [0, -21 + b, 'l1'],
    legs: [L((i + 4) % 8, true), L(i)],
    armC: { p: [[-2, -19 + b], [e[0], e[1] + b], [h[0], h[1] + b]], far: true }, cleaver: deg,
    gun: { sh: [1, -19 + b], pv: [2, -16 + RUN.gun[i]] },
    tails: [runRibbon(T1, i, 0, 1), runRibbon(T2, i, 6, 1)], stub: [-10, -14 + b],
  };
});

// ---- the first swing: a chop down across his front. Six cels: coil, strike, impact, follow through, recover, settle.
// He steps into it: the back paw stays where it was, the front paw lands 6 px out, and the chest travels 9 px between them.
// The blade starts above his shoulder, where it can be seen against the ground, and ends low in front of his feet.
export const swing1 = [
  { // coil: weight back and down, nose up, the cleaver hauled up behind his shoulder. The ribbons hang slack
    head: [-2, -20, 'Eu'], collar: [-4, -21], torso: [-3, -19, 'b1'],
    legs: [leg([0, -9], [3, -6], [5, -3], 'heel', true), leg([-3, -9], [-5, -6], [-5, -3])],
    swing: { sh: [-4, -17], pv: [-4, -15], off: -125, reach: 8, stage: -1 }, gun: { sh: [-2, -17], pv: [-1, -14] },
    tails: [[[-8, -21], [-10, -19], [-11, -16], [-11, -13], [-10, -10]], [[-8, -20], [-11, -19], [-13, -16], [-14, -13], [-14, -10]]], stub: [-13, -12],
  },
  { // strike: the whole body thrown along the aim, head down, back leg straight; the ribbons are left behind in a line
    head: [10, -20, 'Ed'], collar: [7, -22], torso: [5, -20, 'l2'],
    legs: [leg([6, -10], [10, -7], [10, -3], 'flat', true), leg([3, -10], [-2, -7], [-6, -4], 'toe')],
    swing: { sh: [7, -18], pv: [8, -15], off: 60, reach: 8, stage: 0 }, gun: { sh: [4, -18], pv: [5, -14] },
    tails: [[[0, -22], [-4, -22], [-8, -22], [-12, -21], [-16, -21]], [[0, -21], [-4, -20], [-8, -19], [-11, -19], [-14, -18]]], stub: [-4, -13],
  },
  { // impact: the lowest cel, and the one that is held. The blade is down in front of his paws
    head: [11, -18, 'Ed'], collar: [8, -21], torso: [6, -19, 'l2'],
    legs: [leg([7, -9], [11, -6], [10, -3], 'flat', true), leg([4, -9], [-1, -5], [-6, -3], 'toe')],
    swing: { sh: [8, -17], pv: [9, -14], off: 75, reach: 8, stage: 1 }, gun: { sh: [5, -17], pv: [6, -13] },
    tails: [[[1, -21], [-3, -23], [-7, -24], [-10, -23], [-13, -21]], [[1, -20], [-3, -20], [-6, -21], [-9, -20], [-12, -18]]], stub: [-3, -12],
  },
  { // follow through: he starts to rise, the blade swings on under him, the ribbons arrive late and whip up over his back
    head: [8, -21, 'E'], collar: [6, -22], torso: [5, -20, 'l1'],
    legs: [leg([6, -10], [9, -7], [10, -3], 'flat', true), leg([3, -10], [0, -6], [-4, -3])],
    swing: { sh: [6, -18], pv: [6, -15], off: 100, reach: 6, stage: 2 }, gun: { sh: [4, -18], pv: [5, -15] },
    tails: [[[0, -22], [-3, -24], [-6, -27], [-8, -30], [-9, -33]], [[0, -21], [-4, -22], [-8, -24], [-11, -27], [-13, -30]]], stub: [-4, -13],
  },
  { // recover: still leaning, knees bent, the front paw comes half way back; the cleaver is drawn back behind his hip
    head: [5, -21, 'E'], collar: [3, -22], torso: [2, -20, 'l1'],
    legs: [leg([3, -10], [6, -7], [6, -3], 'flat', true), leg([0, -10], [-3, -7], [-5, -3])],
    armC: { p: [[0, -18], [-4, -15], [-7, -13]], far: true }, cleaver: 168, gun: { sh: [2, -18], pv: [3, -15] },
    tails: [[[-3, -22], [-6, -24], [-9, -25], [-12, -24], [-14, -22]], [[-3, -21], [-7, -21], [-10, -21], [-12, -19], [-13, -16]]], stub: [-7, -13],
  },
  { // settle: a ready crouch, a pixel under his stand, paws apart; the ribbons are still falling
    head: [2, -21, 'E'], collar: [0, -22], torso: [0, -20, 'up'],
    legs: [leg([2, -10], [4, -7], [4, -3], 'flat', true), leg([-2, -10], [-4, -7], [-5, -3])],
    armC: { p: [[-2, -18], [-5, -15], [-7, -12]], far: true }, cleaver: 155, gun: { sh: [0, -18], pv: [1, -15] },
    tails: [[[-5, -22], [-8, -23], [-11, -22], [-13, -20], [-15, -17]], [[-5, -21], [-8, -20], [-10, -18], [-12, -15], [-12, -12]]], stub: [-9, -13],
  },
];
