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
    '..wMM...........',
    '.wMMMM..........',
    '.WMMMMWWW.......',
    'WWWMMMMWWWW.....',
    'WWwwMMMMWWWWW...',
    'WwwwwMMMMMWWWW..',
    'wwwwwwwMMMMWWWW.',
    'wwwwwwwwMMeMMWWW',
    'wwwwwwwwwwMMMMMn',
    '.mwwwwwwwwwwWWnn',
    '..mmwwwwwwwmmmmn',
    '....mmwwwwwmm...',
    '......mmmmm.....',
  ] },
  Eu: { ax: 5, ay: 10, m: [
    '...wM...........',
    '..wMMM.WWWW.....',
    '.wMMMMWWWWWWWW..',
    '.WMMMMMWWWWWWWWn',
    'WWWwMMMMMMWWWWnn',
    'WWwwwwMMMMeMMMMn',
    'WwwwwwwwwwwMWWm.',
    'wwwwwwwwwwwwmm..',
    'wwwwwwwwwwwmm...',
    '.mwwwwwwwwmm....',
    '..mmwwwwwmm.....',
    '....mmmmm.......',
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

// ---- three more torsos for the clips below, on the same column (ax 7). st = stretched tall and opened, leaning back (the top of swing 2);
// dc = the deep crouch, two rows short, thrown far over the front paw (the bottom of swing 3); bg = the barge, the leading shoulder high
Object.assign(TORSOS, {
  st: { ax: 7, m: [
    '..lllllll......',
    '.LLllllllkk....',
    'LLlllllllkkk...',
    'Llllllllllkk...',
    'Lllllllllllkk..',
    '.Lllllllllllkk.',
    '.Llllllllllljj.',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
  dc: { ax: 7, m: [
    '.......llllll..',
    '.....LLllllllkk',
    '...LLlllllllkkk',
    '..Llllllllllkkk',
    '.Lllllllllllljj',
    'Ljjjjjjjjjjgjj.',
    'FFffffffffffff.',
    'Fffffffffffffk.',
    '.ffffffffffkk..',
  ] },
  bg: { ax: 7, m: [
    '........llll...',
    '.....LLlllllkk.',
    '...LLllllllllkk',
    '..LLlllllllllkk',
    '.Llllllllllllkk',
    '.Lllllllllllljj',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
});

// ---- the second swing: the backhand, from low up to the tallest pose he has. Five cels: coil, strike, impact, follow through, recover.
// Blade: coil 115 (hanging low between his paws), strike 300, impact 285 (straight up in front of his face), follow through 265 (carried
// over behind his head). The back paw stays at -5; the front paw is where swing 1 left it.
export const swing2 = [
  { // coil: still low from the first blow, crouched and twisted down over the blade, nose down, looking at it
    head: [4, -18, 'Ed'], collar: [2, -20], torso: [1, -18, 'lo'],
    legs: [leg([3, -9], [7, -6], [7, -3], 'flat', true), leg([0, -9], [-3, -5], [-5, -3])],
    swing: { sh: [1, -16], pv: [4, -15], off: 115, reach: 6, stage: -1 }, gun: { sh: [1, -16], pv: [2, -13] },
    tails: [[[-3, -20], [-7, -21], [-11, -21], [-14, -20], [-17, -18]], [[-3, -19], [-7, -18], [-10, -17], [-13, -15], [-15, -13]]], stub: [-8, -11],
  },
  { // strike: he unwinds and rises off the back paw, chest coming up, the blade swept up through the aim in front of his face
    head: [4, -23, 'E'], collar: [2, -24], torso: [2, -22],
    legs: [leg([4, -12], [7, -8], [7, -3], 'flat', true), leg([1, -12], [-2, -8], [-5, -4], 'toe')],
    swing: { sh: [2, -20], pv: [10, -16], off: 300, reach: 8, stage: 0 }, gun: { sh: [2, -20], pv: [3, -17] },
    tails: [[[-3, -24], [-7, -23], [-11, -21], [-14, -19], [-16, -16]], [[-3, -23], [-7, -21], [-10, -18], [-12, -15], [-13, -12]]], stub: [-7, -15],
  },
  { // impact (held): the tallest cel: up on both toes, stretched, chest open, nose up, the blade straight up ahead of his face
    head: [2, -25, 'Eu'], collar: [1, -26], torso: [2, -24, 'st'],
    legs: [leg([4, -13], [6, -9], [6, -4], 'toe', true), leg([1, -13], [-2, -9], [-4, -4], 'toe')],
    swing: { sh: [1, -22], pv: [11, -25], off: 285, reach: 8, stage: 1 }, gun: { sh: [2, -22], pv: [3, -19] },
    tails: [[[-4, -26], [-8, -26], [-12, -25], [-16, -23], [-19, -21]], [[-4, -25], [-8, -24], [-11, -22], [-14, -19], [-16, -17]]], stub: [-7, -17],
  },
  { // follow through: he sinks back onto his heels, the blade carried over behind his head; the ribbons arrive late and fly up
    head: [3, -21, 'E'], collar: [1, -22], torso: [1, -20],
    legs: [leg([3, -10], [6, -7], [7, -3], 'flat', true), leg([0, -10], [-3, -6], [-5, -3])],
    swing: { sh: [0, -19], pv: [-3, -23], off: 265, reach: 6, stage: 2 }, gun: { sh: [1, -18], pv: [2, -15] },
    tails: [[[-4, -22], [-7, -25], [-9, -28], [-10, -31], [-10, -34]], [[-4, -21], [-8, -23], [-11, -25], [-14, -27], [-16, -28]]], stub: [-8, -13],
  },
  { // recover: the ready crouch, a pixel under his stand; the cleaver rests high over his back shoulder; the ribbons fall
    head: [2, -21, 'E'], collar: [0, -22], torso: [0, -20],
    legs: [leg([2, -10], [5, -7], [6, -3], 'flat', true), leg([-1, -10], [-4, -7], [-5, -3])],
    armC: { p: [[-2, -18], [-5, -16], [-6, -14]], far: true }, cleaver: 205, gun: { sh: [0, -18], pv: [1, -15] },
    tails: [[[-5, -22], [-8, -25], [-10, -28], [-13, -29], [-16, -29]], [[-5, -21], [-9, -22], [-12, -23], [-15, -22], [-17, -20]]], stub: [-9, -13],
  },
];

// ---- the third swing: the heavy one. Wound tall and far back on the back paw, the front paw lifted, the cleaver over his far shoulder;
// then thrown further along than swing 1 into the deepest crouch he has, the blade low on the near side. Blade: coil 210, strike 100,
// impact 115, follow through 130. The back paw stays at -6 throughout; the front paw lands at 12.
export const swing3 = [
  { // coil (the longest wind-up): tall, leaning back, weight on the back paw, front paw up, the blade high behind his head
    head: [-1, -23, 'Ed'], collar: [-4, -24], torso: [-3, -22, 'b1'],
    legs: [leg([0, -12], [4, -9], [4, -6], 'air', true), leg([-3, -12], [-4, -8], [-6, -3])],
    swing: { sh: [-3, -20], pv: [-4, -24], off: 210, reach: 5, stage: -1 }, gun: { sh: [-3, -20], pv: [-2, -17] },
    tails: [[[-9, -24], [-12, -24], [-15, -23], [-18, -21], [-20, -19]], [[-9, -23], [-12, -21], [-15, -20], [-17, -18], [-18, -15]]], stub: [-12, -15],
  },
  { // strike: thrown down and along, head down, the back leg straight, the front paw landing far out; the blade comes down past his chest
    head: [11, -18, 'Ed'], collar: [8, -21], torso: [6, -19, 'l2'],
    legs: [leg([7, -9], [12, -6], [12, -3], 'flat', true), leg([4, -9], [-1, -6], [-6, -3], 'toe')],
    swing: { sh: [8, -17], pv: [12, -19], off: 100, reach: 9, stage: 0 }, gun: { sh: [6, -17], pv: [7, -13] },
    tails: [[[1, -21], [-3, -21], [-7, -21], [-11, -20], [-15, -20]], [[1, -20], [-3, -19], [-7, -18], [-10, -18], [-14, -17]]], stub: [-3, -12],
  },
  { // impact (held): the deepest crouch of the three, the chest low over the front knee, the blade low in front of the near side
    head: [13, -15, 'Ed'], collar: [9, -18], torso: [7, -16, 'dc'],
    legs: [leg([8, -8], [13, -5], [12, -3], 'flat', true), leg([5, -8], [0, -5], [-6, -3], 'toe')],
    swing: { sh: [9, -15], pv: [14, -18], off: 115, reach: 9, stage: 1 }, gun: { sh: [8, -14], pv: [9, -11] },
    tails: [[[2, -18], [-2, -20], [-6, -21], [-10, -20], [-13, -18]], [[2, -17], [-2, -17], [-6, -17], [-9, -16], [-12, -14]]], stub: [-2, -10],
  },
  { // follow through (held): still low, the head comes up, the blade drags back under him; the ribbons whip up over his back
    head: [10, -17, 'E'], collar: [8, -19], torso: [6, -17, 'lo'],
    legs: [leg([7, -8], [11, -6], [12, -3], 'flat', true), leg([4, -8], [0, -5], [-6, -3])],
    swing: { sh: [7, -16], pv: [11, -20], off: 130, reach: 6, stage: 2 }, gun: { sh: [6, -15], pv: [7, -12] },
    tails: [[[2, -19], [0, -22], [-1, -25], [-1, -28], [0, -31]], [[2, -18], [-1, -20], [-4, -22], [-6, -25], [-7, -28]]], stub: [-3, -11],
  },
  { // recover: rising into the ready crouch, the front paw drawn back; the cleaver carried low ahead of his back hip
    head: [4, -21, 'E'], collar: [2, -22], torso: [1, -20, 'l1'],
    legs: [leg([3, -10], [7, -7], [8, -3], 'flat', true), leg([0, -10], [-3, -7], [-6, -3])],
    armC: { p: [[-1, -18], [-3, -15], [-2, -12]], far: true }, cleaver: 125, gun: { sh: [1, -18], pv: [2, -15] },
    tails: [[[-3, -22], [-6, -24], [-9, -26], [-12, -26], [-15, -25]], [[-3, -21], [-7, -21], [-10, -20], [-13, -18], [-14, -15]]], stub: [-8, -13],
  },
];

// ---- hurt: thrown back off the blow, chin up, the front paw off the ground, the cleaver arm flung up behind; the ribbons are left where he
// was and fly up over his head. Then the stagger: weight on the back paw, knees bent, head forward again, the ribbons falling back.
export const hurt = [
  {
    head: [-3, -23, 'Eu'], collar: [-5, -24], torso: [-4, -22, 'b1'],
    legs: [leg([-1, -12], [2, -9], [4, -6], 'air', true), leg([-4, -12], [-6, -8], [-6, -3], 'heel')],
    armC: { p: [[-6, -20], [-10, -22], [-13, -25]], far: true }, cleaver: 235, gun: { sh: [-4, -20], pv: [-3, -17] },
    tails: [[[-10, -24], [-11, -28], [-10, -32], [-8, -35], [-5, -37]], [[-10, -23], [-13, -26], [-14, -30], [-13, -33], [-11, -36]]], stub: [-13, -15],
  },
  {
    head: [2, -18, 'Ed'], collar: [0, -20], torso: [-2, -18, 'lo'],
    legs: [leg([1, -9], [4, -6], [4, -3], 'flat', true), leg([-2, -9], [-6, -6], [-6, -3])],
    armC: { p: [[-3, -16], [-6, -14], [-8, -13]], far: true }, cleaver: 165, gun: { sh: [-2, -16], pv: [-1, -13] },
    tails: [[[-6, -20], [-10, -22], [-14, -22], [-17, -20], [-19, -17]], [[-6, -19], [-10, -19], [-13, -17], [-15, -15], [-16, -12]]], stub: [-11, -11],
  },
];

// ---- shove: a shoulder barge. Dip back and down with the paw drawn in; then thrown along behind the leading shoulder, head tucked low,
// the back leg straight, the cleaver paw punched out ahead with the blade laid flat along the forearm (pommel first); then rising.
export const shove = [
  {
    head: [1, -19, 'Ed'], collar: [0, -21], torso: [-2, -19, 'l1'],
    legs: [leg([1, -9], [4, -6], [4, -3], 'flat', true), leg([-2, -9], [-5, -6], [-6, -3])],
    armC: { p: [[-3, -17], [-5, -14], [-1, -13]], far: true }, cleaver: 175, gun: { sh: [-2, -17], pv: [-1, -14] },
    tails: [[[-5, -21], [-9, -22], [-12, -21], [-15, -19], [-17, -16]], [[-5, -20], [-9, -19], [-12, -17], [-14, -14], [-15, -11]]], stub: [-11, -12],
  },
  {
    head: [10, -15, 'Ed'], collar: [7, -20], torso: [5, -18, 'bg'],
    legs: [leg([6, -8], [10, -6], [11, -3], 'flat', true), leg([3, -8], [-2, -6], [-6, -3], 'toe')],
    armC: { p: [[7, -16], [11, -10], [16, -7]], far: false }, cleaver: 195, gun: { sh: [5, -16], pv: [6, -12] },
    tails: [[[2, -20], [-2, -20], [-6, -21], [-10, -21], [-14, -21]], [[2, -19], [-2, -18], [-6, -18], [-10, -17], [-13, -17]]], stub: [-4, -11],
  },
  {
    head: [5, -21, 'E'], collar: [3, -22], torso: [1, -20, 'l1'],
    legs: [leg([3, -10], [6, -7], [7, -3], 'flat', true), leg([0, -10], [-3, -7], [-6, -3])],
    armC: { p: [[1, -18], [4, -16], [6, -15]], far: true }, cleaver: 165, gun: { sh: [2, -18], pv: [3, -15] },
    tails: [[[-3, -22], [-6, -24], [-9, -27], [-12, -28], [-15, -28]], [[-3, -21], [-7, -22], [-10, -22], [-13, -20], [-15, -18]]], stub: [-8, -13],
  },
];
