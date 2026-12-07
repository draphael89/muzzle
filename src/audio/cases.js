// What tools/audio-check.mjs renders: one case per sound (and its variants), the burst cases that exercise the voice budget,
// the ambience, and the scripted ~12 s fight for demo.wav. Events use the sim's own shape (src/game/events.js).
const E = (type, f = {}) => ({ tick: 0, type, x: 0, y: 0, dir: 0, n: 0, d: 0, r: 0, id: -1, k: '', ...f });

/** solo cases: [name, event, extra]. extra.hit sets the swing string; extra.len render seconds. */
export const CASES = [
  ...['turf', 'grass', 'dirt', 'stone', 'water'].map((k) => ['step_' + k, E('step', { k, n: 1 })]),
  ['roll', E('roll')],
  ['swing', E('swing', { n: 1 })],
  ['swing_active_1', E('swing_active', { n: 1 })], ['swing_active_2', E('swing_active', { n: 2 })], ['swing_active_3', E('swing_active', { n: 3 })],
  ['swing_hit_1', E('swing_hit', { k: 'light', n: 12 }), { hit: 1 }], ['swing_hit_2', E('swing_hit', { k: 'light', n: 12 }), { hit: 2 }], ['swing_hit_3', E('swing_hit', { k: 'third', n: 20 }), { hit: 3 }],
  ['mow', E('mow', { n: 10 })],
  ['fire', E('fire', { n: 3, d: 7 })],
  ['dry', E('dry')],
  ['scuff', E('scuff', { x: 160, y: 110 })],
  ['shell_third', E('shell', { n: 1, d: 1, k: 'hit' })], ['shell_whole', E('shell', { n: 3, d: 1, k: 'hit' })], ['shell_parry', E('shell', { n: 6, d: 3, k: 'parry' })],
  ['shove', E('shove')], ['shove_hit', E('shove_hit', { x: 200, y: 100, id: 0, n: 0 })], ['shove_hit_wall', E('shove_hit', { x: 200, y: 100, id: 0, d: 1 })],
  ['player_hurt', E('player_hurt', { n: 1, d: 5, k: 'shot' })], ['player_die', E('player_die')],
  ['pellet_hit', E('pellet_hit', { x: 220, y: 100, id: 0, n: 5, d: 1 })],
  ['powder_1', E('powder', { x: 220, y: 100, id: 0, n: 1, d: 1 })], ['powder_3', E('powder', { x: 220, y: 100, id: 0, n: 3, d: 1 })],
  ['spark', E('spark', { x: 220, y: 100, k: 'swing', d: 1 })],
  ['detonate_1', E('detonate', { x: 220, y: 100, n: 1, d: 1 })], ['detonate_3', E('detonate', { x: 220, y: 100, n: 3, d: 1 })], ['detonate_3_d6', E('detonate', { x: 220, y: 100, n: 3, d: 6 })],
  ['cloud_blast', E('cloud_blast', { x: 220, y: 100, r: 30, d: 1 })],
  ['ignite', E('ignite', { x: 200, y: 120, n: 30 })], ['burnout', E('burnout', { x: 200, y: 120, n: 20 })],
  ['shot_hard', E('shot', { x: 260, y: 100, k: 'hard', r: 4 })], ['shot_gold', E('shot', { x: 260, y: 100, k: 'gold', r: 4 })],
  ['shot_end_spent', E('shot_end', { x: 200, y: 100, n: 0 })], ['shot_end_wall', E('shot_end', { x: 200, y: 100, n: 1 })],
  ['slug_hit', E('slug_hit', { x: 250, y: 100, id: 0, n: 30 })],
  ['mote', E('mote')],
  ['enemy_tell', E('enemy_tell', { x: 260, y: 100, id: 0, n: 39, d: 23 })],
  ['enemy_lock', E('enemy_lock', { x: 160, y: 120, id: 0 })],
  ['enemy_fire', E('enemy_fire', { x: 260, y: 100, id: 0, n: 3 })],
  ['enemy_hurt', E('enemy_hurt', { x: 250, y: 100, id: 0, n: 12, k: 'light' })],
  ['enemy_stun', E('enemy_stun', { x: 250, y: 100, id: 0, n: 60 })],
  ['enemy_die', E('enemy_die', { x: 250, y: 100, id: 0, k: 'surveyor' })],
  ['prop_hit', E('prop_hit', { x: 200, y: 100, id: 0, n: 12 })],
  ['pitch', E('pitch', { x: 260, y: 100 })],
  ['clear', E('clear', { x: 160, y: 120 })],
  ['parry', E('parry', { x: 170, y: 110, k: 'swing' })],
  // audio round 2: the animals. Fields as the sim emits them (docs/agents/sim.md events table); ids 3, 4, 5 are a Bulwark, an Intern, a Bailiff in SIM
  ['strain', E('enemy_warn', { x: 240, y: 120, id: 3, k: 'plant', n: 27, d: 30 })], // d = the tick the slam lands: plant 27 + hitAt 3
  ['slam', E('slam', { x: 228, y: 122, id: 3, n: 1, d: 0.87, r: 52 })],
  ['shield_swing', E('shield', { x: 200, y: 110, id: 3, k: 'swing' })], ['shield_slug', E('shield', { x: 225, y: 110, id: 3, k: 'slug' })],
  ['shield_tick', E('shot_end', { x: 225, y: 108, id: 0, n: 6, k: 'pellet' })],
  ['oil', E('oil', { x: 230, y: 150, id: 4 })],
  ['kettle', E('enemy_warn', { x: 230, y: 150, id: 4, k: 'whistle', n: 33, d: 33 })], // whistle 33 ticks, the tank on its last
  ['tank_blast', E('tank_blast', { x: 230, y: 150, id: 4, n: 1, d: 1, r: 46 })],
  ['pea', E('enemy_warn', { x: 280, y: 140, id: 5, k: 'whistle', n: 18, d: 19 })], // whistle 18 ticks, the first shot on fire tick 1
  ['pistol_l', E('enemy_fire', { x: 276, y: 132, id: 5, n: 1, d: 1, k: 'muzzleL' })], ['pistol_both', E('enemy_fire', { x: 276, y: 132, id: 5, n: 1, d: 3, k: 'both' })],
  ['vault', E('vault', { x: 280, y: 140, id: 5, n: 300, d: 140, r: 20 })],
  ['enemy_die_animal', E('enemy_die', { x: 240, y: 120, id: 3, k: 'bulwark' })],
  // audio round 3: the loop's start (fields as src/game/sim.js emits them)
  ['notice_torn', E('notice_torn', { x: 176, y: 96, id: 2 })],
  ['fight_start', E('fight_start', { x: 176, y: 96, n: 3 })],
  ['prop_leave_dummy', E('prop_leave', { x: 120, y: 140, id: 0, k: 'dummy' })], ['prop_leave_pitcher', E('prop_leave', { x: 210, y: 150, id: 1, k: 'pitcher' })],
];
/** the sim stand-in the cases and the demo play against */
export const LISTENER = { x: 160, y: 120 };
export const SIM = {
  enemies: [{ x: 260, y: 100, kind: 'surveyor' }, { x: 230, y: 150, kind: 'surveyor' }, { x: 280, y: 140, kind: 'surveyor' },
    { x: 240, y: 120, kind: 'bulwark' }, { x: 230, y: 150, kind: 'intern' }, { x: 280, y: 140, kind: 'bailiff' }],
};

