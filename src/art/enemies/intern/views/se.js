// The intern facing SE (three-quarter towards the camera): his own maps and whole poses. Not the front view nudged: the face turns right
// with the snout pointing down the screen, the near (left) ear is the larger, the tank shows its far shoulder up and to the left of the
// head with the gauge turned edge-on, and the far foot stands a pixel higher.
export const view = 'SE';
export const ORDER = ['tail', 'tank', 'legF', 'legN', 'torso', 'apron', 'strings', 'hose', 'armF', 'armN', 'nozzle', 'head', 'stars'];

export const HEAD = {
  rest: { a: [5, 9], m: [
    '.fff....fff.W',
    'fppf...fpppfW',
    'fpPfFF.fpPpf.',
    'fppFFFFfpppf.',
    '.fFFFFFFfpf..',
    '.fFeFFFeFFf..',
    '..fFFFFFFFFF.',
    '..ffffFFFFFP.',
    '...kkffffkPP.',
    '.....kkkkk...',
  ] },
  // looking back over his shoulder at the tank: the snout swung up and to the left, the near ear now on the right of the skull
  look: { a: [5, 8], m: [
    '.......fff...',
    '.fff..fpppf..',
    'fpppf.fpPpf..',
    'fpPpfFFpppf..',
    'PpFFFFFFff...',
    'pFFeFFFFFfk..',
    '.fFFFFFFffk..',
    '..kfffffkk...',
    '....kkkkk....',
  ] },
  up: { a: [5, 6], m: [
    '.fff....fff..',
    'fpppf..fpppf.',
    'fppfFFFfppfPP',
    '.ffFFeFFeFFP.',
    '..fFFFFFFFf..',
    '..fFFFFFFfk..',
    '...kfffffk...',
  ] },
  cover: { a: [5, 6], m: [
    'ff.......ff..',
    'fppf...fppf..',
    '.fppFFFFppf..',
    '..fFkkFFkkFF.',
    '..fFFFFFFFFP.',
    '...kffffFkPP.',
    '.....kkkkk...',
  ] },
  daze: { a: [5, 9], m: [
    '.fff....fff.W',
    'fppf...fpppfW',
    'fpPfFF.fpPpf.',
    'fppFFFFfpppf.',
    '.fFFFFFFfpf..',
    '.fFkFFFkFFf..',
    '..fFFFFFFFFF.',
    '..ffffFFFFFP.',
    '...kkffffkPP.',
    '.....kkkkkp..',
  ] },
};
export const TORSO = {
  rest: { a: [4, 7], m: [
    '..hFFFh..',
    '.fhFFFFhf',
    'fFhFFFFhf',
    'fFFFFFfff',
    'fFFFFffff',
    'fFFFfffkk',
    '.ffffffk.',
    '..kkkkk..',
  ] },
  hunch: { a: [4, 5], m: [
    '.fhFFFFhf',
    'fFhFFFFhf',
    'fFFFFFfff',
    'fFFFffffk',
    '.ffffffk.',
    '..kkkkk..',
  ] },
};
// the straps, per torso map, relative to the torso's anchor: the near one over his right shoulder and down the chest, the far one a
// short stub on the far shoulder
export const STRAP = {
  rest: [[[2, -7], [3, -4], [2, -2]], [[-3, -7], [-3, -5]]],
  hunch: [[[2, -5], [3, -3], [2, -1]], [[-3, -5], [-3, -4]]],
};
export const APRON = {
  hang: { a: [5, 0], m: [
    '..t.AAA.t.',
    '...tABAt..',
    '...AAbbA..',
    '...AAAAAa.',
    '.ttAAAAAat',
    '..AAAAAAa.',
    '..AAAAAAAa',
    '.AAAAAAAAa',
    '.AAAAAAAaa',
    '..AAAAaaa.',
  ] },
  sway: { a: [5, 0], m: [
    '..t.AAA.t.',
    '...tABAt..',
    '...AAbbA..',
    '...AAAAAa.',
    '.ttAAAAAat',
    '..AAAAAAa.',
    '...AAAAAAa',
    '..AAAAAAAa',
    '..AAAAAAAa',
    '...AAAAaaa',
  ] },
};
export const TANK = {
  // round 2, three-quarter front: the tin sits low behind him, its far (left) side showing past his back, the gauge edge-on on that
  // side and the valve on its far shoulder, clear of his ears. One wide teal band. sw1-sw3 typed: the tin bulges round the band.
  rest: { a: [5, 9], v: [2, 0], g: [0, 1], gm: 'edge', d: [10, 7], m: [
    '.ggggggghq.',
    'ggggggggghq',
    'ggggggggghq',
    'ttttttttttq',
    'ttttttttttq',
    'ggggggggghq',
    'ggggggggghq',
    'ggggggggghq',
    '.gggggggqq.',
    '..qqqqqqq..',
  ] },
  sw1: { a: [6, 10], v: [2, 0], g: [0, 2], gm: 'edge', d: [12, 8], m: [
    '..gggggggq...',
    '.ggggggggghq.',
    'gggggggggghhq',
    'gggggggggghhq',
    '.tttttttttqq.',
    '.tttttttttqq.',
    'gggggggggghhq',
    'gggggggggghhq',
    'gggggggggghhq',
    '.ggggggggghq.',
    '...qqqqqqq...',
  ] },
  sw2: { a: [7, 12], v: [3, 0], g: [0, 2], gm: 'edge', d: [14, 9], m: [
    '...ggggggghq...',
    '.gggggggggghhq.',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    '..ttttttttttq..',
    '..ttttttttttq..',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    '.gggggggggghhq.',
    '...gggggghhq...',
    '....qqqqqqq....',
  ] },
  sw3: { a: [8, 13], v: [3, 0], g: [0, 3], gm: 'edge', d: [16, 10], m: [
    '....ggggggghq....',
    '..gggggggggghhq..',
    '.ggggggggggghhhq.',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    '...tttttttttqq...',
    '...tttttttttqq...',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    '.ggggggggggghhhq.',
    '..gggggggggghhq..',
    '....qqqqqqqqq....',
  ] },
};
export const FOOT = {
  flat: { a: [1, 0], m: ['pPP', 'ppP'] },
  toe: { a: [1, 0], m: ['PP', '.p'] },
  sole: { a: [1, 1], m: ['pPp', 'PPp', 'pp.'] },
};
export const PAW = { grip: { a: [0, 0], m: ['PP', 'pp'] } };

