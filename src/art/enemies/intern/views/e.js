// The intern facing E (profile, to screen right): his own maps and whole poses, typed by hand, one per cel.
// x right, y DOWN, (0, 0) = the ground between his feet. The beat of each clip is in ../clips.js and is the same for every view.
// From the side the read is the hunched back, the tank's whole profile with its gauge and hose, and the tail's full length.
export const view = 'E';
export const ORDER = ['tail', 'legF', 'armF', 'torso', 'strings', 'tank', 'legN', 'apron', 'hose', 'armN', 'nozzle', 'head', 'stars'];

export const HEAD = {
  // snout to the right, one big round ear set back on the skull, the pencil tucked behind it. a = the neck point
  rest: { a: [3, 8], m: [
    '.ffff........',
    'fpPPpf.......',
    'fpPppfWW.....',
    'fppppf.WW....',
    '.fppfFFFF....',
    '.FFFFFFFFFF..',
    'FFFFFFFFeFFF.',
    'fffffffffffPP',
    '.kkffffffkkp.',
  ] },
  // looking back over his shoulder at the gauge: the snout swung round to the upper left, the ear now on the far side of the skull
  look: { a: [9, 8], m: [
    '........ffff.',
    '.......fpPPpf',
    '.......fpPppf',
    'PFF....fppppf',
    'pFFFFFFFfppf.',
    '.fFFeFFFFFFf.',
    '..fFFFFFFFFf.',
    '...ffffffffk.',
    '....kkkkkkk..',
  ] },
  // thrown back: the snout up and to the right, the ear blown back
  up: { a: [3, 9], m: [
    '.........PP',
    '.......FFFP',
    '.fff..FFFFf',
    'fpPpfFFFeFf',
    'fpPPfFFFFff',
    'fpppFFFFFfk',
    '.fpFFFFFffk',
    '.FFFFFFffk.',
    'fFFFFfffk..',
    '.kkffffk...',
  ] },
  // ears pressed flat under his paws, eye screwed shut; the pencil has popped out
  cover: { a: [3, 6], m: [
    '.ffpp........',
    'fpPPpfFF.....',
    '.fppfFFFFF...',
    '.FFFFFFFFFF..',
    'FFFFFFFkkFFF.',
    'fffffffffffPP',
    '.kkffffffkkp.',
  ] },
  // stunned: the eye half shut, the tongue out
  daze: { a: [3, 8], m: [
    '.ffff........',
    'fpPPpf.......',
    'fpPppfWW.....',
    'fppppf.WW....',
    '.fppfFFFF....',
    '.FFFFFFFFFF..',
    'FFFFFFFkkFFF.',
    'fffffffffffPP',
    '.kkffffffkp..',
    '.........p...',
  ] },
};
export const TORSO = {
  rest: { a: [4, 8], m: [
    '....fFF..',
    '...fFFFF.',
    '..fFFFFFf',
    '.fFFFFFFf',
    'fFFFFFFff',
    'fFFFFFfff',
    'fFFFFffkk',
    '.fffffkk.',
    '..kkkkk..',
  ] },
  // bent double for the run: the back near level, the shoulders out ahead of the hips. a = the hip
  hunch: { a: [3, 6], m: [
    '.....fFFF..',
    '...fFFFFFFf',
    '.fFFFFFFFff',
    'fFFFFFFFfff',
    'fFFFFFfffkk',
    '.fffffffkk.',
    '..kkkkkk...',
  ] },
  // leaning back (the skid, the blow)
  back: { a: [4, 8], m: [
    '.fFF....',
    'fFFFf...',
    'fFFFFf..',
    'fFFFFFf.',
    'fFFFFFff',
    '.fFFFfff',
    '.fFFffkk',
    '..fffkk.',
    '...kkk..',
  ] },
  // sat down
  sit: { a: [4, 6], m: [
    '...fFF..',
    '..fFFFF.',
    '.fFFFFFf',
    'fFFFFFff',
    'fFFFFfff',
    'fFFFffkk',
    '.ffffkk.',
  ] },
};
export const APRON = {
  hang: { a: [0, 0], m: [
    'tA..',
    'tAa.',
    'AAa.',
    'AAa.',
    'tta.',
    'AAAa',
    'AAAa',
    'AAaa',
    'AAAa',
    '.aaa',
  ] },
  // the hem swung forward (a beat after he settles)
  sway: { a: [0, 0], m: [
    'tA...',
    'tAa..',
    'AAa..',
    'AAa..',
    'tta..',
    'AAAa.',
    '.AAAa',
    '.AAaa',
    '.AAAa',
    '..aaa',
  ] },
  // blown back between his legs in the run
  blow: { a: [1, 0], m: [
    '.tA.',
    '.tAa',
    '.AAa',
    'ttAa',
    'AAAa',
    'AAa.',
    'Aaa.',
  ] },
};
export const TANK = {
  // profile: the gauge face-on high on the rear shoulder; sw1-sw3 typed, bulging past the bands; lean is the run's forward tip,
  // typed by hand, the bands stepping down to the right in even runs of two
  rest: { a: [6, 14], sy: 8, v: [6, -1], g: [2, 5], gm: 'side', d: [9, 12], m: [
    '...gGGggh...',
    '.gGggggghhh.',
    'gGgggggghhh.',
    'Gggggggghhh.',
    'gGggggggghhh',
    'BBBBBBBBBBbb',
    'Gggggggggghh',
    'gGggggggghhh',
    'gggggggggghh',
    'gggggggggghh',
    'BBBBBBBBBBbb',
    'ggggggggghhh',
    '.ggggggghhh.',
    '..gggghhhh..',
    '...hhhhhh...',
  ] },
  sw1: { a: [7, 15], sy: 8, v: [7, -1], g: [2, 5], gm: 'side', d: [10, 13], m: [
    '....gGGggh....',
    '..gGggggghhh..',
    '.gGggggggghhh.',
    'Gggggggggghhh.',
    'gGgggggggggghh',
    'gggggggggggghh',
    '.BBBBBBBBBBbb.',
    'Gggggggggggghh',
    'gGgggggggggghh',
    'gggggggggggghh',
    'gggggggggggghh',
    '.BBBBBBBBBBbb.',
    'ggggggggggghhh',
    '.gggggggggghh.',
    '...gggghhhh...',
    '....hhhhhh....',
  ] },
  sw2: { a: [8, 16], sy: 8, v: [8, -1], g: [3, 5], gm: 'side', d: [12, 14], m: [
    '.....gGGggh.....',
    '..gGgggggghhh...',
    '.gGgggggggghhh..',
    'gGggggggggggghh.',
    'Gggggggggggghhh.',
    'gGgggggggggghhh.',
    '.BBBBBBBBBBBBbb.',
    'Gggggggggggggghh',
    'gGggggggggggghhh',
    'gggggggggggggghh',
    'gggggggggggggghh',
    'gggggggggggggghh',
    '.BBBBBBBBBBBBbb.',
    'gggggggggggggghh',
    '.ggggggggggghhh.',
    '...gggggggghh...',
    '.....hhhhhh.....',
  ] },
  sw3: { a: [9, 17], sy: 9, v: [9, -1], g: [3, 5], gm: 'side', d: [14, 15], m: [
    '......gGGggh......',
    '...gGgggggghhh....',
    '.gGgggggggggghh...',
    '.Gggggggggggggghh.',
    'gGggggggggggggghh.',
    'Ggggggggggggggghhh',
    'gGggggggggggggghhh',
    '..BBBBBBBBBBBBbb..',
    'Gggggggggggggggghh',
    'gGggggggggggggghhh',
    'gggggggggggggggghh',
    'gggggggggggggggghh',
    'gggggggggggggggghh',
    '..BBBBBBBBBBBBbb..',
    'gggggggggggggggghh',
    '.gggggggggggggghh.',
    '...ggggggggghhh...',
    '......hhhhhh......',
  ] },
  lean: { a: [6, 13], v: [10, -1], g: [3, 6], gm: 'side', d: [9, 12], m: [
    '.........gGh..',
    '.......gGgggh.',
    '.....gGgggggh.',
    '...BBggggggghh',
    '..gbbBBgggggh.',
    '.gGgggbbBBgghh',
    '.Gggggggbbbbhh',
    'gGgggggggggghh',
    'BBgggggggggghh',
    'gbbBBgggggghh.',
    '.ggggbbBBgghh.',
    '..ggggggbbbh..',
    '...gggghhhh...',
    '.....hhhh.....',
  ] },
};
export const FOOT = {
  flat: { a: [1, 0], m: ['pPP.', 'ppPP'] },
  toe: { a: [1, 0], m: ['PP.', '.pp'] },
  air: { a: [1, 0], m: ['pPP'] },
  heel: { a: [1, 0], m: ['..P', 'ppP'] },
};
export const PAW = { grip: { a: [0, 0], m: ['PP', 'pp'] } };

