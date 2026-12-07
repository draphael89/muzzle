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

// ---- torsos for the second and third swings, the hurt and the shove (dp and bg are 17 wide: the crouch and the barge spread the rump)
Object.assign(TORSOS, {
  // tl: turned the other way from tr, for the backhand: the seam pulled left, the right shoulder broad and lit, the left one going away
  tl: { ax: 8, m: [
    '....lllllllll...',
    '..LLllllllllljj.',
    '.LLlllljllllllj.',
    '.Llllljlllllllj.',
    'LLlllljllllllljj',
    'Llllljlllllllljj',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjjjj',
    'FFffffffffffffkk',
    '.Fffffffffffkkk.',
    '..ffffkkkkfffk..',
  ] },
  // op: up on his toes with the chest thrown open: shoulders a pixel wider each side, a row taller, the back narrowing to the belt
  op: { ax: 8, m: [
    '...llllllllll...',
    '.LLllllllllllljj',
    'LLlllllllllllljj',
    'Lllllllljllllljj',
    '.Llllllljllllljj',
    '.Llllllljllllljj',
    '..Llllllllllljj.',
    '..Lllllllllllj..',
    '..jjjjjjjjjjjj..',
    '..FFffffffffkk..',
    '...Ffffffffkk...',
    '...fffkkkffk....',
  ] },
  // dp: the deepest crouch, three rows under the stand, the back rounded over and the rump spread wide
  dp: { ax: 8, m: [
    '....llllllll.....',
    '..LLllllllllllj..',
    '.LLllllljlllllljj',
    'LLlllllljlllllljj',
    'Lllllllllllllljjj',
    'jjjjjjjjjjjjjjjjj',
    'FFfffffffffffffkk',
    'FFffffffffffffkkk',
    '.fffffkkkkkfffkk.',
  ] },
  // bg: the barge: the left (cleaver) shoulder hunched high and driven ahead, the right one dropped, the back slanting down to the right
  bg: { ax: 8, m: [
    '.lllllll.........',
    'LLllllllllll.....',
    'Lllllllllllllll..',
    'Lllllllljllllllj.',
    '.Llllllljlllllljj',
    '.Lllllllljllllljj',
    '..Llllllllllllljj',
    '..jjjjjjjjjjjjjjj',
    '..FFffffffffffkk.',
    '...Fffffffffkkk..',
    '....fffkkkkffk...',
  ] },
});

// ---- the second swing, the backhand: from low on his right (where the first swing left the blade), up past his left ear and over.
// From behind the rise is the whole point: he comes up off bent knees onto the toes of the near paw, the chest opens, the chin goes up.
// The blade swings up screen left, BEHIND his body (it points up the screen), clear of the head on the left.
export const swing2 = [
  { // coil: still low from the first blow, twisted down to his right over the blade, which hangs low across his back; head bowed to it
    head: [2, -19, 'Nd'], collar: [1, -21], torso: [1, -19, 'tr'],
    legs: [leg([3, -9], [7, -6], 6, -1, 'front', true), leg([-4, -9], [-7, -5], -5, 0)],
    swing: { sh: [5, -17], pv: [3, -12], off: 115, reach: 6, stage: -1, layer: 'front' }, gun: { sh: [8, -17], pv: [11, -17] },
    tails: [[[2, -19], [4, -17], [6, -15], [8, -14], [10, -13]], [[1, -19], [2, -16], [4, -14], [5, -12], [7, -11]]], stub: [-1, -10],
  },
  { // strike: unwinding and rising, turned the other way, the far paw stepping away up the screen; the blade has swept up past his ear
    head: [-1, -24, 'Nu'], collar: [-1, -25], torso: [-1, -23, 'tl'],
    legs: [leg([3, -13], [7, -9], 6, -4, 'front', true), leg([-4, -12], [-6, -6], -5, 1, 'tip')],
    swing: { sh: [-7, -21], pv: [-9, -22], off: -60, reach: 8, stage: 0, layer: 'back' }, gun: { sh: [6, -21], pv: [9, -21] },
    tails: [[[0, -21], [2, -18], [4, -15], [6, -13], [8, -11]], [[-1, -21], [0, -17], [1, -14], [3, -12], [4, -9]]], stub: [-2, -14],
  },
  { // impact (held): the tallest pose he has: up on the near toes, legs long, chest thrown open, chin up; the blade high out to the left
    head: [-1, -27, 'Nu'], collar: [-1, -27], torso: [-1, -25, 'op'],
    legs: [leg([3, -15], [6, -10], 6, -5, 'fwd', true), leg([-4, -14], [-6, -7], -5, 1, 'tip')],
    swing: { sh: [-8, -23], pv: [-6, -24], off: -75, reach: 8, stage: 1, layer: 'back' }, gun: { sh: [7, -23], pv: [10, -23] },
    tails: [[[0, -23], [3, -21], [5, -18], [6, -15], [6, -12]], [[-1, -23], [-3, -20], [-5, -18], [-6, -15], [-6, -12]]], stub: [-2, -16],
  },
  { // follow through: sinking back down, the blade carried on over to the left and dropping; the ribbons arrive late and fly out left
    head: [0, -22], collar: [0, -23], torso: [0, -21, 'tl'],
    legs: [leg([3, -11], [6, -8], 4, -3, 'front', true), leg([-4, -11], [-6, -6], -5, 0)],
    swing: { sh: [-8, -19], pv: [-6, -20], off: -95, reach: 6, stage: 2, layer: 'back' }, gun: { sh: [7, -19], pv: [10, -19] },
    tails: [[[0, -21], [-3, -21], [-6, -22], [-9, -24], [-11, -26]], [[-1, -21], [-3, -19], [-6, -18], [-8, -18], [-11, -19]]], stub: [-2, -12],
  },
  { // recover: the ready crouch, a pixel under his stand, the far paw back beside the near one; the cleaver carried out low on his left
    head: [0, -20, 'Nd'], collar: [0, -21], torso: [0, -19, 'lo'],
    legs: [leg([3, -9], [6, -5], 5, 0, 'front', true), leg([-4, -9], [-7, -5], -6, 0)],
    armC: { p: [[-8, -17], [-12, -15], [-13, -12]] }, cleaver: 150, gun: { sh: [7, -17], pv: [10, -17] },
    tails: [[[0, -19], [-2, -17], [-3, -15], [-3, -13], [-2, -11]], [[1, -19], [3, -17], [4, -15], [4, -13], [3, -11]]], stub: [-2, -10],
  },
];

