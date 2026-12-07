// The intern facing S (towards the camera): his own maps and whole poses.
// From the front the read is a small face between two big ears with the tank's shoulders rising behind his head.
export const view = 'S';
export const ORDER = ['tail', 'tank', 'strings', 'legF', 'legN', 'torso', 'apron', 'hose', 'armF', 'armN', 'nozzle', 'head', 'stars'];

export const HEAD = {
  rest: { a: [6, 9], m: [
    '........fff.W',
    '.fff...fpppfW',
    'fpppf..fpPpf.',
    'fpPpfFFfpppf.',
    'fppfFFFFfppf.',
    '.ffFFFFFFff..',
    '..FeFFFFeFf..',
    '..fFFFFFFfk..',
    '...ffFPFfk...',
    '....kkPkk....',
  ] },
  // looking back over his right shoulder at the tank: the snout swung to screen left, one eye showing
  look: { a: [6, 8], m: [
    '.fff....fff..',
    'fpppf..fpppf.',
    'fpPpfFFfpPpf.',
    '.fpfFFFFfppf.',
    'PFFFeFFFFff..',
    'pFFFFFFFFfk..',
    '.fffFFFFffk..',
    '..kffffffk...',
    '....kkkkk....',
  ] },
  // thrown back: chin up, the nose high, the ears blown back
  up: { a: [6, 7], m: [
    '.fff.....fff.',
    'fpppf...fpppf',
    'fppfFFPFFfppf',
    '.ffFFeFeFFff.',
    '..fFFFFFFFf..',
    '..fFFFFFFFk..',
    '..ffFFFFffk..',
    '...kffffkk...',
  ] },
  // ears pressed flat out to the sides under his paws, eyes screwed shut
  cover: { a: [6, 7], m: [
    'ff.........ff',
    'fppf.....fppf',
    '.fppFFFFFppf.',
    '..fFFFFFFFf..',
    '..FkkFFkkFf..',
    '..fFFFFFFfk..',
    '...ffFPFfk...',
    '....kkPkk....',
  ] },
  daze: { a: [6, 9], m: [
    '........fff.W',
    '.fff...fpppfW',
    'fpppf..fpPpf.',
    'fpPpfFFfpppf.',
    'fppfFFFFfppf.',
    '.ffFFFFFFff..',
    '..kkFFFFkkf..',
    '..fFFFFFFfk..',
    '...ffFPFfk...',
    '....kkPkk....',
    '......p......',
  ] },
};
export const TORSO = {
  rest: { a: [4, 7], m: [
    '..hFFFh..',
    '.fhFFFhf.',
    'fFhFFFhff',
    'fFFFFFfff',
    'fFFFFffff',
    'fFFFfffkk',
    '.fffffkk.',
    '..kkkkk..',
  ] },
  // bent double towards the camera: shorter, the straps pulled forward
  hunch: { a: [4, 5], m: [
    '.fhFFFhf.',
    'fFhFFFhff',
    'fFFFFFfff',
    'fFFFffffk',
    '.fffffkk.',
    '..kkkkk..',
  ] },
};
export const APRON = {
  hang: { a: [4, 0], m: [
    't.AAAA.t.',
    '.tAABAt..',
    '..AAbbA..',
    '..AAAAa..',
    'ttAAAAatt',
    '.AAAAAAa.',
    '.AAAAAAa.',
    'AAAAAAAaa',
    'AAAAAAAaa',
    'AAAAAaaa.',
  ] },
  swayR: { a: [4, 0], m: [
    't.AAAA.t.',
    '.tAABAt..',
    '..AAbbA..',
    '..AAAAa..',
    'ttAAAAatt',
    '.AAAAAAa.',
    '..AAAAAAa',
    '.AAAAAAAa',
    '.AAAAAAAa',
    '..AAAAaaa',
  ] },
  swayL: { a: [4, 0], m: [
    't.AAAA.t.',
    '.tAABAt..',
    '..AAbbA..',
    '..AAAAa..',
    'ttAAAAatt',
    '.AAAAAAa.',
    'AAAAAAa..',
    'AAAAAAAa.',
    'AAAAAAAa.',
    'AAAAaaa..',
  ] },
};
export const TANK = {
  // front: the dome over his head, the shoulder straps (a) running up it; two single-row brass bands; sw1-sw3 the whistle's swell,
  // each typed: the glass bulges past the bands, which stay the width they were
  rest: { a: [7, 14], sy: 8, v: [7, -1], d: [1, 12], m: [
    '....gGGgggh....',
    '..gGagggaghhh..',
    '.gGgaggggaghh..',
    '.Gggaggggagghh.',
    'gGggaggggaggghh',
    'BBBBBBBBBBBBBbb',
    'Ggggggggggggghh',
    'gGgggggggggghhh',
    'ggggggggggggghh',
    'ggggggggggggghh',
    'BBBBBBBBBBBBBbb',
    'gggggggggggghhh',
    '.ggggggggggghh.',
    '..gggggggghhh..',
    '....hhhhhhh....',
  ] },
  sw1: { a: [8, 15], sy: 8, v: [8, -1], d: [1, 13], m: [
    '.....gGGgggh.....',
    '...gGagggaghhh...',
    '.gGggaggggaghhh..',
    '.Gggggaggggagghh.',
    'gGggggaggggaggghh',
    'ggggggggggggggghh',
    '.BBBBBBBBBBBBBbb.',
    'Gggggggggggggghhh',
    'gGgggggggggggghhh',
    'ggggggggggggggghh',
    'ggggggggggggggghh',
    '.BBBBBBBBBBBBBbb.',
    'gggggggggggggghhh',
    '.gggggggggggghhh.',
    '...gggggggghhh...',
    '.....hhhhhhh.....',
  ] },
  sw2: { a: [9, 16], sy: 8, v: [9, -1], d: [1, 14], m: [
    '......gGGgggh......',
    '...gGgagggagghhh...',
    '..gGggaggggagghhh..',
    '.gGgggaggggaggghh..',
    'gGggggaggggagggghh.',
    'Gggggggggggggggghhh',
    '.BBBBBBBBBBBBBBBbb.',
    'Gggggggggggggggghhh',
    'gGggggggggggggghhhh',
    'ggggggggggggggggghh',
    'ggggggggggggggggghh',
    'ggggggggggggggggghh',
    '.BBBBBBBBBBBBBBBbb.',
    'ggggggggggggggggghh',
    '.gggggggggggggghhh.',
    '...gggggggggghhh...',
    '......hhhhhhh......',
  ] },
  sw3: { a: [10, 17], sy: 9, v: [10, -1], d: [1, 15], m: [
    '.......gGGgggh.......',
    '....gGgagggagghhh....',
    '..gGgggaggggagghhh...',
    '.gGggggaggggaggghh...',
    'gGgggggaggggagggghh..',
    'Ggggggggggggggggggghh',
    'gGggggggggggggggghhhh',
    '..BBBBBBBBBBBBBBBbb..',
    'Ggggggggggggggggghhhh',
    'gGgggggggggggggggghhh',
    'ggggggggggggggggggghh',
    'ggggggggggggggggggghh',
    'ggggggggggggggggggghh',
    '..BBBBBBBBBBBBBBBbb..',
    'ggggggggggggggggghhhh',
    '.ggggggggggggggggghh.',
    '...gggggggggggghhh...',
    '.......hhhhhhh.......',
  ] },
};
export const FOOT = {
  flat: { a: [1, 0], m: ['PP.', 'ppp'] },
  toe: { a: [1, 0], m: ['PP', 'p.'] },
  sole: { a: [1, 1], m: ['pPp', 'PPp', 'pp.'] },
};
export const PAW = { grip: { a: [0, 0], m: ['PP', 'pp'] } };