/** burst cases: a list of [seconds, event]. Checked for the voice budget and the pre-ceiling peak. */
const atTick = (s, ev) => [s, { ...ev, tick: Math.round(s * 60) }];
export const BURSTS = {
  burst_pellets: [atTick(0, E('fire', { n: 2, d: 7 })), ...Array.from({ length: 7 }, (_, i) => atTick(0.05, E('pellet_hit', { x: 230 + i * 3, y: 100 + (i % 3) * 8, id: i % 3, n: 5, d: 1 })))],
  burst_ignite: Array.from({ length: 30 }, (_, i) => atTick(i / 60, E('ignite', { x: 200 + i, y: 120, n: 1 + (i % 4) }))),
  burst_chain: Array.from({ length: 6 }, (_, d) => Array.from({ length: 4 }, (_, j) => atTick((d * 4) / 60, E(j ? 'cloud_blast' : 'detonate', { x: 220 + j * 12, y: 100 + d * 6, n: 3, d: d + 1 })))).flat(),
  burst_everything: CASES.map(([, ev]) => atTick(0, ev)),
  // audio round 2: seven pellets into the shield (each emits shield k pellet, silent, and shot_end n 6, the tick); an Intern dripping as he runs
  burst_shield: [atTick(0, E('fire', { n: 2, d: 7 })), ...Array.from({ length: 7 }, (_, i) => [E('shield', { x: 222 + i, y: 104 + i * 2, id: 3, k: 'pellet' }), E('shot_end', { x: 222 + i, y: 104 + i * 2, id: i, n: 6, k: 'pellet' })]).flat().map((ev) => atTick(0.05, ev))],
  burst_oil: Array.from({ length: 12 }, (_, i) => atTick(i * 3 / 60, E('oil', { x: 230 + i * 3, y: 150, id: 4 }))),
  // audio round 3: a blast that kills three, all on one tick, in the sim's order: debris and the kills first, Bram hurt and the gun LAST, so the
  // per-tick cap must evict to keep them (the cap rule: at most TICK_CAP voices start, each family within its cap, player_hurt and fire play)
  burst_flood: [
    ...[0, 1, 2].flatMap((i) => [E('step', { k: 'dirt', n: i & 1 }), E('pellet_hit', { x: 230 + i * 8, y: 100, id: i, n: 5, d: 2 }), E('pellet_hit', { x: 232 + i * 8, y: 104, id: i, n: 5, d: 3 }),
      E('powder', { x: 230 + i * 8, y: 100, id: i, n: 3, d: 1 }), E('spark', { x: 230 + i * 8, y: 100, id: i, k: 'chain', d: 1 + i }), E('enemy_hurt', { x: 230 + i * 8, y: 100, id: i, n: 30, k: 'detonate' }),
      E('detonate', { x: 230 + i * 8, y: 100, id: i, n: 3, d: 1 + i }), E('enemy_die', { x: 230 + i * 8, y: 100, id: i, k: 'surveyor' })]),
    E('cloud_blast', { x: 240, y: 110, r: 30, d: 2 }), E('ignite', { x: 236, y: 104, n: 12 }), E('burnout', { x: 236, y: 104, n: 3 }), E('shell', { n: 3, d: 1, k: 'hit' }),
    E('player_hurt', { x: 160, y: 120, n: 1, d: 4, k: 'blast' }), E('fire', { n: 1, d: 7 }),
  ].map((ev) => atTick(0, ev)),
  // the loop's start tick, in the sim's order
  burst_start: [E('notice_torn', { x: 176, y: 96, id: 2 }), E('prop_leave', { x: 120, y: 140, id: 0, k: 'dummy' }), E('prop_leave', { x: 210, y: 150, id: 1, k: 'pitcher' }), E('fight_start', { x: 176, y: 96, n: 3 })].map((ev) => atTick(0, ev)),
  // a swarm over 12 ticks: no tick past the cap, but enough long voices alive at once to press the voice budget (the budget rule's own burst,
  // since burst_everything is one tick and the cap now keeps it small)
  burst_swarm: Array.from({ length: 12 }, (_, k) => ['detonate', 'cloud_blast', 'enemy_die', 'slug_hit', 'shove_hit', 'enemy_fire', 'player_hurt', 'swing_hit', 'shield', 'pistol']
    .map((type, j) => atTick(k * 3 / 60, E(type, { x: 200 + j * 9, y: 90 + k * 4, id: j % 3, n: 3, d: 1 + (k % 3), k: type === 'shield' ? 'swing' : type === 'pistol' ? 'muzzleL' : type === 'swing_hit' ? 'light' : '' })))).flat(),
};

