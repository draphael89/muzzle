// Bram facing NE (three-quarter back: away from the camera and to screen right): whole poses typed by hand, one per cel. The beat of each clip is in ./beat.js.
// x right, y DOWN, (0, 0) = the ground between his feet. Away from the camera is UP the screen: a paw that steps forward lands higher and to
// the right and is drawn small; the paw pushing off behind him is lower, nearer the camera, and shows its sole (tip).
// legs: his left leg first (screen left, the far one, a tone darker), then his right (screen right, mirror). hip, kn = knee, (x, y) = where
// the sole lands, f = the paw (front, fwd, tip, hang). armC: the cleaver arm, far, on screen left. gun: on screen right, on the aim.
import { RUN, runRibbon } from './beat.js';

const leg = (hip, kn, x, y, f = 'front', far = false, mirror = false) => ({ hip, kn, x, y, f, far, mirror });

// ---- run: eight cels, two strides: 0 contact, 1 down, 2 passing, 3 up, then the other leg.
// One leg through a stride, from its own standing place: [knee dx from the hip, knee y, sole dx, sole y, paw]. 0..3 it carries him (the sole
// travels down-left, toward the camera, as he goes up-right over it), 4..7 it is lifted and swung through, up the screen to land ahead.
const STRIDE = [
  [2, -7, 2, -2, 'front'], // contact: the paw lands ahead, up the screen and right
  [3, -6, 1, -1, 'front'], // down: the knee goes out, the weight is on it
  [1, -6, 0, 0, 'front'], // passing: under him
  [-1, -6, -2, 1, 'tip'], // up: pushing off, low on the screen, the sole shows
  [-2, -7, -2, -3, 'hang'], // lifted behind: a short leg, the paw hanging under the knee
  [0, -8, -1, -5, 'hang'], // swinging through, high
  [2, -8, 1, -4, 'front'], // the knee comes forward
  [3, -7, 2, -3, 'front'], // reaching
];
const OUT = [1, 1, 0, 0, 2, 2, 1, 0]; // how far a leg swings out to its own side, so the two never close into one dark block
const SWAY = [-1, -2, -1, 0, 1, 2, 1, 0], HEADX = [-1, -2, -2, 0, 1, 2, 2, 0]; // he leans over the paw that carries him, head first
// the far cleaver arm, from the chest: [elbow, paw, blade angle]. Back (low, out to screen left) while the near leg reaches; up at the
// shoulder, the blade laid out left, while the far leg reaches
const PUMP = [
  [[-11, -19], [-11, -18], 168], [[-11, -19], [-12, -17], 160], [[-11, -18], [-12, -15], 142], [[-10, -17], [-11, -14], 126],
  [[-10, -17], [-11, -14], 118], [[-10, -17], [-11, -13], 116], [[-11, -18], [-12, -15], 135], [[-11, -19], [-12, -17], 155],
];
// the ribbons lift off his back and trail down-left behind him; a wave runs out along them and the tips feel the bob late
const T1 = [[-3, -21], [-6, -22], [-9, -23], [-12, -22], [-15, -21]], T2 = [[-2, -19], [-4, -16], [-6, -13], [-9, -11], [-11, -8]];
export const run = RUN.bob.map((b, i) => {
  const s = SWAY[i], [e, h, deg] = PUMP[i];
  const L = (ph, right) => {
    const [kx, ky, x, y, f] = STRIDE[ph], hx = right ? 3 : -4, o = (right ? 1 : -1) * OUT[ph], sx = (right ? 4 : -5) + o;
    return leg([hx + s, -11 + b], [hx + kx + s + o, ky + b], sx + x, y, f, !right, right);
  };
  return {
    head: [1 + HEADX[i], -22 + b], collar: [s, -23 + b], torso: [s, -21 + b],
    legs: [L(i, false), L((i + 4) % 8, true)],
    armC: { p: [[-8 + s, -20 + b], [e[0] + s, e[1] + b], [h[0] + s, h[1] + b]], far: true }, cleaver: deg,
    gun: { sh: [7 + s, -19 + b], pv: [6 + s, -18 + RUN.gun[i]] },
    tails: [runRibbon(T1, i, 0, 1, s), runRibbon(T2, i, 6, 0, s)], stub: [-4 + s, -12 + b],
  };
});

