// The Bailiff facing S (towards the camera): whole poses typed by hand. x right, y DOWN, (0, 0) = the ground between his feet.
// His right side is on screen left: the armband is on the screen-left sleeve, the badge on the screen-right lapel.
export const STAND = {
  head: [0, -28], coat: [0, -30], skirt: [0, -17, 'rest'],
  legs: [{ hip: [-3, -12], foot: [-4, -1] }, { hip: [2, -12], foot: [4, -1], mirror: true }],
  arms: [
    { sh: [-5, -27], el: [-9, -22], wr: [-11, -26], gun: [0, -1], band: true, side: 'R' },
    { sh: [5, -27], el: [7, -22], wr: [8, -18], gun: [1, 0], side: 'L' },
  ],
  ears: [{ p: [[-4, -37], [-6, -33], [-6, -28]] }, { p: [[4, -37], [6, -33], [7, -28]] }],
  tail: [[3, -12], [7, -10], [10, -12], [11, -15]],
  whistle: { root: [-1, -27], at: [-3, -23] },
};

// idle: the left pistol (screen right) twirls once round the trigger finger: down, level out, barrel up, back down
export const TWIRL = [null, { gun: [1, 1] }, { gun: [0, -1], wr: [8, -19] }, { gun: [2, 1] }];

