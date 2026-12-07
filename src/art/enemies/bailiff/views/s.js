// The Bailiff facing S (towards the camera): whole poses typed by hand. x right, y DOWN, (0, 0) = the ground between his feet.
// His right side is on screen left: the armband is on the screen-left sleeve, the badge on the screen-right lapel.
export const STAND = {
  head: [0, -28], coat: [0, -30], skirt: [0, -17, 'rest'],
  legs: [{ hip: [-3, -12], foot: [-4, -1] }, { hip: [2, -12], foot: [4, -1], mirror: true }],
  arms: [
    { sh: [-5, -27], el: [-8, -22], wr: [-9, -18], gun: [-1, 1], len: 5, band: true, side: 'R' },
    { sh: [5, -27], el: [7, -22], wr: [7, -18], gun: [1, 2], len: 5, side: 'L' },
  ],
  ears: [{ p: [[-4, -37], [-6, -33], [-6, -28]] }, { p: [[4, -37], [6, -33], [7, -28]] }],
  tail: [[3, -12], [7, -10], [10, -12], [11, -15]],
  whistle: { root: [-1, -27], at: [-3, -23] },
};

// idle: the left pistol (screen right) twirls once round the trigger finger: down, level out, barrel up, back down
export const TWIRL = [null, { gun: [1, 0] }, { gun: [0, -1], wr: [7, -19] }, { gun: [1, 1] }];