export const STAND = {
  head: [1, -11], torso: [0, -5], apron: [1, -12, 'hang'],
  tank: [-4, -5], level: 5, tilt: 0, valve: 'rest', gauge: 'ok',
  legs: [{ far: true, hip: [-2, -6], knee: [-2, -4], ankle: [-3, -3], f: 'flat' }, { hip: [2, -6], knee: [3, -4], ankle: [2, -2], f: 'flat' }],
  arms: [{ far: true, sh: [-3, -10], el: [-5, -8], paw: [-4, -6], f: 'grip' }, { sh: [4, -10], el: [6, -8], paw: [5, -6], f: 'grip' }],
  nozzle: [6, -5, 'dr'],
  hose: [[3, -10], [6, -9], [7, -7], [6, -5]],
  tail: [[-2, -4], [-6, -4], [-10, -5], [-13, -7], [-14, -10]],
};

// ---- the clips, cel by cel. Every number is typed; nothing interpolates between poses. ------------------------------------------------
import { DOWN } from '../maps.js';
const L = (hip, knee, ankle, f, far = false) => ({ hip, knee, ankle, f, far });
const up = (q, dy, dx = 0) => [q[0] + dx, q[1] + dy];
const st = STAND;

// idle: 0 stand; 1 he hitches the pack up his back with a shrug: the tin jumps 2 px, the tail tip lifts; 2 the pack drops back and he
// looks over his shoulder at it, the hem swings; 3 face front again, the tail flicks. Every move is 0 or 2+ px.
export const idle = [0, 1, 2, 3].map((i) => {
  const t = [0, -2, 0, 0][i];
  return {
    head: [1, -11, ['rest', 'rest', 'look', 'rest'][i]], apron: [1, -12, ['hang', 'hang', 'sway', 'sway'][i]],
    tank: [-4, -5 + t], gauge: ['ok', 'ok', 'up', 'up'][i],
    tail: [[-2, -4], [-6, -4], [-10, -5], [-13, -7 - [0, 2, 2, 0][i]], [-14 + [0, 2, 4, -2][i], -10 - [0, 3, 2, 0][i]]],
  };
});