export const STAND = {
  head: [0, -11], torso: [0, -5], apron: [0, -12, 'hang'],
  tank: [0, -8], level: 5, tilt: 0, valve: 'rest',
  legs: [{ hip: [-2, -6], knee: [-2, -4], ankle: [-3, -2], f: 'flat' }, { hip: [2, -6], knee: [2, -4], ankle: [2, -2], f: 'flat', mirror: true }],
  arms: [{ sh: [-4, -10], el: [-6, -8], paw: [-5, -6], f: 'grip' }, { sh: [4, -10], el: [6, -8], paw: [5, -6], f: 'grip' }],
  nozzle: [-5, -4, 'd'],
  hose: [[-6, -10], [-7, -7], [-6, -5]],
  tail: [[1, -4], [5, -2], [9, -2], [12, -4], [12, -7]],
};

// ---- the clips, cel by cel. Every number is typed; nothing interpolates between poses. ------------------------------------------------
import { DOWN } from '../maps.js';
const L = (hip, knee, ankle, f, far = false, mirror = false) => ({ hip, knee, ankle, f, far, mirror });
const up = (q, dy, dx = 0) => [q[0] + dx, q[1] + dy];
const st = STAND;

// idle: 0 stand; 1 he sinks a pixel, the tank has not followed (the liquid rocks left), the tail tip lifts; 2 the tank lands late, he
// looks back over his shoulder at it, the hem swings; 3 face front again, the tail flicks the other way.
export const idle = [0, 1, 2, 3].map((i) => {
  const b = [0, 1, 0, 0][i], t = [0, 0, 1, 0][i];
  return {
    head: [0, -11 + b, ['rest', 'rest', 'look', 'rest'][i]], torso: [0, -5 + b], apron: [0, -12 + b, ['hang', 'hang', 'swayL', 'swayR'][i]],
    tank: [0, -8 + t], tilt: [0, -1, 1, 0][i],
    arms: st.arms.map((a) => ({ ...a, sh: up(a.sh, b), el: up(a.el, b), paw: up(a.paw, b) })), nozzle: [-5, -4 + b, 'd'],
    hose: [[-6, -10 + t], [-7, -7], [-6, -5 + b]],
    tail: [[1, -4], [5, -2], [9, -2], [12 - [0, 0, 1, 0][i], -4 - [0, 1, 1, 0][i]], [12 + [0, -1, -3, 2][i], -7 - [0, 1, 0, 0][i]]],
  };
});

