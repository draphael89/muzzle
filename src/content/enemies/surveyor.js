// The Theodolite Surveyor, the parry lesson. docs/design/combat.md "The Theodolite Surveyor".
export default {
  id: 'surveyor',
  hp: 55, r: 7, speed: 0.8, mass: 1,
  keepMin: 90, keepMax: 130, // it plants only inside this band with a clear line to Bram
  plant: 12, aim: 39, lockAt: 23, lockFlash: 2, fireTicks: 8, rest: 50,
  lens: 8, // px from the body centre along the aim where orbs and the lens cloud start
  orbs: { n: 3, spread: 18, speed: 1.7, r: 4, gold: [1], goldSpeed: 0 }, // gold: indices of the gold orbs (the centre one). goldSpeed [flag, not in combat.md]: > 0 gives gold orbs their own speed (0 = spec: same as speed)
  cloud: { r: 12, life: 120 },
  stun: 60, // struck by its own orb
  dieTicks: 30,
  token: 'aim', // only tokens.aim Surveyors may be in plant or aim at once
  tokenHold: 0, // [flag, not in combat.md] > 0: the token stays taken this many ticks after the volley, spacing volleys out (0 = spec: released on firing)
  strafe: 0.6, // share of speed spent circling while it waits for a line or a token
  clips: {
    idle: { loop: true, cels: [['s_idle', 0, 15], ['s_idle', 1, 15]] },
    walk: { loop: true, cels: [['s_walk', 0, 8], ['s_walk', 1, 8], ['s_walk', 2, 8], ['s_walk', 3, 8]] },
    plant: { cels: [['s_plant', 0, 4], ['s_plant', 1, 4], ['s_plant', 2, 4]], phases: 'pppppppppppp' },
    aim: { cels: [['s_aim', 0, 23], ['s_aim', 1, 2], ['s_aim', 2, 14]], phases: 't'.repeat(23) + 'LL' + 't'.repeat(14) },
    fire: { cels: [['s_fire', 0, 3], ['s_fire', 1, 5]], phases: 'ffffffff' },
    rest: { cels: [['s_rest', 0, 25], ['s_rest', 1, 25]], phases: 'r'.repeat(50) },
    stun: { cels: [['s_stun', 0, 30], ['s_stun', 1, 30]], phases: 's'.repeat(60) },
    die: { cels: [['s_die', 0, 6], ['s_die', 1, 8], ['s_die', 2, 16]], phases: 'd'.repeat(30) },
  },
};
