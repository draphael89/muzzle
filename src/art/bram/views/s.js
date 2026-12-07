// Bram facing S (toward the camera): whole poses typed by hand, one per cel. The beat of each clip is in ../clips.js.
// x right, y DOWN, (0, 0) = the ground between his feet. Toward the camera is DOWN the screen: a paw that steps forward lands lower and
// is drawn a row bigger; a leg lifted behind him is short, its paw hanging dark under the knee.
// legs: his right leg first (screen left). hip, kn = knee, (x, y) = where the sole lands, f = the paw (front, fwd, tip, hang).
// armC: the cleaver arm, on screen right. gun: the gun arm, on screen left (it stays on the aim). tails: two ribbons, five points each.
import { RUN, runRibbon } from './beat.js';

const leg = (hip, kn, x, y, f = 'front', mirror = false, far = false) => ({ hip, kn, x, y, f, mirror, far });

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

// ---- typed variants for the front. A tilted head or a leaning torso is a new map, never a rotation. The lit edge stays on screen left.
/** Su = chin up (a blow taken, the top of the backhand): the nose rides up, more white jaw under it. Sd = bowed (a lunge, a barge): more
 *  crown, the face shortened, the nose at the bottom. ax, ay = the neck point */
export const HEADS = {
  Su: { ax: 7, ay: 10, m: [
    '..wM.......wM..',
    '.wMMMWWWWWwMMM.',
    '.MMMMWWWWWMMMM.',
    'WWMMMeMWMeMMMwm',
    'WwwMMMMWMMMMwwm',
    'WwwwwMMnMMwwwwm',
    '.wwwwwnnnwwwwm.',
    '.wwwwwwnwwwwwm.',
    '.wwwwwwwwwwwwm.',
    '..wwwwwwwwwwm..',
    '...mmwwwwwmm...',
    '.....mmmmm.....',
  ] },
  Sd: { ax: 7, ay: 8, m: [
    '....wWWWWWw....',
    '.wMwWWWWWWWwMw.',
    '.MMMwWWWWWwMMM.',
    'wMMMMwWWWwMMMMm',
    'WwMMMMWWWMMMMwm',
    'WwwMMeMWMeMMwwm',
    'WwwwwMMWMMwwwwm',
    '.wwwwwMnMwwwwm.',
    '..mwwwnnnwwmm..',
    '....mmmnmmm....',
  ] },
};
/** torsos from the front, 16 wide on the standing column (ax 8). tl / tr = the chest turned to screen left / right (the vest's opening
 *  slides that way); lo = crouched, a row shorter, the rump wider; hi = stretched up, a row taller; sh = the barge, the right shoulder
 *  thrown forward and dropped, the opening pulled hard right */
export const TORSOS = {
  tl: { ax: 8, m: [
    '....lllllllll...',
    '..Llkkkklllllj..',
    '.LLlkkkkllllljj.',
    '.Lllkkklllllljj.',
    'LLllkklllllllljj',
    'Lllkklllllllljjj',
    'Llllllllllllljjj',
    'jjjjggjjjjjjgjjj',
    'Fffffffffffffkkk',
    '.Ffffffffffffkk.',
    '..fkkkkfffffffk.',
  ] },
  tr: { ax: 8, m: [
    '...lllllllll....',
    '..LLllllkkkklj..',
    '.LLllllllkkkkjj.',
    '.Llllllllkkkljj.',
    'LLllllllllkkljjj',
    'Llllllllllkklljj',
    'Llllllllllllljjj',
    'jjgjjjjjjggjjjjj',
    'Fffffffffffffkkk',
    '.Ffffffffffffkk.',
    '..ffffffkkkkfk..',
  ] },
  lo: { ax: 8, m: [
    '....llllllll....',
    '..LLllkkkklllj..',
    '.LLlllkkkkllljj.',
    'LLllllkkkklllljj',
    'Llllllkkklllljjj',
    'Llllllllllllljjj',
    'jjgjjjjggjjjjjjj',
    'Fffffffffffffkkk',
    'Fffffffffffffkkk',
    '.fffffkkkkffffk.',
  ] },
  hi: { ax: 8, m: [
    '....llllllll....',
    '..LLllkkkklllj..',
    '.LLlllkkkkllljj.',
    '.Lllllkkkkllljj.',
    '.Lllllkkkkllljj.',
    'LLlllllkklllljjj',
    'Lllllllkkllllljj',
    'Llllllllllllljjj',
    'jjgjjjjggjjjjjjj',
    'Fffffffffffffkkk',
    '.Ffffffffffffkk.',
    '..ffffkkkkfffk..',
  ] },
  sh: { ax: 8, m: [
    '.........lllj...',
    '........Llllljj.',
    '..llllllLlkkkljj',
    '.LLllllllkkkkljj',
    'LLlllllllkkklljj',
    'Lllllllllkkklljj',
    'Llllllllllkklljj',
    'Llllllllllllljjj',
    'jjgjjjjjjjggjjjj',
    'Fffffffffffffkkk',
    '.Ffffffffffffkk.',
    '..fffffffkkkkk..',
  ] },
};