// ---- the third swing, the heavy one: hauled high over his left shoulder, round over the top and down, finishing low on his right.
export const swing3 = [
  { // coil (the long one): wound back toward us and TALL, the far paw lifted off the ground, the cleaver hauled up high over his left
    // shoulder; chin up to look along the blow; the ribbons thrown to his right, away from the blade
    head: [-1, -23, 'Nu'], collar: [0, -24], torso: [0, -22],
    legs: [leg([3, -12], [6, -10], 6, -5, 'hang', true), leg([-4, -12], [-5, -6], -5, 1)],
    swing: { sh: [-8, -21], pv: [-13, -33], off: -150, reach: 5, stage: -1, layer: 'front' }, gun: { sh: [6, -20], pv: [9, -20] },
    tails: [[[0, -22], [3, -21], [6, -20], [9, -20], [12, -21]], [[-1, -22], [1, -19], [4, -18], [7, -17], [9, -15]]], stub: [-3, -13],
  },
  { // strike: thrown down and away up the screen, turned with the blow, head bowed; the far paw lands well ahead, the near leg straight
    head: [3, -18, 'Nd'], collar: [2, -20], torso: [2, -18, 'tr'],
    legs: [leg([5, -9], [8, -7], 6, -6, 'front', true), leg([-3, -8], [-5, -4], -5, 1, 'tip')],
    swing: { sh: [5, -15], pv: [1, -14], off: 100, reach: 9, stage: 0, layer: 'front' }, gun: { sh: [9, -16], pv: [12, -16] },
    tails: [[[2, -18], [0, -15], [-2, -13], [-3, -10], [-3, -7]], [[3, -18], [5, -15], [6, -13], [7, -10], [7, -7]]], stub: [0, -9],
  },
  { // impact (held): the lowest cel of all three swings, crouched deep over the far paw; the blade low on his right
    head: [3, -15, 'Nd'], collar: [2, -17], torso: [2, -15, 'dp'],
    legs: [leg([5, -7], [9, -5], 7, -6, 'front', true), leg([-4, -7], [-8, -3], -6, 1, 'tip')],
    swing: { sh: [5, -12], pv: [1, -11], off: 115, reach: 9, stage: 1, layer: 'front' }, gun: { sh: [9, -13], pv: [12, -13] },
    tails: [[[2, -15], [0, -12], [-1, -10], [-1, -7], [0, -5]], [[3, -15], [5, -13], [7, -11], [8, -8], [9, -6]]], stub: [0, -7],
  },
  { // follow through (held): he stays low; the blade drags on down; the ribbons whip up beside his head and flare
    head: [2, -16], collar: [1, -17], torso: [1, -15, 'dp'],
    legs: [leg([4, -7], [8, -5], 6, -5, 'front', true), leg([-4, -7], [-8, -4], -6, 1)],
    swing: { sh: [4, -12], pv: [2, -11], off: 130, reach: 6, stage: 2, layer: 'front' }, gun: { sh: [8, -13], pv: [11, -13] },
    tails: [[[1, -17], [-3, -18], [-7, -19], [-10, -21], [-12, -23]], [[2, -17], [5, -16], [8, -15], [11, -14], [13, -12]]], stub: [-1, -7],
  },
  { // recover: rising to the ready crouch, the far paw stepping back level; the cleaver carried low on his left, point down
    head: [0, -20], collar: [0, -21], torso: [0, -19, 'lo'],
    legs: [leg([3, -9], [5, -5], 4, -1, 'front', true), leg([-4, -9], [-6, -5], -5, 0)],
    armC: { p: [[-8, -17], [-11, -14], [-11, -12]] }, cleaver: 122, gun: { sh: [7, -17], pv: [10, -17] },
    tails: [[[0, -19], [2, -16], [3, -13], [3, -10], [2, -8]], [[1, -19], [-1, -17], [-3, -15], [-4, -13], [-4, -11]]], stub: [-2, -10],
  },
];

