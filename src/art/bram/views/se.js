// Bram facing SE (three-quarter front: toward the camera and to screen right): whole poses typed by hand, one per cel. The beat of each
// clip is in ./beat.js. x right, y DOWN, (0, 0) = the ground between his feet. Forward is DOWN-RIGHT on the screen: a paw that steps
// forward lands lower and to the right and is drawn a row bigger; a leg lifted behind him goes up-left, short and dark.
// legs: the near leg is his right (screen left, hip x -4), the far leg his left (screen right, hip x 3, a tone darker, paw mirrored).
// armC: the cleaver arm, far, on screen right. gun: the gun arm, near, on screen left, pointing down-right across him. tails: up-left.
import { RUN, runRibbon } from './beat.js';

const leg = (hip, kn, x, y, f = 'front', mirror = false, far = false) => ({ hip, kn, x, y, f, mirror, far });

// ---- run: eight cels, two strides, the shared beat: 0 contact, 1 down, 2 passing, 3 up, then the other leg.
// One leg through a stride, from its own standing place: [hip y, knee [dx, y], sole dx, sole dy, paw]. Forward = +x and +y together.
const STRIDE = [
  [-11, [1, -6], 3, 2, 'fwd'], // contact: the paw lands ahead, low and right
  [-8, [3, -5], 2, 1, 'fwd'], // down: the knee pushes out ahead, the weight is on it
  [-10, [0, -6], 0, 0, 'front'], // passing: under the body
  [-12, [-1, -7], -2, -1, 'tip'], // up: pushing off the toes, behind him
  [-11, [-1, -5], -5, -6, 'hang'], // lifted behind: up-left, a short leg, the knee pointing down
  [-8, [1, -4], -1, -3, 'hang'], // swinging through while the other takes the weight
  [-10, [2, -7], 0, -3, 'front'], // the knee comes forward
  [-12, [2, -8], 2, -1, 'front'], // reaching
];
const BASE = [{ hip: -4, x: -4, y: 0 }, { hip: 3, x: 5, y: -1 }]; // near, far: where each hip and sole stand
// the far leg kicks its paw up in its own column, not across behind the near thigh, so both legs read while it is lifted
const FAR_LIFT = { 4: [-11, [2, -4], 0, -6, 'hang'], 5: [-8, [2, -3], 1, -3, 'hang'] };
// a lean of 1 px into the run, and a sway over whichever paw carries him; the head leads the sway by a cel
const SWAY = [0, -1, 0, 1, 2, 3, 2, 1], HEADX = [1, 0, 0, 2, 3, 4, 4, 2];
// the cleaver arm (far, screen right): it swings forward (down-right, blade out) while the far leg is behind, back as that leg comes through
const PUMP = [[[10, -16], [13, -13], 15], [[10, -15], [13, -12], 25], [[10, -17], [12, -14], 45], [[9, -18], [10, -16], 70],
  [[9, -17], [9, -15], 95], [[9, -16], [10, -14], 88], [[10, -17], [11, -15], 70], [[10, -17], [12, -14], 40]];
// the ribbons stream up and to screen left, behind his neck
const T1 = [[-5, -24], [-8, -26], [-11, -28], [-13, -30], [-15, -31]], T2 = [[-5, -23], [-8, -24], [-11, -25], [-14, -25], [-17, -25]];
export const run = RUN.bob.map((b, i) => {
  const s = SWAY[i], [e, h, deg] = PUMP[i];
  const L = (n) => {
    const ph = (i + n * 4) % 8, [hy, kn, dx, dy, f] = (n === 1 && FAR_LIFT[ph]) || STRIDE[ph], B = BASE[n];
    return leg([B.hip + s, hy], [B.x + kn[0] + s, kn[1]], B.x + dx, B.y + dy, f, n === 1, n === 1 || f === 'hang');
  };
  const near = L(0), far = L(1);
  return {
    head: [HEADX[i], -22 + b], collar: [s, -23 + b], torso: [s, -21 + b],
    legs: near.f === 'hang' ? [near, far] : [far, near], // the lifted leg goes behind the planted one
    armC: { p: [[7 + s, -20 + b], [e[0] + s, e[1] + b], [h[0] + s, h[1] + b]], far: true }, cleaver: deg,
    gun: { sh: [-7 + s, -19 + b], pv: [-6 + s, -17 + RUN.gun[i]] },
    tails: [runRibbon(T1, i, 0, 1, s), runRibbon(T2, i, 6, 1, s)],
  };
});

