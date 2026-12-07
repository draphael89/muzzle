// Bram's drawn maps: one character per pixel, one map PER VIEW. This is where his identity lives. Validated at load.
import { checkMap } from '../rig/index.js';
import { K } from './kit.js';

// Heads. A badger's head is a white wedge with two black stripes that start narrow at the nose, widen through the eyes and end in the ears.
// From the front they converge DOWN to the nose; in three-quarter the near stripe is a long diagonal and the far one is nearly upright; in
// profile one stripe runs from the ear through the eye to the nose; from behind there is no face at all: a white crown stripe between the
// black ears, then grizzled fur down to the nape and a white ruff at each cheek.
// `ax` = the column of the neck axis, `ay` = the row that sits on the neck point.
export const HEAD = {
  S: { ax: 7, ay: 10, m: [
    '..wM.......wM..',
    '.wMMM.WWW.wMMM.',
    '.MMMMWWWWWMMMM.',
    '.WMMMMWWWMMMMw.',
    'WWwMMMWWWMMMwwm',
    'WwwwMeMWMeMwwwm',
    'WwwwwMMWMMwwwwm',
    '.wwwwwMWMwwwwm.',
    '.wwwwwwnwwwwwm.',
    '..wwwwnnnwwwm..',
    '...mwwwnwwmm...',
    '.....mmmmm.....',
  ] },
  SE: { ax: 7, ay: 10, m: [
    '..wM.....wM....',
    '.wMMM.WWWMMM...',
    '.MMMMWWWWWMMM..',
    '.WMMMMWWWWMMMw.',
    'WWwMMMMWWWWMMwm',
    'WwwwMMeMWWWMeMm',
    'WwwwwMMMWWWMMwm',
    '.wwwwwwMMWWMwm.',
    '.wwwwwwwwMnnwm.',
    '..wwwwwwwnnnm..',
    '...mwwwwwwnmm..',
    '.....mmmmmm....',
  ] },
  /* a wedge, not a dome: the brow falls a pixel a row from the crown to the nose, the mask runs from the ear through the eye to the
     nose, a white lip sits under it and a dark mouth line under that (the dome it replaced read as a helmet with a black band) */
  E: { ax: 5, ay: 10, m: [
    '..wMM...........',
    '.wMMMMWWW.......',
    '.WMMMMWWWWW.....',
    'WWWMMMMWWWWW....',
    'WWwwMMMMMWWWW...',
    'WwwwwwMMMMMWWW..',
    'wwwwwwwwMMeMMWWW',
    'wwwwwwwwwwMMMMMn',
    '.wwwwwwwwwwwWWnn',
    '.mwwwwwwwwwmmmm.',
    '..mmwwwwwwwm....',
    '....mmmmmm......',
  ] },
  NE: { ax: 7, ay: 10, m: [
    '...wM.....Mw...',
    '..wMMM.WWWMMw..',
    '..MMMMWWWWMMM..',
    '.MMMMMWWWWMMMW.',
    'wMMMFFFWWMMMMWW',
    'wwMFFFFFWMMeMWn',
    'wwFFFFffffMMMwn',
    '.wFFfffffffMwwm',
    '.wFfffffffkwwm.',
    '..ffffffffkkm..',
    '...ffffffkk....',
    '....kffffk.....',
  ] },
  N: { ax: 7, ay: 10, m: [
    '..wM.......Mw..',
    '.wMMM.WWW.MMMw.',
    '.MMMMWWWWWMMMM.',
    '.MMMMMWWWMMMMM.',
    'wMMMMFFWFFMMMMm',
    'wwMMFFFFFFFMMwm',
    'wwMFFFFfffffMwm',
    '.wwFFfffffffwm.',
    '.wwFfffffffkwm.',
    '..wfffffffkkm..',
    '...fffffffkk...',
    '....kffffkk....',
  ] },
};

