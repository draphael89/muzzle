// The intern facing NE (three-quarter away): his own maps and whole poses. Not the back view nudged: the tank sits down and to the left
// of him (it is on the camera side), the head shows behind its top right with both ear backs and a sliver of snout, the gauge is
// edge-on at the tank's right, and the tail runs out to the lower left.
export const view = 'NE';
export const ORDER = ['head', 'armF', 'armN', 'legF', 'legN', 'torso', 'hose', 'tank', 'strings', 'tail', 'stars'];

export const HEAD = {
  rest: { a: [5, 8], m: [
    '.ppp...ppp...',
    'pPPpp.pPPpp..',
    'pPppfFfpPpp..',
    '.ppFFFFFppfff',
    '..fFFFFFfffFk',
    '..fFFFFFffffP',
    '...ffFFffffk.',
    '...kffffffk..',
    '....kkkkkk...',
  ] },
  // looking back over his right shoulder: the snout and an eye come round to the right of the skull
  look: { a: [5, 8], m: [
    '.ppp...ppp...',
    'pPPpp.pPPpp..',
    'pPppfFfpPpp..',
    '.ppFFFFFppfeF',
    '..fFFFFFfffPP',
    '..fFFFFFffffP',
    '...ffFFffffk.',
    '...kffffffk..',
    '....kkkkkk...',
  ] },
  cover: { a: [5, 6], m: [
    'pp.....pp....',
    'pPpp..ppPp...',
    '.ppfFFfpp.fF.',
    '..fFFFFFfffFk',
    '..fFFFFFffffP',
    '...ffFFffffk.',
    '....kkkkkk...',
  ] },
};
export const TORSO = {
  rest: { a: [4, 7], m: [
    '..fFFFf..',
    '.fFFFFFf.',
    'fFFFFFfff',
    'fFFFFFfff',
    'fFFFFffff',
    'fFFFfffkk',
    '.fffffkk.',
    '..kkkkk..',
  ] },
};
export const APRON = {};
export const TANK = {
  // round 2, three-quarter back: the tin is on the camera side, low and to the left of him; his head and both ears stand clear above
  // it. The straps come up off its top over his shoulders, the brass clasp on the band, the gauge edge-on at its right, the valve on its
  // right shoulder. sw1-sw3 typed: the tin bulges round the band.
  rest: { a: [4, 10], v: [5, 0], g: [8, 3], gm: 'edge', d: [7, 9], m: [
    '...o...o.',
    '..ggghq..',
    '.gggggghq',
    'ggggggghq',
    'tBBtttttq',
    'tbbtttttq',
    'ggggggghq',
    'ggggggghq',
    'ggggggghq',
    '.gggggghq',
    '..qqqqq..',
  ] },
  sw1: { a: [6, 11], v: [9, 1], g: [11, 3], gm: 'edge', d: [10, 10], m: [
    '....o...o....',
    '..oogggggghq.',
    '.gogggggghhq.',
    'ggggggggghhhq',
    'ggggggggghhhq',
    '.ttBBttttttq.',
    '.ttbbttttttq.',
    'ggggggggghhhq',
    'ggggggggghhhq',
    'ggggggggghhhq',
    '.gggggggghhq.',
    '...qqqqqqq...',
  ] },
  sw2: { a: [7, 13], v: [11, 1], g: [13, 4], gm: 'edge', d: [12, 12], m: [
    '.....o...o.....',
    '...oogggggghq..',
    '.gogggggggghhq.',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    '..ttBBtttttqq..',
    '..ttbbtttttqq..',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    '.gggggggggghhq.',
    '...gggggghhq...',
    '....qqqqqqq....',
  ] },
  sw3: { a: [8, 14], v: [12, 1], g: [15, 5], gm: 'edge', d: [14, 13], m: [
    '......o...o......',
    '....oogggggghq...',
    '..gogggggggghhq..',
    '.ggggggggggghhhq.',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    '...ttBBttttttq...',
    '...ttbbttttttq...',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    '.ggggggggggghhhq.',
    '..gggggggggghhq..',
    '....qqqqqqqqq....',
  ] },
};
export const FOOT = {
  flat: { a: [1, 0], m: ['pPP', 'pP.'] },
  heel: { a: [1, 0], m: ['PP', 'pp'] },
};
export const PAW = { grip: { a: [0, 0], m: ['pp', 'pp'] } };

export const STAND = {
  head: [2, -12], torso: [0, -5],
  tank: [-2, -3], level: 5, tilt: 0, valve: 'rest', gauge: 'ok',
  legs: [{ far: true, hip: [-2, -6], knee: [-2, -4], ankle: [-2, -3], f: 'flat' }, { hip: [2, -6], knee: [2, -4], ankle: [2, -2], f: 'flat' }],
  arms: [{ far: true, sh: [-3, -10], el: [-5, -8], paw: [-4, -6] }, { sh: [4, -10], el: [6, -8], paw: [6, -6] }],
  hose: [[5, -6], [7, -5], [8, -3], [7, -2]],
  tail: [[-2, -4], [-5, -2], [-9, -1], [-12, 0], [-14, -2]],
};

