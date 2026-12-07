// The closed event table. Every event has one shape: { tick, type, x, y, dir, n, d, r, id, k }.
//   x, y  ground px where it happened     dir  radians (0 = east, PI/2 = south)     id  enemy pool index (-1 = Bram or none)
//   n, d, r numbers and k a string whose meaning is given per type below. Unused fields are 0, -1 or ''.
// sim.events is cleared at the start of every step and its objects are reused: copy what you keep. Effects and audio read events
// and never write back into the sim.

/** @type {Record<string, string>} type -> what it means and what its fields carry */
export const EVENTS = {
  // Bram
  step: 'a footfall while running. x,y feet, n = foot 0|1, k = floor material name',
  roll: 'a roll starts. dir = roll direction',
  swing: 'a swing starts its wind. n = hit 1..3, dir = arc centre (fixed for the swing), r = reach, d = half angle (radians), k = clip',
  swing_active: 'first active tick of a swing (the whoosh). n = hit, dir, r = reach',
  swing_hit: 'a swing struck an enemy. id, n = damage, dir = arc centre, k = feel (light|third)',
  mow: 'a swing cut tall grass. x,y = chest, dir, n = cells cut',
  fire: 'the blunderbuss fired. x,y = muzzle, dir, n = shells left (whole), d = pellets',
  dry: 'fire pressed with no shell. x,y',
  shell: 'shells gained. n = thirds of a shell now, d = thirds gained, k = hit|parry',
  pellet_hit: 'a pellet struck an enemy. id, n = damage, d = powder stacks now',
  powder: 'powder stacks changed on a body. id, n = stacks now, d = stacks added (negative when cleared)',
  powder_clear: 'a body\'s powder was taken off by anything but a detonation (it died, the room was cleared). id = enemy index, x,y, n = stacks lost',
  shove: 'the shove starts. dir',
  shove_hit: 'the shove struck an enemy. id, n = damage, d = 1 if it was driven into a wall',
  roll_end: 'a roll ended or was cancelled into a move. n = tick it ended on',
  hurt_grace: 'Bram is standing in fire and the grace is running out. n = ticks in fire, d = grace',
  player_hurt: 'Bram was hit. x,y, dir = from, n = pips lost (0 in a safe room at 1 health), d = health left, k = shot|fire|slam|blast (slam: the Bulwark; blast: an Intern\'s tank), r = warning ticks (fairness)',
  interact: 'E pressed near a prop: the nearest within sim.interactR (34 px) of his feet. id = index into room.props, k = prop type, x,y = prop centre. The pitcher switches itself on this',
  notice_torn: 'E at the barricade tore the Authority\'s notice down (the fight starts: fight_start follows). x,y = the barricade prop, id = its index into room.props',
  fight_start: 'the fight is on: the room is lethal, the dummy and the pitcher leave, the crew (room.crew) begins to arrive. n = crew members due, x,y = the barricade',
  prop_leave: 'a yard prop is out of the fight (no kill, no effects of one). k = dummy|pitcher, x,y = where it stood, id = its index into room.props',
  exit: 'Bram\'s feet entered an exit rect while sim.canLeave. Once on the step it becomes true, again only after he leaves it. id = index into room.exits, k = to, x,y = feet',
  player_die: 'Bram reached 0 health. x,y',
  // powder, sparks, fire
  cloud: 'a smoke cloud appeared. id = zone index, x,y, r = radius now, n = life, k = blunderbuss|surveyor',
  cloud_end: 'a smoke cloud faded without being blasted. id = zone index, x,y',
  spark: 'a spark. x,y, id = body it sits on or -1, k = swing|mote|slug|shove|burn|chain, d = depth',
  detonate: 'powder on a body went off. id, x,y, n = stacks, r = blast radius, d = depth',
  cloud_blast: 'a smoke cloud went off. id = zone index, x,y, r = blast radius, d = depth',
  blast_drop: 'a blast was dropped by the per-tick cap. x,y, d = depth',
  oil: 'the Intern dripped oil: one cell turned to state OIL (4). x,y = cell centre, id = the Intern',
  tank_blast: 'an Intern\'s tank went up (he ends: enemy_die follows). id = the Intern, x,y = his feet, r = blast radius, n = bodies caught, d = depth',
  ignite: 'cells caught fire this tick. n = count, x,y = first cell centre',
  burnout: 'cells burnt out to ash this tick. n = count, x,y = first cell centre',
  // shots
  shot: 'a hostile shot was created. id = shot index, k = hard|gold, x,y, dir, r = radius',
  shot_end: 'a shot ended. id = shot index, k = kind, x,y, n = reason (0 spent, 1 wall, 2 struck a body, 3 left the room, 4 parried, 5 scuffed, 6 met the Bulwark\'s shield)',
  parry: 'a gold shot was struck back. id = shot index (now a slug), x,y, dir = new heading, d = target enemy or -1, k = swing|shove',
  scuff: 'a gold shot was blocked too near the chest (inside the arc, short of the sweet band): it is gone and nothing more. x,y = orb, dir = swing angle, n = shot serial, id = shot index',
  slug_hit: 'a reflected slug struck an enemy. id, n = damage',
  mote: 'a spark mote was thrown. x,y, dir',
  // enemies
  enemy_state: 'an enemy changed state. id, k = new state, x,y. Read sim.enemies[id].kind for whose states: surveyor move|plant|aim|fire|rest|stun|die; bulwark move|plant|slam|rest|hurt|stun|die; intern move|whistle|hurt|stun|die; bailiff move|vault|whistle|fire|rest|hurt|stun|die',
  enemy_warn: 'a tell starts on a Bulwark, Intern or Bailiff (the Surveyor\'s is enemy_tell). id, k = plant|whistle, x,y = feet, dir = facing, n = tell ticks, d = absolute tick the blow lands (the slam, the tank, the first shot)',
  shield: 'a pellet, mote, slug or swing met the Bulwark\'s front and did nothing (draw the ricochet). id = the Bulwark, x,y = where (chest height), dir = the blow\'s heading, k = pellet|mote|slug|swing',
  slam: 'the Bulwark\'s shield struck the ground. id, x,y = the rim on the ground, dir = facing, r = reach from his feet, d = half angle (radians), n = 1 if it hurt Bram',
  vault: 'a Bailiff took off over a low obstacle (SOLID.LOW). id, x,y = take-off feet, dir = heading, n,d = landing x,y, r = distance',
  enemy_tell: 'an aim telegraph starts. id, x,y = lens, dir, n = aim ticks, d = absolute tick the aim locks',
  enemy_lock: 'the aim locked (the line flashes pale). id, x,y = locked point, dir. Surveyor: once per volley, on aim tick lockAt. Bailiff (P3): before each of his three shots, lock ticks before it leaves',
  enemy_fire: 'an enemy fired. id, x,y = lens, dir, n = shots. Bailiff: one per pistol shot, n = 1, d = shot 1..3 (3 is the gold), k = muzzleL|muzzleR|both (the socket)',
  enemy_hurt: 'an enemy lost health. id, n = damage, d = health left, k = feel, x,y',
  enemy_stun: 'an enemy was stunned. id, n = ticks',
  enemy_die: 'an enemy died. id, k = kind, x,y, dir = blow direction',
  enemy_wake: 'one of a crew found at its work has noticed Bram and turns to him. id, k = kind, x,y = his feet, dir = toward Bram, n = ticks before his own AI begins',
  prop_hit: 'the dummy was struck. id, n = damage, r = damage in its window (3 s)',
  pitch: 'the pitcher threw an orb. x,y, dir',
  // world
  freeze: 'the world holds. n = ticks, k = hurt|parry|last',
  slow: 'slow motion starts. n = ticks, d = world steps per 20',
  clear: 'the last enemy of the fight died. x,y',
};

/** Fill and append one pooled event. Throws on a type the table does not list. */
export function emit(sim, type, x, y, dir, n, d, r, id, k) {
  if (!(type in EVENTS)) throw new Error('emit: unknown event type "' + type + '"');
  const L = sim.events, P = sim.evPool;
  if (L.length >= P.length) P.push(blank()); // grows only when a tick emits more than ever before
  const e = P[L.length];
  e.tick = sim.tick; e.type = type; e.x = x; e.y = y; e.dir = dir || 0; e.n = n || 0; e.d = d === undefined ? 0 : d; e.r = r || 0; e.id = id === undefined ? -1 : id; e.k = k || '';
  L.push(e); sim.evCount++;
  return e;
}
export function blank() { return { tick: 0, type: '', x: 0, y: 0, dir: 0, n: 0, d: 0, r: 0, id: -1, k: '' }; }
