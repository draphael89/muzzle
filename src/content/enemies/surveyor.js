// The Theodolite Surveyor, the parry lesson. docs/design/combat.md "The Theodolite Surveyor".
export default {
  id: 'surveyor',
  hp: 96, r: 7, speed: 0.8, mass: 1, // hp 55 -> 96 (round 2: it lives long enough to fire twice; the parry is the fast way through)
  keepMin: 90, keepMax: 130, // it plants inside this band with a clear line to Bram
  crowd: 45, // [round 3] Bram inside keepMin for this many move ticks in a row: it plants where it stands (still needs the line and the token). 0 = never
  lensNear: 24, // [round 3] the volley never starts nearer than this to Bram's chest: the lens slides back along the aim (behind the body if need be). 0 = off
  plant: 12, aim: 39, lockAt: 23, lockFlash: 2, fireTicks: 8, rest: 50,
  lens: 8, // px from the body centre along the aim where orbs and the lens cloud start
  orbs: { n: 3, spread: 18, speed: 1.7, r: 4, gold: [1], goldSpeed: 0 }, // gold: indices of the gold orbs (the centre one). goldSpeed [flag, not in combat.md]: > 0 gives gold orbs their own speed (0 = spec: same as speed)
  cloud: { r: 12, life: 120 },
  stun: 60, // struck by its own orb
  dieTicks: 30,
  token: 'aim', // only tokens.aim Surveyors may be in plant or aim at once
  tokenHold: 60, // > 0: the token stays taken this many ticks after the volley (the volley tick is 1), in any state, outliving the rest if longer (0 = combat.md: released on firing). 0 -> 40 (round 2) -> 60 (round 3, Q6: the largest hold that keeps Q3's perfect rate <= 85% on tune seeds; 90 would give masher 8.0 but Q3 87%)
  strafe: 0.6, // share of speed spent circling while it waits for a line or a token
  clips: { // the clip per state: move shows walk or idle; fixed clips last plant, aim, fireTicks, rest, stun and dieTicks
    idle: { loop: true }, walk: { loop: true }, plant: { ticks: 12 }, aim: { ticks: 39 }, fire: { ticks: 8 }, rest: { ticks: 50 }, stun: { ticks: 60 }, die: { ticks: 30 },
  },
};
