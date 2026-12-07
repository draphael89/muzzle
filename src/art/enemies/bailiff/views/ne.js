// The Bailiff facing NE (three-quarter away, turned to screen right): the back of the head with the muzzle tip past it, the collar's
// back, the vent and the tail. His right side (the armband) is the near one, on screen right.
export const STAND = {
  head: [0, -28], collar: [0, -32], coat: [0, -28], skirt: [0, -17, 'rest'],
  legs: [{ far: true, hip: [-3, -12], foot: [-4, -2] }, { hip: [2, -12], foot: [3, -1], mirror: true }],
  arms: [
    { far: true, sh: [-5, -26], el: [-6, -22], wr: [-7, -19], gun: [-1, -2], side: 'L' },
    { sh: [5, -27], el: [7, -22], wr: [7, -18], gun: [1, 0], band: true, side: 'R' },
  ],
  ears: [{ p: [[-3, -35], [-5, -32], [-5, -28]] }, { p: [[3, -35], [5, -32], [5, -28]] }],
  tail: [[-1, -12], [-2, -9], [-5, -8], [-7, -10]],
  whistle: null,
};

// idle: the far (left) pistol twirls once
export const TWIRL = [null, { gun: [-1, 0] }, { gun: [0, 1], wr: [-7, -20] }, { gun: [-1, -1] }];

// whistle from three-quarter behind: 0 the arms in, barrels crossed up past the shoulders; 1 the near paw up to his mouth, the head back,
// the hot whistle showing past his cheek, the ears starting up; 2 blowing, the ears flung up.
export const whistle = [
  { arms: [{ el: [-7, -23], wr: [-3, -25], gun: [1, -2], far: true }, { el: [7, -23], wr: [3, -24], gun: [-1, -2] }], ear: [[0, -1, 0, -2]], tail: 2 },
  { head: [0, 1], ears: [[[-3, -34], [-6, -35], [-8, -37]], [[3, -34], [6, -35], [8, -37]]], hot: true, whistle: { at: [7, -31] },
    arms: [{ el: [-7, -23], wr: [-3, -25], gun: [1, -2], far: true }, { el: [8, -27], wr: [6, -31], gun: [0, -1] }], tail: 0 },
  { body: [0, -1], head: [0, 1], ears: [[[-3, -35], [-4, -39], [-4, -43]], [[3, -35], [4, -39], [5, -43]]], hot: true, whistle: { at: [7, -32] },
    arms: [{ el: [-7, -24], wr: [-3, -26], gun: [1, -2], far: true }, { el: [8, -28], wr: [6, -32], gun: [0, -1] }], hem: [[0, -1], [0, -1]], tail: -2 },
];
// fire, up-right: 0 the far pistol out past his shoulder; 1 recoil; 2 the near one out to screen right, the far down; 3 recoil; 4 both;
// 5 the long recoil, the coat thrown back at us.
export const fire = [
  { arms: [{ el: [-5, -24], wr: [-2, -27], gun: [1, -1], far: true }, null], ear: [[0, 0, -1, 0]], tail: 1 },
  { body: [-1, 1], arms: [{ el: [-6, -25], wr: [-4, -29], gun: [1, -2], far: true }, null], ear: [[-1, 1, -2, 2]], hem: [[0, 0], [0, 0]], tail: 3 },
  { arms: [{ el: [-6, -22], wr: [-7, -19], gun: [-1, -1] }, { el: [7, -24], wr: [9, -26], gun: [1, -1] }], ear: [[0, 0, 1, 0]], tail: 1 },
  { body: [-1, 1], arms: [{ el: [-6, -22], wr: [-7, -19], gun: [-1, -1] }, { el: [7, -26], wr: [8, -29], gun: [1, -2] }], ear: [[1, 1, 2, 2]], hem: [[0, 0], [-1, 0]], tail: -1 },
  { arms: [{ el: [-5, -24], wr: [-2, -27], gun: [1, -1], far: true }, { el: [7, -24], wr: [9, -26], gun: [1, -1] }], tail: 0 },
  { body: [-2, 2], arms: [{ el: [-7, -26], wr: [-6, -30], gun: [0, -1], far: true }, { el: [8, -27], wr: [8, -31], gun: [1, -2] }], ears: [[[-3, -33], [-7, -31], [-8, -27]], [[3, -33], [7, -31], [8, -27]]], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
];
export const vault = [
  { body: [0, 3], ear: [[0, 1, 0, 2]], arms: [{ el: [-7, -18], wr: [-7, -15], gun: [-1, -1] }, { el: [7, -18], wr: [7, -15], gun: [1, -1] }], hem: [[-1, -2], [1, -2]], tail: -2 },
  { body: [1, -5], feet: [[-1, -2], [1, -3]], ear: [[0, 2, 0, 3]], arms: [{ el: [-8, -27], wr: [-10, -25], gun: [-1, -1] }, { el: [9, -27], wr: [11, -26], gun: [1, -1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 2 },
  { body: [2, -9], feet: [[1, -13], [3, -14]], ears: [[[-1, -44], [-3, -48], [-4, -52]], [[5, -44], [7, -48], [9, -51]]], arms: [{ el: [-7, -31], wr: [-9, -29], gun: [-1, -1] }, { el: [10, -31], wr: [12, -30], gun: [1, -1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
  { body: [1, 4], feet: [[0, 0], [1, 0]], ear: [[0, 2, 1, 4]], arms: [{ el: [-7, -18], wr: [-7, -15], gun: [-1, -1] }, { el: [8, -18], wr: [8, -15], gun: [1, 0] }], hem: [[-2, -1], [2, -1]], tail: -1 },
];
export const rest = [
  { armsFront: true, arms: [null, { el: [8, -26], wr: [7, -31], gun: [0, -1] }], ear: [[0, 0, 1, 1]], tail: 1 },
  { head2: 'E', head: [1, -1], ear: [[1, 0, 2, 1]], hem: [[1, 0], [1, 0]], tail: -2 },
];
export const hurt = [
  { body: [-2, 2], ear: [[0, -2, 0, -3]], arms: [{ el: [-9, -25], wr: [-11, -26], gun: [-1, -1] }, { el: [9, -25], wr: [11, -26], gun: [1, -1] }], tail: 2 },
  { body: [-1, 1], head: [1, 1], head2: 'down', ears: [[[-2, -33], [-5, -36], [-7, -39]], [[4, -33], [7, -36], [9, -38]]],
    arms: [{ el: [-7, -20], wr: [-7, -16], gun: [0, 1] }, { el: [8, -20], wr: [7, -16], gun: [1, 1] }], hem: [[1, -1], [1, -1]], tail: -2 },
];
