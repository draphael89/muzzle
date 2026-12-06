// Bram facing S (toward the camera): whole poses typed by hand, one per cel. The beat of each clip is in ../clips.js.
// x right, y DOWN, (0, 0) = the ground between his feet. Toward the camera is DOWN the screen: a paw that steps forward lands lower and
// is drawn a row bigger; a leg lifted behind him is short, its paw hanging dark under the knee.
// legs: his right leg first (screen left). hip, kn = knee, (x, y) = where the sole lands, f = the paw (front, fwd, tip, hang).
// armC: the cleaver arm, on screen right. gun: the gun arm, on screen left (it stays on the aim). tails: two ribbons, five points each.
import { RUN, runRibbon } from './beat.js';

const leg = (hip, kn, x, y, f = 'front', mirror = false) => ({ hip, kn, x, y, f, mirror });

// ---- run: eight cels, two strides, the same beat as every view: 0 contact, 1 down, 2 passing, 3 up, then the other leg.
// From the front a run is a bob, a sway over the planted paw, two legs trading places down the screen, and an arm that pumps.
// One leg through a stride, for the leg on screen left (the other mirrors it): [hip y, knee, sole x, sole y, paw].
const STRIDE = [
  [-11, [-4, -6], -4, 2, 'fwd'], // contact: the paw lands ahead of him, low on the screen
  [-8, [-7, -5], -5, 1, 'fwd'], // down: the knee goes out, the weight is on it
  [-10, [-5, -6], -4, 0, 'front'], // passing: under the body
  [-12, [-4, -7], -3, -1, 'tip'], // up: pushing off the toes
  [-11, [-3, -7], -3, -6, 'hang'], // lifted behind: a short leg
  [-8, [-3, -5], -2, -5, 'hang'], // swinging through while the other takes the weight
  [-10, [-5, -6], -4, -2, 'front'], // the knee comes forward
  [-12, [-4, -7], -4, 0, 'front'], // reaching
];
const SWAY = [-1, -2, -1, 0, 1, 2, 1, 0], HEADX = [-1, -2, -2, 0, 1, 2, 2, 0]; // he leans over the paw that carries him, head first
// the cleaver paw, from the chest: it swings back (up the screen, out) as the leg under it comes forward, and forward as that leg goes back
const PUMP = [[[9, -15], [8, -10], 46], [[9, -15], [8, -9], 48], [[9, -16], [9, -12], 58], [[10, -17], [11, -15], 70], [[11, -18], [12, -17], 80], [[11, -18], [12, -17], 78], [[10, -16], [10, -13], 64], [[9, -15], [9, -11], 52]];
// the ribbons stream up the screen behind his neck; a wave runs out along them and the tips feel the bob late
const T1 = [[5, -24], [7, -26], [9, -28], [10, -30], [11, -32]], T2 = [[5, -23], [8, -24], [11, -25], [13, -26], [15, -26]];
export const run = RUN.bob.map((b, i) => {
  const s = SWAY[i], [e, h, deg] = PUMP[i];
  const L = (ph, right) => { const [hy, kn, x, y, f] = STRIDE[ph], m = right ? -1 : 1; return { ...leg([right ? 3 : -4, hy], [kn[0] * m - (right ? 1 : 0), kn[1]], x * m, y, f, right), far: f === 'hang' }; };
  return {
    head: [HEADX[i], -22 + b], collar: [s, -23 + b], torso: [s, -21 + b],
    legs: [L(i, false), L((i + 4) % 8, true)],
    armC: { p: [[7 + s, -19 + b], [e[0] + s, e[1] + b], [h[0] + s, h[1] + b]] }, cleaver: deg,
    gun: { sh: [-8 + s, -19 + b], pv: [-9 + s, -17 + RUN.gun[i]] },
    tails: [runRibbon(T1, i, 0, 0, s), runRibbon(T2, i, 6, 1, s)],
  };
});

