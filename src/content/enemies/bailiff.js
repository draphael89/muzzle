// The Cinder Bailiff, a hound with two pistols who vaults low obstacles. docs/design/combat.md "The Cinder Bailiff".
// CLIPS is the painters' contract (frozen): clip name -> holds in ticks. Fixed clips last the sum of their holds; idle and walk loop.
export const CLIPS = {
  idle: [10, 10, 10, 10], walk: [5, 5, 5, 5, 5, 5], vault: [4, 5, 6, 4], whistle: [6, 6, 6], fire: [2, 12, 2, 12, 2, 8], rest: [22, 23], hurt: [3, 7],
  stun: [8, 8], die: [6, 4, 4, 5, 5, 6],
};
const LOOPS = ['idle', 'walk'];
export default {
  id: 'bailiff',
  hp: 70, r: 7,
  speed: 1.1, // [decision] the spec gives none. Faster than the Surveyor (0.8), slower than Bram (1.6) so he can be caught
  keepMin: 90, keepMax: 120, strafe: 0.8, // he circles at this share of his speed while in the band
  crowd: 45, // Bram inside keepMin for this many move ticks in a row: he whistles where he stands (as the Surveyor plants)
  lens: 8, lensNear: 32, // shots start this far along the aim from his chest, and never nearer than lensNear to Bram's chest. [decision] 32, not the Surveyor's 24: his whistle is only 18 ticks, and a Bram rushing him closes 3.8 px a tick on the first shot, so 24 left it 1 tick short of the 24-tick fairness bound
  lock: 6, // [P3] his aim stops following Bram this many ticks before each shot leaves (the last 6 whistle ticks, fire ticks 9-14 and 23-28); each lock emits enemy_lock. 0 = he tracks to the shot
  shots: { at: [1, 15, 29], speed: 2.2, gold: [2], r: 3, goldR: 4, muzzle: ['muzzleL', 'muzzleR', 'both'] }, // fire ticks of the three shots (the first tick of cels 0, 2, 4); gold: indices of the ball to strike
  vault: { reach: 48, from: 5, to: 15, cd: 30 }, // lands at most reach px away; flies over fire ticks from..to (the spring and clear cels); waits cd move ticks before another
  hurtMin: 12, // [decision] a hit of at least this much while he walks folds him over (hurt)
  stun: 16, // = the stun clip: struck by his own ball
  token: 'aim', // shares the Surveyor's token: taken at the whistle, freed when his rest ends
  clips: Object.fromEntries(Object.entries(CLIPS).map(([k, h]) => [k, LOOPS.includes(k) ? { holds: h, loop: true } : { holds: h }])),
};
