// The Cinder Bailiff's tone table and part ids. Every pixel of the hound goes through these glyphs.
// Glance read at 1x: a long indigo coat, a tan muzzle in an iron collar, two dark lop ears, a brass pistol in each paw (one up by the
// shoulder, one out from the hip), a paper armband.
// Value plan: the head and muzzle light, the coat middle, the ears and the skirt's shade dark. Nothing above L .78; no red, orange,
// white or gold. danger shows ONLY on the whistle in the `whistle` clip, reached by a swap on the whistle's glyphs, never typed.
// Local coordinates: x right, y DOWN, (0, 0) = the ground point between the feet. A sole row is y = -1. He stands 38 px.
import { makeKit } from '../../rig/index.js';

export const K = makeKit({
  tones: {
    // fawn fur: lit crown and muzzle bridge, the body of the fur, its shade (L .66 / .52 / .37)
    F: ['fawn', 6, 'u'], f: ['fawn', 4, 'f'], t: ['fawn', 2, 'r'],
    // hide: the ears and legs (lit L .40, shade L .28: the dark frame round the face), the eyes and nose and the pistol grips (the ear
    // shade's dark). e and n are the same dark with their own glyphs so clean-up never eats them. Re-stepped from L .34 / .23 (hound-rat
    // pass): at .34 the legs and ears were most of what faded into the shaded oak floor (bark 2-3, turf 2). The shade (.28) is under the
    // enemy floor of .30, kept to edges, the far ear and the far leg; check.mjs gates the shade ground.
    H: ['hide', 4, 'f'], h: ['hide', 2, 'r'], e: ['hide', 2, 'f'], n: ['hide', 2, 'f'],
    // the indigo coat: lit shoulder and lapel, cloth, skirt shade and folds (L .61 / .46 / .33; was .46 / .33 / .22, which sank into oak
    // shade). The body of the coat (.46) stays under the fawn head (.52-.66); only the lit shoulders reach .61. Blue-violet: far from
    // danger's magenta (so the whistle stays loud on him) and from the Surveyor's teal
    C: ['indigo', 7, 'u'], c: ['indigo', 5, 'f'], p: ['indigo', 3, 'r'],
    // iron: the stand-up collar, the cuffs and the belt (L .27 / .22), always laid on cloth 4 or lit 6, never on the coat's shade
    J: ['iron', 2, 'f'], j: ['iron', 1, 'r'],
    // paper: the armband (L .70), the light patch on the sleeve; its badge is brass
    A: ['paper', 5, 'u'],
    // brass: the badge and the whistle (W, w: their own glyphs so the whistle can go hot)
    B: ['brass', 5, 'u'], b: ['brass', 3, 'f'], W: ['brass', 5, 'u'], w: ['brass', 3, 'f'],
    // the pistols' barrels and flared muzzles: brass, lit top and dark under (L .58 / .43: the dark row is what reads on straw; .36 faded into oak shade), their own glyphs so they carry the gun part.
    // Brass is fawn's twin in colour, so a barrel never lies on fur: a dark lock (h) sits between the paw and the barrel
    G: ['brass', 5, 'u'], g: ['brass', 3, 'r'],
    // the hot whistle (the tell), reached only by swap: one tone, a block of 3x3 or more
    X: ['danger', 4, 'f'],
    // the hurt's flash, reached only by the flash pass: the fur to a pale paper, the coat to its top step. Both stay under L .78
    Q: ['paper', 6, 'u'], K: ['indigo', 7, 'u'],
  },
  shade: ['Fft', 'Hhe', 'Ccp', 'Jj', 'Bb', 'Ww', 'Gg'],
  far: { F: 'f', f: 't', H: 'h', C: 'c', c: 'p', J: 'j' }, // a far pistol keeps its lit brass: darkened it reads as a stick
  size: [96, 96, 48, 72],
});

export const P = { tail: 2, legF: 3, legN: 4, armF: 5, armN: 6, skirt: 8, coat: 9, collar: 10, head: 11, earF: 12, earN: 13, paw: 14, foot: 15,
  gun: 16, cord: 17, trim: 18, eye: 30, nose: 31, brass: 32, band: 33, whistle: 34 };
/** parts clean-up must never touch: the few spots where the detail lives */
export const KEEP = new Set([P.eye, P.nose, P.brass, P.band, P.whistle, P.gun, P.paw, P.cord, P.trim]);
/** glyphs that carry their own part id wherever they are stamped */
export const GP = { e: P.eye, n: P.nose, B: P.brass, b: P.brass, A: P.band, W: P.whistle, w: P.whistle, J: P.trim, j: P.trim };
/** the whistle when it is blown: hot */
export const HOT = { W: 'X', w: 'X' };
/** the hurt's first cel: every tone to the lightest its ramp allows under L .78 */
export const FLASH = { F: 'Q', f: 'Q', t: 'Q', C: 'K', h: 'H', e: 'H', n: 'H', c: 'K', p: 'K', b: 'B', w: 'W', g: 'G', j: 'J' };
