// Bram, second pass: the maps the typed poses need on top of the first set. Typed by hand (drafted from the standing maps, then corrected).
// Heads carry a tilt, torsos a lean, feet an angle: a pose is a choice of these, never a rotation.
import { checkMap } from '../rig/index.js';
import { K } from '../bram/kit.js';
import { HEAD as H1, TORSO as T1 } from '../bram/maps.js';

/** side heads. E = level, Ed = nose down (a lunge, a landing), Eu = nose up (a coil, a blow taken). ax, ay = the neck point */
export const HEAD = {
  E: H1.E,
  Ed: { ax: 5, ay: 11, m: [
    '..wMM..........',
    '.wMMMM.........',
    '.WMMMMWWWW.....',
    'WWWMMMMWWWWW...',
    'WWwwMMMMWWWWWW.',
    'WwwwwMMMMMWWWWW',
    'wwwwwwwMMMMWWWW',
    'wwwwwwwwMMeMMWW',
    'wwwwwwwwwwMMMMn',
    '.mwwwwwwwwwMMnn',
    '..mmwwwwwwwwmmn',
    '....mmwwwwwmm..',
    '......mmmmm....',
  ] },
  Eu: { ax: 5, ay: 10, m: [
    '...wM....WWW...',
    '..wMMM.WWWWWWW.',
    '.wMMMMWWWWWWWWW',
    '.WMMMMMWWWWWWWW',
    'WWWwMMMMMMWWWWn',
    'WWwwwwMMMMeMMnn',
    'WwwwwwwwwMMMmmn',
    'wwwwwwwwwwwwmm.',
    'wwwwwwwwwwwmm..',
    '.mwwwwwwwwmm...',
    '..mmwwwwwmm....',
    '....mmmmm......',
  ] },
};
/** side torsos, 15 wide so every one is stamped from the same column (ax 7 = the spine at the belt). up, l1, l2 = leaning 0, 1, 2 px
 *  into the run; b1 = leaning back; lo = crouched (a row shorter, the rump a pixel wider) */
export const TORSO = {
  up: { ax: 7, m: T1.E.m.map((r) => '.' + r + '.') },
  l1: { ax: 7, m: [
    '.....lllllll...',
    '...LLllllllkk..',
    '..LLlllllllkkk.',
    '..Llllllllllkk.',
    '.Lllllllllllkk.',
    '.Llllllllllljj.',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
  l2: { ax: 7, m: [
    '......lllllll..',
    '....LLllllllkk.',
    '...LLlllllllkkk',
    '..Llllllllllkk.',
    '..Lllllllllllkk',
    '..Llllllllllljj',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
  b1: { ax: 7, m: [
    '...lllllll.....',
    '.LLllllllkk....',
    'LLlllllllkkk...',
    'Llllllllllkk...',
    '.Lllllllllllkk.',
    '.Llllllllllljj.',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
  lo: { ax: 7, m: [
    '......lllllll..',
    '....LLllllllkk.',
    '...LLlllllllkkk',
    '..Lllllllllllkk',
    '..Llllllllllljj',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    'FFfffffffffffff',
    '.Fffffffffffffk',
    '..fffffffffkkk.',
  ] },
};
/** side paws by how the foot meets the ground. [dx, dy] = where the map's top-left sits from the ankle. flat: the sole row is ankle + 2 */
export const FOOT = {
  flat: { at: [-2, 1], m: ['.Fff..', 'kfffff'] },
  heel: { at: [-2, 0], m: ['....Ff', '.Ffff.', 'kff...'] }, // heel strike: toe up
  toe: { at: [-2, 0], m: ['kF....', '.fff..', '..ffff'] }, // push off: heel up, toes down
  air: { at: [-1, 0], m: ['kF.', 'ff.', '.ff', '..f'] }, // kicked up behind: the sole faces back
  tuck: { at: [-2, 1], m: ['.Fff.', 'kffff'] }, // swinging through, level and small
};
for (const set of [HEAD, TORSO]) for (const [k, v] of Object.entries(set)) checkMap(K, 'bram2 ' + k, v.m);
for (const [k, v] of Object.entries(FOOT)) checkMap(K, 'bram2 foot ' + k, v.m);
