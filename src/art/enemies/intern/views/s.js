// The intern facing S (towards the camera): his own maps and whole poses.
// From the front the read is a small face between two big ears with the tank's shoulders rising behind his head.
export const view = 'S';
export const ORDER = ['tail', 'tank', 'legF', 'legN', 'torso', 'apron', 'strings', 'hose', 'armF', 'armN', 'nozzle', 'head', 'stars'];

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
// the pack's straps, per torso map, relative to the torso's anchor: over each shoulder and down the chest beside the bib
export const STRAP = {
  rest: [[[-3, -7], [-3, -4], [-2, -2]], [[3, -7], [3, -4], [2, -2]]],
  hunch: [[[-3, -5], [-3, -3], [-2, -1]], [[3, -5], [3, -3], [2, -1]]],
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
  // round 2: a cream tin worn LOW on his back (bottom at the hips, top under his ears), seen from the front: only its two shoulders show
  // beside his cheeks, set a pixel to his left so the valve corner clears the ear. One wide teal band. sw1-sw3: the tin bulges round the
  // band, which keeps its width, until it shows on both sides of him and over his head. v valve (the top corner), d hose root.
  rest: { a: [5, 9], v: [9, 0], d: [0, 6], m: [
    '.gggggggggq',
    'ggggggggggq',
    'ggggggggggq',
    'tttttttttth',
    'tttttttttth',
    'ggggggggggq',
    'ggggggggggq',
    'ggggggggggq',
    '.gggggggghq',
    '..qqqqqqqq.',
  ] },
  sw1: { a: [6, 10], v: [10, 0], d: [0, 7], m: [
    '..ggggggghq..',
    '.gggggggghhq.',
    'ggggggggghhhq',
    'ggggggggghhhq',
    '.ttttttttttt.',
    '.ttttttttttt.',
    'ggggggggghhhq',
    'ggggggggghhhq',
    'ggggggggghhhq',
    '.gggggggghhq.',
    '...qqqqqqq...',
  ] },
  sw2: { a: [7, 12], v: [12, 0], d: [0, 8], m: [
    '...ggggggghq...',
    '.gggggggggghhq.',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    '..ttttttttttt..',
    '..ttttttttttt..',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    '.gggggggggghhq.',
    '...gggggghhq...',
    '....qqqqqqq....',
  ] },
  sw3: { a: [8, 13], v: [13, 0], d: [0, 9], m: [
    '....ggggggghq....',
    '..gggggggggghhq..',
    '.ggggggggggghhhq.',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    '...ttttttttttt...',
    '...ttttttttttt...',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    '.ggggggggggghhhq.',
    '..gggggggggghhq..',
    '....qqqqqqqqq....',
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
  tank: [4, -6], valve: 'rest',
  legs: [{ hip: [-2, -6], knee: [-2, -4], ankle: [-3, -2], f: 'flat' }, { hip: [2, -6], knee: [2, -4], ankle: [2, -2], f: 'flat', mirror: true }],
  arms: [{ sh: [-4, -10], el: [-6, -8], paw: [-5, -6], f: 'grip' }, { sh: [4, -10], el: [6, -8], paw: [5, -6], f: 'grip' }],
  nozzle: [-5, -4, 'd'],
  hose: [[-5, -12], [-8, -10], [-8, -7], [-6, -5]],
  tail: [[1, -4], [5, -2], [9, -2], [12, -4], [12, -7]],
};

// ---- the clips, cel by cel. Every number is typed; nothing interpolates between poses. ------------------------------------------------
import { DOWN } from '../maps.js';
const L = (hip, knee, ankle, f, far = false, mirror = false) => ({ hip, knee, ankle, f, far, mirror });
const up = (q, dy, dx = 0) => [q[0] + dx, q[1] + dy];
const st = STAND;

// idle: 0 stand; 1 he hitches the pack up his back with a shrug: the tin and the straps jump 2 px, the tail tip lifts; 2 the pack drops
// back and he looks over his shoulder at it, the hem swings; 3 face front again, the tail flicks the other way. Every move is 0 or 2+ px.
export const idle = [0, 1, 2, 3].map((i) => {
  const t = [0, -2, 0, 0][i];
  return {
    head: [0, -11, ['rest', 'rest', 'look', 'rest'][i]], apron: [0, -12, ['hang', 'hang', 'swayL', 'swayR'][i]],
    tank: [4, -6 + t],
    hose: [[-5, -12 + t], [-8, -10 + t], [-8, -7], [-6, -5]],
    tail: [[1, -4], [5, -2], [9, -2], [12 - [0, 0, 2, 0][i], -4 - [0, 2, 2, 0][i]], [12 + [0, -2, -4, 3][i], -7 - [0, 3, 0, 0][i]]],
  };
});

// run, towards the camera (round 2, retyped): 0 contact (his left foot planted, the right lifted 3 px), 1 gather (the body lowest, the
// right foot passing), 2 stretch (both feet 3-4 px clear of the ground, the body up), 3..5 the same on the other foot. The tin bounces a
// beat behind the body; the wand arm pumps 2 px; the hem never reaches the ground.
const RB = [0, 2, -2, 0, 2, -2], RT = [-2, 0, 2, -2, 0, 2], PUMP = [2, 0, -2, -2, 0, 2];
const ANK = [[[-3, -2], [2, -5]], [[-3, -2], [2, -3]], [[-3, -5], [2, -6]], [[-3, -5], [2, -2]], [[-3, -3], [2, -2]], [[-3, -6], [2, -5]]];
export const run = [0, 1, 2, 3, 4, 5].map((i) => {
  const b = RB[i], tb = RT[i], pump = PUMP[i], [la, ra] = ANK[i];
  const leg = (hx, a, mirror) => L([hx, -6 + b], [hx, Math.min(a[1] - 1, -4 + b)], a, a[1] < -2 ? 'toe' : 'flat', false, mirror);
  return {
    head: [0, -10 + b], torso: [0, -4 + b, 'hunch'], apron: [0, -12 + b, ['swayR', 'hang', 'swayL', 'swayL', 'hang', 'swayR'][i]],
    tank: [4, -7 + tb],
    legs: [leg(-2, la, false), leg(2, ra, true)],
    arms: [{ sh: [-4, -9 + b], el: [-6, -8 + b + pump], paw: [-5, -6 + b + pump], f: 'grip' }, { sh: [4, -9 + b], el: [6, -8 + b - pump], paw: [5, -6 + b - pump], f: 'grip' }],
    nozzle: [-5, -4 + b + pump, 'd'], hose: [[-5, -12 + tb], [-8, -10 + b], [-8, -7 + b + pump], [-6, -5 + b + pump]],
    tail: [[0, -3 + b], [3, -3], [6 + pump, -4], [8 + pump, -6], [9 + 2 * pump, -9]],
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
    tank: [[4, -4], [4, -6], [4, -6 + d], [4, -6 + d], [4, -6 + d], [2, -6 + d]][i].concat(['rest', [0, 0, 1, 2, 3, 3][i]]),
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
  { head: [0, -14, 'up'], torso: [0, -8], apron: [0, -15, 'swayR'], tank: [4, -9], fx: 'flash',
    legs: [L([-2, -9], [-3, -6], [-4, -4], 'toe'), L([2, -9], [3, -6], [3, -4], 'toe', false, true)],
    arms: [{ sh: [-4, -13], el: [-7, -15], paw: [-8, -17], f: 'grip' }, { sh: [4, -13], el: [7, -15], paw: [8, -17], f: 'grip' }],
    nozzle: [-6, -6, 'd'], hose: [[-6, -13], [-8, -9], [-6, -6]], tail: [[1, -7], [5, -6], [8, -8], [10, -11], [10, -14]], shadow: [[-5, -4, 10, 2]] },
  { order: ['tail', 'tank', 'torso', 'apron', 'hose', 'nozzle', 'armF', 'armN', 'head', 'legF', 'legN'],
    head: [0, -8, 'up'], torso: [0, -3], apron: [0, -10, 'hang'], tank: [4, -2], valve: 'open',
    legs: [L([-2, -4], [-4, -3], [-5, -1], 'sole'), L([2, -4], [4, -3], [4, -1], 'sole', false, true)],
    arms: [{ sh: [-4, -8], el: [-7, -7], paw: [-8, -5], f: 'grip' }, { sh: [4, -8], el: [7, -7], paw: [8, -5], f: 'grip' }],
    nozzle: [-9, -3, 'd'], hose: [[-6, -6], [-9, -5], [-9, -3]], tail: [[2, -3], [6, -2], [10, -2], [13, -3], [15, -5]], shadow: [[-7, -2, 14, 3]] },
];

// stun: sat down with his feet out towards the camera, the tank set down behind him; stars wheel; the valve cap rattles, the liquid rocks.
export const stun = [0, 1].map((i) => ({
  order: ['tail', 'tank', 'torso', 'apron', 'hose', 'nozzle', 'legF', 'legN', 'armF', 'armN', 'head', 'stars'],
  head: [-1 + 2 * i, -8, 'daze'], torso: [0, -2], apron: [0, -9, i ? 'swayL' : 'swayR'], tank: [4, -2], valve: i ? 'open' : 'rest',
  legs: [L([-2, -3], [-3, -2], [-4, 0], 'sole'), L([2, -3], [3, -2], [3, 0], 'sole', false, true)],
  arms: [{ sh: [-4, -7], el: [-6, -5], paw: [-5, -3], f: 'grip' }, { sh: [4, -7], el: [6, -5], paw: [5, -3], f: 'grip' }],
  nozzle: [-7, -1, 'd'], hose: [[-6, -6], [-8, -4], [-7, -1]], tail: [[2, -3], [6, -2], [10, -2], [13, -3], [14 - i * 2, -5]],
  stars: [0, -20, i ? 'b' : 'a'], shadow: [[-7, -2, 14, 3]],
}));

// die: thrown back up the screen (away from the camera). 0 in the air, limbs flung; 1 tumbling, curled; 2 a quarter turn on, about to
// land; 3 lands flat across the screen, lower and flatter than he stood; 4 the ear flops: the twitch, held.
const NONE = { tank: null, hose: null, nozzle: null, strings: null, apron: null, legs: [], arms: [] };
export const die = [
  { ...NONE, head: [0, -18, 'up'], torso: [0, -12], apron: [0, -19, 'swayL'], bits: [[-11, -22, 'lid'], [10, -19, 'cup']], order: ['tail', 'legF', 'legN', 'torso', 'apron', 'armF', 'armN', 'head', 'bits'],
    legs: [L([-2, -13], [-4, -11], [-5, -9], 'sole'), L([2, -13], [4, -11], [4, -9], 'sole', false, true)],
    arms: [{ sh: [-4, -17], el: [-7, -19], paw: [-8, -21], f: 'grip' }, { sh: [4, -17], el: [7, -19], paw: [8, -21], f: 'grip' }],
    tail: [[1, -12], [5, -12], [8, -14], [9, -17], [8, -20]], shadow: [[-4, -6, 8, 1]], sock: { head: [0, -25], feet: [[-5, -9], [4, -9]] } },
  { ...NONE, whole: { map: DOWN.turn, at: [10, -4], mirror: true }, bits: [[19, -11, 'lid', 'm'], [-3, -12, 'cup', 'm']], tail: [[17, -7], [20, -9], [21, -12], [20, -15]], order: ['bits', 'tail', 'whole'],
    shadow: [[4, -1, 13, 1]], sock: { head: [0, -6], feet: [[10, -12], [2, -12]] } },
  { ...NONE, whole: { map: DOWN.land, at: [9, -1], mirror: true }, bits: [[25, 3, 'lid', 'm'], [-7, 0, 'cup', 'm']], tail: [[19, -2], [22, -3], [25, -3], [27, -5], [27, -8]], order: ['bits', 'tail', 'whole'],
    shadow: [[-1, -1, 21, 1], [21, 4, 9, 1], [-10, 1, 8, 1]], sock: { head: [2, -6], feet: [[15, -1], [5, -1]] } },
  { ...NONE, whole: { map: DOWN.side, at: [9, -3], mirror: true }, bits: [[25, 3, 'lid', 'm'], [-7, 0, 'cup', 'm']], tail: [[19, -4], [22, -4], [25, -4], [27, -6], [28, -9]], order: ['bits', 'tail', 'whole'],
    shadow: [[1, -1, 18, 1], [21, 4, 9, 1], [-10, 1, 8, 1]], sock: { head: [3, -9], feet: [[15, -3], [6, -3]] } },
  { ...NONE, whole: { map: DOWN.side, at: [9, -1], mirror: true }, bits: [[25, 3, 'lid', 'm'], [-7, 0, 'cup', 'm']], tail: [[19, -2], [22, -2], [25, -3], [27, -5], [26, -8]], order: ['bits', 'tail', 'whole'],
    shadow: [[0, -1, 20, 1], [21, 4, 9, 1], [-10, 1, 8, 1]], sock: { head: [3, -7], feet: [[15, -1], [6, -1]] } },
];
