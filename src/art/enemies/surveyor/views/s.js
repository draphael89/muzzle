// S: the barrel points at the camera (a round lens in the housing). Two front legs splay at the camera, the rear leg stands
// behind the plumb bob, darker and higher. The graduated circle is edge-on on the left; the tag hangs off the right.
// Joints are local px (y down, 0,0 = ground point). fwd / side / radial are the whole-pixel directions the clip tables move along.
export const S = {
  view: 'S', fwd: [0, 1], side: [1, 0],
  plate: [0, -26], collar: [0, -27], head: [0, -30], barrel: [0, -3], tag: [6, -30], tagMap: 'hang', tagFront: true,
  bob: [0, -23], bobFront: true,
  legs: [
    { role: 'rear', far: true, hip: [0, -24], knee: [1, -17], foot: [1, -8], shoe: 'c', rad: [0, -1] },
    { role: 'right', hip: [-3, -24], knee: [-8, -15], foot: [-12, -1], shoe: 'l', rad: [-1, 0] },
    { role: 'left', hip: [3, -24], knee: [8, -14], foot: [12, -1], shoe: 'r', rad: [1, 0] },
  ],
};