export const STAND = {
  head: [3, -12], torso: [0, -4], apron: [2, -11, 'hang'],
  tank: [-2, -9], level: 5, tilt: 0, valve: 'rest', gauge: 'ok',
  legs: [{ far: true, hip: [-2, -6], knee: [-1, -4], ankle: [-2, -2], f: 'flat' }, { hip: [0, -6], knee: [2, -4], ankle: [1, -2], f: 'flat' }],
  arms: [{ far: true, sh: [1, -11], el: [2, -9], paw: [4, -9], f: 'grip' }, { sh: [2, -11], el: [3, -8], paw: [5, -8], f: 'grip' }],
  nozzle: [6, -8, 'r'],
  hose: [[0, -11], [1, -8], [3, -6], [5, -7]],
  tail: [[-4, -5], [-8, -3], [-12, -2], [-16, -2], [-19, -4]],
  strings: [[[-3, -7], [-5, -6], [-6, -4]], [[-3, -7], [-4, -4]]],
};

// ---- the clips, cel by cel. Every number is typed; nothing interpolates between poses. ------------------------------------------------
import { DOWN } from '../maps.js';
const L = (hip, knee, ankle, f, far = false) => ({ hip, knee, ankle, f, far });
const up = (q, dy) => [q[0], q[1] + dy];
const st = STAND;