// ---- the first swing: the chop comes from straight up beside his head (the coil is on the back layer) down across his front to low on
// screen left. He lunges down-right: his left paw (screen right, the far one) steps out 4 px right and 3 lower and becomes the nearer paw;
// his right paw (screen left) never leaves its place and comes up on its toes.
export const swing1 = [
  { // coil: weight back (up-left) and down, the cleaver hauled straight up beside his head, the ribbons hanging slack
    head: [-2, -20], collar: [-3, -21], torso: [-3, -19],
    legs: [leg([0, -9], [3, -5], 5, -1, 'front', true, true), leg([-7, -9], [-8, -5], -5, 0)],
    swing: { sh: [4, -17], pv: [9, -16], off: -125, reach: 8, stage: -1 }, gun: { sh: [-10, -17], pv: [-9, -15] },
    tails: [[[-7, -22], [-9, -20], [-10, -17], [-10, -14], [-9, -11]], [[-7, -21], [-10, -20], [-12, -17], [-13, -14], [-13, -11]]],
  },
  { // strike: thrown down-right, head down, the back leg straight; the ribbons are left standing in a line up-left
    head: [6, -17], collar: [5, -19], torso: [4, -17],
    legs: [leg([0, -9], [-2, -5], -4, 0, 'tip'), leg([7, -9], [9, -5], 9, 2, 'fwd', true)],
    swing: { sh: [11, -15], pv: [6, -15], off: 60, reach: 8, stage: 0 }, gun: { sh: [-3, -15], pv: [-2, -13] },
    tails: [[[-1, -19], [-5, -22], [-9, -24], [-13, -25], [-16, -25]], [[-1, -18], [-5, -19], [-9, -20], [-12, -20], [-15, -19]]],
  },
  { // impact: the lowest cel, and the one that is held. The blade is down in front of his paws, low on screen left
    head: [6, -15], collar: [5, -18], torso: [4, -16],
    legs: [leg([0, -8], [-3, -4], -4, 0, 'tip'), leg([7, -8], [10, -4], 9, 2, 'fwd', true)],
    swing: { sh: [11, -14], pv: [6, -13], off: 75, reach: 8, stage: 1 }, gun: { sh: [-3, -14], pv: [-2, -12] },
    tails: [[[-1, -18], [-5, -21], [-8, -24], [-11, -27], [-12, -30]], [[-1, -17], [-5, -19], [-9, -21], [-12, -22], [-14, -24]]],
  },
  { // follow through: rising, the blade carries on round to his left, the ribbons whip up
    head: [4, -19], collar: [3, -20], torso: [3, -18],
    legs: [leg([-1, -9], [-3, -5], -4, 0, 'front'), leg([6, -9], [8, -5], 9, 2, 'fwd', true)],
    swing: { sh: [10, -16], pv: [6, -15], off: 100, reach: 6, stage: 2 }, gun: { sh: [-4, -16], pv: [-3, -14] },
    tails: [[[-2, -20], [-4, -24], [-6, -28], [-7, -32], [-7, -35]], [[-2, -19], [-5, -23], [-8, -26], [-10, -29], [-11, -32]]],
  },
  { // recover: still leaning, knees bent, the stepping paw half way back; the cleaver back in its carrying paw
    head: [3, -19], collar: [2, -20], torso: [2, -18],
    legs: [leg([5, -8], [8, -5], 7, 1, 'front', true, true), leg([-2, -8], [-5, -4], -4, 0)],
    armC: { p: [[9, -17], [12, -15], [14, -13]], far: true }, cleaver: 30, gun: { sh: [-5, -16], pv: [-4, -14] },
    tails: [[[-4, -21], [-8, -24], [-11, -25], [-14, -24], [-16, -21]], [[-4, -20], [-8, -21], [-11, -20], [-13, -17], [-13, -14]]],
  },
  { // settle: a ready crouch a pixel under his stand, paws apart
    head: [1, -21], collar: [0, -22], torso: [0, -20],
    legs: [leg([3, -10], [5, -6], 6, -1, 'front', true, true), leg([-4, -10], [-5, -6], -4, 0)],
    armC: { p: [[7, -19], [9, -16], [10, -13]], far: true }, cleaver: 70, gun: { sh: [-7, -18], pv: [-6, -16] },
    tails: [[[-5, -22], [-9, -24], [-12, -24], [-14, -22], [-15, -19]], [[-5, -21], [-9, -21], [-11, -19], [-12, -16], [-12, -13]]],
  },
];