// ---- the second swing, the backhand: from low on screen left, under and across to the right and up. It RISES: the impact is the
// tallest drawing he has (chin up, up on his toes, the stepping paw low on the screen). His left paw (screen right) steps this time.
export const swing2 = [
  { // coil: still low from the first blow, twisted toward screen left and bowed over the blade, which hangs low and out on that side
    head: [-2, -19, 'Sd'], collar: [-1, -20], torso: [-1, -18, 'tl'],
    legs: [leg([3, -8], [6, -4], 5, 0, 'front', true), leg([-5, -8], [-8, -4], -6, 1)],
    swing: { sh: [5, -16], pv: [1, -8], off: 115, reach: 6, stage: -1, layer: 'front' }, gun: { sh: [-9, -16], pv: [-10, -14] },
    tails: [[[4, -20], [8, -19], [11, -17], [13, -14], [14, -11]], [[4, -19], [7, -17], [9, -14], [10, -11], [10, -8]]],
  },
  { // strike: unwinding up and to screen right, the left paw (screen right) stepping toward the camera; the ribbons still hang low
    head: [1, -21], collar: [1, -22], torso: [1, -20, 'tr'],
    legs: [leg([-4, -10], [-5, -5], -5, 0, 'tip'), leg([4, -10], [6, -5], 6, 2, 'fwd', true)],
    swing: { sh: [7, -18], pv: [3, -15], off: -60, reach: 8, stage: 0, layer: 'front' }, gun: { sh: [-7, -18], pv: [-8, -16] },
    tails: [[[5, -22], [9, -21], [12, -19], [15, -17], [17, -14]], [[5, -21], [8, -19], [10, -16], [11, -13], [11, -10]]],
  },
  { // impact, held: the tallest cel. Up on the back toes, chest open, chin up, the blade out level at shoulder height; ribbons fly up
    head: [1, -24, 'Su'], collar: [1, -25], torso: [1, -23, 'hi'],
    legs: [leg([-4, -12], [-5, -6], -5, 0, 'tip'), leg([4, -12], [6, -6], 6, 2, 'fwd', true)],
    swing: { sh: [7, -21], pv: [3, -18], off: -75, reach: 8, stage: 1, layer: 'front' }, gun: { sh: [-7, -21], pv: [-8, -19] },
    tails: [[[5, -25], [8, -28], [10, -31], [11, -34], [11, -37]], [[5, -24], [9, -26], [12, -28], [14, -30], [15, -33]]],
  },
  { // follow through: sinking onto the stepped paw, the blade carried on over and up behind his shoulder; the ribbons overshoot inward
    head: [2, -22], collar: [1, -23], torso: [1, -21, 'tr'],
    legs: [leg([-4, -11], [-6, -6], -5, 0), leg([4, -11], [7, -6], 6, 2, 'fwd', true)],
    swing: { sh: [7, -19], pv: [4, -19], off: -95, reach: 6, stage: 2, layer: 'back' }, gun: { sh: [-7, -19], pv: [-8, -17] },
    tails: [[[5, -23], [7, -27], [8, -31], [7, -35], [5, -38]], [[5, -22], [9, -25], [12, -28], [13, -32], [13, -35]]],
  },
  { // recover: the ready crouch, the stepped paw half back, the cleaver carried high and out
    head: [0, -21], collar: [0, -22], torso: [0, -20],
    legs: [leg([-4, -10], [-6, -5], -5, 0), leg([3, -10], [5, -5], 5, 1, 'front', true)],
    armC: { p: [[7, -18], [10, -15], [10, -12]] }, cleaver: 62, gun: { sh: [-8, -18], pv: [-9, -16] },
    tails: [[[5, -22], [9, -23], [12, -22], [14, -19], [14, -16]], [[5, -21], [8, -20], [11, -18], [12, -15], [12, -12]]],
  },
];