// idle: 0 stand; 1 he sinks a pixel, the tank has not followed (the liquid tilts back), the tail tip lifts; 2 the tank lands a beat late,
// he looks back over his shoulder at the gauge (the needle has crept up), the hem swings; 3 back to the front, the tail flicks.
export const idle = [0, 1, 2, 3].map((i) => {
  const b = [0, 1, 0, 0][i], t = [0, 0, 1, 0][i];
  return {
    head: [3, -12 + b, ['rest', 'rest', 'look', 'rest'][i]], torso: [0, -4 + b], apron: [2, -11 + b, ['hang', 'hang', 'sway', 'sway'][i]],
    tank: [-2, -9 + t], tilt: [0, -1, 1, 0][i], level: 5, gauge: ['ok', 'ok', 'up', 'up'][i],
    arms: st.arms.map((a) => ({ ...a, sh: up(a.sh, b), el: up(a.el, b), paw: up(a.paw, b) })), nozzle: [6, -8 + b, 'r'],
    hose: [[1, -10 + t], [1, -8 + b], [3, -6], [5, -7 + b]],
    tail: [[-4, -5], [-8, -3], [-12, -2], [-16, -2 - [0, 0, 1, 2][i]], [-19 + [0, 0, 2, 1][i], -4 - [0, 2, 3, 1][i]]],
    strings: [[[-3, -7 + b], [-5, -6 + b], [-6 + [0, 0, -1, -1][i], -4 + b]], [[-3, -7 + b], [-4, -4 + b]]],
  };
});

