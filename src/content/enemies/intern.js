// The Defoliant Intern, a rat under a tank that blows up. docs/design/combat.md "The Defoliant Intern".
// CLIPS is the painters' contract (frozen): clip name -> holds in ticks. Fixed clips last the sum of their holds; idle and run loop.
export const CLIPS = { idle: [10, 10, 10, 10], run: [4, 4, 4, 4, 4, 4], whistle: [6, 6, 6, 5, 5, 5], hurt: [3, 7], stun: [8, 8], die: [4, 4, 5, 5, 6] };
const LOOPS = ['idle', 'run'];
export default {
  id: 'intern',
  hp: 40, r: 6, speed: 1.5,
  drip: 6, // one oil cell under his feet every this many px he runs
  whistleRange: 22, // feet to feet
  whistleHp: 0.25, // under this share of his health he whistles wherever he is
  blast: { r: 46, dmg: 60, bramDmg: 1, push: 20, pushTicks: 8 }, // [decision push] other bodies are pushed 20 px over 8 ticks (a powder blast pushes 14 over 6)
  knockMid: 24, knockMidT: 12, // [P6] 48 -> 24: at 48 a blow carried him and his blast clear of whoever struck him, so mashing him was safe; at 24 the blast still reaches the striker, who must roll out (16 was measured too: the masher dies more, but the rush walking straight wins 13% against 3%). Shot or struck mid-whistle: knocked this far along the blow, over at most this many ticks (fewer when the whistle ends sooner, so he always lands before he goes off)
  fuse: true, // [decision] damage never kills him: lethal damage leaves him at 1 health (so under whistleHp) and he whistles. Only his own tank ends him
  hurtMin: 12, // [decision] a hit of at least this much while he runs bowls him over (hurt)
  stun: 16, // = the stun clip. [decision] a shove that meets him while he runs sits him down (stun); mid-whistle a shove only knocks him
  shoveStun: true,
  clips: Object.fromEntries(Object.entries(CLIPS).map(([k, h]) => [k, LOOPS.includes(k) ? { holds: h, loop: true } : { holds: h }])),
};
