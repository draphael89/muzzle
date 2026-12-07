// Bram facing NE (three-quarter back: away from the camera and to screen right): whole poses typed by hand, one per cel. The beat of each clip is in ./beat.js.
// x right, y DOWN, (0, 0) = the ground between his feet. Away from the camera is UP the screen: a paw that steps forward lands higher and to
// the right and is drawn small; the paw pushing off behind him is lower, nearer the camera, and shows its sole (tip).
// legs: his left leg first (screen left, the far one, a tone darker), then his right (screen right, mirror). hip, kn = knee, (x, y) = where
// the sole lands, f = the paw (front, fwd, tip, hang). armC: the cleaver arm, far, on screen left. gun: on screen right, on the aim.
import { RUN, runRibbon } from './beat.js';

const leg = (hip, kn, x, y, f = 'front', far = false, mirror = false) => ({ hip, kn, x, y, f, far, mirror });

/** tilted heads from three-quarter behind. NEd = bowed away from us, into a blow (more crown, the nape short); NEu = chin up, head back
 *  (more nape, the crown stripes small and high). ax, ay = the neck point. Typed, never rotated */
export const HEADS = {
  NEd: { ax: 7, ay: 8, m: [
    '...wM......w...',
    '..wMMMWWWWMMw..',
    '..MMMMWWWWWMMM.',
    '.MMMMMWWWWWMMMW',
    'wMMMMMMWWWMMMMW',
    'wwMMFFFWWMMMeMn',
    'wwFFFFFfWMMMMwn',
    '.wFFffffffMMwm.',
    '..fffffffkwwm..',
    '...ffffffkk....',
  ] },
  NEu: { ax: 7, ay: 11, m: [
    '...wM.....w....',
    '..wMMM.WWMMw...',
    '..MMMMWWWMMMW..',
    '.MMMMFFWWMMMWWn',
    'wMMFFFFFFMMeMWn',
    'wwFFFFFFFFMMwwn',
    'wwFFFFfffffMwwm',
    '.wFFffffffffwm.',
    '.wFfffffffffkm.',
    '..fffffffffkk..',
    '..ffffffffkk...',
    '...fffffffk....',
    '....kffffk.....',
  ] },
};
/** torsos from three-quarter behind, 16 wide on the standing column (ax 8). l1, l2 = leaning 1-2 and 3-4 px up the screen into a blow
 *  (a row or two shorter: leaning away foreshortens him); b1 = arched back, chest open; lo = crouched, the rump a pixel wider */
export const TORSOS = {
  l1: { ax: 8, m: [
    '......llllllll..',
    '....LLlllllllljj',
    '..LLlllljllllljj',
    '.LLlllllljlllljj',
    '.Llllllllljllljj',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjgjj',
    'FFffffffffffffkk',
    '.Fffffffffffkkk.',
    '..fffkkkkffffk..',
  ] },
  l2: { ax: 8, m: [
    '.......lllllll..',
    '....LLLllllllljj',
    '..LLllllljllljj.',
    '.LLllllllljlljj.',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjgjj',
    'FFffffffffffffkk',
    '.Fffffffffffkkk.',
    '..fffkkkkffffk..',
  ] },
  b1: { ax: 8, m: [
    '...llllllll.....',
    '.LLlllllllllj...',
    'LLllllllllllljj.',
    'Llllljllllllljj.',
    'LLllllljlllllljj',
    'Llllllljlllllljj',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjgjj',
    'FFffffffffffffkk',
    '.Fffffffffffkkk.',
    '..fffkkkkffffk..',
  ] },
  lo: { ax: 8, m: [
    '....llllllll....',
    '..LLlllllllllj..',
    '.LLllllljllllljj',
    'LLlllllljllllljj',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjgjj',
    'FFffffffffffffkk',
    'FFfffffffffffkkk',
    '.fffkkkkfffffkk.',
  ] },
};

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