// run, towards the camera: 0 contact (his left foot lands, low and near), 1 gather (both under him, the body lowest, the tank still up),
// 2 stretch (both off the ground, the tank lands on his shoulders), 3..5 the right foot. The liquid rocks side to side with the steps.
const STEP = [[0, 1], [0, 0], [0, -2], [0, -3], [0, -3], [0, -1]];
const RB = [0, 2, -1, 0, 2, -1], RT = [-2, 1, 2, -2, 1, 2];
export const run = [0, 1, 2, 3, 4, 5].map((i) => {
  const b = RB[i], tb = RT[i], ft = (ph, x) => [x + STEP[ph][0], -2 + STEP[ph][1]];
  const lf = ft(i, -3), rf = ft((i + 3) % 6, 2), pump = [1, 0, -1, -1, 0, 1][i];
  return {
    head: [0, -9 + [-1, 0, 2, -1, 0, 2][i]], torso: [0, -4 + b, 'hunch'], apron: [0, -10 + b, ['swayR', 'hang', 'swayL', 'swayL', 'hang', 'swayR'][i]],
    tank: [0, -9 + tb], tilt: [1, 0, -1, -1, 0, 1][i], level: 5,
    legs: [L([-2, -5 + b], [-2, Math.min(-3, lf[1] - 1)], lf, lf[1] < -2 ? 'toe' : 'flat'), L([2, -5 + b], [2, Math.min(-3, rf[1] - 1)], rf, rf[1] < -2 ? 'toe' : 'flat', false, true)],
    arms: [{ sh: [-4, -8 + b], el: [-6, -6 + b + pump], paw: [-4, -4 + b + pump], f: 'grip' }, { sh: [4, -8 + b], el: [6, -6 + b - pump], paw: [5, -5 + b - pump], f: 'grip' }],
    nozzle: [-4, -2 + b + pump, 'd'], hose: [[-6, -10 + tb], [-7, -6 + b], [-5, -4 + b + pump]],
    tail: [[0, -3], [3, -3], [6 + pump, -4], [8 + 2 * pump, -6], [9 + 3 * pump, -9]],
    shadow: [[-5, -1, 10, 2]],
  };
});