// whistle (the tell): 0 the pistols cross at his chest, the head tips back; 1 the right paw brings the whistle to his mouth, cheeks
// puffed, the ears start up, the whistle hot; 2 up on his toes blowing, the ears flung straight up.
export const whistle = [
  { head: [0, 0], ear: [[0, -1, 0, -2]], arms: [{ el: [-6, -23], wr: [0, -22], gun: [1, -2] }, { el: [6, -23], wr: [-2, -21], gun: [-1, -2] }], tail: 2 },
  { head2: 'puff', head: [0, 0], ears: [[[-4, -36], [-6, -38], [-8, -41]], [[4, -36], [6, -38], [8, -41]]], armsFront: true, whistleFront: true, hot: true,
    arms: [{ el: [-7, -25], wr: [-2, -29], gun: [-1, -2] }, { el: [6, -23], wr: [-2, -21], gun: [-1, -2] }], whistle: { at: [0, -29] }, tail: 0 },
  { body: [0, -1], head2: 'puff', ears: [[[-3, -37], [-4, -41], [-4, -45]], [[3, -37], [4, -41], [5, -45]]], armsFront: true, whistleFront: true, hot: true,
    arms: [{ el: [-7, -26], wr: [-2, -30], gun: [-1, -2] }, { el: [6, -24], wr: [-2, -22], gun: [-1, -2] }], whistle: { at: [0, -30] }, hem: [[0, -1], [0, -1]], tail: -2 },
];
// fire, at the camera: 0 the left pistol (screen right) snaps out at the target; 1 its recoil kicks the barrel up and rocks him back;
// 2 the right pistol out, the left coming down; 3 its recoil; 4 both level for the ball; 5 the long recoil, both barrels up, the coat
// thrown open, the ears flipped up. The pistols are still between shots: only the coat, the ears and the tail move on the long holds.
export const fire = [
  { arms: [null, { el: [5, -23], wr: [2, -21], gun: [0, 1] }], ear: [[0, 0, 1, 0]], tail: 1 },
  { body: [0, -1], arms: [null, { el: [8, -24], wr: [8, -22], gun: [1, -1] }], ear: [[0, -1, 1, -3]], hem: [[0, 0], [1, -1]], tail: 3 },
  { arms: [{ el: [-5, -23], wr: [-3, -21], gun: [0, 1] }, { el: [7, -23], wr: [7, -19], gun: [1, 1] }], ear: [[0, 1, -1, 1]], hem: [[0, 0], [1, 0]], tail: 1 },
  { body: [0, -1], arms: [{ el: [-9, -24], wr: [-10, -22], gun: [-1, -1] }, { el: [7, -23], wr: [7, -19], gun: [1, 1] }], ear: [[-1, -1, -1, -3]], hem: [[-1, -1], [0, 0]], tail: -1 },
  { arms: [{ el: [-5, -23], wr: [-4, -21], gun: [0, 1] }, { el: [5, -23], wr: [2, -21], gun: [0, 1] }], ear: [[0, 1, 0, 1]], tail: 0 },
  { body: [0, -2], arms: [{ el: [-9, -26], wr: [-9, -25], gun: [-1, -2] }, { el: [8, -26], wr: [8, -25], gun: [1, -2] }], ear: [[-1, -2, -2, -4]], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
];
// vault: 0 gather, a deep crouch, the coat pooled on the ground, the ears forward; 1 spring, stretched tall, soles off the ground, the coat
// spread like wings; 2 the apex, knees tucked, the coat flared, the ears flung up; 3 land, lower than the gather, the coat settling, the
// ears flopping down late.
export const vault = [
  { body: [0, 3], ear: [[0, 1, 0, 2]], arms: [{ el: [-8, -18], wr: [-7, -14], gun: [0, -1] }, { el: [7, -18], wr: [6, -14], gun: [0, -1] }], hem: [[-1, -2], [1, -2]], tail: -2 },
  { body: [0, -5], feet: [[-1, -3], [1, -3]], ear: [[0, 2, 0, 3]], arms: [{ el: [-9, -27], wr: [-11, -24], gun: [-1, 1] }, { el: [8, -27], wr: [10, -24], gun: [1, 1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 2 },
  { body: [0, -9], feet: [[1, -14], [-1, -14]], ears: [[[-4, -46], [-6, -50], [-7, -54]], [[4, -46], [6, -50], [8, -53]]], arms: [{ el: [-9, -31], wr: [-11, -29], gun: [-1, 1] }, { el: [8, -31], wr: [10, -29], gun: [1, 1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
  { body: [0, 4], feet: [[-1, 0], [1, 0]], ear: [[0, 2, 1, 4]], arms: [{ el: [-9, -18], wr: [-9, -14], gun: [-1, 1] }, { el: [8, -18], wr: [8, -14], gun: [1, 2] }], hem: [[-2, -2], [2, -2]], tail: -1 },
];
// rest: 0 the right pistol raised to his muzzle, blowing the smoke off it; 1 the head turned to his left, glancing for the next hedge,
// the pistol dropped back to his hip, the ears swinging.
export const rest = [
  { head2: 'puff', armsFront: true, arms: [{ el: [-8, -25], wr: [-3, -27], gun: [0, -1] }, null], ear: [[0, 0, -1, 1]], tail: 1 },
  { head2: 'SE', ear: [[1, 0, 2, 1]], hem: [[1, 0], [1, 0]], tail: -2 },
];
// hurt (from the front): 0 the flash, thrown 2 px back off the blow, the arms flung up; 1 folded over the hit, head down, the ears flung
// up, the coat swung forward, the pistols hanging.
export const hurt = [
  { body: [0, -2], head: [0, -1], ear: [[0, -2, 0, -3]], arms: [{ el: [-9, -25], wr: [-11, -24], gun: [-1, -1] }, { el: [8, -25], wr: [10, -24], gun: [1, -1] }], tail: 2 },
  { body: [0, 1], head: [0, 3], head2: 'down', ears: [[[-4, -32], [-7, -35], [-9, -38]], [[4, -32], [7, -35], [9, -37]]],
    arms: [{ el: [-7, -20], wr: [-6, -15], gun: [0, 1] }, { el: [7, -20], wr: [5, -15], gun: [0, 1] }], hem: [[1, 0], [-1, 0]], tail: -2 },
];