// ---- the second swing: the backhand. From low over the blade (hanging down-right in front of him) he unwinds and RISES, and the cleaver
// sweeps up past the left of his head (never behind it) to stand high over his far shoulder. The impact is the tallest drawing he has.
export const swing2 = [
  { // coil: still low from the first blow, bowed and twisted down over the blade, which hangs low in front of his right paw
    head: [4, -18, 'NEd'], collar: [2, -20], torso: [1, -19, 'lo'],
    legs: [leg([-4, -9], [-7, -5], -6, -1, 'front', true), leg([4, -9], [7, -6], 5, -2, 'front', false, true)],
    swing: { sh: [-5, -17], pv: [8, -18], off: 115, reach: 6, stage: -1 }, gun: { sh: [8, -17], pv: [7, -16] },
    tails: [[[-2, -17], [-4, -15], [-6, -14], [-8, -12], [-9, -10]], [[-1, -17], [0, -15], [0, -13], [-1, -11], [-2, -9]]], stub: [-3, -10],
  },
  { // strike: unwinding and rising up the screen, the back leg straightening on its toes; the blade has swept up on the left of his head
    head: [5, -24], collar: [4, -25], torso: [3, -23, 'l1'],
    legs: [leg([-1, -13], null, -5, -1, 'tip', true), leg([5, -13], [8, -8], 8, -3, 'front', false, true)],
    swing: { sh: [-4, -21], pv: [-4, -20], off: -60, reach: 8, stage: 0 }, gun: { sh: [10, -21], pv: [9, -20] },
    tails: [[[2, -22], [-1, -20], [-4, -18], [-7, -16], [-9, -15]], [[3, -22], [4, -19], [4, -16], [3, -13], [2, -11]]], stub: [-1, -13],
  },
  { // impact, held: the tallest cel he has. Up on his toes, chest open, head back, the cleaver high over his far shoulder
    head: [4, -25, 'NEu'], collar: [3, -26], torso: [4, -24, 'b1'],
    legs: [leg([0, -13], null, -4, -1, 'tip', true), leg([6, -13], [8, -9], 8, -3, 'fwd', false, true)],
    swing: { sh: [-3, -22], pv: [-3, -22], off: -75, reach: 8, stage: 1 }, gun: { sh: [11, -22], pv: [10, -21] },
    tails: [[[3, -22], [0, -21], [-3, -19], [-6, -17], [-8, -14]], [[4, -22], [6, -19], [7, -16], [7, -13], [6, -11]]], stub: [0, -13],
  },
  { // follow through: sinking, the blade carries over to the left; the ribbons arrive late and overshoot up over his far shoulder
    head: [3, -22], collar: [2, -23], torso: [2, -21],
    legs: [leg([-2, -11], [-5, -6], -5, -1, 'front', true), leg([5, -11], [8, -7], 7, -2, 'front', false, true)],
    swing: { sh: [-5, -19], pv: [-2, -19], off: -95, reach: 6, stage: 2 }, gun: { sh: [9, -19], pv: [8, -18] },
    tails: [[[1, -20], [-1, -23], [-4, -25], [-7, -26], [-10, -25]], [[2, -20], [2, -17], [1, -14], [0, -12], [-1, -10]]], stub: [-2, -12],
  },
  { // recover: the ready crouch, a pixel under his stand; the cleaver comes down to rest high on his far shoulder, the ribbons falling
    head: [1, -21], collar: [0, -22], torso: [0, -20],
    legs: [leg([-4, -10], [-6, -6], -5, -1, 'front', true), leg([3, -10], [6, -6], 5, -1, 'front', false, true)],
    armC: { p: [[-7, -19], [-10, -21], [-9, -24]], far: true }, cleaver: 250, gun: { sh: [7, -18], pv: [6, -17] },
    tails: [[[-1, -19], [-3, -17], [-6, -16], [-9, -15], [-11, -13]], [[0, -19], [0, -16], [-1, -13], [-2, -10], [-3, -8]]], stub: [-4, -11],
  },
];

