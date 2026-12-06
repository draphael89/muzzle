// Bram facing N (away from the camera: his back): whole poses typed by hand, one per cel. The beat of each clip is in ./beat.js.
// x right, y DOWN, (0, 0) = the ground between his feet. Away from the camera is UP the screen: a paw that steps forward lands higher and
// is drawn smaller; the paw pushing off behind him is lower, nearer, and shows its sole (tip).
// legs: drawn far to near (the one whose sole is higher on screen first). armC: the cleaver arm, on screen left. gun: on screen right,
// aimed up the screen. tails: the scarf's two ribbons, five points each, hanging down his back. stub: the tail stub under the vest.
import { RUN, runRibbon } from './beat.js';

const leg = (hip, kn, x, y, f = 'front', mirror = false, far = false) => ({ hip, kn, x, y, f, mirror, far });
const nearLast = (a, b) => (a.y > b.y ? [b, a] : [a, b]);

/** tilted heads from behind. Nd = bowed away from us (more crown, less nape: shorter); Nu = chin up (more nape). ax, ay = the neck point */
export const HEADS = {
  Nd: { ax: 7, ay: 8, m: [
    '..wM.......Mw..',
    '.wMMMWWWWWMMMw.',
    '.MMMMWWWWWMMMM.',
    'wMMMMMWWWMMMMMm',
    'wMMMMMWWWMMMMMm',
    'wwMMMFFWFFMMMwm',
    'wwMFFFFfffffMwm',
    '.wwFfffffffkwm.',
    '..wfffffffkkm..',
    '...kfffffkk....',
  ] },
  Nu: { ax: 7, ay: 11, m: [
    '..wM.......Mw..',
    '.wMMM..W..MMMw.',
    '.MMMM.WWW.MMMM.',
    '.MMMMFFWFFMMMM.',
    'wMMMFFFFFFFMMMm',
    'wwMFFFFFFFFFMwm',
    'wwFFFFFfffffMwm',
    '.wFFFfffffffwm.',
    '.wwFfffffffkwm.',
    '..wFfffffffkm..',
    '..wfffffffkkm..',
    '...fffffffkk...',
    '....kffffkk....',
  ] },
};
/** torsos from behind, 16 wide on the standing column (ax 8). lo = crouched, a row shorter; tr = turned with the blow, the seam pulled right */
export const TORSOS = {
  lo: { ax: 8, m: [
    '....llllllll....',
    '..LLlllllllllj..',
    '.Llllllljlllllj.',
    'LLlllllljllllljj',
    'Lllllllljllllljj',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjjjj',
    'FFffffffffffffkk',
    '.Fffffffffffkkk.',
    '..ffffkkkkfffk..',
  ] },
  tr: { ax: 8, m: [
    '..lllllllll.....',
    '.LLlllllllllj...',
    '.LLllllllllllljj',
    '.Llllllllljllljj',
    'LLllllllllljlllj',
    'Lllllllllljllljj',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjjjj',
    'FFffffffffffffkk',
    '.Fffffffffffkkk.',
    '..ffffkkkkfffk..',
  ] },
};

// ---- run: eight cels, two strides, the shared beat: 0 contact, 1 down, 2 passing, 3 up, then the other leg.
// From behind a run is a bob, a sway over the planted paw (head first), two legs trading places up and down the screen, the cleaver arm
// pumping, and the ribbons bouncing on his back a cel or two late.
// One leg through a stride, for the leg on screen left (the other mirrors it): [hip y, knee, sole x, sole y, paw, far].
const STRIDE = [
  [-11, [-4, -7], -4, -2, 'front', false], // contact: the paw lands ahead of him, up the screen
  [-8, [-6, -5], -5, -1, 'front', false], // down: the knee goes out, the weight is on it
  [-10, [-5, -6], -4, 0, 'front', false], // passing: under the body
  [-12, [-4, -6], -4, 2, 'tip', false], // up: pushing off behind, near and low, the sole to us
  [-11, [-4, -7], -3, -2, 'tip', false], // kicked up behind: short, the sole still showing
  [-8, [-3, -6], -3, -4, 'hang', true], // swinging through, away from us: small and dark
  [-10, [-4, -7], -4, -5, 'hang', true], // the knee comes forward, the paw high on the screen
  [-12, [-4, -8], -4, -4, 'front', true], // reaching
];
const SWAY = [-1, -2, -1, 0, 1, 2, 1, 0], HEADX = [-1, -2, -2, 0, 1, 2, 2, 0]; // he leans over the paw that carries him, head first
// the cleaver arm (screen left): back toward us and out when its own leg is ahead (cel 0), up and away when that leg is behind (cel 4).
// [elbow, paw, blade angle, far]: away from us the arm goes behind his body and darkens.
const PUMP = [
  [[-11, -15], [-12, -11], 140, false], [[-11, -14], [-12, -10], 135, false], [[-10, -15], [-11, -12], 130, false], [[-10, -17], [-11, -15], 158, false],
  [[-11, -18], [-12, -18], 192, true], [[-11, -18], [-12, -19], 202, true], [[-11, -17], [-12, -17], 185, true], [[-11, -16], [-12, -14], 160, false],
];
// the ribbons hang down his back from the knot; a wave swings them across and the tips feel the bob late
const T1 = [[1, -19], [3, -17], [5, -16], [7, -14], [8, -12]], T2 = [[0, -19], [-2, -17], [-4, -16], [-5, -14], [-6, -12]];
export const run = RUN.bob.map((b, i) => {
  const s = SWAY[i], [e, h, deg, far] = PUMP[i];
  const L = (ph, right) => {
    const [hy, kn, x, y, f, fr] = STRIDE[ph], m = right ? -1 : 1;
    return leg([(right ? 3 : -4) + s, hy], [kn[0] * m - (right ? 1 : 0) + s, kn[1]], x * m, y, f, right, fr);
  };
  return {
    head: [HEADX[i], -22 + b], collar: [s, -23 + b], torso: [s, -21 + b],
    legs: nearLast(L(i, false), L((i + 4) % 8, true)),
    armC: { p: [[-8 + s, -19 + b], [e[0] + s, e[1] + b], [h[0] + s, h[1] + b]], far }, cleaver: deg,
    gun: { sh: [7 + s, -19 + b], pv: [10 + s, -19 + RUN.gun[i]] },
    tails: [runRibbon(T1, i, 0, 0, s), runRibbon(T2, i, 6, 0, s)], stub: [-2 + s, -12 + b],
  };
});