// ---- the third swing, the heavy one: hauled up high on screen right, round down across his front, finishing wide and low on screen
// left. The biggest wind-up (tall, up the screen, the right paw lifted) and the lowest impact of the three.
export const swing3 = [
  { // coil: wound back and TALL, up the screen, weight on the left paw (screen right), the right knee lifted; the cleaver high on the right
    head: [1, -25], collar: [1, -26], torso: [1, -24, 'hi'],
    legs: [leg([4, -13], [5, -7], 4, -1, 'front', true), leg([-3, -13], [-6, -9], -5, -5, 'hang')],
    swing: { sh: [7, -22], pv: [9, -26], off: -150, reach: 5, stage: -1, layer: 'back' }, gun: { sh: [-7, -22], pv: [-8, -20] },
    tails: [[[5, -26], [8, -24], [10, -21], [11, -18], [11, -15]], [[5, -25], [7, -22], [8, -19], [8, -16], [7, -13]]],
  },
  { // strike: thrown down the screen behind the blow, bowed, the right paw landing far forward; the blade already round and out left
    head: [-3, -16, 'Sd'], collar: [-2, -18], torso: [-2, -17, 'tl'],
    legs: [leg([3, -7], [7, -3], 6, 0, 'tip', true, true), leg([-5, -7], [-10, -3], -8, 4, 'fwd')],
    swing: { sh: [4, -15], pv: [-3, -9], off: 100, reach: 9, stage: 0, layer: 'front' }, gun: { sh: [-10, -15], pv: [-11, -13] },
    tails: [[[3, -18], [7, -20], [11, -23], [14, -26], [16, -30]], [[3, -17], [7, -18], [11, -18], [14, -17], [17, -15]]],
  },
  { // impact, held: the lowest drawing he has, a deep crouch over the forward paw, the blade low and wide on screen left
    head: [-3, -13, 'Sd'], collar: [-2, -15], torso: [-2, -14, 'lo'],
    legs: [leg([3, -5], [7, -3], 6, 0, 'tip', true, true), leg([-5, -5], [-11, -2], -8, 4, 'fwd')],
    swing: { sh: [4, -12], pv: [-4, -5], off: 115, reach: 9, stage: 1, layer: 'front' }, gun: { sh: [-10, -12], pv: [-11, -10] },
    tails: [[[3, -15], [5, -19], [6, -23], [6, -27], [5, -31]], [[3, -14], [6, -17], [9, -20], [11, -23], [12, -26]]],
  },
  { // follow through, held: he stays low and lifts his head, the blade drags on up the left side; the ribbons whip over his head
    head: [-2, -14], collar: [-1, -16], torso: [-1, -15, 'lo'],
    legs: [leg([3, -6], [7, -3], 6, 0, 'front', true, true), leg([-5, -6], [-10, -3], -8, 4, 'fwd')],
    swing: { sh: [4, -13], pv: [-3, -7], off: 130, reach: 6, stage: 2, layer: 'front' }, gun: { sh: [-9, -13], pv: [-10, -11] },
    tails: [[[4, -16], [5, -22], [3, -26], [-1, -28], [-5, -28]], [[4, -15], [8, -17], [11, -20], [13, -23], [14, -26]]],
  },
  { // recover: rising to the ready crouch, leaning a pixel to screen left, the forward paw half way back
    head: [-1, -20], collar: [-1, -22], torso: [-1, -19],
    legs: [leg([3, -9], [5, -5], 4, 0, 'front', true), leg([-5, -9], [-7, -5], -6, 2)],
    armC: { p: [[6, -17], [9, -14], [10, -11]] }, cleaver: 75, gun: { sh: [-9, -17], pv: [-10, -15] },
    tails: [[[4, -20], [8, -22], [11, -22], [13, -20], [14, -17]], [[4, -19], [8, -19], [10, -17], [11, -14], [11, -11]]],
  },
];