// ---- the first swing: the chop comes from above his cleaver shoulder (screen right) down across his front to low on screen left.
// Toward the camera is down the screen, so the lunge is a drop and a step: his right paw (screen left) lands 3 px lower and a row bigger,
// the other stays where it was and comes up on its toes.
export const swing1 = [
  { // coil: back and down, turned toward the cleaver, which is hauled up beside his head. The ribbons hang slack
    head: [2, -21], collar: [1, -22], torso: [1, -20],
    legs: [leg([-4, -10], [-5, -6], -5, 0), leg([3, -10], [5, -6], 5, 0, 'front', true)],
    swing: { sh: [7, -18], pv: [5, -15], off: -125, reach: 8, stage: -1 }, gun: { sh: [-8, -18], pv: [-9, -16] },
    tails: [[[5, -22], [7, -20], [8, -17], [8, -14], [7, -11]], [[5, -21], [8, -20], [10, -17], [11, -14], [11, -11]]],
  },
  { // strike: thrown toward the camera, turning with the blow, head down; the ribbons are left standing in the air
    head: [-2, -17], collar: [-1, -19], torso: [-1, -17],
    legs: [leg([-4, -9], [-6, -5], -5, 3, 'fwd'), leg([3, -9], [4, -5], 4, 0, 'tip', true)],
    swing: { sh: [6, -15], pv: [2, -12], off: 60, reach: 8, stage: 0 }, gun: { sh: [-9, -15], pv: [-10, -13] },
    tails: [[[4, -19], [6, -23], [7, -27], [8, -30], [8, -33]], [[4, -18], [7, -21], [10, -24], [12, -27], [13, -29]]],
  },
  { // impact: the lowest cel, and the one that is held
    head: [-2, -15], collar: [-1, -18], torso: [-1, -16],
    legs: [leg([-4, -8], [-7, -4], -5, 3, 'fwd'), leg([3, -8], [4, -4], 4, 0, 'tip', true)],
    swing: { sh: [6, -14], pv: [2, -11], off: 75, reach: 8, stage: 1 }, gun: { sh: [-9, -14], pv: [-10, -12] },
    tails: [[[4, -18], [7, -21], [9, -24], [10, -26], [10, -28]], [[4, -17], [8, -19], [11, -21], [13, -22], [14, -23]]],
  },
  { // follow through: rising, the blade carries on across him, the ribbons whip up
    head: [-1, -18], collar: [0, -20], torso: [0, -18],
    legs: [leg([-4, -9], [-6, -5], -5, 2, 'fwd'), leg([3, -9], [4, -5], 4, 0, 'front', true)],
    swing: { sh: [7, -16], pv: [3, -13], off: 85, reach: 6, stage: 2 }, gun: { sh: [-8, -16], pv: [-9, -14] },
    tails: [[[5, -20], [8, -24], [9, -28], [9, -32], [8, -35]], [[5, -19], [9, -22], [12, -25], [13, -29], [13, -32]]],
  },
  { // recover: still low, the stepping paw half way back, the cleaver back at his side
    head: [0, -20], collar: [0, -21], torso: [0, -19],
    legs: [leg([-4, -9], [-6, -5], -5, 1), leg([3, -9], [5, -5], 4, 0, 'front', true)],
    armC: { p: [[7, -17], [10, -14], [11, -11]] }, cleaver: 40, gun: { sh: [-8, -17], pv: [-9, -15] },
    tails: [[[5, -21], [9, -23], [12, -23], [14, -21], [15, -18]], [[5, -20], [9, -20], [12, -18], [13, -15], [13, -12]]],
  },
  { // settle: a ready crouch a pixel under his stand
    head: [0, -21], collar: [0, -22], torso: [0, -20],
    legs: [leg([-4, -10], [-5, -6], -5, 0), leg([3, -10], [4, -6], 4, 0, 'front', true)],
    armC: { p: [[7, -18], [9, -15], [9, -12]] }, cleaver: 55, gun: { sh: [-8, -18], pv: [-9, -16] },
    tails: [[[5, -22], [8, -24], [11, -24], [13, -22], [14, -20]], [[5, -21], [8, -21], [10, -19], [12, -17], [12, -15]]],
  },
];