// ---- hurt: the blow lands from ahead (up the screen), so he is thrown back toward us: lower on the screen and a little bigger
export const hurt = [
  { // the blow: thrown back toward us and lifted off the far paw, chin snapped up, the cleaver arm flung out high and wide; the ribbons
    // left where he was, flying up the screen in a V either side of his head
    head: [-1, -19, 'Nu'], collar: [0, -20], torso: [0, -18, 'op'],
    legs: [leg([3, -8], [7, -6], 6, -2, 'hang', true), leg([-4, -8], [-6, -4], -5, 2, 'front')],
    armC: { p: [[-8, -16], [-13, -15], [-17, -16]] }, cleaver: 200, gun: { sh: [7, -16], pv: [10, -15] },
    tails: [[[-1, -19], [-6, -20], [-10, -22], [-12, -25], [-13, -28]], [[1, -19], [5, -20], [9, -22], [12, -23], [15, -23]]], stub: [-2, -9],
  },
  { // the stagger: weight down on the near paw, both knees bent, the head coming forward and bowed; the arm drops, the ribbons fall
    head: [1, -16, 'Nd'], collar: [0, -18], torso: [0, -16, 'dp'],
    legs: [leg([4, -7], [8, -5], 7, 1, 'front', true), leg([-4, -7], [-8, -3], -6, 2, 'front')],
    armC: { p: [[-8, -14], [-11, -10], [-11, -7]] }, cleaver: 100, gun: { sh: [8, -14], pv: [11, -14] },
    tails: [[[0, -16], [-2, -13], [-3, -11], [-3, -9], [-2, -7]], [[1, -16], [3, -14], [5, -12], [6, -10], [6, -8]]], stub: [-1, -6],
  },
];

// ---- shove: a barge behind the left (cleaver) shoulder, driven away up the screen
export const shove = [
  { // dip: a pixel back toward us and down, the left shoulder dropped, the head tucked right, the cleaver paw drawn in to his chest
    head: [2, -18, 'Nd'], collar: [1, -20], torso: [0, -18, 'lo'],
    legs: [leg([3, -8], [6, -5], 5, 0, 'front', true), leg([-4, -8], [-8, -5], -6, 1)],
    armC: { p: [[-7, -16], [-10, -15], [-9, -14]] }, cleaver: 160, gun: { sh: [7, -16], pv: [10, -16] },
    tails: [[[1, -18], [3, -16], [4, -14], [4, -12], [3, -10]], [[2, -18], [5, -16], [7, -14], [8, -12], [8, -10]]], stub: [-2, -9],
  },
  { // barge: thrown 4 px away up the screen behind the hunched left shoulder, head ducked down behind it, the near leg straight
    // behind, the far paw landing well ahead; the cleaver paw punched out ahead, the blade held flat, pommel first
    head: [2, -20, 'Nd'], collar: [1, -22], torso: [-1, -21, 'bg'],
    legs: [leg([4, -11], [7, -8], 5, -5, 'front', true), leg([-3, -10], [-4, -5], -4, 1, 'tip')],
    armC: { p: [[-8, -20], [-10, -23], [-10, -25]] }, cleaver: 105, gun: { sh: [7, -18], pv: [10, -18] },
    tails: [[[1, -21], [3, -18], [5, -16], [7, -14], [9, -12]], [[2, -21], [5, -19], [8, -17], [10, -15], [12, -14]]], stub: [-1, -12],
  },
  { // recover: 2 px along and rising, the far paw half back, the paw drawn back to his side; the ribbons swing back across late
    head: [0, -23], collar: [0, -24], torso: [0, -22, 'tl'],
    legs: [leg([3, -12], [5, -8], 4, -3, 'front', true), leg([-4, -11], [-6, -6], -5, 0)],
    armC: { p: [[-8, -20], [-12, -19], [-14, -17]] }, cleaver: 192, gun: { sh: [7, -20], pv: [10, -20] },
    tails: [[[0, -22], [-3, -21], [-5, -19], [-7, -17], [-8, -15]], [[1, -22], [-1, -19], [-2, -16], [-2, -13], [-1, -11]]], stub: [-2, -13],
  },
];
