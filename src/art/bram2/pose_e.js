// Bram facing E (profile, to screen right), second pass. Every cel is a whole pose typed by hand: nothing slides a standing drawing.
// x right, y DOWN, (0, 0) = the ground between his feet. He stands 33 px: legs 4 px longer than the first Bram, so a stride can be seen.
// head [x, y, map]: the neck point. torso [x, y, map]: top centre. legs: far one first; hip, knee, ankle, and how the paw meets the ground.
// armC: the cleaver arm at rest (far side) with the angle its blade is carried at. gun: shoulder and the point the paw swings round.
// tails: the scarf's two ribbons, five points each. swing: the cleaver arm thrown for the aim (see ../bram/figure.js drawSwing).
const leg = (hip, k, a, f = 'flat', far = false) => ({ hip, k, a, f, far });

export const STAND = {
  head: [1, -22, 'E'], collar: [-1, -23], torso: [-1, -21, 'up'],
  legs: [leg([2, -11], [3, -7], [3, -3], 'flat', true), leg([-2, -11], [-3, -7], [-4, -3])],
  armC: { p: [[-3, -19], [-6, -16], [-7, -13]] }, cleaver: 150,
  gun: { sh: [-1, -19], pv: [0, -16] },
  tails: [[[-6, -23], [-9, -24], [-12, -23], [-14, -21], [-15, -18]], [[-6, -22], [-9, -21], [-11, -19], [-12, -16], [-12, -13]]], stub: [-10, -14],
};

// ---- idle: one breath over six cels. The chest sinks, the head a cel later, the paws last; the ribbons never quite stop.
const B = { chest: [0, 0, 1, 1, 0, 0], head: [0, 0, 0, 1, 1, 0], paw: [0, 0, 0, 1, 1, 1], tip: [0, -1, -1, 0, 1, 1], tip2: [1, 0, -1, -1, 0, 1] };
export const idle = B.chest.map((c, i) => ({
  ...STAND, head: [1, -22 + B.head[i], 'E'], collar: [-1, -23 + c], torso: [-1, -21 + c, 'up'],
  armC: { p: [[-3, -19 + c], [-6, -16 + c], [-7, -13 + B.paw[i]]] }, gun: { sh: [-1, -19 + c], pv: [0, -16 + B.paw[i]] },
  tails: [[[-6, -23 + c], [-9, -24 + c], [-12, -23 + c], [-14, -21 + B.tip[i]], [-15, -18 + 2 * B.tip[i]]], [[-6, -22 + c], [-9, -21 + c], [-11, -19 + c], [-12, -16 + B.tip2[i]], [-12 + B.tip2[i], -13 + B.tip2[i]]]],
  stub: [-10, -14 + c],
}));

// ---- run: eight cels, two strides. contact, down, pass, up, then the other leg. The body drops 2 px on the down and rises 1 on the up;
// the head arrives a cel late; the gun stays on its aim but the paw pumps a pixel; the cleaver arm swings with the near leg; the ribbons
// carry a wave that reaches the tips three cels after it leaves the knot.
// One leg through a stride: [hip, knee, ankle, paw]. 0..3 it carries him (heel strike, weight, under the body, push off), 4..7 it swings through.
const STRIDE = [
  [[1, -11], [4, -8], [6, -3], 'heel'],
  [[1, -9], [5, -6], [3, -3], 'flat'],
  [[0, -10], [2, -6], [-1, -3], 'flat'],
  [[-1, -12], [-2, -8], [-5, -4], 'toe'],
  [[-1, -11], [-4, -8], [-8, -6], 'air'],
  [[0, -9], [-2, -6], [-6, -8], 'air'],
  [[0, -10], [4, -7], [1, -5], 'tuck'],
  [[1, -12], [5, -9], [7, -6], 'heel'],
];
const BOB = [0, 3, 1, -1, 0, 3, 1, -1], HEADB = [-1, 0, 3, 1, -1, 0, 3, 1], GUNB = [1, -1, 0, 2, 1, -1, 0, 2], GUNX = [-1, -1, 0, 1, 1, 1, 0, -1];
const CLEAVE = [
  [[-2, -19], [-4, -16], [-4, -13], 122], [[-2, -17], [-5, -14], [-5, -11], 128], [[-2, -18], [-5, -15], [-6, -12], 138], [[-2, -20], [-6, -17], [-7, -15], 148],
  [[-2, -19], [-6, -17], [-8, -15], 156], [[-2, -17], [-6, -15], [-8, -13], 152], [[-2, -18], [-5, -15], [-7, -12], 142], [[-2, -20], [-5, -17], [-5, -14], 130],
];
// the ribbons: where each point rides, and how far it is lifted (+ = down) on each cel. One wave runs down both; the lower ribbon is two cels behind
const T1 = [[-5, -24], [-8, -26], [-11, -27], [-14, -27], [-17, -26]], T2 = [[-5, -22], [-8, -21], [-11, -19], [-13, -17], [-15, -15]];
const WAVE = [[0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 1, 0, 0, -1, -1, 0], [-1, 0, 1, 1, 1, 0, -1, -1], [-2, -1, 0, 1, 2, 1, 0, -1], [-2, -2, -1, 1, 2, 2, 1, -1]];
const W1 = WAVE, W2 = WAVE.map((r) => r.map((_, i) => r[(i + 6) % 8]));
export const run = BOB.map((b, i) => {
  const L = (ph, far) => { const [hip, k, a, f] = STRIDE[ph]; return leg(hip, k, a, f, far); }, c = CLEAVE[i];
  return {
    head: [3, -22 + HEADB[i], 'E'], collar: [1, -23 + b], torso: [0, -21 + b, 'l1'],
    legs: [L((i + 4) % 8, true), L(i)],
    armC: { p: [c[0], c[1], c[2]] }, cleaver: c[3],
    gun: { sh: [1, -19 + b], pv: [2 + GUNX[i], -16 + GUNB[i]] },
    tails: [T1.map((q, j) => [q[0], q[1] + b + W1[j][i]]), T2.map((q, j) => [q[0], q[1] + b + W2[j][i]])], stub: [-10, -14 + b],
  };
});