// ---- the clips, cel by cel. Every number is typed; nothing interpolates between poses. ------------------------------------------------
import { DOWN } from '../maps.js';
const L = (hip, knee, ankle, f, far = false) => ({ hip, knee, ankle, f, far });
const st = STAND;

// idle: 0 stand; 1 he hitches the pack up with a shrug: the tin and its straps jump 2 px; 2 the pack drops back, he looks over his
// shoulder at the gauge; 3 back, the tail flicks. Every move is 0 or 2+ px.
export const idle = [0, 1, 2, 3].map((i) => {
  const t = [0, -2, 0, 0][i];
  return {
    head: [2, -12, ['rest', 'rest', 'look', 'rest'][i]], tank: [-2, -3 + t], gauge: ['ok', 'ok', 'up', 'up'][i],
    tail: [[-2, -4], [-5, -2], [-9, -1], [-12, 0 - [0, 2, 2, 0][i]], [-14 + [0, 2, 4, -2][i], -2 - [0, 3, 2, 0][i]]],
  };
});

// run, up and to the right: heels flick up alternately, the tank bounces a beat behind, the tail streams down and to the left.
// round 2: both feet 2 px clear of the ground on the stretch cels (2 and 5)
const RB = [0, 2, -2, 0, 2, -2], RT = [-2, 1, 2, -2, 1, 2], STEP = [[1, 0], [0, 0], [-1, -2], [-2, -3], [-1, -3], [1, -2]];
const WAVE = [0, 1, 1, 0, -1, -1], AMP = [0, 0, 1, 2, 2];
export const run = [0, 1, 2, 3, 4, 5].map((i) => {
  const b = RB[i], tb = RT[i], nf = STEP[i], ff = STEP[(i + 3) % 6], na = [2 + nf[0], -2 + nf[1]], fa = [-2 + ff[0], -3 + ff[1]];
  return {
    head: [3, -11 + [-1, 0, 2, -1, 0, 2][i]], torso: [1, -4 + b], tank: [-2, -3 + tb], tilt: [-1, -2, -1, -1, -2, -1][i], gauge: 'ok',
    legs: [{ ...L([-1, -5 + b], [-1, Math.min(-4, fa[1] - 1, -5 + b + 1)], fa, fa[1] < -3 ? 'heel' : 'flat', true), heel: fa[1] < -3 }, { ...L([2, -5 + b], [2, Math.min(-3, na[1] - 1, -5 + b + 1)], na, na[1] < -2 ? 'heel' : 'flat'), heel: na[1] < -2 }],
    order: ['head', 'armF', 'armN', 'legF', 'legN', 'torso', 'hose', 'tank', 'strings', 'tail', 'heels'],
    hose: [[5, -6 + tb], [7, -5 + b], [8, -3 + b], [7, -2]],
    tail: [[-2, -4], [-5, -2], [-9, -1], [-12, 0], [-15, 1]].map((q, j) => [q[0] + WAVE[(i - j + 6) % 6] * AMP[j], q[1] + WAVE[(i - j + 6) % 6] * AMP[j]]),
    shadow: [[-5, -2, 10, 2]],
  };
});

// whistle: 0 skid, heels dug in, the tank sagging; 1 looks back at it; 2 swell 1, hot; 3 swell 2, strobe; 4 swell 3, paws over his ears;
// 5 shaking, strobe.
const WB = [0, 0, 1, 2, 3, 3];
export const whistle = [0, 1, 2, 3, 4, 5].map((i) => {
  const d = WB[i], cover = i >= 4;
  return {
    order: cover ? ['head', 'legF', 'legN', 'torso', 'hose', 'tank', 'tail', 'armF', 'armN'] : undefined,
    head: i === 0 ? [1, -11] : i <= 2 ? [2, -12 + d, 'look'] : i === 3 ? [2, -11] : [2, -11, 'cover'],
    torso: [0, -5 + d], tank: [[-2, -1], [-2, -3], [-2, -3 + d], [-2, -3 + d], [-2, -3 + d], [-4, -3 + d]][i].concat(['rest', [0, 0, 1, 2, 3, 3][i]]),
    level: [6, 6, 6, 7, 8, 8][i], tilt: [2, 0, 0, 0, 0, 0][i], boil: [0, 1, 2, 1, 2, 1][i],
    valve: ['rest', 'rest', 'hot', 'hot2', 'hot', 'hot2'][i], gauge: ['up', 'red', 'red', 'red', 'red', 'red'][i],
    legs: i === 0 ? [L([-2, -5], [-3, -3], [-3, -1], 'heel', true), L([2, -5], [3, -3], [3, -1], 'heel')] : st.legs,
    arms: cover ? [{ far: true, sh: [-2, -12], el: [-6, -14], paw: [-4, -17], f: 'grip' }, { sh: [5, -12], el: [9, -14], paw: [8, -17], f: 'grip' }] : st.arms,
    hose: [[5, -6 + d], [7, -5], [8, -3], [7, -2]],
    tail: [[-2, -4], [-5, -2 - (i & 1)], [-9, -1 - (i & 1) * 2], [-12, 0 - (i & 1) * 2], [-14, -2 - (i & 1) * 3]],
  };
});