// whistle: 0 skid: heels dug in, leaning back, the tank thrown down over his shoulders; 1 looks back over his shoulder at it, the liquid
// boils; 2 swell 1, the valve hot, paws up off the wand; 3 swell 2, the jet strobes, he crouches; 4 swell 3, paws clamped over his ears;
// 5 swell 3, the tank shaking 2 px, the jet strobes.
const WB = [0, 0, 1, 2, 3, 3];
export const whistle = [0, 1, 2, 3, 4, 5].map((i) => {
  const d = WB[i];
  const arms = i <= 1 ? st.arms
    : i === 2 ? [{ sh: [-4, -9], el: [-6, -10], paw: [-5, -12], f: 'grip' }, { sh: [4, -9], el: [6, -10], paw: [5, -12], f: 'grip' }]
    : i === 3 ? [{ sh: [-4, -8], el: [-7, -10], paw: [-6, -13], f: 'grip' }, { sh: [4, -8], el: [7, -10], paw: [6, -13], f: 'grip' }]
    : [{ sh: [-4, -7], el: [-7, -9], paw: [-7, -12], f: 'grip' }, { sh: [4, -7], el: [7, -9], paw: [6, -12], f: 'grip' }];
  return {
    order: i >= 2 ? ['tail', 'tank', 'legF', 'legN', 'torso', 'apron', 'hose', 'nozzle', 'head', 'armF', 'armN', 'stars'] : undefined,
    head: i === 0 ? [0, -12, 'up'] : i <= 2 ? [0, -11 + d, 'look'] : i === 3 ? [0, -9, 'rest'] : [0, -8, 'cover'],
    torso: [0, -5 + d], apron: [0, -12 + d, ['swayL', 'hang', 'hang', 'swayR', 'hang', 'swayL'][i]],
    tank: [[0, -6], [0, -8], [0, -8 + d], [0, -8 + d], [0, -8 + d], [-2, -8 + d]][i].concat(['rest', [0, 0, 1, 2, 3, 3][i]]),
    level: [6, 6, 6, 7, 8, 8][i], tilt: [0, 0, 0, 0, 0, 0][i], boil: [0, 1, 2, 1, 2, 1][i],
    valve: ['rest', 'rest', 'hot', 'hot2', 'hot', 'hot2'][i],
    legs: i === 0 ? [L([-2, -6], [-3, -3], [-4, 0], 'sole'), L([2, -6], [3, -3], [3, 0], 'sole', false, true)]
      : [L([-2, -6 + d], [-3, -4 + (d >> 1)], [-3, -2], 'flat'), L([2, -6 + d], [3, -4 + (d >> 1)], [2, -2], 'flat', false, true)],
    arms, nozzle: i <= 1 ? [-5, -4, 'd'] : [-6 + (i & 1), -2, 'd'],
    hose: i <= 1 ? [[-6, i ? -10 : -8], [-7, -7], [-6, -5]] : [[-6, -10 + d], [-8, -6], [-6 + (i & 1), -3]],
    tail: [[1, -4 + (d >> 1)], [5, -2], [9, -2], [12, -4 - (i & 1)], [12 + (i & 1) * 2, -7 - (i & 1)]],
  };
});

// hurt: 0 the flash: thrown back up the screen, chin up, paws flung; 1 bowled over backwards onto the tank: sat on it, feet in the air
// towards the camera, soles showing.
export const hurt = [
  { head: [0, -14, 'up'], torso: [0, -8], apron: [0, -15, 'swayR'], tank: [0, -11], tilt: 1, fx: 'flash',
    legs: [L([-2, -9], [-3, -6], [-4, -4], 'toe'), L([2, -9], [3, -6], [3, -4], 'toe', false, true)],
    arms: [{ sh: [-4, -13], el: [-7, -15], paw: [-8, -17], f: 'grip' }, { sh: [4, -13], el: [7, -15], paw: [8, -17], f: 'grip' }],
    nozzle: [-6, -6, 'd'], hose: [[-6, -13], [-8, -9], [-6, -6]], tail: [[1, -7], [5, -6], [8, -8], [10, -11], [10, -14]], shadow: [[-5, -4, 10, 2]] },
  { order: ['tail', 'tank', 'torso', 'apron', 'hose', 'nozzle', 'armF', 'armN', 'head', 'legF', 'legN'],
    head: [0, -8, 'up'], torso: [0, -3], apron: [0, -10, 'hang'], tank: [0, -4], tilt: -2, valve: 'open',
    legs: [L([-2, -4], [-4, -3], [-5, -1], 'sole'), L([2, -4], [4, -3], [4, -1], 'sole', false, true)],
    arms: [{ sh: [-4, -8], el: [-7, -7], paw: [-8, -5], f: 'grip' }, { sh: [4, -8], el: [7, -7], paw: [8, -5], f: 'grip' }],
    nozzle: [-9, -3, 'd'], hose: [[-6, -6], [-9, -5], [-9, -3]], tail: [[2, -3], [6, -2], [10, -2], [13, -3], [15, -5]], shadow: [[-7, -2, 14, 3]] },
];