// ---- the first swing, six cels: coil, strike, impact, follow through, recover, settle. Holds 4 / 2 3 / 4 3 2 = the sim's wind 4, active 5,
// recover 9. He steps into it: the back paw stays where it was, the front paw lands 6 px out, and the chest travels 9 px between them.
export const swing1 = [
  { // coil: weight back and down, blade low behind him, front toe lifted. The ribbons are left where the body was
    hold: 4, head: [-2, -20, 'E'], collar: [-4, -21], torso: [-3, -19, 'b1'],
    legs: [leg([0, -9], [3, -6], [5, -3], 'heel', true), leg([-3, -9], [-5, -6], [-5, -3])],
    swing: { sh: [-4, -17], pv: [-4, -14], off: 135, reach: 6, stage: -1 }, gun: { sh: [-2, -17], pv: [-1, -14] },
    tails: [[[-8, -21], [-10, -19], [-11, -16], [-11, -13], [-10, -10]], [[-8, -20], [-11, -19], [-13, -16], [-14, -13], [-14, -10]]], stub: [-13, -12],
  },
  { // strike: the whole body thrown along the aim, head down, back leg straight
    hold: 2, head: [10, -20, 'Ed'], collar: [7, -22], torso: [5, -20, 'l2'],
    legs: [leg([6, -10], [10, -7], [10, -3], 'flat', true), leg([3, -10], [-2, -7], [-6, -4], 'toe')],
    swing: { sh: [7, -18], pv: [8, -15], off: -60, reach: 8, stage: 0 }, gun: { sh: [4, -18], pv: [5, -14] },
    tails: [[[0, -22], [-4, -22], [-8, -22], [-12, -21], [-16, -21]], [[0, -21], [-4, -20], [-8, -19], [-11, -19], [-14, -18]]], stub: [-4, -13],
  },
  { // impact: the lowest cel, and the one that is held
    hold: 3, head: [11, -18, 'Ed'], collar: [8, -21], torso: [6, -19, 'l2'],
    legs: [leg([7, -9], [11, -6], [10, -3], 'flat', true), leg([4, -9], [-1, -5], [-6, -3], 'toe')],
    swing: { sh: [8, -17], pv: [9, -14], off: -75, reach: 8, stage: 1 }, gun: { sh: [5, -17], pv: [6, -13] },
    tails: [[[1, -21], [-3, -23], [-7, -24], [-10, -23], [-13, -21]], [[1, -20], [-3, -20], [-6, -21], [-9, -20], [-12, -18]]], stub: [-3, -12],
  },
  { // follow through: he starts to rise, the blade goes on past, the ribbons arrive late and flick over his shoulder
    hold: 4, head: [8, -21, 'E'], collar: [6, -22], torso: [5, -20, 'l1'],
    legs: [leg([6, -10], [9, -7], [10, -3], 'flat', true), leg([3, -10], [0, -6], [-4, -3])],
    swing: { sh: [6, -18], pv: [6, -15], off: -100, reach: 6, stage: 2 }, gun: { sh: [4, -18], pv: [5, -15] },
    tails: [[[0, -22], [-3, -24], [-6, -27], [-8, -30], [-9, -33]], [[0, -21], [-4, -22], [-8, -24], [-11, -27], [-13, -30]]], stub: [-4, -13],
  },
  { // recover: the front paw comes back, the cleaver drops behind him
    hold: 3, head: [4, -22, 'E'], collar: [2, -23], torso: [2, -21, 'up'],
    legs: [leg([3, -11], [5, -7], [6, -3], 'flat', true), leg([0, -11], [-2, -7], [-3, -3])],
    armC: { p: [[0, -19], [-4, -16], [-7, -14]] }, cleaver: 172, gun: { sh: [1, -19], pv: [2, -16] },
    tails: [[[-4, -23], [-7, -25], [-10, -26], [-13, -25], [-15, -23]], [[-4, -22], [-8, -22], [-11, -22], [-13, -20], [-14, -17]]], stub: [-8, -14],
  },
  { // settle: a pixel low, the ribbons still falling
    hold: 2, head: [2, -21, 'E'], collar: [0, -22], torso: [0, -20, 'up'],
    legs: [leg([2, -10], [4, -7], [4, -3], 'flat', true), leg([-2, -10], [-3, -7], [-4, -3])],
    armC: { p: [[-2, -18], [-5, -15], [-7, -13]] }, cleaver: 165, gun: { sh: [0, -18], pv: [1, -15] },
    tails: [[[-5, -22], [-8, -23], [-11, -22], [-13, -20], [-15, -17]], [[-5, -21], [-8, -20], [-10, -18], [-12, -15], [-12, -12]]], stub: [-9, -13],
  },
];