// ---- the first swing: the cleaver hauled back low on screen left (toward us), then thrown up and over to screen right, away from us.
// The lunge is a rise up the screen: his right paw (screen right) steps away and lands higher and smaller, the near paw stays planted
// low and comes up on its toes; the head bows away, so he is shorter on the strike.
export const swing1 = [
  { // coil: weight back toward us and down, chin up, turned to the cleaver hauled back low on his left. The ribbons hang slack
    head: [-2, -19, 'Nu'], collar: [-1, -20], torso: [-1, -18, 'lo'],
    legs: [leg([-5, -8], [-8, -5], -5, 0), leg([3, -8], [6, -5], 5, 0, 'front', true)],
    swing: { sh: [-8, -16], pv: [-6, -13], off: -125, reach: 8, stage: -1 }, gun: { sh: [6, -16], pv: [9, -16] },
    tails: [[[-1, -16], [-3, -14], [-4, -12], [-4, -10], [-3, -8]], [[0, -16], [2, -14], [4, -12], [4, -10], [5, -8]]], stub: [-3, -9],
  },
  { // strike: thrown away from us and turned with the blow, head bowed; the near leg straight behind, the ribbons left hanging toward us
    head: [3, -21, 'Nd'], collar: [2, -24], torso: [2, -22, 'tr'],
    legs: [leg([4, -13], [6, -10], 5, -5, 'front', true), leg([-3, -12], [-4, -6], -5, 1, 'tip')],
    swing: { sh: [-6, -20], pv: [6, -17], off: 60, reach: 8, stage: 0 }, gun: { sh: [8, -20], pv: [10, -20] },
    tails: [[[2, -20], [-1, -18], [-3, -15], [-4, -12], [-5, -9]], [[3, -20], [5, -18], [7, -15], [8, -12], [8, -9]]], stub: [0, -13],
  },
  { // impact: the lowest cel and the one that is held; the blade out over his right shoulder
    head: [3, -19, 'Nd'], collar: [2, -23], torso: [2, -21, 'tr'],
    legs: [leg([5, -11], [8, -8], 6, -5, 'front', true), leg([-3, -10], [-7, -5], -5, 1, 'tip')],
    swing: { sh: [-6, -19], pv: [6, -16], off: 75, reach: 8, stage: 1 }, gun: { sh: [8, -19], pv: [10, -19] },
    tails: [[[2, -19], [-1, -17], [-3, -14], [-3, -11], [-2, -8]], [[3, -19], [6, -17], [8, -15], [10, -13], [11, -11]]], stub: [0, -12],
  },
  { // follow through: rising, the blade carries on round to his right; the ribbons whip out to the left
    head: [2, -21], collar: [1, -23], torso: [1, -21],
    legs: [leg([3, -11], [6, -8], 5, -4, 'front', true), leg([-4, -10], [-6, -5], -5, 1, 'tip')],
    swing: { sh: [8, -17], pv: [8, -16], off: 100, reach: 6, stage: 2 }, gun: { sh: [8, -18], pv: [10, -18] },
    tails: [[[1, -19], [-2, -18], [-5, -17], [-8, -17], [-11, -18]], [[2, -19], [0, -16], [-2, -14], [-5, -13], [-8, -13]]], stub: [-1, -12],
  },
  { // recover: low, knees bent, the stepping paw half way back; the cleaver back in its paw, held out level on his left
    head: [0, -19, 'Nu'], collar: [0, -20], torso: [0, -18, 'lo'],
    legs: [leg([3, -8], [6, -5], 5, -2, 'front', true), leg([-4, -8], [-7, -4], -5, 0)],
    armC: { p: [[-8, -16], [-11, -14], [-13, -11]] }, cleaver: 172, gun: { sh: [7, -16], pv: [10, -16] },
    tails: [[[0, -16], [-2, -14], [-4, -12], [-5, -10], [-5, -8]], [[1, -16], [1, -13], [0, -11], [-1, -9], [-3, -8]]], stub: [-2, -9],
  },
  { // settle: a ready crouch a pixel under his stand; the ribbons are still falling back across
    head: [0, -21], collar: [0, -22], torso: [0, -20],
    legs: [leg([-4, -10], [-5, -6], -5, 0), leg([3, -10], [5, -6], 4, 0, 'front', true)],
    armC: { p: [[-8, -18], [-10, -15], [-10, -12]] }, cleaver: 128, gun: { sh: [7, -18], pv: [10, -18] },
    tails: [[[1, -18], [3, -16], [5, -14], [7, -12], [8, -10]], [[0, -18], [-2, -16], [-4, -14], [-4, -12], [-3, -10]]], stub: [-2, -11],
  },
];