// hurt: 0 the flash: thrown back down and to the left; 1 bowled over backwards onto the tank, feet kicking up beyond it.
export const hurt = [
  { head: [0, -10, 'cover'], torso: [-2, -3], tank: [-4, 0], tilt: 2, fx: 'flash',
    legs: [L([-4, -3], [-5, -2], [-5, 0], 'heel', true), L([0, -3], [1, -2], [1, 0], 'heel')],
    hose: [[3, -3], [5, -1], [4, 1]], tail: [[-4, -2], [-7, 0], [-11, 1], [-14, 1], [-16, -1]], shadow: [[-7, 0, 11, 2]] },
  { order: ['legF', 'legN', 'torso', 'hose', 'tank', 'head', 'tail'],
    head: [1, -11, 'look'], torso: [0, -6], tank: [-3, 2], tilt: -2, valve: 'open',
    legs: [L([-2, -8], [-2, -11], [-2, -13], 'heel', true), L([2, -8], [4, -11], [5, -12], 'heel')],
    hose: [[4, -1], [6, 1], [5, 2]], tail: [[-3, 0], [-6, 2], [-10, 2], [-13, 1], [-15, -1]], shadow: [[-8, 0, 14, 3]] },
];

// stun: sat down facing away, the tank set down behind him: ears, stars, the valve cap rattling, the needle jumping.
export const stun = [0, 1].map((i) => ({
  order: ['head', 'torso', 'hose', 'tank', 'tail', 'stars'],
  head: [1 + 2 * i, -9], torso: [0, -2], tank: [-2, 2], tilt: i ? 1 : -1, valve: i ? 'open' : 'rest', gauge: i ? 'red' : 'up',
  hose: [[5, -1], [7, 0], [6, 2]], tail: [[-3, 0], [-6, 2], [-10, 2], [-13, 1], [-15 + i * 2, -1]],
  stars: [2, -21, i ? 'b' : 'a'], shadow: [[-8, -1, 14, 3]],
}));

// die: thrown back down and to the left. 0 in the air; 1 tumbling; 2 a quarter turn on; 3 lands flat; 4 the ear flops, held.
const NONE = { tank: null, hose: null, nozzle: null, strings: null, legs: [], arms: [] };
export const die = [
  { ...NONE, head: [-2, -11, 'cover'], torso: [-2, -5], bits: [[-12, -15, 'lid'], [8, -16, 'cup']], order: ['head', 'torso', 'armF', 'armN', 'legF', 'legN', 'tail', 'bits'],
    legs: [L([-4, -6], [-6, -4], [-7, -2], 'heel', true), L([0, -6], [2, -4], [2, -2], 'heel')],
    arms: [{ far: true, sh: [-5, -10], el: [-8, -12], paw: [-9, -14], f: 'grip' }, { sh: [2, -10], el: [5, -12], paw: [6, -14], f: 'grip' }],
    tail: [[-2, -4], [-4, -1], [-7, 0], [-10, -1], [-11, -4]], shadow: [[-6, 3, 8, 1]], sock: { head: [-2, -19], feet: [[-7, -2], [2, -2]] } },
  { ...NONE, whole: { map: DOWN.ball, at: [-4, -3], mirror: true }, bits: [[-12, -12, 'lid'], [7, -3, 'cup']], tail: [[-1, -6], [2, -8], [5, -7], [7, -4]], order: ['bits', 'tail', 'whole'],
    shadow: [[-8, -1, 9, 1], [-14, 0, 4, 1], [5, 0, 5, 1]], sock: { head: [-4, -10], feet: [[-4, -3], [-4, -3]] } },
  { ...NONE, whole: { map: DOWN.ball2, at: [-5, 1], mirror: true }, bits: [[-18, -3, 'lid'], [8, 3, 'cup']], tail: [[-2, -2], [1, -4], [4, -3], [6, 0]], order: ['bits', 'tail', 'whole'],
    shadow: [[-9, 1, 9, 1], [-20, 2, 5, 1], [5, 4, 7, 1]], sock: { head: [-3, 1], feet: [[-5, -6], [-5, -6]] } },
  { ...NONE, whole: { map: DOWN.flat, at: [-3, 2] }, bits: [[-17, 5, 'lid'], [13, 2, 'cup']], tail: [[-11, 0], [-15, 0], [-18, 1], [-20, -1]], order: ['bits', 'tail', 'whole'],
    shadow: [[-15, 2, 24, 1], [-20, 6, 7, 1], [10, 3, 7, 1]], sock: { head: [1, -6], feet: [[-11, -5], [-5, -5]] } },
  { ...NONE, whole: { map: DOWN.flat2, at: [-3, 2] }, bits: [[-17, 5, 'lid'], [13, 2, 'cup']], tail: [[-11, 0], [-15, 0], [-18, 1], [-20, 1]], order: ['bits', 'tail', 'whole'],
    shadow: [[-15, 2, 24, 1], [-20, 6, 7, 1], [10, 3, 7, 1]], sock: { head: [1, -6], feet: [[-11, -5], [-5, -5]] } },
];