// Trunks: a pear in a leather vest, widest at the belt. From the front the vest opens on a wedge of dark chest fur; from behind it is one
// panel with a centre seam. `ax` = the column of the body axis. Row 0 sits on the shoulder line.
export const TORSO = {
  S: { ax: 8, m: [
    '....llllllll....',
    '..LLllkkkklllj..',
    '.LLlllkkkkllljj.',
    '.Lllllkkkkllljj.',
    'LLlllllkklllljjj',
    'Lllllllkkllllljj',
    'Llllllllllllljjj',
    'jjgjjjjggjjjjjjj',
    'Fffffffffffffkkk',
    '.Ffffffffffffkk.',
    '..ffffkkkkfffk..',
  ] },
  SE: { ax: 8, m: [
    '....llllllll....',
    '..LLlllkkkkllj..',
    '.LLllllkkkklljj.',
    '.Lllllllkkklljj.',
    'LLlllllllkklljjj',
    'Llllllllllkllljj',
    'Llllllllllllljjj',
    'jjjjgjjjjjggjjjj',
    'Fffffffffffffkkk',
    '.Ffffffffffffkk.',
    '..fffffkkkkffk..',
  ] },
  E: { ax: 6, m: [
    '...lllllll...',
    '.LLllllllkk..',
    'LLlllllllkkk.',
    'Llllllllllkk.',
    'Lllllllllllkk',
    'Llllllllllljj',
    'Llllllllllljj',
    'jjjjjjjjjjgjj',
    'Fffffffffffff',
    '.Fffffffffffk',
    '..ffffffffkk.',
  ] },
  NE: { ax: 8, m: [
    '....llllllll....',
    '..LLlllllllllj..',
    '.LLllllllllllljj',
    '.Llllljlllllllj.',
    'LLllllljlllllljj',
    'Llllllljlllllljj',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjgjj',
    'FFffffffffffffkk',
    '.Fffffffffffkkk.',
    '..fffkkkkffffk..',
  ] },
  N: { ax: 8, m: [
    '....llllllll....',
    '..LLlllllllllj..',
    '.LLllllllllllljj',
    '.Llllllljlllllj.',
    'LLlllllljllllljj',
    'Lllllllljllllljj',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjjjj',
    'FFffffffffffffkk',
    '.Fffffffffffkkk.',
    '..ffffkkkkfffk..',
  ] },
};

// The scarf where it wraps the neck. From the front the jaw sits over it and it shows as a V under the chin; from behind it is a whole
// band with the knot on the nape.
export const COLLAR = {
  S: { ax: 6, m: ['.RRRrrrrrrrd.', 'RRRrrrrrrrrrd', '.RRrrrrrrrrd.', '...Rrrrrdd...'] },
  SE: { ax: 6, m: ['.RRRrrrrrrrd.', 'RRRrrrrrrrrrd', '.RRrrrrrrrdd.', '....Rrrrrdd..'] },
  E: { ax: 5, m: ['.RRrrrrrrd.', 'RRRrrrrrrdd', '.Rrrrrrrdd.', '..rrrrdd...'] },
  NE: { ax: 6, m: ['.RRRrrrrrrrd.', 'RRRrrrrrrrrrd', '.RrRRrrrrrrd.', '...rRRrd.....'] },
  N: { ax: 6, m: ['.RRRrrrrrrrd.', 'RRRrrrrrrrrrd', '.RrrrRRrrrrd.', '....rRRrd....'] },
};

// Paws. Dark, broad. Front: toes toward the camera; back: a heel block; profile: a wedge pointing forward (right).
export const FOOT = { front: ['.Ffff.', 'kffffk'], back: ['.ffff.', '.kkkk.'], side: ['.Fff..', 'kfffff'] };
export const HAND = { near: ['Ff', 'fk'], far: ['fk', 'kk'] };
// The stub of a tail: profile and from behind. Grizzled, never white.
export const STUB = { E: ['Ff.', 'Fff', '.fk'], N: ['.FF.', 'Fffk', '.fk.'] };