// ---- tilted heads and leaning torsos for this view. Typed, never rotated. Su = chin up (a blow taken, the tall impact), Sd = nose
// down (a coil over the blade, a lunge, the barge). TORSOS: f1 leans into the facing (the top 2 px right of the belt), b1 leans back
// (2 px left), lo = crouched (a row shorter, the rump wider). The collar sits over the top row of whichever torso is used.
export const HEADS = {
  Su: { ax: 7, ay: 9, m: [
    '...wM....wM....',
    '.wMMMWWWWMMM...',
    '.MMMMMWWWWMMMw.',
    'WWwMMMeMWWWMeMw',
    'WwwwMMMMWWWMMMn',
    'WwwwwwMMWWMMnnn',
    '.wwwwwwwwwwwwnm',
    '.wwwwwwwwwwwwm.',
    '..mwwwwwwwwwm..',
    '...mmwwwwwmm...',
    '.....mmmmm.....',
  ] },
  Sd: { ax: 7, ay: 11, m: [
    '.wMM....wMM....',
    '.WMMMWWWWMMM...',
    'WWMMMMWWWWMMM..',
    'WWwMMMMWWWWMMw.',
    'WwwwMMMMWWWWMMm',
    'WwwwwMMMWWWWMMm',
    'WwwwwwMMeWWMeMm',
    '.wwwwwwMMMWMMwm',
    '.wwwwwwwwMMnnm.',
    '..mwwwwwwwnnnm.',
    '...mmwwwwwnnm..',
    '.....mmmmmm....',
  ] },
};
export const TORSOS = {
  f1: { ax: 8, m: [
    '......llllllll..',
    '....LLlllkkkkllj',
    '..LLllllkkkklljj',
    '.LLlllllkkklljj.',
    '.Llllllllkklljjj',
    'Llllllllllkllljj',
    'Llllllllllllljj.',
    'jjjjgjjjjjggjjj.',
    'Fffffffffffffkk.',
    '.Ffffffffffffk..',
    '..fffffkkkkfk...',
  ] },
  b1: { ax: 8, m: [
    '..llllllll......',
    'LLlllkkkkllj....',
    'LLllllkkkklljj..',
    'Llllllllkkklljj.',
    'LLlllllllkklljj.',
    '.Lllllllllkllljj',
    '.Llllllllllllljj',
    '.jjjgjjjjjggjjjj',
    '.Ffffffffffffkkk',
    '..Fffffffffffkk.',
    '...ffffkkkkffk..',
  ] },
  lo: { ax: 8, m: [
    '....llllllll....',
    '..LLlllkkkkllj..',
    '.LLllllkkkklljj.',
    'LLlllllllkklljjj',
    'Llllllllllkllljj',
    'Llllllllllllljjj',
    'jjjjgjjjjjggjjjj',
    'Ffffffffffffffkk',
    'Fffffffffffffkkk',
    '.ffffffkkkkfffk.',
  ] },
};

