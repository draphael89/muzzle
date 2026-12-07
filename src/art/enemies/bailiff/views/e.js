// The Bailiff facing E (profile, to screen right): whole poses typed by hand. His right side is towards the camera: the near arm is
// his right (with the armband), the far arm his left.
export const STAND = {
  head: [1, -29], coat: [-1, -31], skirt: [-1, -17, 'rest'],
  legs: [{ far: true, hip: [0, -12], k: [1, -7], foot: [1, -1] }, { hip: [-2, -12], k: [-3, -7], foot: [-3, -1] }],
  arms: [
    { far: true, sh: [1, -26], el: [2, -21], wr: [4, -19], gun: [1, 0], side: 'L' },
    { sh: [-2, -27], el: [-5, -22], wr: [-8, -26], gun: [0, -1], band: true, side: 'R' },
  ],
  ears: [{ p: [[0, -35], [-2, -32], [-2, -28]] }],
  tail: [[-7, -12], [-10, -11], [-12, -13], [-13, -16]],
  whistle: { root: [3, -28], at: [2, -24] },
};

// idle: the far (left) pistol twirls once round the trigger finger: level, down, barrel up, back
export const TWIRL = [null, { gun: [1, 1] }, { gun: [0, -1], wr: [4, -20] }, { gun: [2, 1] }];

// whistle: 0 the breath, sunk, the ear forward, both pistols hanging; 1 the nose thrown up with the whistle in his teeth in front of it,
// against the sky, the near pistol up behind his shoulder, the far one pointing up ahead, the ear flung out behind; 2 blowing, the ear up.
export const whistle = [
  { body: [0, 1], head: [0, 1], ear: [[1, 1, 2, 2]], arms: [{ el: [2, -20], wr: [3, -17], gun: [0, 1] }, { el: [-3, -21], wr: [-3, -17], gun: [0, 1] }], hem: [[-1, 0], [0, 0]], tail: 2 },
  { head2: 'puff', ears: [{ m: 'out', at: [0, -36] }], whistleFront: true, hot: true, whistle: { at: [10, -37] }, coat2: 'lift',
    arms: [{ el: [3, -23], wr: [5, -24], gun: [1, -1] }, { el: [-5, -22], wr: [-8, -27], gun: [0, -1] }], tail: 0 },
  { body: [0, -1], head2: 'puff', ears: [{ m: 'up', at: [0, -36] }], whistleFront: true, hot: true, whistle: { at: [10, -38] }, coat2: 'lift',
    arms: [{ el: [3, -24], wr: [5, -25], gun: [1, -1] }, { el: [-5, -24], wr: [-8, -29], gun: [0, -1] }], hem: [[-1, -1], [0, -1]], tail: -2 },
];
// fire, to screen right, each arm straight out level from the shoulder: 0 the far (left) pistol snaps out; 1 its kick throws the arm up
// and rocks him back, the ear still forward; 2 the near pistol out, the far back to the hip, the ear and the coat tails thrown back by the
// first kick; 3 the near one kicks; 4 both level for the ball, the ear thrown again; 5 the long recoil, both kicked up, the coat back.
export const fire = [
  { body: [1, 0], arms: [{ el: [5, -25], wr: [9, -25], gun: [1, 0] }, null], ear: [[1, 0, 1, 0]], tail: 1 },
  { body: [-1, 0], arms: [{ el: [4, -27], wr: [7, -30], gun: [1, -1] }, null], ear: [[1, 0, 1, 0]], tail: 1 },
  { body: [1, 0], arms: [{ el: [3, -21], wr: [5, -19], gun: [1, 0] }, { el: [2, -25], wr: [6, -25], gun: [1, 0] }], ears: [[[0, -35], [-3, -34], [-6, -32]]], coat2: 'back', hem: [[-2, 0], [-1, 0]], tail: 3 },
  { body: [-1, 0], arms: [{ el: [3, -21], wr: [5, -19], gun: [1, 0] }, { el: [1, -27], wr: [4, -30], gun: [1, -1] }], ear: [[-1, 0, -2, -1]], hem: [[-1, 0], [0, 0]], tail: 1 },
  { body: [1, 0], arms: [{ el: [5, -26], wr: [9, -26], gun: [1, 0] }, { el: [2, -24], wr: [6, -24], gun: [1, 0] }], ears: [[[0, -35], [-3, -34], [-6, -32]]], coat2: 'back', hem: [[-2, 0], [-1, 0]], tail: -1 },
  { body: [-2, 0], arms: [{ el: [3, -28], wr: [5, -31], gun: [1, -1] }, { el: [0, -28], wr: [2, -31], gun: [1, -1] }], ears: [[[-2, -35], [-5, -34], [-7, -31]]], coat2: 'lift', skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
];
// vault: 0 gather, crouched, the coat pooled, the ear forward; 1 spring off the back paw, stretched forward and up, the coat spread
// behind; 2 the apex, knees tucked, the coat flared out behind, the ear flung up and back; 3 land in a crouch, the ear flopping forward.
export const vault = [
  { body: [0, 3], ear: [[1, 0, 2, 1]], arms: [{ el: [3, -19], wr: [5, -17], gun: [1, -1] }, { el: [-1, -19], wr: [2, -15], gun: [1, -1] }], hem: [[0, -2], [0, -2]], tail: -2 },
  { body: [2, -5], feet: [[2, -3], [-3, -2]], ear: [[-1, 2, -3, 3]], arms: [{ el: [6, -30], wr: [9, -31], gun: [1, 0] }, { el: [2, -28], wr: [6, -28], gun: [1, 0] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
  { body: [3, -9], feet: [[3, -13], [1, -12]], ears: [{ m: 'up', at: [0, -35] }], arms: [{ el: [7, -33], wr: [10, -34], gun: [1, 0] }, { el: [3, -32], wr: [7, -32], gun: [1, 0] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 4 },
  { body: [1, 4], feet: [[2, 0], [1, 0]], ear: [[2, 1, 3, 3]], arms: [{ el: [5, -19], wr: [7, -16], gun: [2, 1] }, { el: [1, -19], wr: [4, -15], gun: [2, 1] }], hem: [[-2, -1], [0, -1]], tail: -1 },
];
// rest: 0 the near pistol raised to his nose, blowing the smoke off; 1 the head turned over his shoulder towards the camera, glancing
// for the next hedge, the pistol back at his hip, the ear swinging.
export const rest = [
  { head2: 'puff', armsFront: true, arms: [null, { el: [4, -25], wr: [10, -29], gun: [0, -1] }], ear: [[0, 0, -1, 0]], tail: 1 },
  { head2: 'SE', head: [-1, 0], ear: [[1, 0, 2, 0]], hem: [[-1, 0], [0, 0]], tail: -2 },
];
// hurt (from in front): 0 the flash, thrown 2 px back and up, arms flung; 1 folded over the hit, nose down, the ear flung up, the
// coat swung forward, the pistols hanging.
export const hurt = [
  { body: [-2, -1], ear: [[-1, -2, -2, -4]], arms: [{ el: [3, -27], wr: [5, -30], gun: [1, -1] }, { el: [-4, -27], wr: [-5, -30], gun: [-1, -1] }], hem: [[1, 0], [1, 0]], tail: 2 },
  { body: [-1, 1], head: [2, 2], head2: 'down', ears: [{ m: 'out', at: [1, -35] }], arms: [{ el: [3, -20], wr: [4, -16], gun: [0, 1] }, { el: [-1, -20], wr: [0, -16], gun: [0, 1] }], hem: [[2, 0], [2, 0]], tail: -2 },
];