// run, down and to the right: 0 contact (the near foot lands ahead, low), 1 gather (lowest, the tank still up), 2 stretch (both feet up,
// the tank lands), 3..5 the far foot. The tail streams up and to the left with a wave running down it.
const STEP = [[1, 0], [0, 0], [-1, -2], [-2, -3], [-1, -3], [1, -2]]; // round 2: both feet 2 px clear of the ground on the stretch cels
const RB = [0, 2, -2, 0, 2, -2], RT = [-2, 1, 2, -2, 1, 2], WAVE = [0, 1, 1, 0, -1, -1], AMP = [0, 0, 1, 2, 2];
export const run = [0, 1, 2, 3, 4, 5].map((i) => {
  const b = RB[i], tb = RT[i], nf = STEP[i], ff = STEP[(i + 3) % 6], pump = [1, 0, -1, -1, 0, 1][i];
  const na = [2 + nf[0], -2 + nf[1]], fa = [-3 + ff[0], -3 + ff[1]];
  return {
    head: [2, -9 + [-1, 0, 2, -1, 0, 2][i]], torso: [1, -4 + b, 'hunch'], apron: [2, -12 + b, ['sway', 'hang', 'hang', 'sway', 'hang', 'hang'][i]],
    tank: [-4, -6 + tb], tilt: [-1, -2, -1, -1, -2, -1][i], gauge: 'ok',
    legs: [L([-1, -5 + b], [-1, Math.min(-4, fa[1] - 1, -5 + b + 1)], fa, fa[1] < -3 ? 'toe' : 'flat', true), L([2, -5 + b], [3, Math.min(-3, na[1] - 1, -5 + b + 1)], na, na[1] < -2 ? 'toe' : 'flat')],
    arms: [{ far: true, sh: [-2, -8 + b], el: [-3, -6 + b - pump], paw: [-1, -5 + b - pump], f: 'grip' }, { sh: [5, -8 + b], el: [7, -6 + b + pump], paw: [7, -6 + b + pump], f: 'grip' }],
    nozzle: [8, -5 + b + pump, 'dr'], hose: [[3, -10 + tb], [6, -8 + b], [7, -7 + b], [7, -6 + b + pump]],
    tail: [[-2, -4], [-6, -5], [-10, -7], [-13, -9], [-16, -12]].map((q, j) => [q[0] - WAVE[(i - j + 6) % 6] * AMP[j], q[1] + WAVE[(i - j + 6) % 6] * AMP[j]]),
    shadow: [[-4, -2, 10, 2]],
  };
});