// ---- the second swing, the backhand up: from low on his near side (screen left) up through the aim to high on screen right. He comes
// up out of the first blow's crouch onto his toes; the far paw steps out to screen right, the near paw stays and pushes off its toes.
export const swing2 = [
  { // coil: still low, twisted down over the blade, which hangs low and back across his belly on screen left; the ribbons slack
    head: [-1, -19, 'Sd'], collar: [-1, -20], torso: [-1, -18, 'lo'],
    legs: [leg([2, -9], [5, -5], 6, 0, 'front', true, true), leg([-5, -9], [-8, -5], -6, 0)],
    swing: { sh: [4, -16], pv: [-1, -11], off: 115, reach: 6, stage: -1, layer: 'front' }, gun: { sh: [-8, -16], pv: [-7, -14] },
    tails: [[[-6, -20], [-9, -19], [-11, -16], [-11, -13], [-10, -10]], [[-6, -19], [-9, -17], [-10, -14], [-9, -11], [-8, -8]]],
  },
  { // strike: unwinding and rising, the far paw out to screen right, the near paw on its toes; the ribbons left low behind
    head: [4, -24], collar: [3, -24], torso: [3, -22],
    legs: [leg([6, -12], [8, -7], 9, 0, 'front', true, true), leg([-1, -12], [-3, -6], -4, 0, 'tip')],
    swing: { sh: [6, -20], pv: [7, -20], off: -60, reach: 8, stage: 0 }, gun: { sh: [-4, -20], pv: [-3, -18] },
    tails: [[[-2, -23], [-6, -22], [-10, -20], [-13, -17], [-15, -14]], [[-2, -22], [-6, -20], [-9, -17], [-11, -14], [-12, -11]]],
  },
  { // impact (held): the tallest pose he has, up on both sets of toes, chest open, chin up, the blade high over screen right
    head: [5, -26, 'Su'], collar: [4, -26], torso: [4, -24],
    legs: [leg([7, -14], [9, -8], 9, 0, 'tip', true, true), leg([0, -14], [-2, -8], -3, 0, 'tip')],
    swing: { sh: [8, -22], pv: [8, -22], off: -75, reach: 8, stage: 1 }, gun: { sh: [-3, -22], pv: [-2, -20] },
    tails: [[[-1, -25], [-5, -25], [-9, -24], [-12, -22], [-15, -20]], [[-1, -24], [-5, -23], [-8, -21], [-10, -18], [-11, -15]]],
  },
  { // follow through: sinking back onto his paws, the blade carries over; the ribbons arrive late and overshoot straight up
    head: [4, -22], collar: [3, -23], torso: [3, -21],
    legs: [leg([6, -11], [9, -6], 9, 0, 'front', true, true), leg([0, -11], [-3, -6], -4, 0)],
    swing: { sh: [8, -19], pv: [9, -19], off: -95, reach: 6, stage: 2 }, gun: { sh: [-4, -19], pv: [-3, -17] },
    tails: [[[-2, -23], [-5, -27], [-8, -30], [-10, -33], [-11, -36]], [[-2, -22], [-6, -24], [-10, -26], [-13, -28], [-15, -31]]],
  },
  { // recover: the ready crouch a pixel under his stand, paws wide, the cleaver carried high and forward; the ribbons falling
    head: [1, -21], collar: [0, -22], torso: [0, -20],
    legs: [leg([4, -10], [7, -6], 7, 0, 'front', true, true), leg([-4, -10], [-6, -6], -4, 0)],
    armC: { p: [[7, -19], [10, -17], [12, -15]], far: true }, cleaver: 20, gun: { sh: [-7, -18], pv: [-6, -16] },
    tails: [[[-5, -22], [-9, -25], [-12, -27], [-15, -27], [-17, -25]], [[-5, -21], [-9, -22], [-12, -22], [-14, -20], [-15, -17]]],
  },
];