// run: bent double. 0 contact (the near foot lands ahead), 1 gather (both feet under him, the body lowest, the tank still up),
// 2 stretch (pushing off, both feet off the ground, the tank lands on his back), 3..5 the same on the far foot.
const STRIDE = [ // one leg through the six cels: knee and ankle (from the hip), the foot
  [[3, 2], [4, 4], 'flat'], [[2, 2], [0, 3], 'flat'], [[-1, 3], [-4, 3], 'toe'],
  [[-1, 1], [-4, 1], 'air'], [[2, 0], [0, 1], 'air'], [[3, 0], [5, 2], 'air'],
];
const RB = [0, 2, -1, 0, 2, -1], RH = [-1, 0, 2, -1, 0, 2], RT = [-2, 1, 2, -2, 1, 2], WAVE = [0, 1, 1, 0, -1, -1], AMP = [0, 0, 1, 2, 2];
export const run = [0, 1, 2, 3, 4, 5].map((i) => {
  const b = RB[i], hip = (dx) => [dx, -6 + b];
  const leg = (ph, far, dx) => { const [k, a, f] = STRIDE[ph], h = hip(dx); return L(h, [h[0] + k[0], h[1] + k[1]], [h[0] + a[0], h[1] + a[1]], f, far); };
  const tb = RT[i], tail = [[-3, -6], [-7, -6], [-11, -7], [-15, -8], [-19, -8]].map((q, j) => [q[0], q[1] + b + WAVE[(i - j + 6) % 6] * AMP[j]]);
  return {
    head: [7, -9 + RH[i]], torso: [1, -4 + b, 'hunch'], apron: [6, -8 + b, 'blow'],
    tank: [-1, -9 + tb], level: 5, tilt: [-1, -2, -1, -1, -2, -1][i], valve: 'rest', gauge: 'ok',
    legs: [leg((i + 3) % 6, true, 0), leg(i, false, 1)],
    arms: [{ far: true, sh: [5, -9 + b], el: [7, -7 + b], paw: [8, -7 + b], f: 'grip' }, { sh: [6, -9 + b], el: [7, -6 + b], paw: [9, -6 + b], f: 'grip' }],
    nozzle: [10, -6 + b, 'r'], hose: [[2, -6 + tb], [4, -4 + b], [7, -4 + b], [9, -5 + b]],
    tail, strings: [[[-1, -6 + b], [-4, -6 + b + WAVE[(i + 1) % 6]], [-7, -5 + b + 2 * WAVE[i]]], [[-1, -6 + b], [-4, -4 + b + WAVE[i]]]],
    shadow: [[-2, -1, 10, 2]],
  };
});

