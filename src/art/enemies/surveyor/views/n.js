// N: from behind. The back of the housing and the eyepiece stub; the collar's band; the circle edge-on on the right; the tag on the
// left. The rear leg is now the near one, straight at the camera; both front legs splay away, darker and higher.
export const N = {
  view: 'N', fwd: [0, -1], side: [-1, 0],
  plate: [0, -26], collar: [0, -27], head: [0, -30], barrel: [0, -5], tag: [-6, -30], tagMap: 'hang', tagFront: true,
  bob: [0, -23], bobFront: false,
  // aim: 'back' runs down-screen here and would cancel the rise, so in N the head only rises (the tall spindle is the tell)
  fix: { aim: [{ head: [0, 0, 2] }, { head: [0, 0, 4] }, { head: [0, 0, 7] }, { head: [0, 0, 9] }] },
  legs: [
    { role: 'left', far: true, hip: [-3, -24], knee: [-8, -17], foot: [-12, -7], shoe: 'l', rad: [-1, -1] },
    { role: 'right', far: true, hip: [3, -24], knee: [8, -17], foot: [12, -7], shoe: 'r', rad: [1, -1] },
    { role: 'rear', hip: [0, -23], knee: [-1, -12], foot: [-1, -1], shoe: 'c', rad: [0, 1] },
  ],
};