// ---- the third swing, the heavy one: hauled straight up over his far shoulder while he rears back tall on his near paw, then thrown
// down-right further than the first, the far paw landing well ahead, to finish low on the near side in the deepest crouch he has.
export const swing3 = [
  { // coil (the longest wind-up): tall and back on his near paw, the far paw lifted, the cleaver straight up beside his head
    head: [-4, -25, 'Sd'], collar: [-4, -25], torso: [-2, -23, 'b1'],
    legs: [leg([1, -13], [5, -9], 5, -5, 'hang', true, true), leg([-5, -13], [-6, -7], -6, 0)],
    swing: { sh: [3, -22], pv: [8, -28], off: -150, reach: 5, stage: -1 }, gun: { sh: [-9, -21], pv: [-8, -19] },
    tails: [[[-9, -25], [-11, -23], [-13, -20], [-13, -17], [-12, -14]], [[-9, -24], [-12, -23], [-15, -21], [-16, -18], [-16, -15]]],
  },
  { // strike: thrown down-right, head down, the near leg straight behind, the far paw landing far ahead and low
    head: [8, -18], collar: [7, -19], torso: [5, -17, 'f1'],
    legs: [leg([1, -9], [-2, -5], -6, 0, 'tip'), leg([8, -9], [12, -6], 12, 0, 'tip', true)],
    swing: { sh: [10, -14], pv: [12, -12], off: 100, reach: 9, stage: 0 }, gun: { sh: [-2, -14], pv: [-1, -12] },
    tails: [[[1, -19], [-3, -20], [-7, -21], [-11, -21], [-15, -20]], [[1, -18], [-3, -18], [-7, -17], [-11, -16], [-14, -14]]],
  },
  { // impact (held): the lowest cel of all three swings, a deep crouch over the far paw, the blade low on the near side
    head: [8, -13, 'Sd'], collar: [6, -16], torso: [6, -14, 'lo'],
    legs: [leg([2, -5], [-3, -2], -6, 0, 'tip'), leg([9, -5], [14, -2], 12, 3, 'fwd', true)],
    swing: { sh: [10, -11], pv: [11, -9], off: 115, reach: 9, stage: 1, layer: 'front' }, gun: { sh: [-1, -12], pv: [0, -10] },
    tails: [[[0, -16], [-4, -19], [-8, -22], [-11, -25], [-13, -28]], [[0, -15], [-4, -17], [-8, -19], [-12, -20], [-15, -21]]],
  },
  { // follow through (held): still low, all his weight on the far paw, the near paw dragged up off the ground behind; the ribbons whip up
    head: [6, -16], collar: [5, -18], torso: [5, -16, 'lo'],
    legs: [leg([1, -8], [-2, -6], -4, -4, 'hang', false, true), leg([8, -7], [12, -4], 11, 3, 'fwd', true)], // the near paw dragged off the ground
    swing: { sh: [9, -13], pv: [9, -11], off: 130, reach: 6, stage: 2, layer: 'front' }, gun: { sh: [-2, -14], pv: [-1, -12] },
    tails: [[[0, -18], [-2, -22], [-3, -26], [-3, -30], [-2, -33]], [[0, -17], [-3, -20], [-6, -23], [-8, -26], [-9, -29]]],
  },
  { // recover: rising to the ready crouch, the far paw drawn half way back, the cleaver hanging heavy; the ribbons settle
    head: [3, -21], collar: [2, -22], torso: [2, -20],
    legs: [leg([5, -10], [8, -6], 8, 1, 'front', true, true), leg([-3, -10], [-5, -6], -4, 0)],
    armC: { p: [[9, -19], [12, -16], [13, -13]], far: true }, cleaver: 95, gun: { sh: [-5, -19], pv: [-4, -17] },
    tails: [[[-3, -22], [-7, -24], [-10, -24], [-12, -22], [-13, -19]], [[-3, -21], [-7, -21], [-9, -19], [-10, -16], [-10, -13]]],
  },
];

