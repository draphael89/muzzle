// Pools, view and fairness bounds for the sim. Not tuning: capacity and the rules the fairness counters use.
export default {
  pools: { enemies: 16, shots: 400, hits: 512, events: 512 },
  hostileCap: 150,
  view: { w: 480, h: 270, pad: 4 }, // a hostile shot is created only inside this view (centred on Bram, clamped to the room)
  tokens: { aim: 1 },
  interactR: 34, // [round 3] E reaches a prop whose centre is within this many px of Bram's feet
  unfairWarn: 24, // damage whose warning was visible for fewer ticks is unfair
};