// whistle (the tell): 0 the breath: he sinks, the head drops, the ears fall forward, both pistols hang muzzle-down by his legs; 1 up: the
// whistle in his teeth (a 3x3 block on the fur under the nose), cheeks puffed, both pistols thrown up by his shoulders, the ears flung out
// sideways with the tips hanging; 2 up on his toes blowing, the ears flung right up, wide flaps arching over with their tips drooping.
export const whistle = [
  { body: [0, 1], head: [0, 1], ear: [[0, 1, 0, 2]], arms: [{ el: [-7, -21], wr: [-8, -17], gun: [0, 1] }, { el: [7, -21], wr: [7, -17], gun: [0, 1] }], hem: [[1, 0], [-1, 0]], tail: 2 },
  { head2: 'puff', ears: [{ m: 'out', at: [-4, -36] }, { m: 'out', at: [4, -36], mirror: true }], whistleFront: true, hot: true, whistle: { at: [-1, -29] }, coat2: 'lift',
    arms: [{ el: [-9, -23], wr: [-12, -24], gun: [-1, -1] }, { el: [9, -23], wr: [11, -24], gun: [1, -1] }], tail: 0 },
  { body: [0, -1], head2: 'puff', ears: [{ m: 'up', at: [-4, -36] }, { m: 'up', at: [4, -36], mirror: true }], whistleFront: true, hot: true, whistle: { at: [-1, -30] }, coat2: 'lift',
    arms: [{ el: [-9, -25], wr: [-12, -27], gun: [-1, -2] }, { el: [9, -25], wr: [11, -27], gun: [1, -2] }], hem: [[0, -1], [0, -1]], tail: -2 },
];
// fire, down the screen at the camera, each arm straight along its aim (down and a little out): 0 the left pistol (screen right) snaps out;
// 1 its recoil kicks the arm up and out, he rocks back a pixel, the ears and coat not yet moving; 2 the right pistol out, the left back at
// the hip, the ears and hem now thrown by the first kick; 3 the right kicks up; 4 both straight down for the ball, the ears thrown the other
// way by the second kick, the coat pulled open; 5 the long recoil: both arms kicked up and out, the coat thrown open, the ears still up.
export const fire = [
  { arms: [null, { el: [7, -23], wr: [9, -19], gun: [1, 2] }], tail: 1 },
  { body: [0, -1], arms: [null, { el: [8, -26], wr: [10, -27], gun: [1, -1] }], tail: 1 },
  { arms: [{ el: [-7, -23], wr: [-9, -19], gun: [-1, 2] }, { el: [7, -22], wr: [8, -18], gun: [1, 0] }], ear: [[1, -1, 2, -3]], coat2: 'back', hem: [[0, 0], [2, 0]], tail: 3 },
  { body: [0, -1], arms: [{ el: [-8, -26], wr: [-11, -27], gun: [-1, -1] }, { el: [7, -23], wr: [8, -19], gun: [1, 0] }], ear: [[0, 0, 1, -1]], hem: [[0, 0], [1, 0]], tail: 1 },
  { arms: [{ el: [-7, -23], wr: [-9, -19], gun: [-1, 2] }, { el: [7, -23], wr: [9, -19], gun: [1, 2] }], ear: [[-1, -1, -2, -3]], coat2: 'back', hem: [[-2, 0], [0, 0]], tail: -1 },
  { body: [0, -2], arms: [{ el: [-8, -27], wr: [-11, -28], gun: [-1, -1] }, { el: [8, -27], wr: [10, -28], gun: [1, -1] }], ear: [[-1, -2, -2, -4]], coat2: 'back', skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
];
// vault: 0 gather, a deep crouch, the coat pooled on the ground, the ears forward; 1 spring, stretched tall, soles off the ground, the coat
// spread like wings; 2 the apex, knees tucked, the coat flared, the ears flung up; 3 land, lower than the gather, the coat settling, the
// ears flopping down late.
export const vault = [
  { body: [0, 3], ear: [[0, 1, 0, 2]], arms: [{ el: [-8, -18], wr: [-7, -14], gun: [0, -1] }, { el: [7, -18], wr: [6, -14], gun: [0, -1] }], hem: [[-1, -2], [1, -2]], tail: -2 },
  { body: [0, -5], feet: [[-1, -3], [1, -3]], ear: [[0, 2, 0, 3]], arms: [{ el: [-9, -27], wr: [-11, -24], gun: [-1, 1] }, { el: [8, -27], wr: [10, -24], gun: [1, 1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 2 },
  { body: [0, -9], feet: [[1, -14], [-1, -14]], ears: [{ m: 'up', at: [-4, -37] }, { m: 'up', at: [4, -37], mirror: true }], arms: [{ el: [-9, -31], wr: [-11, -29], gun: [-1, 1] }, { el: [8, -31], wr: [10, -29], gun: [1, 1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
  { body: [0, 4], feet: [[-1, 0], [1, 0]], ear: [[0, 2, 1, 4]], arms: [{ el: [-9, -18], wr: [-9, -14], gun: [-1, 1] }, { el: [8, -18], wr: [8, -14], gun: [1, 2] }], hem: [[-2, -2], [2, -2]], tail: -1 },
];
// rest: 0 the right pistol raised to his muzzle, blowing the smoke off it; 1 the head turned to his left, glancing for the next hedge,
// the pistol dropped back to his hip, the ears swinging.
export const rest = [
  { head2: 'puff', armsFront: true, arms: [{ el: [-9, -23], wr: [-11, -28], gun: [0, -1] }, null], ear: [[0, 0, -1, 1]], tail: 1 },
  { head2: 'SE', ear: [[1, 0, 2, 1]], hem: [[1, 0], [1, 0]], tail: -2 },
];
// hurt (from the front): 0 the flash, thrown 2 px back off the blow, the arms flung up; 1 folded over the hit, head down, the ears flung
// up, the coat swung forward, the pistols hanging.
export const hurt = [
  { body: [0, -2], head: [0, -1], ear: [[0, -2, 0, -3]], arms: [{ el: [-9, -25], wr: [-11, -24], gun: [-1, -1] }, { el: [8, -25], wr: [10, -24], gun: [1, -1] }], tail: 2 },
  { body: [0, 1], head: [0, 3], head2: 'down', ears: [{ m: 'out', at: [-4, -36] }, { m: 'out', at: [4, -36], mirror: true }],
    arms: [{ el: [-7, -20], wr: [-6, -15], gun: [0, 1] }, { el: [7, -20], wr: [5, -15], gun: [0, 1] }], hem: [[1, 0], [-1, 0]], tail: -2 },
];
