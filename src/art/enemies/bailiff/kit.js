// The Cinder Bailiff's tone table and part ids. Every pixel of the hound goes through these glyphs.
// Glance read at 1x: a long plum coat, a tan muzzle in a raised collar, two dark lop ears, a small iron pistol in each paw.
// Value plan: the head and muzzle light, the coat middle, the ears and the skirt's shade dark. Nothing above L .78; no red, orange,
// white or gold. danger shows ONLY on the whistle in the `whistle` clip, reached by a swap on the whistle's glyphs, never typed.
// Local coordinates: x right, y DOWN, (0, 0) = the ground point between the feet. A sole row is y = -1. He stands 38 px.
import { makeKit } from '../../rig/index.js';

export const K = makeKit({
  tones: {
    // fawn fur: lit crown and muzzle bridge, the body of the fur, its shade (L .66 / .52 / .37)
    F: ['fawn', 6, 'u'], f: ['fawn', 4, 'f'], t: ['fawn', 2, 'r'],
    // hide: the ears (lit L .34, shade L .23: the dark frame round the face, below the coat's value), the eyes and nose (the ear shade's dark). e and n are the same dark with their own glyphs so clean-up never eats them
    H: ['hide', 3, 'f'], h: ['hide', 1, 'r'], e: ['hide', 1, 'f'], n: ['hide', 1, 'f'],
    // the plum coat: lit shoulder and lapel, cloth, skirt shade and folds (L .53 / .40 / .28)
    C: ['plum', 6, 'u'], c: ['plum', 4, 'f'], p: ['plum', 2, 'r'],
    // brass: badge, buttons, buckle, the whistle (W, w: its own glyphs so it can go hot)
    B: ['brass', 5, 'u'], b: ['brass', 3, 'f'], W: ['brass', 5, 'u'], w: ['brass', 3, 'f'],
    // patina: the armband and the back-belt tab
    A: ['patina', 6, 'u'], a: ['patina', 4, 'f'],
    // iron: the pistols' barrels and locks (the grip is the ear shade, hide 1)
    I: ['iron', 7, 'u'], i: ['iron', 5, 'r'],
    // the hot whistle (the tell), reached only by swap: one tone, so the tell stays inside 16 colours
    X: ['danger', 5, 'f'],
    // the hurt's flash, reached only by the flash pass: the fur to a pale paper (fawn's own light step melts into sunlit grass), the coat
    // to its top step. Both stay under L .78
    Q: ['paper', 6, 'u'], K: ['plum', 7, 'u'],
  },
  shade: ['Fft', 'Hhe', 'Ccp', 'Bb', 'Ww', 'Aa', 'Ii'],
  far: { F: 'f', f: 't', H: 'h', C: 'c', c: 'p', I: 'i' },
  size: [88, 88, 44, 66],
});

export const P = { tail: 2, legF: 3, legN: 4, armF: 5, armN: 6, skirt: 8, coat: 9, collar: 10, head: 11, earF: 12, earN: 13, paw: 14, foot: 15,
  gun: 16, cord: 17, eye: 30, nose: 31, brass: 32, band: 33, whistle: 34 };
/** parts clean-up must never touch: the few spots where the detail lives */
export const KEEP = new Set([P.eye, P.nose, P.brass, P.band, P.whistle, P.gun, P.paw, P.cord]);
/** glyphs that carry their own part id wherever they are stamped */
export const GP = { e: P.eye, n: P.nose, B: P.brass, b: P.brass, A: P.band, a: P.band, W: P.whistle, w: P.whistle };
/** the whistle when it is blown: hot */
export const HOT = { W: 'X', w: 'X' };
/** the hurt's first cel: every tone to the lightest its ramp allows under L .78 */
export const FLASH = { F: 'Q', f: 'Q', t: 'Q', C: 'K', h: 'H', e: 'H', n: 'H', c: 'K', p: 'K', b: 'B', w: 'W', a: 'A', i: 'I' };
