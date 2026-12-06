// E: profile. The barrel runs out to the right past the housing with the lens on edge at its end; the graduated circle is face-on
// on the near side. The rear leg trails left, the near front leg plants under the barrel, the far front leg is darker and higher.
export const E = {
  view: 'E', fwd: [1, 0], side: [0, -1],
  plate: [0, -26], collar: [0, -27], head: [0, -30], barrel: [0, -5], tag: [-4, -30], tagMap: 'back', tagFront: false,
  bob: [0, -23], bobFront: true,
  legs: [
    { role: 'left', far: true, hip: [1, -24], knee: [8, -18], foot: [11, -7], shoe: 'r', rad: [1, -1] },
    { role: 'rear', hip: [-2, -24], knee: [-9, -17], foot: [-14, -3], shoe: 'l', rad: [-1, 0] },
    { role: 'right', hip: [2, -23], knee: [5, -14], foot: [7, -1], shoe: 'r', rad: [1, 1] },
  ],
};