/** ~12 s of a scripted fight for demo.wav: [seconds, event] plus world moves */
export function demoScript() {
  const s = [], at = (t, type, f) => s.push(atTick(t, E(type, f)));
  // audio round 3: the loop's start, in the sim's order on one tick (src/game/sim.js): the notice comes down, the yard props leave, the fight is on
  at(0.1, 'notice_torn', { x: 176, y: 96, id: 2 }); at(0.1, 'prop_leave', { x: 120, y: 140, id: 0, k: 'dummy' }); at(0.1, 'prop_leave', { x: 210, y: 150, id: 1, k: 'pitcher' }); at(0.1, 'fight_start', { x: 176, y: 96, n: 3 });
  for (let k = 0, t = 0.3; t < 1.0; t += 0.27, k++) at(t, 'step', { k: k & 1 ? 'grass' : 'turf', n: k & 1 });
  at(1.0, 'enemy_tell', { x: 260, y: 100, id: 0, n: 39, d: 60 + 23 });
  at(1.0 + 23 / 60, 'enemy_lock', { x: 160, y: 120, id: 0 });
  at(1.65, 'enemy_fire', { x: 260, y: 100, id: 0, n: 3 });
  at(1.65, 'shot', { x: 258, y: 98, k: 'hard', r: 4 }); at(1.65, 'shot', { x: 258, y: 102, k: 'hard', r: 4 }); at(1.65, 'shot', { x: 258, y: 100, k: 'gold', r: 4 });
  at(1.95, 'roll', {});
  at(2.3, 'swing', { n: 1 }); at(2.37, 'swing_active', { n: 1 });
  at(2.4, 'parry', { x: 172, y: 112, k: 'swing' }); at(2.4, 'shot_end', { x: 172, y: 112, n: 4 }); at(2.4, 'shell', { n: 3, d: 3, k: 'parry' }); at(2.4, 'freeze', { n: 1, k: 'parry' });
  at(2.78, 'slug_hit', { x: 258, y: 100, id: 0, n: 30 }); at(2.78, 'enemy_hurt', { x: 258, y: 100, id: 0, n: 30, k: 'slug' }); at(2.78, 'spark', { x: 258, y: 100, id: 0, k: 'slug', d: 1 }); at(2.8, 'enemy_stun', { x: 258, y: 100, id: 0, n: 60 });
  for (let k = 0, t = 3.0; t < 3.5; t += 0.25, k++) at(t, 'step', { k: 'grass', n: k & 1 });
  at(3.6, 'fire', { n: 2, d: 7 });
  for (let i = 0; i < 7; i++) at(3.65, 'pellet_hit', { x: 250 + i * 4, y: 100 + (i % 3) * 20, id: i % 3, n: 5, d: 1 });
  at(3.66, 'powder', { x: 260, y: 100, id: 0, n: 2, d: 2 }); at(3.66, 'powder', { x: 230, y: 150, id: 1, n: 1, d: 1 });
  at(4.4, 'fire', { n: 1, d: 7 });
  at(4.45, 'powder', { x: 260, y: 100, id: 0, n: 3, d: 1 }); at(4.45, 'powder', { x: 230, y: 150, id: 1, n: 3, d: 2 }); at(4.45, 'powder', { x: 280, y: 140, id: 2, n: 2, d: 2 });
  at(5.1, 'swing', { n: 1 }); at(5.17, 'swing_active', { n: 1 }); at(5.2, 'swing_hit', { x: 250, y: 102, id: 0, n: 12, k: 'light' }); at(5.2, 'shell', { n: 1, d: 1, k: 'hit' }); at(5.2, 'spark', { x: 250, y: 102, id: 0, k: 'swing', d: 1 });
  at(5.2, 'detonate', { x: 260, y: 100, id: 0, n: 3, d: 1 });
  at(5.2 + 4 / 60, 'detonate', { x: 230, y: 150, id: 1, n: 3, d: 2 }); at(5.2 + 4 / 60, 'cloud_blast', { x: 210, y: 120, r: 30, d: 2 });
  at(5.2 + 8 / 60, 'detonate', { x: 280, y: 140, id: 2, n: 2, d: 3 }); at(5.2 + 8 / 60, 'ignite', { x: 280, y: 140, n: 8 });
  at(5.35, 'enemy_die', { x: 230, y: 150, id: 1, k: 'surveyor' }); at(5.42, 'enemy_die', { x: 280, y: 140, id: 2, k: 'surveyor' });
  for (let k = 1; k < 10; k++) at(5.4 + k * 0.12, 'ignite', { x: 280 - k * 4, y: 140, n: 3 + k });
  at(6.1, 'swing', { n: 2 }); at(6.17, 'swing_active', { n: 2 }); at(6.2, 'swing_hit', { x: 250, y: 102, id: 0, n: 12, k: 'light' }); at(6.2, 'shell', { n: 2, d: 1, k: 'hit' });
  at(6.55, 'swing', { n: 3 }); at(6.65, 'swing_active', { n: 3 }); at(6.7, 'swing_hit', { x: 250, y: 102, id: 0, n: 20, k: 'third' }); at(6.7, 'shell', { n: 3, d: 1, k: 'hit' }); at(6.72, 'mote', {}); at(6.72, 'mow', { n: 9 });
  at(7.4, 'shove', {}); at(7.5, 'shove_hit', { x: 250, y: 102, id: 0, n: 20, d: 1 });
  at(8.1, 'shot', { x: 300, y: 110, k: 'hard', r: 4 }); at(8.35, 'player_hurt', { x: 160, y: 120, n: 1, d: 5, k: 'shot' }); at(8.35, 'freeze', { n: 7, k: 'hurt' });
  at(8.9, 'dry', { x: 160, y: 120 });
  for (let k = 0, t = 9.1; t < 9.7; t += 0.25, k++) at(t, 'step', { k: k & 1 ? 'dirt' : 'stone', n: k & 1 });
  at(9.4, 'burnout', { x: 270, y: 140, n: 12 });
  at(9.8, 'swing', { n: 1 }); at(9.87, 'swing_active', { n: 1 }); at(9.9, 'swing_hit', { x: 250, y: 102, id: 0, n: 12, k: 'light' });
  at(9.9, 'enemy_die', { x: 250, y: 102, id: 0, k: 'surveyor' }); at(9.9, 'clear', { x: 250, y: 102 }); at(9.9, 'freeze', { n: 8, k: 'last' }); // clear on the kill's tick, as combat.js emits it
  const world = [[0, 'alive', 3], [5.36, 'alive', 2], [5.43, 'alive', 1], [9.9, 'alive', 0], [5.3, 'fire', 8], [5.8, 'fire', 30], [7.5, 'fire', 45], [9.2, 'fire', 12], [10.2, 'fire', 0]];
  return { events: s.sort((a, b) => a[0] - b[0]), world, length: 12.5 };
}
