// The Bailiff facing SE (three-quarter towards the camera, turned to screen right): his own drawing, not the front view nudged.
// His right side (the armband) is the near one, on screen left; the far arm and leg are a tone darker and a pixel higher.
export const STAND = {
  head: [0, -28], coat: [0, -30], skirt: [0, -17, 'rest'],
  legs: [{ far: true, hip: [3, -12], foot: [5, -2], mirror: true }, { hip: [-3, -12], foot: [-3, -1] }],
  arms: [
    { far: true, sh: [5, -27], el: [7, -22], wr: [8, -19], gun: [2, 1], side: 'L' },
    { sh: [-5, -27], el: [-7, -22], wr: [-8, -18], gun: [-1, 2], band: true, side: 'R' },
  ],
  ears: [{ far: true, p: [[3, -37], [5, -34], [5, -30]] }, { p: [[-4, -37], [-6, -33], [-6, -28]] }],
  tail: [[-3, -13], [-7, -12], [-10, -14], [-11, -17]],
  whistle: { root: [0, -27], at: [-2, -23] },
};

// idle: the far (left) pistol twirls once
export const TWIRL = [null, { gun: [1, 0] }, { gun: [0, -1], wr: [8, -20] }, { gun: [1, 1] }];

// whistle: 0 the pistols cross at his chest; 1 the near paw brings the whistle up, cheeks puffed, the ears start up, the whistle hot;
// 2 up on his toes blowing, the ears flung straight up.
export const whistle = [
  { ear: [[0, -1, 0, -2]], arms: [{ el: [7, -23], wr: [2, -22], gun: [-1, -2] }, { el: [-6, -23], wr: [0, -21], gun: [1, -2] }], tail: 2 },
  { head2: 'puff', ears: [[[3, -36], [6, -37], [8, -39]], [[-4, -36], [-7, -36], [-9, -37]]], armsFront: true, whistleFront: true, hot: true,
    arms: [{ el: [7, -23], wr: [2, -22], gun: [-1, -2] }, { el: [-6, -26], wr: [1, -29], gun: [0, -1] }], whistle: { at: [3, -29] }, tail: 0 },
  { body: [0, -1], head2: 'puff', ears: [[[3, -37], [4, -41], [5, -44]], [[-3, -37], [-4, -41], [-4, -45]]], armsFront: true, whistleFront: true, hot: true,
    arms: [{ el: [7, -24], wr: [2, -23], gun: [-1, -2] }, { el: [-6, -27], wr: [1, -30], gun: [0, -1] }], whistle: { at: [3, -30] }, hem: [[0, -1], [0, -1]], tail: -2 },
];
// fire, down-right: 0 the far pistol out; 1 recoil; 2 the near one out, the far down; 3 recoil; 4 both for the ball; 5 the long recoil.
export const fire = [
  { arms: [{ el: [8, -21], wr: [10, -18], gun: [1, 1] }, null], ear: [[0, 0, 1, 0]], tail: 1 },
  { body: [-1, -1], arms: [{ el: [8, -24], wr: [9, -24], gun: [1, -1] }, null], ear: [[-1, -1, -1, -2]], hem: [[0, 0], [-1, -1]], tail: 3 },
  { arms: [{ el: [7, -22], wr: [8, -20], gun: [2, 1] }, { el: [-3, -21], wr: [2, -17], gun: [1, 1] }], ear: [[0, 0, 1, 1]], tail: 1 },
  { body: [-1, -1], arms: [{ el: [7, -22], wr: [8, -20], gun: [2, 1] }, { el: [-5, -24], wr: [-1, -24], gun: [1, -1] }], ear: [[-1, -1, -2, -2]], hem: [[-1, -1], [0, 0]], tail: -1 },
  { arms: [{ el: [8, -21], wr: [10, -18], gun: [1, 1] }, { el: [-3, -21], wr: [2, -17], gun: [1, 1] }], tail: 0 },
  { body: [-2, -2], arms: [{ el: [9, -25], wr: [9, -27], gun: [1, -2] }, { el: [-7, -26], wr: [-3, -28], gun: [1, -2] }], ear: [[-2, -2, -3, -4]], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
];
export const vault = [
  { body: [0, 3], ear: [[1, 1, 1, 2]], arms: [{ el: [7, -18], wr: [7, -14], gun: [1, -1] }, { el: [-7, -18], wr: [-6, -14], gun: [1, -1] }], hem: [[-1, -2], [1, -2]], tail: -2 },
  { body: [1, -5], feet: [[1, -2], [-1, -3]], ear: [[-1, 2, -1, 3]], arms: [{ el: [9, -27], wr: [11, -25], gun: [1, 1] }, { el: [-8, -27], wr: [-10, -25], gun: [-1, 1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 2 },
  { body: [2, -9], feet: [[3, -13], [1, -14]], ears: [[[5, -46], [7, -50], [8, -53]], [[-2, -46], [-4, -50], [-5, -54]]], arms: [{ el: [10, -31], wr: [12, -29], gun: [1, 1] }, { el: [-7, -31], wr: [-9, -29], gun: [-1, 1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
  { body: [1, 4], feet: [[1, 0], [0, 0]], ear: [[1, 2, 1, 4]], arms: [{ el: [8, -18], wr: [9, -15], gun: [2, 1] }, { el: [-7, -18], wr: [-7, -14], gun: [-1, 2] }], hem: [[-2, -2], [2, -2]], tail: -1 },
];
export const rest = [
  { head2: 'puff', armsFront: true, arms: [null, { el: [-7, -25], wr: [-1, -27], gun: [0, -1] }], ear: [[0, 0, -1, 1]], tail: 1 },
  { head2: 'S', ear: [[1, 0, 2, 1]], hem: [[1, 0], [1, 0]], tail: -2 },
];
export const hurt = [
  { body: [-2, -2], head: [0, -1], ear: [[-1, -2, -1, -3]], arms: [{ el: [8, -25], wr: [10, -25], gun: [1, -1] }, { el: [-8, -25], wr: [-10, -24], gun: [-1, -1] }], tail: 2 },
  { body: [-1, 1], head: [1, 3], head2: 'down', ears: [[[4, -32], [7, -35], [9, -37]], [[-3, -32], [-6, -35], [-8, -38]]],
    arms: [{ el: [7, -20], wr: [7, -16], gun: [1, 2] }, { el: [-6, -20], wr: [-5, -15], gun: [0, 1] }], hem: [[1, 0], [1, 0]], tail: -2 },
];