// ---- the first swing: the cleaver is hauled out to screen left behind him, then chopped round over the top and down to screen right.
// He steps into it up the screen: his right paw (screen right) lands 4 px ahead and 3 higher, the left stays planted and comes up on its toes.
export const swing1 = [
  { // coil: back and down toward the camera, the cleaver hauled out behind him to screen left. The ribbons hang slack
    head: [-1, -19], collar: [-2, -20], torso: [-2, -18],
    legs: [leg([-6, -8], [-8, -5], -5, -1, 'front', true), leg([1, -8], [3, -5], 4, 0, 'front', false, true)],
    swing: { sh: [-9, -17], pv: [-6, -15], off: -125, reach: 8, stage: -1 }, gun: { sh: [5, -16], pv: [4, -15] },
    tails: [[[-4, -17], [-7, -16], [-10, -14], [-12, -11], [-13, -8]], [[-3, -16], [-3, -13], [-4, -10], [-4, -7], [-5, -5]]], stub: [-6, -9],
  },
  { // strike: thrown up the screen along the aim, head down, the back leg straight on its toes; the ribbons are left behind in a line
    head: [6, -20], collar: [4, -23], torso: [4, -21],
    legs: [leg([0, -10], [-3, -6], -5, -1, 'tip', true), leg([7, -10], [9, -7], 8, -3, 'front', false, true)],
    swing: { sh: [-3, -19], pv: [3, -15], off: 60, reach: 8, stage: 0 }, gun: { sh: [11, -19], pv: [10, -18] },
    tails: [[[2, -20], [-1, -20], [-4, -19], [-7, -18], [-10, -18]], [[3, -19], [1, -16], [-1, -13], [-2, -10], [-4, -7]]], stub: [0, -12],
  },
  { // impact: the lowest cel, and the one that is held
    head: [7, -18], collar: [5, -21], torso: [5, -19],
    legs: [leg([1, -8], [-3, -5], -5, -1, 'tip', true), leg([8, -8], [10, -5], 8, -3, 'front', false, true)],
    swing: { sh: [-2, -17], pv: [4, -13], off: 75, reach: 8, stage: 1 }, gun: { sh: [12, -17], pv: [11, -16] },
    tails: [[[3, -18], [0, -18], [-3, -18], [-6, -17], [-9, -17]], [[4, -17], [2, -14], [1, -11], [-1, -8], [-3, -6]]], stub: [1, -10],
  },
  { // follow through: rising, the blade carries on down to screen right, the ribbons whip up over his shoulder
    head: [5, -21], collar: [4, -22], torso: [4, -20],
    legs: [leg([0, -9], [-3, -5], -5, -1, 'front', true), leg([7, -9], [9, -6], 8, -3, 'front', false, true)],
    swing: { sh: [-3, -18], pv: [4, -18], off: 100, reach: 6, stage: 2 }, gun: { sh: [11, -18], pv: [10, -17] },
    tails: [[[2, -18], [-1, -20], [-4, -22], [-7, -23], [-10, -23]], [[3, -18], [0, -19], [-3, -20], [-6, -20], [-9, -19]]], stub: [0, -11],
  },
  { // recover: still leaning up the screen, knees bent deep, the stepping paw half way back; the cleaver swung back into its carrying
    // paw, out behind him and pointing down-left, while the ribbons are still arriving
    head: [4, -20], collar: [2, -21], torso: [2, -19],
    legs: [leg([-2, -8], [-5, -5], -5, -1, 'front', true), leg([5, -8], [8, -5], 6, -2, 'front', false, true)],
    armC: { p: [[-6, -18], [-10, -17], [-12, -15]], far: true }, cleaver: 148, gun: { sh: [9, -17], pv: [8, -16] },
    tails: [[[0, -17], [-3, -19], [-6, -20], [-9, -20], [-12, -19]], [[1, -17], [-2, -16], [-5, -15], [-8, -14], [-10, -12]]], stub: [-2, -10],
  },
  { // settle: a ready crouch a pixel under his stand; the ribbons still falling
    head: [1, -21], collar: [0, -22], torso: [0, -20],
    legs: [leg([-4, -10], [-6, -6], -5, -1, 'front', true), leg([3, -10], [5, -6], 4, 0, 'front', false, true)],
    armC: { p: [[-8, -19], [-10, -16], [-10, -13]], far: true }, cleaver: 120, gun: { sh: [7, -18], pv: [6, -17] },
    tails: [[[-2, -18], [-5, -18], [-8, -17], [-10, -15], [-12, -12]], [[-1, -18], [-1, -15], [-2, -12], [-3, -9], [-4, -7]]], stub: [-4, -11],
  },
];
