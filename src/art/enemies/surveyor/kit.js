// The Theodolite Surveyor's tone table. Every pixel of the figure goes through these glyphs.
// Body hue: patina (oxidised teal), owned by this enemy alone. Brass is trim (at most a third of the body). Nothing above L .78.
// danger appears ONLY on the lens in the last two cels of `aim` (glyphs H and h, reached by a swap on the lens, never typed in a map).
import { makeKit } from '../../rig/index.js';

export const K = makeKit({
  tones: {
    // patina body: three tones a long way apart (L .58 / .44 / .30). The shade is a shape on the right and under things, never a ring.
    T: ['patina', 6, 'u'], P: ['patina', 4, 'f'], p: ['patina', 2, 'r'],
    // brass trim: lit band and its shade. Two tones only (trim does not need more), L .58 / .435.
    B: ['brass', 5, 'u'], b: ['brass', 3, 'f'],
    // iron: the spindle, the spike shoes, the darkest seams in the housing (L .27, cooler than the patina shade).
    I: ['iron', 2, 'r'],
    // the lens: dark glass with one small steel glint. E is the rim and the eyepiece, e the glass, g the glint.
    E: ['oil', 2, 'f'], e: ['creek', 3, 'f'], g: ['steel', 5, 'l'],
    // the inspection tag and the page: paper, capped under white.
    W: ['paper', 6, 'u'], w: ['paper', 4, 'f'],
    // the hot lens (aim cels 2 and 3 only)
    H: ['danger', 5, 'f'], h: ['danger', 3, 'f'],
  },
  shade: ['TPpI', 'Bb', 'Ww', 'gee'],
  far: { T: 'P', P: 'p', p: 'I', B: 'b' },
  size: [72, 72, 36, 56],
});

export const P = { legFar: 1, legRear: 2, legNear: 3, legNear2: 4, plate: 5, collar: 6, spindle: 7, housing: 8, barrel: 9, lens: 30, tag: 31, bob: 32, clamp: 33, foot: 34, dial: 35, piece: 36 };
export const KEEP = new Set([P.lens, P.tag, P.bob, P.clamp, P.dial, P.foot]);