// The roll: Bram curled into a wheel. Going round the rim: head, scarf, vest, rump, feet. Four quarter turns, typed, never rotated.
// SIDE rolls to the right (clockwise on screen). FRONT rolls toward the camera: what was on top comes down the face of the wheel.
export const BALL = {
  side: [[
    '......lllllRR......',
    '....LLllllRRRRr....',
    '...LLlllllrRRRrW...',
    '..LLlllllljrRrWWM..',
    '.FLlllllljjrrWWMMW.',
    '.FFllllljjkrWWMeMW.',
    'FFFflllljjkkrWMMMWw',
    'FFFfflljjkkkkwWMMWw',
    'FFffffjjkkkkkwwWWwn',
    'Fffffffkkkkkkmwwwnn',
    'Ffffffffkkkkkkmwwwm',
    '.ffffffffkkkFffkmm.',
    '.fffffffkkkkffffkk.',
    '..ffffffkkkkkffkk..',
    '...fffkkkkkkkkkk...',
    '....fkkkkkkkkkk....',
    '......kkkkkkk......',
  ], [
    '......FFFFFll......',
    '....FFFFFFfllll....',
    '...FFFFfffjllllL...',
    '..kFFFffffjjllllL..',
    '.kkFFfffffkjjlllll.',
    '.kkkfffffkkkjjllll.',
    'kkkkkfffkkkkkjjllll',
    'kFfkkkkkkkkkkrjjlll',
    'kfffkkkkkkkkrRrjjlj',
    'kkffknwwkkkrRRRrjjj',
    'kkkknwwMMwkrRRRRrjj',
    '.kkmwwMeMWwrrRRRrd.',
    '.kmwwWMMMWWwrrRrdd.',
    '..mwWWWMMWWWwrrdd..',
    '...mwwWWWWWWWwmm...',
    '....mmwwWWWwwmm....',
    '......mmwwwmm......',
  ], [
    '......kkkkkkk......',
    '....nwkkkkkkkkk....',
    '...nnwWwkkkffkkk...',
    '..wwMMWWwkkFffkkk..',
    '.wWMeMWWwkkkkkkkff.',
    '.WWMMMWWwkkkkkkfff.',
    'WWWWMMWWwwkkkkkffff',
    'wWWWWWWwwrkkkkfffFF',
    'RRwwwwwwrrkkkjfffFF',
    'RRRRrrrrrrkjjjfffFF',
    'rRRRrrrrdjjjllfffFf',
    '.rrrrrddjjllllfffk.',
    '.drrddjjllllllffkk.',
    '..dddjjlllllllfkk..',
    '...jjjlllllllljk...',
    '....jjjlllllljj....',
    '......jjjjjjj......',
  ], [
    '......RRWWWWw......',
    '....RRRrWWMMWWw....',
    '...RRRRrwWMeMWWw...',
    '..LRRRrrwwWMMMWwn..',
    '.LLlRrrrkwwWWWwwnn.',
    '.LlllrrdkkwwwwwmkF.',
    'LLllllddjkkkmmmkkFf',
    'Llllllljjkkkkkkkfff',
    'Lllllljjfkkkkkkkkff',
    'llllljjfffkkkkkkkkk',
    'llljjjfffffkkkkkkkk',
    '.jjjfffffffffkkkkk.',
    '.jjfffffffffffkkkk.',
    '..fffffffffffffkk..',
    '...fffffffffffkk...',
    '....fffffffffkk....',
    '......ffffkkk......',
  ]],
  front: [[
    '......lllllll......',
    '....LLlllllllll....',
    '...LRRRRRRRRRrrl...',
    '..LRwMRRRRRRrwMrj..',
    '.LRwMMMrWWWrwMMMrj.',
    '.FfMMMMWWWWWMMMMfk.',
    'FFfWMMMMWWWMMMMwfkk',
    'FfWWwMMMWWWMMMwwmfk',
    'FfWwwwMeMWMeMwwwmfk',
    'ffWwwwwMMWMMwwwwmkk',
    'fkkwwwwwMWMwwwwmkkk',
    '.kkwwwwwwnwwwwwmkk.',
    '.kFfwwwwnnnwwwmFfk.',
    '..kffmwwwnwwwmffk..',
    '...kkffmmmmmffkk...',
    '....kkkkkkkkkkk....',
    '......kkkkkkk......',
  ], [
    '......FFFFFff......',
    '....FFFFFFffffk....',
    '...jjjjjjjjjjjjj...',
    '..LLlllllljlllljj..',
    '.LLllllllljllllljj.',
    '.Llllllllljllllljj.',
    'LLlllllllljlllllljj',
    'Lllllllllljlllllljj',
    'Lllllllllljlllllljj',
    'RRRRRrrrrrrrrrrrrdd',
    'RRRRRRrrrrrrrrrrrdd',
    '.rRRRrrrrrrrrrrrdd.',
    '.wMMFFFFWWWFFFfMMw.',
    '..MMMFFFWWWFffMMM..',
    '...MMMMWWWWWMMMM...',
    '....wMMWWWWWMMw....',
    '......wwWWWww......',
  ], [
    '......kkkkkkk......',
    '....kFfkkkkkFfk....',
    '...kfffkkkkkfffk...',
    '..kkffkkkkkkkffkk..',
    '.FFffkkkkkkkkkfffk.',
    '.FFFffffkkkkffffkk.',
    'FFFFfffffFfffffffkk',
    'FFFfffffFFFffffffkk',
    'FFffffffFffkfffffkk',
    'Ffffffffffkkfffffkk',
    'Fffffffffffffffffkk',
    '.fffffffffffffffkk.',
    '.jjjjjjjjjjjjjjjjj.',
    '..llllllljllllljj..',
    '...lllllljlllljj...',
    '....llllljllljj....',
    '......lljjjjj......',
  ], [
    '......wwnnnww......',
    '....wwwwnnnwwwm....',
    '...wwwwMMWMMwwwm...',
    '..wwwwMeMWMeMwwwm..',
    '.kFfwMMMWWWMMMwFfk.',
    '.kffkkkkkkkkkkkffk.',
    'kkkkFFfkkkkkFFfkkkk',
    'kkkFfffkkkkkFfffkkk',
    'kkFFfffkkkkkFFfffkk',
    'kkFffffkkkkkFffffkk',
    'fkkffffkkkkkkffffkk',
    '.ffkkkkkkkkkkkkkkk.',
    '.ffffffkkkkkkfffkk.',
    '..fffffffffffffkk..',
    '...fffffffffffkk...',
    '....fffffffffkk....',
    '......ffffkkk......',
  ]],
};
/** dead on the ground, head toward +x: 30 x 10 for the 33 px body. Used by every view (the west side mirrors it) */
export const DOWN = [
  '..........lllll...............',
  '.......LLLllllllj.....M...M...',
  '.....LLLlllllllllj...wMMwwMMw.',
  '...FFLlllllllllljjRRwWMMWWMMW.',
  '..FFfflllllllllljjRRrWWMMWMMWw',
  '.FFfffljjjjjjjjjjrRRrwWMeWeMww',
  '.FfffffjjjjjjjjjkrrrdwwMMWMMwn',
  'kFffffffffffffkkkkddmwwwWWWwnn',
  'kkkfffffffffkkk.fffkkmmwwwwwm.',
  'kk...kkkkkkk....kffk...mmmmm..',
];
/** the cel before it: his knees have gone and he pitches onto his paws, head toward +x */
export const PITCH = [
  '......LLlll...............',
  '....LLLllllll.............',
  '..FFLLllllllllj...........',
  '.FFFflllllllllljj.........',
  'FFFfffllllllllljjRR.M..M..',
  'FFffffjlllllllljjRRwMMwMM.',
  'FfffffjjllllllljrRRWMMWMMw',
  'ffffffkjjlllllljrRrWWMMWMW',
  'fffffkkkjjjlllljdrwWWMeMWw',
  '.ffffkkkkkjjjjjkddwwwMMMww',
  '.fffkkkkkkkfffkkk.mwwwMwwn',
  '.kffkkkkkkkkfffk...mwwwwnn',
  '.kkfffkkkkk.kfffk...mmwwm.',
  '..kffffkkk...kfffk........',
  '..kkfffffk....kffFf.......',
  '...kkFffffk....kFfff......',
  '....kkfffffk....kkkk......',
];
for (const [v, set] of Object.entries(BALL)) set.forEach((m, i) => checkMap(K, `BALL.${v}.${i}`, m));
checkMap(K, 'DOWN', DOWN); checkMap(K, 'PITCH', PITCH);