// stun: sat down with his feet out towards the camera, the tank set down behind him; stars wheel; the valve cap rattles, the liquid rocks.
export const stun = [0, 1].map((i) => ({
  order: ['tail', 'tank', 'torso', 'apron', 'hose', 'nozzle', 'legF', 'legN', 'armF', 'armN', 'head', 'stars'],
  head: [0, -8 + i, 'daze'], torso: [0, -2], apron: [0, -9, i ? 'swayL' : 'swayR'], tank: [0, -4], tilt: i ? 1 : -1, valve: i ? 'open' : 'rest',
  legs: [L([-2, -3], [-3, -2], [-4, 0], 'sole'), L([2, -3], [3, -2], [3, 0], 'sole', false, true)],
  arms: [{ sh: [-4, -7], el: [-6, -5], paw: [-5, -3], f: 'grip' }, { sh: [4, -7], el: [6, -5], paw: [5, -3], f: 'grip' }],
  nozzle: [-7, -1, 'd'], hose: [[-6, -6], [-8, -4], [-7, -1]], tail: [[2, -3], [6, -2], [10, -2], [13, -3], [14 - i * 2, -5]],
  stars: [0, -20, i ? 'b' : 'a'], shadow: [[-7, -2, 14, 3]],
}));

// die: thrown back up the screen (away from the camera). 0 in the air, limbs flung; 1 tumbling, curled; 2 a quarter turn on, about to
// land; 3 lands flat across the screen, lower and flatter than he stood; 4 the ear flops: the twitch, held.
const NONE = { tank: null, hose: null, nozzle: null, apron: null, legs: [], arms: [], fx: 'soot' };
export const die = [
  { ...NONE, head: [0, -18, 'up'], torso: [0, -12], apron: [0, -19, 'swayL'], order: ['tail', 'legF', 'legN', 'torso', 'apron', 'armF', 'armN', 'head'],
    legs: [L([-2, -13], [-4, -11], [-5, -9], 'sole'), L([2, -13], [4, -11], [4, -9], 'sole', false, true)],
    arms: [{ sh: [-4, -17], el: [-7, -19], paw: [-8, -21], f: 'grip' }, { sh: [4, -17], el: [7, -19], paw: [8, -21], f: 'grip' }],
    tail: [[1, -12], [5, -12], [8, -14], [9, -17], [8, -20]], shadow: [[-4, -6, 8, 1]], sock: { head: [0, -25], feet: [[-5, -9], [4, -9]] } },
  { ...NONE, whole: { map: DOWN.ball, at: [0, -15] }, tail: [[-3, -18], [-6, -20], [-9, -19], [-11, -16]], order: ['tail', 'whole'],
    shadow: [[-3, -9, 7, 1]], sock: { head: [0, -22], feet: [[0, -9]] } },
  { ...NONE, whole: { map: DOWN.ball2, at: [1, -11] }, tail: [[4, -13], [7, -15], [10, -14], [12, -11]], order: ['tail', 'whole'],
    shadow: [[-3, -10, 9, 2]], sock: { head: [3, -11], feet: [[1, -18]] } },
  { ...NONE, whole: { map: DOWN.flat, at: [0, -10], mirror: true }, tail: [[8, -12], [12, -12], [15, -11], [17, -13]], order: ['tail', 'whole'],
    shadow: [[-8, -10, 18, 1]], sock: { head: [-6, -15], feet: [[3, -10], [-1, -10]] } },
  { ...NONE, whole: { map: DOWN.flat2, at: [0, -10], mirror: true }, tail: [[8, -12], [12, -11], [15, -11], [17, -11]], order: ['tail', 'whole'],
    shadow: [[-8, -10, 18, 1]], sock: { head: [-6, -14], feet: [[3, -10], [-1, -10]] } },
];
