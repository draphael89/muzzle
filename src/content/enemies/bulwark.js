// The Eminent Domain Bulwark, a boar behind an iron shield. docs/design/combat.md "The Eminent Domain Bulwark".
// CLIPS is the painters' contract (frozen): clip name -> holds in ticks. Every state that shows a fixed clip lasts the sum of its holds;
// idle and walk loop. The sim reads the holds from `clips` below, which is built from this table.
export const CLIPS = {
  idle: [12, 12, 12, 12], walk: [7, 7, 7, 7, 7, 7], plant: [6, 7, 7, 7], slam: [2, 4, 8], rest: [20, 20], hurt: [3, 7], stun: [8, 8],
  die: [4, 4, 5, 5, 6, 6],
};
const LOOPS = ['idle', 'walk'];
export default {
  id: 'bulwark',
  hp: 140, r: 9, speed: 0.45,
  turn: 3, // [decision] degrees a tick his shield turns toward Bram while he walks (the spec is silent; instant turning would leave no "behind")
  shieldArc: 140, // the front this many degrees wide (centred on his heading) turns pellets, motes, slugs and swings; open in rest, hurt, stun
  plantRange: 40, // feet to feet: inside this, and with Bram inside the slam's arc, he plants
  slam: { depth: 34, width: 100, hitAt: 3, dmg: 1 }, // [decision hitAt] the blow lands on slam tick 3, the first tick of the "held low and buried" cel. depth is from his front (r + depth from his centre)
  hurtMin: 20, // [decision] a hit of at least this much that gets past the shield while he walks knocks him back a step (hurt)
  stun: 16, // = the stun clip. [decision] he is stunned when a shove drives him into a wall
  wallStun: true,
  feet: ['plant', 'slam', 'rest'], // [P3] his feet hold in these states: a body that walks or rolls into him is the one pushed out (a shove and a blast still move him)
  clips: Object.fromEntries(Object.entries(CLIPS).map(([k, h]) => [k, LOOPS.includes(k) ? { holds: h, loop: true } : { holds: h }])),
};