// ---- hurt: thrown up-left off the blow, then a stagger down onto bent knees. The white flash is the renderer's.
export const hurt = [
  { // the blow: 3 px back and a pixel up, leaning back, chin up, off his far paw, the cleaver arm flung up and out; the ribbons are left
    // where he was and stand up over his head
    head: [-4, -23, 'Su'], collar: [-5, -24], torso: [-3, -22, 'b1'],
    legs: [leg([0, -12], [4, -8], 6, -4, 'hang', true, true), leg([-6, -12], [-7, -7], -6, 0)],
    armC: { p: [[3, -20], [8, -23], [12, -26]], far: true }, cleaver: 320, gun: { sh: [-10, -20], pv: [-9, -18] },
    tails: [[[-8, -24], [-10, -21], [-11, -17], [-11, -13], [-10, -10]], [[-8, -23], [-11, -22], [-14, -19], [-15, -16], [-15, -13]]],
  },
  { // the stagger: weight on the near paw, knees bent wide, a pixel back and two down, the head dropping forward again; the ribbons
    // swing back up-left and overshoot
    head: [0, -19, 'Sd'], collar: [-1, -20], torso: [-1, -19, 'lo'],
    legs: [leg([2, -9], [5, -5], 5, 0, 'front', true, true), leg([-5, -9], [-8, -5], -6, 0)],
    armC: { p: [[6, -17], [10, -14], [12, -11]], far: true }, cleaver: 60, gun: { sh: [-8, -17], pv: [-7, -15] },
    tails: [[[-6, -20], [-10, -22], [-13, -25], [-15, -28], [-16, -31]], [[-6, -19], [-10, -19], [-13, -20], [-16, -21], [-18, -21]]],
  },
];

// ---- shove: a barge with the far shoulder (screen right), which leads down-right. The cleaver paw punches out ahead, pommel first.
export const shove = [
  { // dip: a pixel back and down, the far shoulder dropped, the cleaver paw drawn in to his belly, blade laid back along the forearm
    head: [-1, -20, 'Sd'], collar: [-1, -21], torso: [-1, -19, 'lo'],
    legs: [leg([2, -10], [5, -6], 5, -1, 'front', true, true), leg([-5, -10], [-7, -6], -5, 0)],
    armC: { p: [[6, -17], [8, -14], [5, -12]], far: true }, cleaver: 210, gun: { sh: [-8, -17], pv: [-7, -15] },
    tails: [[[-6, -21], [-9, -21], [-11, -19], [-12, -16], [-12, -13]], [[-6, -20], [-9, -19], [-10, -16], [-10, -13], [-9, -10]]],
  },
  { // barge: thrown 4 px down-right behind the far shoulder, head tucked behind it, the near leg straight behind, the far paw planted
    // ahead; the cleaver paw punched out in front of him, the blade flat back along the arm; the ribbons left standing in a line
    head: [3, -16, 'Sd'], collar: [6, -19], torso: [4, -17, 'f1'],
    legs: [leg([1, -9], [-2, -5], -5, 0, 'tip'), leg([7, -9], [10, -5], 10, 2, 'fwd', true)],
    armC: { p: [[9, -16], [13, -13], [16, -10]] }, cleaver: 200, gun: { sh: [-3, -15], pv: [-2, -13] },
    tails: [[[0, -19], [-4, -21], [-8, -23], [-12, -24], [-16, -24]], [[0, -18], [-4, -18], [-8, -18], [-12, -17], [-15, -16]]],
  },
  { // recover: 2 px along and rising, the far paw coming back, the cleaver paw swinging back to its carry; the ribbons whip up
    head: [3, -21], collar: [2, -22], torso: [2, -20],
    legs: [leg([5, -10], [8, -6], 8, 1, 'front', true, true), leg([-2, -10], [-4, -6], -4, 0)],
    armC: { p: [[8, -18], [12, -16], [13, -13]], far: true }, cleaver: 60, gun: { sh: [-5, -18], pv: [-4, -16] },
    tails: [[[-3, -22], [-6, -26], [-9, -29], [-10, -32], [-10, -35]], [[-3, -21], [-7, -24], [-10, -26], [-13, -28], [-15, -29]]],
  },
];
