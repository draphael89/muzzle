// The Bailiff facing E (profile, to screen right): whole poses typed by hand. His right side is towards the camera: the near arm is
// his right (with the armband), the far arm his left.
export const STAND = {
  head: [1, -29], coat: [-1, -31], skirt: [-1, -17, 'rest'],
  legs: [{ far: true, hip: [0, -12], k: [1, -7], foot: [1, -1] }, { hip: [-2, -12], k: [-3, -7], foot: [-3, -1] }],
  arms: [
    { far: true, sh: [1, -26], el: [3, -22], wr: [5, -20], gun: [1, 0], len: 4, side: 'L' },
    { sh: [-2, -27], el: [-1, -22], wr: [1, -18], gun: [2, 1], len: 5, band: true, side: 'R' },
  ],
  ears: [{ p: [[0, -35], [-2, -32], [-2, -28]] }],
  tail: [[-7, -12], [-10, -11], [-12, -13], [-13, -16]],
  whistle: { root: [3, -28], at: [2, -24] },
};

// idle: the far (left) pistol twirls once round the trigger finger: level, down, barrel up, back
export const TWIRL = [null, { gun: [1, 1] }, { gun: [0, -1], wr: [5, -21] }, { gun: [2, 1] }];

// whistle: 0 the pistols cross at his chest, barrels up, the head back; 1 the near paw brings the whistle to his mouth, cheeks puffed,
// the ear starts up and back, the whistle hot; 2 up on his toes blowing, the ear flung straight up.
export const whistle = [
  { head: [-1, 0], ear: [[-1, -1, -1, -2]], arms: [{ el: [3, -23], wr: [3, -25], gun: [1, -2] }, { el: [-2, -23], wr: [2, -23], gun: [1, -2] }], hem: [[-1, 0], [0, 0]], tail: 2 },
  { head2: 'puff', ears: [[[0, -35], [-3, -36], [-6, -37]]], armsFront: true, whistleFront: true, hot: true,
    arms: [{ el: [3, -23], wr: [3, -25], gun: [1, -2] }, { el: [-1, -26], wr: [4, -31], gun: [0, -1] }], whistle: { at: [6, -32] }, tail: 0 },
  { body: [0, -1], head2: 'puff', ears: [[[0, -36], [-1, -40], [-1, -45]]], armsFront: true, whistleFront: true, hot: true,
    arms: [{ el: [3, -24], wr: [3, -26], gun: [1, -2] }, { el: [-1, -27], wr: [4, -32], gun: [0, -1] }], whistle: { at: [6, -33] }, hem: [[-1, -1], [0, -1]], tail: -2 },
];
// fire, to screen right: 0 the far (left) pistol snaps out level at shoulder height; 1 its recoil kicks it up and rocks him back, the
// back of the coat swinging; 2 the near pistol out, the far one coming down; 3 its recoil; 4 both level for the ball; 5 the long
// recoil, both barrels up, the coat thrown back behind him, the ear flipped back.
export const fire = [
  { body: [1, 0], arms: [{ el: [5, -25], wr: [8, -25], gun: [1, 0] }, null], ear: [[-1, 0, -1, 0]], tail: 1 },
  { body: [-1, 0], arms: [{ el: [4, -26], wr: [6, -28], gun: [1, -1] }, null], ear: [[-2, 0, -3, -1]], hem: [[-2, 0], [-1, 0]], tail: 3 },
  { body: [1, 0], arms: [{ el: [4, -23], wr: [6, -21], gun: [2, 1] }, { el: [3, -24], wr: [6, -24], gun: [1, 0] }], ear: [[0, 0, 1, 0]], hem: [[-1, 0], [0, 0]], tail: 1 },
  { body: [-1, 0], arms: [{ el: [4, -23], wr: [6, -21], gun: [2, 1] }, { el: [2, -25], wr: [4, -27], gun: [1, -1] }], ear: [[-2, 0, -3, -1]], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: -1 },
  { body: [1, 0], arms: [{ el: [5, -25], wr: [8, -25], gun: [1, 0] }, { el: [3, -24], wr: [6, -24], gun: [1, 0] }], ear: [[0, 0, 0, 1]], tail: 0 },
  { body: [-2, 0], arms: [{ el: [3, -27], wr: [4, -30], gun: [1, -2] }, { el: [0, -27], wr: [2, -30], gun: [1, -2] }], ears: [[[-2, -35], [-5, -34], [-7, -31]]], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
];
// vault: 0 gather, crouched, the coat pooled, the ear forward; 1 spring off the back paw, stretched forward and up, the coat spread
// behind; 2 the apex, knees tucked, the coat flared out behind, the ear flung up and back; 3 land in a crouch, the ear flopping forward.
export const vault = [
  { body: [0, 3], ear: [[1, 0, 2, 1]], arms: [{ el: [3, -19], wr: [5, -17], gun: [1, -1] }, { el: [-1, -19], wr: [2, -15], gun: [1, -1] }], hem: [[0, -2], [0, -2]], tail: -2 },
  { body: [2, -5], feet: [[2, -3], [-3, -2]], ear: [[-1, 2, -3, 3]], arms: [{ el: [6, -30], wr: [9, -31], gun: [1, 0] }, { el: [2, -28], wr: [6, -28], gun: [1, 0] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
  { body: [3, -9], feet: [[3, -13], [1, -12]], ears: [[[3, -44], [0, -47], [-3, -49]]], arms: [{ el: [7, -33], wr: [10, -34], gun: [1, 0] }, { el: [3, -32], wr: [7, -32], gun: [1, 0] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 4 },
  { body: [1, 4], feet: [[2, 0], [1, 0]], ear: [[2, 1, 3, 3]], arms: [{ el: [5, -19], wr: [7, -16], gun: [2, 1] }, { el: [1, -19], wr: [4, -15], gun: [2, 1] }], hem: [[-2, -1], [0, -1]], tail: -1 },
];
// rest: 0 the near pistol raised to his nose, blowing the smoke off; 1 the head turned over his shoulder towards the camera, glancing
// for the next hedge, the pistol back at his hip, the ear swinging.
export const rest = [
  { head2: 'puff', armsFront: true, arms: [null, { el: [-1, -25], wr: [5, -31], gun: [0, -1] }], ear: [[0, 0, -1, 0]], tail: 1 },
  { head2: 'SE', head: [-1, 0], ear: [[1, 0, 2, 0]], hem: [[-1, 0], [0, 0]], tail: -2 },
];
// hurt (from in front): 0 the flash, thrown 2 px back and up, arms flung; 1 folded over the hit, nose down, the ear flung up, the
// coat swung forward, the pistols hanging.
export const hurt = [
  { body: [-2, -1], ear: [[-1, -2, -2, -4]], arms: [{ el: [3, -27], wr: [5, -30], gun: [1, -1] }, { el: [-4, -27], wr: [-5, -30], gun: [-1, -1] }], hem: [[1, 0], [1, 0]], tail: 2 },
  { body: [-1, 1], head: [2, 2], head2: 'down', ears: [[[2, -32], [0, -36], [-2, -39]]], arms: [{ el: [3, -20], wr: [4, -16], gun: [1, 2] }, { el: [0, -20], wr: [2, -15], gun: [1, 2] }], hem: [[2, 0], [2, 0]], tail: -2 },
];