// ---- the third swing: the heavy one. Wound far back toward the camera and TALL, the front paw lifted, the cleaver hauled out over his far
// shoulder to screen left; then thrown down up the screen onto the front paw, the blade round and down on his right, the lowest cel of all.
export const swing3 = [
  { // coil: back and tall on the planted back paw, the front paw lifted off the ground, the cleaver hauled high out to the left
    head: [-3, -24], collar: [-4, -25], torso: [-3, -23, 'b1'],
    legs: [leg([-6, -12], [-8, -7], -6, 0, 'front', true), leg([1, -12], [5, -9], 5, -5, 'hang', false, true)],
    swing: { sh: [-9, -21], pv: [-8, -27], off: -150, reach: 5, stage: -1, layer: 'back' }, gun: { sh: [4, -21], pv: [3, -20] },
    tails: [[[-4, -21], [-6, -18], [-7, -15], [-8, -12], [-8, -9]], [[-3, -21], [-2, -18], [-2, -15], [-3, -12], [-4, -9]]], stub: [-7, -13],
  },
  { // strike: the whole body thrown down and up the screen, head bowed into it, the back leg straight on its toes, the front paw landing far
    head: [8, -18, 'NEd'], collar: [7, -21], torso: [5, -19, 'l2'],
    legs: [leg([1, -10], null, -6, 0, 'tip', true), leg([8, -10], [11, -7], 10, -4, 'front', false, true)],
    swing: { sh: [0, -17], pv: [6, -16], off: 100, reach: 9, stage: 0 }, gun: { sh: [12, -17], pv: [11, -16] },
    tails: [[[4, -19], [1, -20], [-2, -21], [-5, -21], [-8, -20]], [[5, -19], [3, -17], [1, -15], [-1, -13], [-3, -12]]], stub: [1, -11],
  },
  { // impact, held: the lowest cel of the three swings, a deep crouch over the front paw, the blade low on his right
    head: [8, -16, 'NEd'], collar: [6, -19], torso: [6, -17, 'lo'],
    legs: [leg([1, -8], [-3, -4], -6, 0, 'tip', true), leg([8, -8], [12, -8], 10, -3, 'front', false, true)],
    swing: { sh: [2, -15], pv: [10, -16], off: 115, reach: 9, stage: 1 }, gun: { sh: [13, -15], pv: [12, -14] },
    tails: [[[5, -17], [3, -20], [1, -22], [-2, -23], [-5, -23]], [[6, -17], [4, -19], [1, -20], [-2, -20], [-4, -19]]], stub: [3, -9],
  },
  { // follow through, held: he stays low, the head comes up; the blade drags on straight down; the ribbons whip over and settle
    head: [7, -18], collar: [5, -20], torso: [5, -18, 'lo'],
    legs: [leg([0, -9], [-3, -5], -6, 0, 'front', true), leg([7, -9], [11, -7], 10, -3, 'front', false, true)],
    swing: { sh: [3, -16], pv: [12, -15], off: 130, reach: 6, stage: 2 }, gun: { sh: [12, -16], pv: [11, -15] },
    tails: [[[4, -18], [3, -22], [1, -25], [-2, -26], [-5, -25]], [[5, -18], [2, -20], [-1, -21], [-4, -21], [-7, -19]]], stub: [2, -10],
  },
  { // recover: rising to the ready crouch, the cleaver back in its paw and carried low out to the left
    head: [2, -21], collar: [1, -22], torso: [1, -20],
    legs: [leg([-3, -10], [-6, -6], -5, -1, 'front', true), leg([4, -10], [7, -6], 7, -2, 'front', false, true)],
    armC: { p: [[-7, -19], [-9, -15], [-8, -12]], far: true }, cleaver: 135, gun: { sh: [8, -18], pv: [7, -17] },
    tails: [[[0, -19], [-2, -17], [-5, -16], [-7, -14], [-8, -11]], [[1, -19], [1, -16], [0, -13], [-1, -10], [-2, -8]]], stub: [-3, -11],
  },
];