// whistle: 0 skid, leaning back, the tank thrown forward over his shoulder; 1 looks back at it, the liquid boils; 2 swell 1, hot, paws up;
// 3 swell 2, strobe, crouching; 4 swell 3, paws over his ears; 5 shaking 2 px, strobe.
const WB = [0, 0, 1, 2, 3, 3];
export const whistle = [0, 1, 2, 3, 4, 5].map((i) => {
  const d = WB[i];
  const arms = i <= 1 ? st.arms
    : i === 2 ? [{ far: true, sh: [-3, -9], el: [-5, -10], paw: [-4, -12], f: 'grip' }, { sh: [4, -9], el: [6, -10], paw: [6, -12], f: 'grip' }]
    : i === 3 ? [{ far: true, sh: [-3, -8], el: [-6, -10], paw: [-5, -13], f: 'grip' }, { sh: [4, -8], el: [7, -10], paw: [7, -13], f: 'grip' }]
    : [{ far: true, sh: [-3, -7], el: [-6, -9], paw: [-5, -12], f: 'grip' }, { sh: [4, -7], el: [7, -9], paw: [6, -12], f: 'grip' }];
  return {
    order: i >= 2 ? ['tail', 'tank', 'legF', 'legN', 'torso', 'apron', 'hose', 'nozzle', 'head', 'armF', 'armN'] : undefined,
    head: i === 0 ? [0, -12, 'up'] : i <= 2 ? [1, -11 + d, 'look'] : i === 3 ? [1, -9, 'rest'] : [1, -8, 'cover'],
    torso: [0, -5 + d], apron: [1, -12 + d, ['sway', 'hang', 'hang', 'sway', 'hang', 'sway'][i]],
    tank: [[-2, -4], [-4, -5], [-4, -5 + d], [-4, -5 + d], [-4, -5 + d], [-6, -5 + d]][i].concat(['rest', [0, 0, 1, 2, 3, 3][i]]),
    level: [6, 6, 6, 7, 8, 8][i], tilt: [2, 0, 0, 0, 0, 0][i], boil: [0, 1, 2, 1, 2, 1][i],
    valve: ['rest', 'rest', 'hot', 'hot2', 'hot', 'hot2'][i], gauge: ['up', 'red', 'red', 'red', 'red', 'red'][i],
    legs: i === 0 ? [L([-2, -6], [-2, -3], [-2, -1], 'sole', true), L([2, -6], [4, -3], [4, 0], 'sole')]
      : [L([-2, -6 + d], [-2, -4 + (d >> 1)], [-3, -3], 'flat', true), L([2, -6 + d], [3, -4 + (d >> 1)], [2, -2], 'flat')],
    arms, nozzle: i <= 1 ? [6, -5, 'dr'] : [7 - (i & 1), -2, 'd'],
    hose: i <= 1 ? [[3, -10], [6, -9], [7, -7], [6, -5]] : [[3, -10 + d], [6, -7], [7 - (i & 1), -3]],
    tail: [[-2, -4], [-6, -4], [-10, -5], [-13, -7 - (i & 1) * 2], [-14 + (i & 1) * 2, -10 - (i & 1)]],
  };
});

// hurt: 0 the flash: thrown back up and to the left, chin up, paws flung; 1 bowled over backwards onto the tank, feet in the air.
export const hurt = [
  { head: [-2, -13, 'up'], torso: [-2, -7], apron: [-1, -14, 'sway'], tank: [-6, -7], tilt: 2, fx: 'flash',
    legs: [L([-4, -8], [-4, -6], [-5, -4], 'toe', true), L([0, -8], [1, -6], [1, -4], 'toe')],
    arms: [{ far: true, sh: [-5, -12], el: [-8, -14], paw: [-8, -16], f: 'grip' }, { sh: [2, -12], el: [5, -14], paw: [6, -16], f: 'grip' }],
    nozzle: [5, -7, 'dr'], hose: [[1, -12], [4, -10], [5, -7]], tail: [[-4, -6], [-8, -7], [-11, -9], [-13, -12], [-13, -15]], shadow: [[-6, -3, 9, 2]] },
  { order: ['tail', 'tank', 'torso', 'apron', 'hose', 'nozzle', 'armF', 'armN', 'head', 'legF', 'legN'],
    head: [0, -8, 'up'], torso: [0, -3], apron: [1, -10, 'hang'], tank: [-4, -1], tilt: -2, valve: 'open',
    legs: [L([-2, -4], [-3, -3], [-3, -1], 'sole', true), L([2, -4], [5, -3], [5, -1], 'sole')],
    arms: [{ far: true, sh: [-3, -8], el: [-6, -7], paw: [-7, -5], f: 'grip' }, { sh: [4, -8], el: [7, -7], paw: [8, -5], f: 'grip' }],
    nozzle: [9, -3, 'dr'], hose: [[3, -6], [7, -5], [9, -3]], tail: [[-2, -3], [-6, -3], [-10, -3], [-13, -5], [-14, -8]], shadow: [[-8, -2, 15, 3]] },
];

