// Pools, view and fairness bounds for the sim. Not tuning: capacity and the rules the fairness counters use.
export default {
  pools: { enemies: 16, shots: 400, hits: 512, events: 512 },
  hostileCap: 150,
  view: { w: 480, h: 270, pad: 4 }, // a hostile shot is created only inside this view (centred on Bram, clamped to the room)
  tokens: { aim: 1 },
  interactR: 34, // [round 3] E reaches a prop whose centre is within this many px of Bram's feet
  unfairWarn: 24, // damage whose warning was visible for fewer ticks is unfair
  arriveClear: 34, // px: nobody of a crew steps in nearer Bram than this (the place moves away from him; sim.js arrive)
  // a crew found at its work (room.crew[i].work) does not fight until it notices Bram: when he comes within wakeR px of one of them, when
  // one is struck or powdered, when the gun goes off or one of them dies anywhere in the room (hears), or wakeAfter ticks after he walked
  // in. The rest are told down the line, `pass` ticks apart by distance from the first; noticing takes `notice` ticks (enemy_wake), then
  // each one's own AI begins
  work: { wakeR: 104, wakeAfter: 480, pass: 10, notice: 18, hears: true },
};