// ---- hurt: the blow comes from the front, so he is thrown UP the screen (smaller), chin up, off his right paw, the cleaver arm flung
// out high; the ribbons are left where he was and point down the screen. Then the stagger: crouched on the back paw, head coming forward.
export const hurt = [
  {
    head: [1, -26, 'Su'], collar: [0, -27], torso: [0, -25, 'tl'],
    legs: [leg([3, -15], [4, -8], 4, -2, 'tip', true), leg([-4, -15], [-6, -10], -6, -5, 'hang')],
    armC: { p: [[7, -23], [11, -25], [14, -28]] }, cleaver: 310, gun: { sh: [-8, -23], pv: [-9, -21] },
    tails: [[[5, -27], [8, -24], [9, -20], [10, -16], [10, -12]], [[5, -26], [7, -22], [7, -18], [6, -14], [5, -10]]],
  },
  {
    head: [-1, -19, 'Sd'], collar: [0, -21], torso: [0, -19, 'lo'],
    legs: [leg([3, -10], [6, -5], 5, -1, 'front', true), leg([-4, -10], [-7, -5], -6, 0)],
    armC: { p: [[7, -17], [10, -14], [12, -12]] }, cleaver: 30, gun: { sh: [-8, -17], pv: [-9, -15] },
    tails: [[[5, -21], [9, -23], [12, -25], [14, -27], [15, -30]], [[5, -20], [9, -20], [12, -21], [15, -21], [17, -20]]],
  },
];

// ---- shove: a shoulder barge toward the camera. Dip and turn, then the right shoulder (screen right) is thrown forward and down with the
// head tucked behind it, the stepping paw low on the screen, the cleaver paw punched out ahead; then rising, the paw coming back.
export const shove = [
  {
    head: [-1, -21], collar: [1, -22], torso: [1, -20, 'tr'],
    legs: [leg([-4, -10], [-6, -5], -5, -1), leg([3, -10], [5, -5], 4, 0, 'front', true)],
    armC: { p: [[6, -17], [9, -15], [9, -12]] }, cleaver: 68, gun: { sh: [-7, -18], pv: [-8, -16] },
    tails: [[[5, -22], [8, -24], [11, -25], [13, -24], [15, -22]], [[5, -21], [8, -21], [11, -20], [13, -18], [14, -16]]],
  },
  {
    head: [-4, -14, 'Sd'], collar: [-1, -16], torso: [2, -18, 'sh'],
    legs: [leg([-4, -6], [-5, -3], -5, 0, 'tip', false, true), leg([3, -6], [7, -2], 6, 4, 'fwd', true)],
    armC: { p: [[8, -15], [11, -10], [10, -6]] }, cleaver: 60, gun: { sh: [-6, -14], pv: [-7, -12] },
    tails: [[[4, -18], [6, -22], [8, -26], [9, -30], [9, -34]], [[4, -17], [8, -20], [11, -23], [13, -26], [14, -29]]],
  },
  {
    head: [0, -20], collar: [0, -21], torso: [0, -19, 'tr'],
    legs: [leg([-4, -9], [-5, -5], -5, 0), leg([3, -9], [6, -5], 5, 2, 'fwd', true)],
    armC: { p: [[7, -17], [10, -14], [11, -11]] }, cleaver: 48, gun: { sh: [-8, -17], pv: [-9, -15] },
    tails: [[[5, -21], [9, -24], [12, -27], [13, -30], [12, -33]], [[5, -20], [9, -22], [13, -23], [15, -22], [16, -20]]],
  },
];
