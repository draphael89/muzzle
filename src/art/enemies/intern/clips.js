// The intern's clips: holds in sim TICKS (60 a second), and the beat of each clip in words. The poses are the views' own (views/*.js):
// every cel of every clip is a whole pose typed per view. A view that has not typed a clip shows its standing pose.
const cels = (...h) => h.map((hold) => ({ hold }));

export const CLIPS = {
  // idle (10, 10, 10, 10): shifts under the weight, checks the gauge over his shoulder.
  //   0 stand; 1 the tank settles a beat after him (the liquid tilts back); 2 he turns his head to the gauge; 3 back, the tail flicks.
  idle: { loop: true, cels: cels(10, 10, 10, 10) },
  // run (4 x 6): a flat-out scamper bent double, the tank bouncing a beat behind him, tail streaming.
  //   0 contact (near foot lands ahead); 1 gather (both feet under him, the body lowest, the tank still high); 2 stretch (pushing off,
  //   both feet off the ground, the tank lands on his back: lowest); 3..5 the same on the other foot.
  run: { loop: true, cels: cels(4, 4, 4, 4, 4, 4) },
  // whistle (6, 6, 6, 5, 5, 5): skids, looks back at the tank, the tank swells in three steps, he covers his ears; hot from cel 2.
  //   0 skid: heels dug in, leaning back, the liquid thrown forward; 1 looks back over his shoulder, the liquid boils;
  //   2 swell 1, the valve hot; 3 swell 2, strobe; 4 swell 3, paws over his ears; 5 swell 3 shaking 2 px, strobe.
  whistle: { loop: false, cels: cels(6, 6, 6, 5, 5, 5) },
  // hurt (3, 7): a flash, then bowled over backwards onto the tank.
  hurt: { loop: false, cels: [{ hold: 3, flash: true }, { hold: 7 }] },
  // stun (8, 8): sat down, seeing stars, the tank ticking.
  stun: { loop: true, cels: cels(8, 8) },
  // die (4, 4, 5, 5, 6): thrown clear, tumbling, lands flat and sooty with one ear twitching. The tank is gone (it went up).
  die: { loop: false, holdLast: true, cels: cels(4, 4, 5, 5, 6) },
};

/** the whole pose of a clip's cel in a view: the view's typed cel, laid over its standing pose */
export function celPose(V, clip, cel) {
  const c = V[clip] && V[clip][cel];
  return c ? { ...V.STAND, ...c } : V.STAND;
}