// whistle: 0 skid: heels dug in, leaning back, the tank thrown forward on his back, the liquid slapped up its front;
// 1 looks back over his shoulder at it, the liquid boils; 2 swell 1, the valve hot, his paws coming up off the wand;
// 3 swell 2, the jet strobes, he crouches; 4 swell 3, paws clamped over his ears; 5 swell 3, the tank shaking 2 px, the jet strobes.
const WB = [0, 0, 1, 2, 3, 3];
export const whistle = [0, 1, 2, 3, 4, 5].map((i) => {
  const d = WB[i], cover = i >= 4;
  const arms = i === 0 ? st.arms.map((a) => ({ ...a, sh: [a.sh[0] - 2, a.sh[1] + 1], el: [a.el[0] - 1, a.el[1] + 1], paw: [a.paw[0], a.paw[1] + 1] }))
    : i === 1 ? st.arms
    : i === 2 ? [{ far: true, sh: [1, -10], el: [3, -11], paw: [4, -13], f: 'grip' }, { sh: [2, -10], el: [4, -10], paw: [5, -12], f: 'grip' }]
    : i === 3 ? [{ far: true, sh: [1, -9], el: [3, -11], paw: [3, -14], f: 'grip' }, { sh: [2, -9], el: [5, -11], paw: [5, -14], f: 'grip' }]
    : [{ far: true, sh: [1, -8], el: [4, -10], paw: [3, -13], f: 'grip' }, { sh: [2, -8], el: [5, -10], paw: [4, -12], f: 'grip' }];
  return {
    head: i === 0 ? [1, -12, 'up'] : i <= 2 ? [3, -12 + d, 'look'] : i === 3 ? [3, -11, 'rest'] : [3, -9, 'cover'],
    torso: i === 0 ? [-1, -4, 'back'] : [0, -4 + d], apron: i === 0 ? [1, -11, 'sway'] : [2, -11 + d, 'hang'],
    tank: [[0, -9], [-2, -9], [-2, -9 + d], [-2, -9 + d], [-2, -9 + d], [-4, -9 + d]][i].concat(['rest', [0, 0, 1, 2, 3, 3][i]]),
    level: [5, 6, 6, 7, 8, 8][i], tilt: [2, 0, 0, 0, 0, 0][i], boil: [0, 1, 2, 1, 2, 1][i],
    valve: ['rest', 'rest', 'hot', 'hot2', 'hot', 'hot2'][i], gauge: ['up', 'red', 'red', 'red', 'red', 'red'][i],
    legs: i === 0 ? [L([-3, -6], [-1, -4], [1, -2], 'heel', true), L([-1, -6], [2, -4], [4, -2], 'heel')]
      : [L([-2, -6 + d], [-1, -4 + (d >> 1)], [-2, -2], 'flat', true), L([0, -6 + d], [2, -4 + (d >> 1)], [1, -2], 'flat')],
    arms, nozzle: i <= 1 ? [arms[1].paw[0] + 1, arms[1].paw[1], 'r'] : [6 - (i & 1), -3, 'd'],
    hose: i <= 1 ? [[i ? 1 : 3, -10], [1, -7], [3, -5], [arms[1].paw[0], arms[1].paw[1] + 1]] : [[1, -10 + d], [2, -6], [4, -2], [6 - (i & 1), -3]],
    tail: i === 0 ? [[-4, -5], [-7, -6], [-10, -8], [-13, -9], [-15, -12]]
      : [[-4, -5 + (d >> 1)], [-8, -3], [-12, -2], [-16, -3 - (i & 1) * 2], [-18, -6 - (i & 1)]],
    strings: [[[-3, -7 + d], [-5, -6 + d], [-6 - (i & 1), -4 + d]], [[-3, -7 + d], [-4, -4 + d]]],
  };
});

// hurt: 0 the flash: thrown 3 px back and a pixel up, chin up, arms flung; 1 bowled over backwards onto the tank, which has hit the
// ground behind him: legs kicking up in front, head back.
export const hurt = [
  {
    head: [0, -13, 'up'], torso: [-3, -5, 'back'], apron: [-1, -12, 'sway'], tank: [-6, -10], tilt: 2, level: 5, fx: 'flash',
    legs: [L([-5, -7], [-3, -5], [-3, -3], 'toe', true), L([-3, -7], [-1, -5], [0, -3], 'toe')],
    arms: [{ far: true, sh: [-2, -12], el: [0, -14], paw: [1, -16], f: 'grip' }, { sh: [-1, -12], el: [2, -13], paw: [4, -14], f: 'grip' }],
    nozzle: [4, -10, 'dr'], hose: [[-3, -11], [0, -9], [3, -10], [4, -10]],
    tail: [[-7, -6], [-10, -7], [-13, -9], [-15, -12], [-15, -15]], strings: null, shadow: [[-6, -1, 9, 2]],
  },
  {
    order: ['tail', 'tank', 'legF', 'armF', 'torso', 'legN', 'apron', 'hose', 'armN', 'nozzle', 'head'],
    head: [-1, -7, 'up'], torso: [-3, -1, 'back'], apron: [-1, -7, 'sway'], tank: [-7, -1, 'lean', 0, 'm'], tilt: -2, level: 5, valve: 'open',
    legs: [L([-3, -3], [0, -6], [2, -8], 'air', true), L([-1, -3], [2, -5], [5, -6], 'air')],
    arms: [{ far: true, sh: [-2, -8], el: [0, -10], paw: [2, -11], f: 'grip' }, { sh: [-1, -8], el: [2, -8], paw: [4, -9], f: 'grip' }],
    nozzle: [6, -3, 'd'], hose: [[-3, -3], [1, -2], [4, -2], [6, -3]],
    tail: [[-4, -2], [-8, -1], [-12, -1], [-15, -3], [-16, -6]], strings: null, shadow: [[-12, -1, 18, 2]],
  },
];