// ---- second pass: a pose is a choice of maps, never a rotation. Tilted heads and leaning torsos live in the view file that uses them
// (views/<view>.js HEADS, TORSOS); the paws below are shared.
/** side paws by how the foot meets the ground. at = where the map's top-left sits from the ankle. flat: the sole row is ankle + 2 */
export const FOOTS = {
  flat: { at: [-2, 1], m: ['.Fff..', 'kfffff'] },
  heel: { at: [-2, 0], m: ['....Ff', '.Ffff.', 'kff...'] }, // heel strike: toe up
  toe: { at: [-2, 0], m: ['kF....', '.fff..', '..ffff'] }, // push off: heel up, toes down
  air: { at: [-1, 0], m: ['kF.', 'ff.', '.ff', '..f'] }, // kicked up behind: the sole faces back
  tuck: { at: [-2, 1], m: ['.Fff.', 'kffff'] }, // swinging through, level and small
};
/** front and back paws by what the leg is doing. The sole row of a planted paw is y - 1; fwd comes toward the camera, so it is a row taller
 *  and sits a row lower; tip is the push off (heel up, toes only); hang is the paw of a lifted leg, small and dark under the knee */
export const FOOTF = {
  front: { front: FOOT.front, fwd: ['.Ffff.', 'Ffffff', 'kffffk'], tip: ['..Ff..', '.kffk.'], hang: ['.Ff.', 'kffk'] },
  back: { front: FOOT.back, fwd: ['.ffff.', '.kkkk.'], tip: ['.ffff.', 'kffffk', '.kkkk.'], hang: ['.ff.', '.kk.'] }, // seen from behind, the push-off paw shows its sole
};
for (const [v, set] of Object.entries(FOOTF)) for (const [k, q] of Object.entries(set)) checkMap(K, 'footf ' + v + ' ' + k, q);
for (const [k, q] of Object.entries(FOOTS)) checkMap(K, 'foot ' + k, q.m);