// ---- hurt: thrown back down the screen toward the camera and a pixel up, off his front paw, head snapped back, the cleaver arm flung out
// to the left; the ribbons are left where he was and stream up the screen. Then the stagger: low on the back paw, the head coming forward.
export const hurt = [
  {
    head: [-5, -23, 'NEu'], collar: [-4, -24], torso: [-3, -22, 'b1'],
    legs: [leg([-6, -11], [-9, -6], -7, 0, 'front', true), leg([0, -11], [3, -8], 3, -3, 'hang', false, true)],
    armC: { p: [[-10, -20], [-14, -22], [-17, -25]], far: true }, cleaver: 200, gun: { sh: [4, -20], pv: [3, -19] },
    tails: [[[-2, -23], [1, -25], [4, -26], [7, -27], [10, -27]], [[-1, -22], [2, -23], [5, -23], [8, -22], [10, -21]]], stub: [-6, -12],
  },
  {
    head: [0, -20, 'NEd'], collar: [-1, -21], torso: [-1, -19, 'lo'],
    legs: [leg([-5, -10], [-8, -6], -7, 0, 'front', true), leg([2, -10], [5, -6], 4, -1, 'front', false, true)],
    armC: { p: [[-7, -18], [-11, -17], [-13, -15]], far: true }, cleaver: 185, gun: { sh: [6, -17], pv: [5, -16] },
    tails: [[[0, -18], [2, -19], [4, -19], [5, -17], [6, -15]], [[1, -18], [2, -16], [3, -13], [3, -10], [2, -8]]], stub: [-4, -10],
  },
];

// ---- shove: a shoulder barge. He drops back and low, then throws the whole trunk up the screen behind his far shoulder, head tucked under
// it, the back leg straight, the cleaver paw punched out ahead of him pommel first; then rises, the paw coming back.
export const shove = [
  { // dip
    head: [0, -20, 'NEd'], collar: [-1, -22], torso: [-1, -20, 'lo'],
    legs: [leg([-5, -11], [-8, -6], -6, 0, 'front', true), leg([2, -11], [5, -6], 5, -1, 'front', false, true)],
    armC: { p: [[-6, -18], [-9, -16], [-6, -15]], far: true }, cleaver: 200, gun: { sh: [6, -18], pv: [5, -17] },
    tails: [[[-2, -18], [-4, -16], [-7, -15], [-9, -13], [-10, -10]], [[-1, -18], [1, -16], [2, -14], [2, -12], [1, -10]]], stub: [-5, -11],
  },
  { // barge
    head: [8, -20, 'NEd'], collar: [7, -23], torso: [5, -21, 'l2'],
    legs: [leg([1, -12], null, -6, 0, 'tip', true), leg([8, -12], [11, -8], 10, -3, 'front', false, true)],
    armC: { p: [[-2, -20], [-4, -23], [-4, -27]] }, cleaver: 110, gun: { sh: [12, -19], pv: [11, -18] },
    tails: [[[4, -20], [1, -20], [-2, -19], [-5, -18], [-8, -18]], [[5, -19], [2, -17], [-1, -16], [-4, -15], [-7, -14]]], stub: [1, -12],
  },
  { // recover
    head: [4, -22], collar: [3, -23], torso: [2, -21, 'l1'],
    legs: [leg([-2, -11], [-5, -6], -6, 0, 'front', true), leg([5, -11], [8, -7], 8, -2, 'front', false, true)],
    armC: { p: [[-6, -19], [-9, -17], [-9, -14]], far: true }, cleaver: 160, gun: { sh: [9, -19], pv: [8, -18] },
    tails: [[[1, -20], [-2, -21], [-5, -21], [-8, -20], [-10, -18]], [[2, -20], [3, -17], [3, -14], [2, -12], [1, -10]]], stub: [-2, -11],
  },
];