// stun: sat down, legs out, the tank set down behind him; stars wheel over his head; the tank ticks: the valve cap rattles, the needle
// jumps, the liquid rocks.
export const stun = [0, 1].map((i) => ({
  order: ['tail', 'tank', 'legF', 'armF', 'torso', 'legN', 'apron', 'hose', 'armN', 'nozzle', 'head', 'stars'],
  head: [2, -9 + i, 'daze'], torso: [0, -1, 'sit'], apron: [2, -8, 'sway'],
  tank: [-5, -1], level: 5, tilt: i ? 1 : -1, valve: i ? 'open' : 'rest', gauge: i ? 'red' : 'up',
  legs: [L([-1, -3], [2, -3], [4, -2], 'heel', true), L([1, -3], [4, -3], [6, -2], 'heel')],
  arms: [{ far: true, sh: [1, -8], el: [2, -6], paw: [3, -4], f: 'grip' }, { sh: [2, -8], el: [3, -5], paw: [5, -4], f: 'grip' }],
  nozzle: [7, -3, 'd'], hose: [[-2, -2], [2, -1], [5, -2], [7, -3]],
  tail: [[-2, -2], [-6, -1], [-10, -1], [-14, -2], [-16, -4 + i * 2]], strings: null,
  stars: [3, -19, i ? 'b' : 'a'], shadow: [[-10, -1, 18, 2]],
}));

// die: the tank has gone up. 0 thrown up and back, limbs flung; 1 tumbling, curled; 2 a quarter turn on, lower, about to land;
// 3 lands flat on his side, lower and flatter than he ever stood; 4 one ear flops: the twitch, held.
const NONE = { tank: null, hose: null, nozzle: null, strings: null, apron: null, head: null, torso: null, legs: [], arms: [], fx: 'soot' };
export const die = [
  { ...NONE, head: [-2, -16, 'up'], torso: [-4, -8, 'back'], apron: [-2, -15, 'sway'],
    legs: [L([-6, -10], [-3, -11], [-1, -13], 'air', true), L([-4, -10], [-1, -10], [1, -11], 'air')],
    arms: [{ far: true, sh: [-3, -15], el: [-5, -18], paw: [-6, -20], f: 'grip' }, { sh: [-2, -15], el: [1, -17], paw: [2, -19], f: 'grip' }],
    tail: [[-7, -9], [-10, -7], [-14, -7], [-17, -9], [-18, -12]], order: ['tail', 'legF', 'armF', 'torso', 'legN', 'apron', 'armN', 'head'],
    shadow: [[-6, -1, 7, 1]], sock: { head: [-2, -24], feet: [[-1, -13], [1, -11]] } },
  { ...NONE, whole: { map: DOWN.ball, at: [-8, -7] }, tail: [[-11, -10], [-14, -12], [-17, -11], [-19, -8]], order: ['tail', 'whole'],
    shadow: [[-11, -1, 7, 1]], sock: { head: [-8, -14], feet: [[-8, -1]] } },
  { ...NONE, whole: { map: DOWN.ball2, at: [-12, -2] }, tail: [[-9, -4], [-6, -6], [-3, -5], [-1, -3]], order: ['tail', 'whole'],
    shadow: [[-15, -1, 8, 2]], sock: { head: [-10, -2], feet: [[-12, -9]] } },
  { ...NONE, whole: { map: DOWN.flat, at: [-12, -1] }, tail: [[-19, -3], [-23, -3], [-26, -2], [-28, -4]], order: ['tail', 'whole'],
    shadow: [[-21, 0, 18, 1]], sock: { head: [-6, -6], feet: [[-15, -1], [-11, -1]] } },
  { ...NONE, whole: { map: DOWN.flat2, at: [-12, -1] }, tail: [[-19, -3], [-23, -2], [-26, -2], [-28, -2]], order: ['tail', 'whole'],
    shadow: [[-21, 0, 18, 1]], sock: { head: [-6, -5], feet: [[-15, -1], [-11, -1]] } },
];