// stun: sat down, the tank set down behind him; stars wheel; the valve cap rattles, the needle jumps, the liquid rocks.
export const stun = [0, 1].map((i) => ({
  order: ['tail', 'tank', 'torso', 'apron', 'hose', 'nozzle', 'legF', 'legN', 'armF', 'armN', 'head', 'stars'],
  head: [2 * i, -8, 'daze'], torso: [0, -2], apron: [1, -9, i ? 'sway' : 'hang'], tank: [-4, -1], tilt: i ? 1 : -1, valve: i ? 'open' : 'rest', gauge: i ? 'red' : 'up',
  legs: [L([-2, -3], [-2, -2], [-3, -1], 'sole', true), L([2, -3], [4, -2], [5, 0], 'sole')],
  arms: [{ far: true, sh: [-3, -7], el: [-5, -5], paw: [-4, -3], f: 'grip' }, { sh: [4, -7], el: [6, -5], paw: [6, -3], f: 'grip' }],
  nozzle: [8, -1, 'd'], hose: [[3, -6], [7, -4], [8, -1]], tail: [[-2, -3], [-6, -3], [-10, -4], [-13, -6], [-14 + i * 2, -9]],
  stars: [1, -20, i ? 'b' : 'a'], shadow: [[-8, -2, 15, 3]],
}));

// die: thrown back up and to the left. 0 in the air; 1 tumbling, curled; 2 a quarter turn on; 3 lands flat; 4 the ear flops, held.
const NONE = { tank: null, hose: null, nozzle: null, strings: null, apron: null, legs: [], arms: [] };
export const die = [
  { ...NONE, head: [-3, -17, 'up'], torso: [-3, -11], apron: [-2, -18, 'sway'], bits: [[-13, -21, 'lid'], [7, -19, 'cup']], order: ['tail', 'legF', 'legN', 'torso', 'apron', 'armF', 'armN', 'head', 'bits'],
    legs: [L([-5, -12], [-6, -10], [-7, -8], 'sole', true), L([-1, -12], [1, -10], [1, -8], 'sole')],
    arms: [{ far: true, sh: [-6, -16], el: [-9, -18], paw: [-10, -20], f: 'grip' }, { sh: [1, -16], el: [4, -18], paw: [5, -20], f: 'grip' }],
    tail: [[-5, -11], [-9, -11], [-12, -13], [-13, -16], [-12, -19]], shadow: [[-7, -5, 8, 1]], sock: { head: [-3, -23], feet: [[-7, -8], [1, -8]] } },
  { ...NONE, whole: { map: DOWN.turn, at: [-5, -4] }, bits: [[-14, -11, 'lid'], [8, -12, 'cup']], tail: [[-12, -7], [-15, -9], [-16, -12], [-15, -15]], order: ['bits', 'tail', 'whole'],
    shadow: [[-11, -1, 13, 1]], sock: { head: [5, -6], feet: [[-5, -12], [3, -12]] } },
  { ...NONE, whole: { map: DOWN.land, at: [-4, -1] }, bits: [[-20, 3, 'lid'], [12, 0, 'cup']], tail: [[-14, -2], [-17, -3], [-20, -3], [-22, -5], [-22, -8]], order: ['bits', 'tail', 'whole'],
    shadow: [[-14, -1, 21, 1], [-24, 4, 9, 1], [8, 1, 8, 1]], sock: { head: [3, -6], feet: [[-10, -1], [0, -1]] } },
  { ...NONE, whole: { map: DOWN.side, at: [-4, -3] }, bits: [[-20, 3, 'lid'], [12, 0, 'cup']], tail: [[-14, -4], [-17, -4], [-20, -4], [-22, -6], [-23, -9]], order: ['bits', 'tail', 'whole'],
    shadow: [[-13, -1, 18, 1], [-24, 4, 9, 1], [8, 1, 8, 1]], sock: { head: [2, -9], feet: [[-10, -3], [-1, -3]] } },
  { ...NONE, whole: { map: DOWN.side, at: [-4, -1] }, bits: [[-20, 3, 'lid'], [12, 0, 'cup']], tail: [[-14, -2], [-17, -2], [-20, -3], [-22, -5], [-21, -8]], order: ['bits', 'tail', 'whole'],
    shadow: [[-14, -1, 20, 1], [-24, 4, 9, 1], [8, 1, 8, 1]], sock: { head: [2, -7], feet: [[-10, -1], [-1, -1]] } },
];
