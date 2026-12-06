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
