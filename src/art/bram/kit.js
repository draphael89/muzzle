// Bram the badger: tone table and part ids. Every pixel of him goes through these glyphs.
// Glance read at 1x: white blaze, dark mask, red scarf, dark feet. Value plan: head light, vest and scarf middle, fur dark.
// Local coordinates: x right, y DOWN, (0, 0) = the ground point between the feet. A sole row is y = -1. He stands 30 px.
import { makeKit } from '../rig/index.js';

export const K = makeKit({
  tones: {
    // badger white: lit crown, face, and its COOL shade from another ramp
    W: ['blaze', 6, 'u'], w: ['blaze', 4, 'f'], m: ['mist', 5, 'r'],
    // charcoal fur: grizzled lit back, body, deep shade. M is the mask stripe and n the nose: the same dark, own glyphs so clean-up never eats them
    F: ['fur', 6, 'u'], f: ['fur', 4, 'f'], k: ['fur', 2, 'r'], M: ['fur', 2, 'f'], n: ['fur', 1, 'f'],
    e: ['leather', 7, 'f'], // the eye: one warm pixel inside each mask stripe. The only pair on him
    // Rebel Vermilion: lit fold, cloth, shade. Bram's alone
    R: ['scarf', 6, 'u'], r: ['scarf', 4, 'f'], d: ['scarf', 2, 'r'],
    // leather vest and belt: two tones and one lit shoulder edge
    L: ['leather', 6, 'u'], l: ['leather', 4, 'f'], j: ['leather', 2, 'r'],
    g: ['brass', 6, 'f'], // buckle, shell loops
    // weapons
    S: ['steel', 6, 'u'], s: ['steel', 4, 'f'], i: ['iron', 6, 'u'], I: ['iron', 4, 'r'], b: ['brass', 4, 'r'],
    o: ['wood', 4, 'f'], O: ['wood', 2, 'r'], // the gun's stock
  },
  shade: ['Wwm', 'Ffk', 'Rrd', 'Llj', 'Ss', 'iI', 'gb', 'oO'],
  far: { F: 'f', f: 'k', L: 'l', l: 'j', W: 'w', w: 'm', R: 'r', r: 'd' },
  size: [64, 64, 32, 46],
});

export const P = { tail: 4, legF: 6, legN: 7, armF: 9, armN: 11, torso: 14, collar: 15, head: 16, paw: 17, eye: 30, nose: 31, mask: 32, gold: 33, blade: 40, gun: 41, smear: 20 };
/** parts clean-up must never touch: the few spots where the detail lives */
export const KEEP = new Set([P.eye, P.nose, P.mask, P.gold, P.blade, P.gun, P.paw]);
/** glyphs that carry their own part id wherever they are stamped */
export const GP = { e: P.eye, n: P.nose, M: P.mask, g: P.gold };
