# sim agent log (2026-12-06)

## What changed

- `src/game/`: the combat sim. `sim.js` (createSim, the fixed step order, the hash), `player.js` (move, roll, three-hit swing, parry,
  blunderbuss, shove), `enemies.js` (Surveyor, dummy, pitcher, knockback, body separation), `shots.js` (pellets, motes, slugs,
  hostile orbs, smoke clouds, the view rule), `combat.js` (the hit and spark queue, detonations, cloud blasts, the delayed chain,
  hit-stop, freeze, slow motion, Bram's damage, fairness), `grid.js` (tile collision, the 4 px floor, fire), `anim.js` (clip lookup),
  `events.js` (the closed table), `index.js`.
- `src/content/`: every number, one file per thing. `player/bram.js`, `weapons/hedge_cleaver.js`, `weapons/blunderbuss.js`,
  `enemies/surveyor.js`, `props/dummy.js`, `props/pitcher.js`, `rules/powder.js`, `rules/fire.js`, `rules/feel.js`, `rules/sim.js`
  (pools, view, tokens, the unfair bound), `index.js` (`makeContent(override)`: a private deep copy with an override merged in, or a
  function that edits the copy).
- `tools/test-sim.mjs`: 15 groups, 44 planted-fault controls, all caught. `tools/bots/index.mjs`: the human model, five bots,
  `playFight`. `tools/proof-combat.mjs`: the proof table, `--perf`, `--strip`.
- `src/core/`: untouched.

## The API as built

`createSim({ seed, room, loadout?, content?, props? })`. `content` is an override (object merged deep, or `(c) => edit c`). `props`
picks the yard bodies: `{ dummy: true|false, pitcher: true|false }`. The default is the dummy if the room has one, with the pitcher off.
`sim.setPitcher(on)` switches the pitcher. `sim.spawn(kind, x, y)` returns the enemy index.

`sim.step(input)` returns `sim.events`. Input: `{ mx, my, ax, ay, fire, swing, roll, shove, interact, fireHeld, swingHeld }`, with
verbs true on the tick they go down. One buffer slot, newest wins, held 7 ticks. If two verbs go down on one tick, the later in the
list `shove, fire, swing, roll` wins. A move pressed on a tick runs its first tick on that same tick, with no step of latency.

`sim.hash()`. Test hooks: `sim.hit(ei, dmg, feel, src)` and `sim.spark(x, y, ei)` queue as if the sim had.

**Step order (fixed):**
1. Clear the events, tick++, decay trauma, take presses into the buffer.
2. A world freeze holds everything. Slow motion runs `num` of every `den` steps.
3. Bram.
4. Enemies, the pitcher, body separation.
5. Shots.
6. Clouds.
7. The floor: fire, then the bodies standing in it.
8. Delayed chain sparks that are due.
9. Resolve the queue in order. Hits come first, then each hit's spark. A spark may detonate, and a blast appends its own hits.
   Then Bram's hit-stop, then Bram's damage (the biggest offer of the step).

### Readable state

**Coordinates.** Bram's `x, y` and an enemy's `x, y` are the feet. Every hit volume is 10 px above its feet (`chestLift`, `lift`).
Shots and clouds live at that chest height: the ground under a shot is `(x, y + 10)`. A renderer can draw shots and clouds where they
are. Bodies are drawn from the feet.

- **`sim.tick`, `sim.worldSteps`** (steps not frozen or slowed), `sim.over`: `null`, `'clear'` or `'dead'`.
- **`sim.player`**: `x, y, vx, vy, aim` (radians, from the chest), `facing` (0..7: S, SE, E, NE, N, NW, W, SW), `hp`.
  - Shells: `ammo` (thirds of a shell, 0..12) and `shells` (= ammo / 3, with the fraction).
  - State: `state` (`free` | `roll` | `swing` | `shove` | `dead`), `t` (1-based tick in the state), `anim: { clip, cel, t }` (round 2:
    `clip` and `t` only, see "Clips" in Round 2; `cel` is always 0).
  - Swing: `swing` is `null` or `{ n, phase: 'wind'|'active'|'recover', t, angle, reach, half }`. One preallocated object; `half` is
    in radians.
  - Roll: `roll` is the roll tick, 0 when not rolling.
  - Immunity: `immune` is ticks of hurt immunity left. `shotImmune` is true when any immunity applies this tick.
  - Feel: `flash`, `stop`.
  - Fire: `fireT` counts ticks in fire. A `hurt_grace` event fires `fire.graceWarn` (9) ticks before the grace runs out.
  - Timers: `fireCd`, `shoveCd`, `rollCd` (P3: the roll's tail; a roll may begin only at 0).
- **`sim.enemies`** (pool of 16):
  - Identity and body: `alive, kind` (`surveyor` | `dummy`), `x, y, lift, r, hp, maxHp, powder`.
  - State: `state` (`move | plant | aim | fire | rest | stun | die`, or `idle` for the dummy), `t`, `facing`, `anim`.
  - Feel: `flash, stop`.
  - Telegraph: `aimX, aimY` (the telegraph's far end, Bram's hurt centre, frozen at the lock), `aimA`, `locked`, `lockTick`. The
    Bailiff (P3) uses the same fields for each shot's lock.
  - `id, gen`: serial and reuse count, for keying effects.
- **`sim.shots`** (pool of 400): `alive, kind` (`hard | gold | pellet | slug | mote`), `x, y, vx, vy, r, friendly, owner`, `id`.
- **`sim.zones`** (24 smoke clouds): `alive, x, y, r, life, src`.
- **`sim.grid`**: `{ cw, ch, cell: 4, mat, state, burnT, dirty: { x0, y0, x1, y1 }, clean() }`.
  - `state` values: NONE 0, CUT 1, ASH 2, BLOOM 3, OIL 4. 16..255 is burning, with value 16 + ceil(ticks left / 2).
  - `dirty` is an inclusive cell rect, empty when x1 < x0. It starts as the whole grid.
- **`sim.fx`**: `{ trauma 0..1, freeze (ticks left), slow: { t, num, den } }`.
- **`sim.fair`**: `{ unfair, trapped }`.
- **`sim.props`**: `[{ type: 'dummy', x, y, enemy, win, total }, { type: 'pitcher', x, y, on, t, every }]`. The dummy's `win` is its
  damage in the last 180 ticks. `sim.dummy` and `sim.pitcher` point at the same objects.
- **`sim.stats`**: counters the tools read (round 2 adds `scuffs` beside `parries`).

### Event table

Every event has the shape `{ tick, type, x, y, dir, n, d, r, id, k }`. The objects are pooled and reused: copy what you keep.
`emit` throws on an unknown type. The test group `events` fails if this table and `events.js` disagree, or if a listed type is never
emitted.

<!-- events -->
| type | fields |
|---|---|
| `step` | a footfall while running, on the `bram.run.stepAt` ticks of each `bram.run.cycle`-tick run cycle. x,y feet, n = foot 0/1, k = floor material name |
| `roll` | a roll starts. dir = roll direction |
| `swing` | a swing starts its wind. n = hit 1..3, dir = arc centre (fixed for the swing), r = reach, d = half angle (radians), k = clip |
| `swing_active` | first active tick of a swing (the whoosh). n = hit, dir, r = reach |
| `swing_hit` | a swing struck an enemy. id, n = damage, dir = arc centre, k = feel (light/third) |
| `mow` | a swing cut tall grass. x,y = chest, dir, n = cells cut |
| `fire` | the blunderbuss fired. x,y = muzzle, dir, n = shells left (whole), d = pellets |
| `dry` | fire pressed with no shell. x,y |
| `shell` | shells gained. n = thirds of a shell now, d = thirds gained, k = hit/parry |
| `pellet_hit` | a pellet struck an enemy. id, n = damage, d = powder stacks now |
| `powder` | powder stacks changed on a body. id, n = stacks now, d = stacks added (negative when cleared) |
| `powder_clear` | (round 3) a body's powder was taken off by anything but a detonation: it died, or the room was cleared (the dummy). id = enemy index, x,y, n = stacks lost. Comes after a `powder` with d = -n |
| `shove` | the shove starts. dir |
| `shove_hit` | the shove struck an enemy. id, n = damage, d = 1 if it was driven into a wall |
| `roll_end` | a roll ended or was cancelled into a move. n = tick it ended on |
| `hurt_grace` | Bram is standing in fire and the grace is running out. n = ticks in fire, d = grace |
| `player_hurt` | Bram was hit. x,y, dir = from, n = pips lost (0 in a safe room at 1 health), d = health left, k = shot/fire/slam/blast (round 4: slam = the Bulwark, blast = an Intern's tank), r = warning ticks (fairness) |
| `interact` | (round 3) E pressed near a prop: the nearest whose centre is within `sim.interactR` (34) px of Bram's feet. id = index into `room.props`, k = prop type, x,y = prop centre. The pitcher switches itself on it |
| `exit` | (round 3) Bram's feet entered an exit rect while `sim.canLeave`. Once on the step it becomes true, again only after he leaves it. id = index into `room.exits`, k = `to`, x,y = feet |
| `notice_torn` | (the loop) E at the `barricade` prop tore the Authority's notice down. x,y = the prop, id = its index into `room.props`. `fight_start` follows on the same tick |
| `fight_start` | (the loop) the fight is on: `room.safe` is false, `sim.fight = { on: true, tick }`, the dummy and the pitcher leave and the crew in `room.crew` arrives one at a time, 40 ticks apart, the first 36 ticks after the notice (each at its `delay`); nobody steps in nearer Bram than `sim.arriveClear` px (the place moves away from him, and with no free ground he waits). n = crew members due, x,y = the barricade. `sim.startFight()` does the same without the key |
| `prop_leave` | (the loop) a yard prop is out of the fight: no kill and none of a kill's effects. k = dummy/pitcher, x,y = where it stood, id = its index into `room.props` |
| `player_die` | Bram reached 0 health. x,y |
| `cloud` | a smoke cloud appeared. id = zone index, x,y, r = radius now, n = life, k = blunderbuss/surveyor |
| `cloud_end` | a smoke cloud faded without being blasted. id = zone index, x,y |
| `spark` | a spark. x,y, id = body it sits on or -1, k = swing/mote/slug/shove/burn/chain, d = depth |
| `detonate` | powder on a body went off. id, x,y, n = stacks, r = blast radius, d = depth |
| `cloud_blast` | a smoke cloud went off. id = zone index, x,y, r = blast radius, d = depth |
| `blast_drop` | a blast was dropped by the per-tick cap. x,y, d = depth |
| `oil` | (round 4) the Intern dripped oil: one cell turned to state OIL (4). x,y = cell centre, id = the Intern |
| `tank_blast` | (round 4) an Intern's tank went up; he ends (`enemy_die` follows). id = the Intern, x,y = his feet, r = blast radius, n = bodies caught, d = depth |
| `ignite` | cells caught fire this tick. n = count, x,y = first cell centre |
| `burnout` | cells burnt out to ash this tick. n = count, x,y = first cell centre |
| `shot` | a hostile shot was created. id = shot index, k = hard/gold, x,y, dir, r = radius |
| `shot_end` | a shot ended. id = shot index, k = kind, x,y, n = reason (0 spent, 1 wall, 2 struck a body, 3 left the room, 4 parried, 5 scuffed, 6 met the Bulwark's shield) |
| `parry` | a gold shot was struck back. id = shot index (now a slug), x,y, dir = new heading, d = target enemy or -1, k = swing/shove |
| `scuff` | a gold shot was blocked too near the chest (inside the arc, short of the sweet band): gone, and nothing more. x,y = orb, dir = swing angle, n = shot serial, id = shot index |
| `slug_hit` | a reflected slug struck an enemy. id, n = damage |
| `mote` | a spark mote was thrown. x,y, dir |
| `enemy_state` | an enemy changed state. id, k = new state, x,y. Whose states: `sim.enemies[id].kind` (round 4 lists them under "Round 4") |
| `enemy_warn` | (round 4) a tell starts on a Bulwark, Intern or Bailiff (the Surveyor keeps `enemy_tell`). id, k = plant/whistle, x,y = feet, dir = facing, n = tell ticks, d = absolute tick the blow lands (slam, tank, first shot) |
| `shield` | (round 4) a pellet, mote, slug or swing met the Bulwark's front and did nothing (the ricochet). id, x,y = where (chest height), dir = the blow's heading, k = pellet/mote/slug/swing |
| `slam` | (round 4) the Bulwark's shield struck the ground. id, x,y = the rim on the ground, dir = facing, r = reach from his feet, d = half angle (radians), n = 1 if it hurt Bram |
| `vault` | (round 4) a Bailiff took off over a low obstacle (`SOLID.LOW`). id, x,y = take-off feet, dir = heading, n,d = landing x,y, r = distance |
| `enemy_tell` | an aim telegraph starts. id, x,y = lens, dir, n = aim ticks, d = absolute tick the aim locks |
| `enemy_lock` | the aim locked (the line flashes pale). id, x,y = locked point, dir. Surveyor: once a volley, on aim tick `lockAt`. Bailiff (P3): before each of his three shots, `lock` (6) ticks before it leaves |
| `enemy_fire` | an enemy fired. id, x,y = lens, dir, n = shots. (round 4) Bailiff: one per pistol shot, n = 1, d = shot 1..3 (3 is the gold), k = muzzleL/muzzleR/both |
| `enemy_hurt` | an enemy lost health. id, n = damage, d = health left, k = feel, x,y |
| `enemy_stun` | an enemy was stunned. id, n = ticks |
| `enemy_die` | an enemy died. id, k = kind, x,y, dir = blow direction |
| `enemy_wake` | one of a crew found at its work has noticed Bram and turns to him. id, k = kind, x,y = his feet, dir = toward Bram, n = ticks before his own AI begins. A crew the room marks `work` (`room.crew[i].work`, `face`) stands at its work with `e.work = 1` and no AI until one of them notices: Bram within `sim.work.wakeR` px, a hit or powder on one of them, the gun fired or one of them dying anywhere in the room (`sim.fight.heard`), or `sim.work.wakeAfter` ticks. The rest follow `sim.work.pass` ticks apart in order of distance from the first |
| `prop_hit` | the dummy was struck. id, n = damage, r = damage in its window (3 s) |
| `pitch` | the pitcher threw an orb. x,y, dir |
| `freeze` | the world holds. n = ticks, k = hurt/parry/last |
| `slow` | slow motion starts. n = ticks, d = world steps per 20 |
| `clear` | the last enemy of the fight died. x,y |
<!-- /events -->

## Decisions and why

**Spec readings where `combat.md` is ambiguous** (each lives in content where it is a number):

- A burning cell under an enemy deals damage every 10 ticks and sparks every 20 (`fire.enemyDmgEvery`, `enemySparkEvery`). The two
  lines of the spec disagree.
- Every swing mows its arc on its first active tick (`hedge_cleaver.mowOn: 'swing'`). The value `'hit'` mows only on a hit.
- The 35% move speed covers wind, active and recover.
- Fire does not cancel a swing's recover (P3: a roll does, from recover tick `rollFrom`). Fire and swing may begin from roll tick 12. Fire is an instant action in `free` (round 2: no clip of its own;
  Bram keeps idle or run and recoils).
- Push does not interrupt a Surveyor's aim. Only its own reflected orb stuns it (`surveyor.stun`, 60).
- A slug sparks on every body it strikes, and where it ends on a wall. It pierces one body (two hits).
- A melee kill still sets off the victim's powder: the powder stays through the step it died in.
- A spark at a place sets off every cloud whose radius contains the place. A passed-on (chain) spark sets off only the body or cloud it
  was passed to.
- The dummy is an enemy of kind `dummy` (fixed, 100000 hp, never counted for clearing). Every hit, powder and detonation rule applies to
  it unchanged.
- A hostile shot is created only inside the view: 480 x 270, centred on Bram, clamped to the room. The same view decides whether a
  Surveyor may plant.

**Hit-stop.** Per entity: the longest wins and stops never add. A stop may *begin* only 4 ticks after the last one began; extending a
running stop is not a new one. Bram is stopped only by blows of his own: swing hits, shove hits, wall bonus, parry.

**Determinism.** Named streams `ai, grid, spawn, fx`. The hash covers Bram, enemies, shots, zones, the chain queue, the RNG states,
freeze, slow, trauma and a digest of the grid. No float trig: `core/math.js` only.

**Allocation.** All pools are made at creation. The event pool grows only when one tick emits more than any tick before it. Spawn
uses `Object.assign` (spawn time only).

**Fire.** An ignition wheel of 8 slots (round 2: 16). The work cap is 256 ignitions a tick, and the rest carry to the next slot in order (counted).
Each burning cell burns down every tick by a full scan, but only while something burns.

**Unfair.** The warning is the shot's ticks on screen plus the owner's aim telegraph ticks on screen. Fire's warning is the ticks in
fire.

**Trapped.** Bram is hurt by fire and no walkable, non-burning cell lies within 40 px.

## The human model and the bots

`tools/bots/index.mjs`. Each bot reads plain sim state but reacts to a shot only once its delay has passed: 12 +- 4 ticks per new
shot, uniform. It aims with an error of 3 degrees sd, re-rolled every 20 ticks. It cannot press any button within 8 ticks of its last
press. `jitter` is a separate, named motor-timing error on the parry press, sd in ticks; the default was 0 (round 2: 3, and a new press rule; see Round 2).

- **A parry attempt** is a swing pressed with the intent to strike a specific gold orb. It succeeds if that orb was struck back.
- **masher**: chases the nearest enemy, swings, fires (30% when within 90 px with a shell), rolls at random (1 in 90 a tick). It never
  dodges.
- **circuit**: fires point-blank whenever the target has under 2 powder or the gun is nearly full, lets the string end to fire, swings
  to spark. It parries gold, side-steps hard orbs and rolls if one is under 5 ticks away.
- **reader**: as circuit, but it attacks only when nothing will arrive within 30 ticks and no Surveyor is deep in its aim. It keeps
  80-110 px otherwise and dodges with a wider margin.
- **melee_only, ranged_only**: as circuit with one tool. ranged_only out of shells only waits.

## Proof: results on held-out seeds (base 500000, 200 fights per bot per set)

Raw tables and the override files live in `<scratch>/sim/`:

- `held-tuned.txt`: as committed. `node tools/proof-combat.mjs --n 200 --seeds held`
- `held-spec.txt`: the combat.md numbers. Same command plus `--content <scratch>/sim/spec.json`
  (`{"powder":{"det":{"dmgPerStack":22}},"fire":{"playerGrace":27}}`).
- `held-flag.txt`: tuned plus `--content <scratch>/sim/flag.json` (`{"surveyor":{"tokenHold":40}}`).
- `held-gold26.txt`, `held-gold32.txt`: tuned plus `gold26.json` / `gold32.json` (`{"surveyor":{"orbs":{"goldSpeed":2.6}}}`, 3.2).
- `paired.txt` from `node <scratch>/sim/paired.mjs`: the paired Q6 comparison below.

Run time is about 50 s per table.

| Q | measure | spec numbers | tuned (committed) | band | verdict |
|---|---|---|---|---|---|
| 1 | circuit / melee_only dummy DPS | 3.09 | **2.99** (126.9 vs 42.4) | 1.6-3 | inside (at the edge) |
| 1 | masher / melee_only | 1.96 [1.93, 1.99] | 1.91 [1.88, 1.95] | | |
| 1 | time to kill one Surveyor (s) | | circuit 2.50 [2.39, 2.60], reader 3.30, melee 3.45, ranged 3.22, masher 3.01 | | |
| 2 | melee_only clears 3 Surveyors | 100% [98, 100] | 100% [98, 100] | viable | yes |
| 2 | ranged_only clears 1 / 2 / 3 | 89% / 0 / 0 | 89% [83, 92] / 0% [0, 2] / 0% [0, 2] | not viable for long | yes vs 2+; vs one it wins 89% |
| 3 | parry success at delay 12 +- 4, vs three | 94% [92, 95] | 94% [92, 95] | 60-85% | **outside, fail: too easy**; flat across delays 6..20 |
| 4 | circuit: share of ticks below one shell / full, dummy 20 s | 48% / 5% | 48% / 5% | rarely 0 > 4 s, rarely 4 | inside: 0 runs over 4 s in 67 min |
| 5 | chains | deepest 4, most blasts a tick 5 | deepest 4, most 5, 0 dropped | no stall | inside |
| 5 | ticks over 64 blasts / fire-queue cap ticks | 0 / 27 | 0 / 27 | | fine: a capped tick just carries work over |
| 6 | hits/min vs three: masher | 9.7 [8.6, 10.7] | 9.0 [8.0, 10.0] | 4-8 | **outside, fail** (flag on: 8.2 [7.2, 9.2], still above 8) |
| 6 | hits/min vs three: reader | 1.1 [0.8, 1.5] | 1.1 [0.7, 1.5] | < 1.5 | inside (flag on: 0.7) |
| | unfair, trapped (all fights) | 0, 0 | 0, 0 | 0 | inside |

**Q6, paired.** The three sets use the same seeds, so I bootstrapped the difference between seeds (masher vs three, 4000
resamples, 95%):
- tuned - spec: **-0.62 [-0.99, -0.31]** hits/min. Real, but small.
- flag - tuned: -0.83 [-2.05, +0.33]. Not distinguishable.
- flag - spec: -1.46 [-2.68, -0.20].
- Fire hits on the masher: 35 at spec, 19 tuned, 32 with the flag on. The flag fights run longer, so the masher stands in its fires
  longer.

**Q3 sweep** (held-out, reader).
- Pitcher drill: 100% at every delay from 6 to 20 with jitter 0 or 3, and 95-97% with jitter 8.
- Vs three Surveyors: 90-98% at every delay.
- The numbers allow a press window of about 22 ticks: 376 ms, or +-188 ms around its centre. An orb at 1.7 px a tick sits inside the parry reach (36 px down to
  the hurt circle at 8) for 16.5 ticks, and the 7-tick window adds to that.
- Reaction delay cannot matter: an orb from 90-130 px flies 50-75 ticks.

**Q4 over time** (dummy, circuit). Below one shell 5%, 60%, 66% and 62% in the 5-second slices; full 18%, then 0%. Against three, 45% of
ticks are full, because fights last about 5 s and start full.

## Every number changed from combat.md

| number | before | after | why |
|---|---|---|---|
| `powder.det.dmgPerStack` | 22 | 20 | Q1 was 3.09x (above 3). Now 2.99x. |
| `fire.playerGrace` | 27 | 45 | Q6: about a fifth of the masher's hits were its own grass fire (35 of 184 on held-out at spec). Paired change -0.62 [-0.99, -0.31] hits/min; fire hits 35 -> 19. It did not move the verdict: **keep or revert is the lead's call**. |

**Added behind flags, off by default** (rule changes, so I did not switch them on; round 2 set `tokenHold` to 40):

`surveyor.tokenHold` (0 = spec). When above 0, the attack token stays taken that many ticks
after a volley, which spaces the volleys out. At 40: masher 8.2 [7.2, 9.2], reader 0.7, circuit 8.0. Paired against tuned it
cannot be told apart (above).

`surveyor.orbs.goldSpeed` (0 = spec, the same speed as the hard orbs). When above 0, gold orbs fly at their own speed. Held-out:
- At 2.6: parry vs three 96-100% (no drop), masher 10.9 [9.7, 12.0], reader 1.7 [1.2, 2.1].
- At 3.2: parry 93-100%, masher 11.5 [10.3, 12.8], reader 2.4 [1.9, 3.0].
- It makes Q6 worse and does not move Q3. The bot presses by distance (the orb ~22 px out), not by time, so orb speed alone cannot
  make the parry harder for it.
- Its gold hits rise: 44 at spec speed, then 86, then 109. Most land while it is mid-swing.
- The press-tolerance line in the proof still uses the hard-orb speed.

## Tried and dropped

- **Parry, for Q3:**
  - `windTicks 0, reachPad 0, halfPad 0` gave 88% in the tune set. Still outside.
  - Adding orb speed 2.4 gave 80% (inside), but masher hits/min rose to 11.3 and circuit to 12.4.
  - Orb speed 3 gave 73-76%, but masher rose to 12.9 and reader to 2.1.
  - Q3 and Q6 pull against each other through orb speed. Left at spec: the lead should decide. See design notes.
- `surveyor.rest` 80, `aim` 45, `plant` 24, orb speed 1.4: none moved the masher's hits/min. Fights last about 5 s, so the masher meets
  only the opening volleys and the cadence numbers never come into play.
- `bram.move.swingMul` 0.5: the masher got worse (13.1). It walks deeper into fights.
- Surveyor hp 90: ranged_only can no longer kill even one (0%). The masher stayed at 9.6 and fights last 7-10 s. Not adopted: no band
  asks for it. It is my main design recommendation (below).

## Design notes (what I would change, after watching the bots)

1. **The Surveyor dies before it teaches.** At 55 hp every style kills one in 2.5-3.5 s, and ranged-only kills a lone one 89% of the
   time with the four starting shells. A parry lesson that fires once or twice teaches nothing. I would try 90-110 hp, or armour that
   only a spark or slug breaks.
2. **The parry is a formality.** It succeeds about 94% of the time whatever the reaction delay. A slow orb crossing a deep arc gives a
   window of ±188 ms. The `jitter` model can drive the rate down, but it is a guess about humans; a playtest decides. If it is meant to be
   learnable rather than automatic, the parry should depend on depth, not timing. Options:
   - a sweet spot: only the outer 8 px of the arc parries;
   - faster gold orbs only. Tried behind `goldSpeed`: no drop for this bot, and more hits. Only a playtest with people can judge it;
   - a gold orb that speeds up as it closes.
3. **Grass fire is a self-harm trap for aggressive play.** One detonation lights a whole patch in about a second. The masher took
   a fifth of its hits (35 of 184) from fire at the spec grace. Fire probably wants a slower spread (spreadMin/Max 4-8) so it reads as a growing
   front, not a flash.
4. **The circuit is starved of shells, not of decisions.** The best loop fires the moment a shell is made: on the dummy it is below one
   shell 62% of the time after the opening. Each shell is worth about 75 damage (35 from pellets plus 40 from the detonation) against
   12 for a swing. The shell economy *is* the DPS knob: `shellThirdsPerHit` moves Q1 more than any damage number.
5. **The token releases on firing, so three Surveyors make a constant stream.** One volley every ~51 ticks is too much for a player who
   commits to melee; hence `tokenHold`.

## Weak spots

- The bots are instruments, not players. The circuit and reader on the dummy are deterministic (DPS intervals of zero width): the dummy
  never threatens, so the bot's RNG never comes into play.
- ranged_only rolls far too much: 941 of its 1025 hits came in roll ticks 12-16. Its hits/min is a bot artefact.
- Hits/min against three is measured over ~5-6 s fights. Long-run rates are not measured until fights last longer.
- The parry result depends on the bot's press rule (press when the orb is ~22 px out, at the middle of the window). With jitter 0 it
  is near perfect by construction. The jitter rows are the honest sensitivity.
- Q1's denominator is melee_only, because ranged_only runs dry (4 DPS over 20 s).
- `facing8` uses `Math.round` (allowed). Bots use float trig: deterministic on one engine, not across engines (tools only).
- The no-per-tick-allocation rule is kept by construction, not by a test. A heap-growth probe would be the next control to add.

## NOT WIRED

- Nothing renders the sim yet: the render agent wires `sim.*` and events.
- `interact` is accepted and ignored.
- The OIL and BLOOM cell states are reserved and never set.
- No pickups, no hub logic beyond the dummy and pitcher.
- `loadout` supports only `hp`.
- `sim.props` has no `prop_hit` for the pitcher; the pitcher has no body.
- Heavy hits (2 pips) exist in content (`bram.hurt.heavy`); nothing deals them yet.
- The last kill freezes 8 ticks, then slow motion of 7 steps in 20 for 30 ticks: implemented, but nothing tests the visual.

## Notes for the lead

- **Film strips:** `<scratch>/sim/strip-reader-3-s500011.png` and `<scratch>/sim/strip-masher-3-s500006.png`.
- **Commands:**
  - `node tools/test-sim.mjs`: 15 groups, 44 controls, 0.4 s.
  - `node tools/proof-combat.mjs --n 200 --seeds held`: about 50 s.
  - `--perf`.
  - `--strip out.png --seed N --bot circuit --foes 3`.
  - `--content file.json`: try overrides.
- **Perf:** 40 fights, each 30 s with three Surveyors that cannot die, fire lit on both patches, circuit bot. The first 5 fights
  warm the JIT and are not timed, so the figures cover 35 x 1800 = 63,000 steps: p50 1.5 µs, p95
  17.8 µs, p99 21.8 µs, max 683 µs. Apple M5 Max, Node 24, load average 25-35 (other agents' browsers running).
- Two lines of `combat.md` disagree (burn spark every 10 or every 20) and should be reconciled.
- `combat.md` would need these edits if the tuned numbers stand: 22 -> 20 per stack; grace 27 -> 45.
- `fire.graceWarn` (9) is new content: the `hurt_grace` lead time, which was a literal in `sim.js`.

# Round 2 (2026-12-06): sweet-spot parry, a longer Surveyor, a slower fire front, the grid contract test, clips from data

## What changed

- **Parry sweet spot** (`player.js` `parryScan`, `scuff`). A gold orb in the arc on a window tick is a **perfect parry** only if its
  centre is in the outer band, distance from the chest in [reach + reachPad - sweet, reach + reachPad]. Everything a parry did before
  happens there. Nearer is a **scuffed block**: the orb ends (`shot_end` reason 5), Bram takes nothing, he gets a 1-tick stop
  (`parry.scuffStop`). There is no slug, no shells, no stun, no world freeze and no shove-cooldown cut. Event `scuff`: x, y = orb,
  dir = swing angle, n = shot serial (the pool slot can be reused in the same step), id = shot index. The shove through a gold orb
  stays a perfect parry. `stats.parries` and `stats.scuffs` count both.
- **Surveyor and slug:** `surveyor.hp` 96, `parry.dmg` 48.
- **Fire:** spread 4-8 ticks. The ignition wheel grew from 8 to 16 slots. At 8, a delay of 8 was silently clamped to 7.
  `makeGrid` now throws if `spreadMax` does not fit the wheel.
- **Grid:** the rect stays as round 1 built it (inclusive, emptied to cw, ch, -1, -1), per the lead's correction. New test group
  `grid contract` imports `src/render/grid.js`. It fails if:
  - a `STATE` value differs;
  - the byte of a really burning cell is not `burnState(ticks left)`, or `burnLeft` does not read it back within the halving;
  - a new grid is not all dirty in both files' terms;
  - `clean()` does not empty the rect the way `renderer.js` does;
  - any cell changed after an emptying lies outside the next rect, or the render file's `markDirty` grows a different rect. Six
    planted faults cover these.
  The render file was re-read at the end of the round (unchanged since 16:54) and agrees.
- **Clips from data, footsteps from data.** The cel tables are gone from content. `bram.clips`, `surveyor.clips` hold `{ loop }` or
  `{ ticks }`. `anim = { clip, cel: 0, t }`. Bram's `step` fires on `bram.run.stepAt` ([1, 13]) of `bram.run.cycle` (24) run ticks,
  feet alternating. While firing Bram keeps `idle` / `run`; `fireAnim` and `blunderbuss.clipTicks` are removed (nothing in the sim
  needed them). A fixed clip's last tick is shown on the tick its state ends (`t` = its length); the loop starts at t 1 on the next tick.
- **Bug fixed:** a dummy spawned with `sim.spawn('dummy', …)` that is not the yard prop crashed on its first hit (`sim.dummy` null).
- **Tools:**
  - `test-sim.mjs` adds the groups `anim`, `grid contract` and `heap`, rewrites `content shape` and `parry`, adds spread checks to
    `fire`, and adds a tokenHold check to `surveyor`: 18 groups, 68 planted faults, all caught.
  - `bots/index.mjs`: a new parry press rule (below), a default jitter of 3, outcomes per orb (perfect, scuff, hit), and the
    diagnostic bot `DIAG.melee_noparry`.
  - `proof-combat.mjs`: Q3 rewritten, plus the `SV` (lone Surveyor) and `FI` (fire front) sections and `--baseline` for pairing
    against a round 1 dump.

### Clips: state -> clip -> what `anim.t` counts

| body | state | clip | `anim.t` |
|---|---|---|---|
| Bram | free, still | `idle` | ticks since the loop began (restarts at 1 on every switch), not wrapped |
| Bram | free, moving (firing included) | `run` | the same; `step` on t mod 24 = 1 and 13 |
| Bram | roll | `roll` | roll tick 1..16 |
| Bram | swing n | `swing1` / `swing2` / `swing3` | swing tick 1..18 / 18 / 26 (restarts at 1 when the string chains) |
| Bram | shove | `shove` | shove tick 1..10 |
| Bram | dead | `die` | ticks since death (art length 44; holds after) |
| Surveyor | move | `walk` / `idle` | ticks since the loop began, restarting on every walk/idle switch and on re-entering move |
| Surveyor | plant, aim, fire, rest, stun | the same name | the state tick: 1..12, 1..39, 1..8, 1..50, 1..60 |
| Surveyor | die | `die` | 1..30 |
| dummy | always | `idle` | ticks since spawn |

The tick a state changes on still shows the old clip at its last tick, because the new state's tick 1 runs next step.
The recoil is `recoilT / recoilN` on the player.

## The parry press (bot), and why jitter 3

The bot plans only once it has noticed the orb (its delay, 12 +- 4). Each tick it takes the orb's distance and closing speed and
estimates two times-to-arrival: tEdge, when the orb crosses reach + pad, and tInner, when it passes reach + pad - sweet. A press at
tick p strikes on swing ticks 3..9, so it is perfect if p falls in [tEdge - 8, tInner - 2). The bot aims at the middle of that span and
adds its timing error: one Gaussian draw per orb, sd `jitter` ticks. It presses only when its hands are free.

It does not know about Bram's 6 px step on active ticks 1-3, or about its own sidestep, which changes the closing speed. That is why it
scuffs 16% even with jitter 0 in a three-Surveyor fight, against 0% in the pitcher drill.

**Default jitter 3 ticks (50 ms).** Lab coincidence-anticipation tasks (press as a moving target arrives) put a person's variable
timing error at roughly 20-50 ms, and a browser game adds frame quantisation and display jitter. I took the untrained end. It was
fixed and written into the bot before the first round 2 Q3 run and was not changed after. This is a model of a human, not a
measurement; a playtest should replace it.

## Verdicts (held-out seeds, base 500000, 200 fights per bot per set; run once after tuning)

Round 1 figures are the committed code re-run on the same seeds (`r1-held.txt`, identical to the round 1 log).

| Q | measure | round 1 | round 2 | band | verdict |
|---|---|---|---|---|---|
| 1 | circuit / melee_only dummy DPS | 2.99 | **2.99** [2.99, 2.99] | 1.6-3 | pass (dmgPerStack left at 20) |
| 2 | melee_only clears three; ranged_only clears 1/2/3 | 100%; 89/0/0% | **100%** [98, 100]; **0/0/0%** | melee viable, ranged not | pass. ranged_only can no longer kill even one (96 hp) |
| 3 | reader **perfect** rate, vs three, delay 12 +- 4, jitter 3 | (94% any parry, no sweet spot) | **75%** [71, 79] (scuffed 19%, hit 5%) | 60-85% | **pass** |
| 3 | perfect rate across jitter 0 / 3 / 6 / 9 | flat | 78 / 75 / 66 / 60%: **18 points** | fall >= 15 | **pass** (only via the sd 9 row; 0 to 6 is 12) |
| 3 | the same rows in the pitcher drill (no fight) | 100% | 100 / 99 / 86 / 73% perfect | | diagnostic |
| 4 | circuit below one shell / full: dummy, vs three | 48% / 5%; 0% / 45% | 48% / 5%; 13% / 19% | rarely 0 > 4 s, rarely 4 | pass: 0 runs over 4 s on the dummy (67 min), 1 vs three (24 min) |
| 5 | chains: deepest, most blasts a tick, dropped | 4, 5, 0 | 4, 4, 0 | no stall | pass. 0 ticks over 64; fire queue cap hit on 12 ticks (carried over) |
| 6 | hits/min vs three, masher | 9.0 [8.0, 10.0] | **9.7** [8.8, 10.7] | 4-8 | **fail** |
| 6 | hits/min vs three, reader | 1.1 [0.7, 1.5] | **1.1** [0.8, 1.5] | < 1.5 | pass (point; the upper end touches 1.5) |
| SV | lone Surveyor fires >= 2 volleys: melee_only / reader | 2% / 4% (55 hp, other seeds) | **24%** [19, 30] / **5%** [2, 8] | >= 90% each | **fail, far off** |
| SV | reader - melee_only, median ticks to kill a lone one (paired) | 195 vs 194 | **-91** [-112, -73] (222 vs 313) | reader faster | **pass** |
| FI | larger patch, first ignition to last cell (50 seeds) | 0.63 s | **1.30 s** (p10 1.22, p90 1.33) | 2.0-4.5 s | **fail** |
| FI | masher fire hits/min, round 2 - round 1, paired, vs three | | **+1.28** [+0.60, +2.01] (pooled 1.00 -> 2.09) | must fall | **fail: it rose** |
| FI | cut-strip and water barriers stop the fire | pass | pass | | pass |
| | unfair, trapped (all fights) | 0, 0 | 0, 0 | 0 | pass |

**What Q3's pass means.** The marks as written are met, but the default rate is not low because of timing error:
- In the drill, at jitter 0 and 3, the bot is 100% / 99% perfect. The perfect span is about sweet / 1.7 + 6 = 14 ticks, against an sd
  of 3.
- In the fight, the 75% comes from the fight itself: Bram's step on active ticks 1-3, the bot's sidestep changing the closing speed,
  and busy hands. At the default, timing costs only 3 points (78 to 75).
- The 15-point fall needs the sd 9 row, which I chose.
- A narrower band (sweet 8) would make timing matter more. I did not tune that way, because 14 already met the marks on tune seeds.
The lead should read this pass as weak.

Why the misses happen, measured:

- **Volleys.** The Surveyor plants only 90-130 px from Bram. A melee bot stands inside 90 px, so it walks away at half Bram's speed and
  never plants again. Hit points cannot fix that: at hp 160 (tune seeds) melee_only reaches 2 volleys in only 30%. With `keepMin 0`
  (it plants at any range; tune seeds) melee_only reaches 63% and reader 40%. The reader's problem is the reverse: a perfect parry on
  volley 1 plus the stun kills the Surveyor before volley 2. The two SV marks pull against each other for the reader. I changed
  nothing here (hp and parry.dmg were the lead's numbers).
- **Fire front.** The front advances on the fastest neighbour, so the effective delay per cell sits near `spreadMin`, not at the mean.
  At 4-8 the patch takes 1.3 s. Diagnostics on tune seeds: 6-12 gives 1.9 s and 8-15 gives 2.5 s (inside the band). Not adopted;
  the brief fixed 4/8.
- **Masher fire hits.** The spread change is not the cause. Held seeds with only `spread 2/4` put back, paired against round 2:
  - fire hits/min: +0.07 [-0.49, +0.40] (4/8 minus 2/4);
  - all hits/min: +0.16 [-0.36, +0.59].
  The rise against round 1 comes with the 96 hp Surveyor. Fights against three last 8.3 s, up from about 5.5 s. The masher sets off
  more of its own powder near grass, and over a longer time.
- **Q6 masher.** tokenHold, tune seeds, paired against 0 on the same seeds (masher vs three):
  - 20: +1.01 [-0.09, +2.30];
  - 40: -0.10 [-1.25, +1.18].
  Neither moves it. At 40 the reader improves, -0.63 [-1.21, -0.08], 1.7 -> 1.1, and the circuit gets worse, +1.15 [+0.21, +2.25].
  I set 40 because the reader's mark needs it and the brief allows that knob. The masher stays out of band. No band was widened and
  no bot was weakened.
- **tokenHold on held seeds** (report only; the choice was made on tune seeds and stands). 40 minus 0, paired, vs three:
  - masher +0.29 [-0.85, +1.30];
  - reader -0.71 [-1.24, -0.23] (1.8 -> 1.1, so at 0 the reader misses its band on held seeds);
  - circuit +1.69 [+0.71, +2.67].
  It costs the circuit about 1.7 hits a minute. The lead can revert it: one number.
- tokenHold counts the volley tick: the token frees on the 40th tick, and the next plant can come 39 world steps after the volley.
  The `surveyor` test pins that.

## Every number changed in round 2

| number | before | after | why |
|---|---|---|---|
| `hedge_cleaver.parry.sweet` | (none) | 14 | the lead's start value. On tune seeds it gave 73-78% perfect at jitter 3, inside 60-85, so I kept it. Not tuned further |
| `hedge_cleaver.parry.scuffStop` | (none) | 1 | "a 1-tick hit-stop at most" |
| `hedge_cleaver.parry.dmg` | 30 | 48 | lead's decision |
| `surveyor.hp` | 55 | 96 | lead's decision |
| `fire.spreadMin` / `spreadMax` | 2 / 4 | 4 / 8 | lead's decision |
| ignition wheel (`grid.js` `W`) | 8 | 16 | at 8 a spread of 8 was clamped to 7 |
| `surveyor.tokenHold` | 0 | 40 | Q6. The masher is unmoved; the reader goes 1.7 -> 1.1 (tune, paired -0.63 [-1.21, -0.08]; held -0.71 [-1.24, -0.23]); the circuit is worse (held +1.69) |
| `bram.run` | (none) | `{ cycle: 24, stepAt: [1, 13] }` | footsteps from data (the art's run is 8 cels over 24 ticks) |
| bot default `jitter` | 0 | 3 | see above. A bot parameter, fixed before measuring |
| `powder.det.dmgPerStack` | 20 | 20 | Q1 stayed at 2.99, inside 1.6-3 |
| removed: `blunderbuss.clipTicks`, `bram.clips.fire`, `bram.clips.hurt`, all `cels` / `phases` tables | | | the glue reads the art's holds |

## combat.md edits these numbers need (the lead owns combat.md)

- Parry: add the sweet band. A gold orb's centre in [reach + 6 - 14, reach + 6] is perfect (everything listed today). Nearer inside
  the arc is a scuffed block: the orb is gone, no damage, a 1-tick stop on Bram, nothing else. A shove still always parries. Slug
  damage 30 -> 48.
- Surveyor: 55 health -> 96. "Only one Surveyor may be in aim at a time": add "and the token stays taken 40 ticks after the volley".
- Floor: "after 2-4 ticks" -> "after 4-8 ticks".
- Carried over from round 1: 22 -> 20 per stack; grace 27 -> 45.
- **Burn spark, reconciled to what the sim does:** a burning cell under an enemy deals 4 damage every 10 ticks and sparks every 20
  ticks (`fire.enemyDmgEvery 10`, `enemySparkEvery 20`). The sparks list already says "once per 20 ticks per enemy". The floor line
  "4 damage every 10 ticks and a spark" should read "4 damage every 10 ticks, and a spark every 20".
- Question 3 in "What the grey-box proof must answer": the rewritten mark, perfect rate 60-85% and a fall of at least 15 points across
  timing error.

## Heap probe

Group `heap` runs in a child `node --expose-gc`. The fight: three Surveyors that cannot die, the pitcher on, both patches burning,
and a scripted Bram who circles, swings, fires, rolls and shoves. Warm-up is 3,000 ticks. Measurement is 10 chunks of 500 ticks:
gc, heap used, step, heap used.

**Finding:** the sim is not allocation-free at the V8 level. It allocates about 2.1 KB a tick and retains none of it. A sampling heap
profile names function sites, not types. The sites are maths functions that return a double (`datan2`, `dsin`, `dcos`, `Math.sqrt`)
and the Surveyor's and Bram's per-tick maths, and none of them creates an object, so I infer the allocations are boxed doubles. That
is an inference, not a measurement.

The bounds:
- retained growth over 5,000 ticks after a full gc <= 150 KB. Clean runs give 14-80 KB; one 4-slot array kept per tick gives about
  480 KB.
- allocation <= 2,600 B a tick (median chunk). Clean runs give 2.1-2.2 KB, sometimes 1.5; a 256-slot array per tick gives about
  3.4 KB.
Both controls were caught 10 of 10 times.

**Limit:** one small garbage object per tick (~32 B) is below this probe's resolution, because the boxed doubles hide it.

## Weak spots

- Q3 rests on a modelled human: the jitter of 3 and the time-to-arrival press rule. The jitter rows are the honest part. Delay does
  not matter (72-76% from delay 6 to 20).
- The SV volley mark is far off, and fixing it needs a rule change: where the Surveyor may plant, or a retreat hop. That is the
  lead's call.
- Q6 masher: three rounds of tuning knobs have not moved it. Most of its hits come while swinging (214 of 270) from hard orbs (154).
  It walks into volleys, which is what a masher does. The band may be wrong for this bot, but I did not change the band.
- Masher fire hits doubled against round 1 because fights got longer. The fire grace (45) has not been revisited.
- The heap probe misses small garbage (see above). The "no per-tick allocation" rule holds for objects, not for boxed doubles.
- Perf (`--perf`, round 1's harness) run back to back with the round 1 tree:
  - round 1: p50 2.1, p95 17.1, p99 23.2 us, max 1.08 ms;
  - round 2: p50 2.1, p95 18.6, p99 23.5 us, max 0.49 ms.
  No real change. Both sit above round 1's logged figures because the machine is loaded.

## NOT WIRED

- `anim.cel` is always 0. `src/shell/registry.js` still calls `frame(clip, a.cel | 0, facing)`, so until the lead's glue reads
  `anim.t` with the art's holds, every body shows its first cel.
- `scuff` has no effect or sound yet; fx and audio read events.
- Everything in round 1's NOT WIRED list still stands.

## Files (scratch: `<scratch>/sim2/`)

- `r1/`: the committed tree (a8e5970) exported, for baselines. `r1-held.txt` / `.json`: round 1 on held seeds.
- `r2-tune*.txt` / `.json`: tune seeds; th20 and th40 are tokenHold.
- `r2-held.txt` / `.json`: the final held run,
  `node tools/proof-combat.mjs --n 200 --seeds held --baseline <scratch>/r1-held.json`.
- `r2-held-spread24.*`: the fire diagnostic.
- `firefront.mjs`, `paired2.mjs`, `q3tune.mjs`, `survtune.mjs`: the scratch measures.

# Round 3 (2026-12-06): the crowded Surveyor fires, a readable fire front, punishment for mashing, and the first minute's sim

## What changed

- **The crowded Surveyor** (`enemies.js`). In `move` it counts `e.crowd`: the move ticks in a row that Bram has been inside `keepMin`. The
  count resets when he steps out, when the Surveyor plants, and on every entry to `move`, so it counts move ticks only (rest and stun do
  not count). At `surveyor.crowd` (45) it plants where it stands, if it has a clear line, is on screen and can take the aim token. It then
  runs the normal plant, aim and fire: the same tell, lock flash and three orbs. `e.crowded` is true for a plant that came from crowding.
  While it waits, it backs away as before.
- **The lens slides back at close range** (`surveyor.lensNear` 24). The orbs start at the lens (8 px along the aim), but never nearer
  than 24 px to Bram's chest. Close in, the spawn point slides back along the aim, behind the body centre if need be. Further out than
  32 px nothing changes. Why, and why 24, is under "The close-range parry" below.
- **The token can outlive the rest.** It is now timed by `e.volT`: ticks since the volley (the volley tick is 1), counted in any state,
  and released at `tokenHold`. Before, the end of `rest` always released it, which capped `tokenHold` at `fireTicks + rest` (58) without
  saying so. Death and stun still release it. A Surveyor that holds a token cannot plant again (`!e.token`).
- **Fire:** spread 4/8 -> 8/15. The wheel (16 slots) holds a delay of up to 15. `grid.maxDelay` (= 15) is the clamp in `schedule`, so a test
  can lower it and plant the silent clamp.
- **Interact** (`sim.js`). `input.interact` is handled before the freeze and slow-motion returns, so a press on a held world is not lost.
  The nearest prop in `room.props` whose centre is within `sim.interactR` (34) px of Bram's feet emits `interact` (id = index into
  `room.props`, k = type, x, y = the prop's centre). If that prop is the pitcher, it switches itself (`sim.pitcher.prop` is its index).
- **Exits.** `sim.canLeave` (true by default). The glue may set it false for a fight room; the sim sets it true on `clear`. When Bram's
  feet are in `room.exits[i]` while `canLeave` is true, `exit` fires once (id = i, k = `to`, x, y = feet), and again only after he
  steps out. `sim.exitIn` holds the latch.
- **The safe room.** `room.safe: true`. A hit on Bram plays out in full (the `player_hurt` event, the flash, the hurt freeze, the
  immunity, trauma, and the stats count the hit), but it never takes his last pip: damage = min(n, hp - 1). At 1 health, `player_hurt`
  carries n = 0. Bram has no hurt knockback in the sim (there was none before), so there is none to play.
- **`powder_clear`** (id, x, y, n = stacks lost) is emitted when a body loses its powder to anything but a detonation:
  - its death (die tick 1; until now the stacks were wiped silently);
  - the room's clear (any live body still powdered, i.e. the dummy).
  Each is preceded by `powder` with n = 0, d = -n. The fx and audio readers already ignore a `powder` event with d <= 0.
- **`sim.alive`** was already a field and matches the definition: live hostile enemies, excluding the dummy and anything in `die`.
  It is now tested.
- **Hash** adds `canLeave`, `exitIn`, the pitcher's `on` and `t`, and each enemy's `crowd` and `volT`.
- **Tools:**
  - `test-sim.mjs` adds three groups: `close parry`, `yard` and `powder clear`.
  - New faults in `surveyor`: crowd 0, crowd 30, lensNear 0, and a token released when the rest ends. New faults in `fire`: the
    silent wheel clamp, a wheel too small (makeGrid refuses), and spread 7-15 / 8-14.
  - `content shape` gains a guard that fire can hurt: grace below the longest burn.
  - `fairness` now burns its cells longer than the grace, so the grace, not a cell's burn length, decides when fire hurts.
  - Totals: 21 groups, 87 planted faults, all caught. The `yard` faults include the exit latch; the `powder clear` faults include a
    silent clear and a detonation that also says powder_clear.
  - `bots/index.mjs` adds `openYard()` and `closeVolley()` (the close-range drill). They are not in `BOTS`, so the seed salts and the
    determinism group are unchanged.
  - `proof-combat.mjs` adds section CP.

## The close-range parry

Bram's chest and hurt centre are both 10 px above his feet, as is the Surveyor's body centre. So feet-to-feet range = centre-to-centre
range, and before this round the gold orb was born at range - 8 from his chest. It moves once in the step it is born in, before Bram's
`parryScan` can first see it (the next step).

- **range <= ~17.7 px:** the gold orb hits him on its birth step; nothing can strike it.
- **range <= ~31.7 px:** when he can first meet it, the orb is already nearer than the band's inner edge (22 px). A perfect parry is
  impossible whatever the timing; only a scuff. At 20 and 30 px, that is the case the brief named.

**What I changed:** the spawn, not the band. With `lensNear` L the orb is born at least L from his chest and is scanned at L - 1.7 at
the earliest. L = 24 is the smallest whole value that puts it inside the band (>= 22) on the first tick a swing can meet it.
Drill (tune seeds, 40 per cell; perfect / scuffed / hit out of 40, the press N ticks after `enemy_lock`):

| lensNear | 20 px: N where perfect | 20 px: N where met | 30 px: N where perfect | 30 px: N where met |
|---|---|---|---|---|
| 0 (old) | none | 10, 14, 16 (all scuffs; 12 and 18 mostly hit) | none | 10-22 (all scuffs) |
| **24 (committed)** | 10, 16 | 10-24 | 10, 16 | 10-24 |
| 26 | 10, 12, 16 | 10-24 | 10, 12, 16 | 10-24 |
| 28 | 10-18 | 10-24 | 10-18 | 10-24 |
| 30 | 10-18 | 10-24 | 10-18 | 10-24 |

Why the perfect window is patchy at 24: Bram's own swing steps 6 px toward the Surveyor on active ticks 1-3, and that pushes a newborn
orb back inside the band's inner edge. A perfect needs the orb's first scan before the step (a press 16 ticks after the lock catches it in
late wind), or the step done before the orb is born (10). **L = 28 makes N 10-18 perfect at 20 and 30 px** (a 9-tick window, like the
ranged parry). If the lead wants a perfect parry at point blank that a person can actually aim for, this is the number to change. I kept
the smallest value, as the brief asked.

**Walls.** A crowded Surveyor backs into hedges, and the slid-back spawn can sit behind its centre. I checked whether walls eat volleys
on their birth tick: tune seeds, masher vs three, melee_only vs one and three, circuit vs three, 200 fights each. That is 8205 hostile
shots, and 0 ended on a wall on the tick they were born.

**Hard orbs at close range.** Both hard orbs strike a Bram who stands still at 20 or 30 px (100% of volleys). At 45 px they miss
(0%). With a 24 px start, their side spread passes 24 x sin 18 deg = 7.4 px from his line, inside the 8 px contact distance. A melee
player who stands in the Surveyor's face and swings on the lock flash meets the gold orb but takes a pip from the hard ones. Rolling
through is the out. I did not measure whether stepping back after the lock is enough. This is where the masher's hits come from (below).

## Verdicts (held-out seeds, base 500000, 200 fights per bot per set; one run after tuning)

Command: `node tools/proof-combat.mjs --n 200 --seeds held --json r3-held.json`. The round 2 tree (f9c36eb) was re-run on the same seeds
for pairing (`r2-held.*`). Paired differences are bootstrapped over seeds (4000 resamples).

| Q | measure | round 2 (same seeds) | round 3 | band | verdict |
|---|---|---|---|---|---|
| 1 | circuit / melee_only dummy DPS | 2.99 | **2.99** [2.99, 2.99] | 1.6-3 | pass |
| 2 | melee_only clears three; ranged_only clears 1 / 2 / 3 | 100%; 0/0/0 | **100%** [97, 100]; **0 / 0 / 0%** [0, 2] | melee viable, ranged not | pass |
| 3 | reader perfect, vs three, jitter 3 | 75% [71, 79] | **80%** [76, 84] (scuffed 14%, hit 6%) | 60-85% | pass |
| 3 | perfect across jitter 0 / 3 / 6 / 9 | 78 / 75 / 66 / 60 | 82 / 80 / 71 / 64: **18 points** | fall >= 15 | pass |
| 4 | circuit runs below one shell over 4 s: dummy; vs three | 0; 1 | **0** in 67 min; **2** in 25 min (below one 15%, full 18% vs three) | rarely | pass |
| 5 | chains: deepest, most blasts a tick, dropped | 4, 4, 0 | **4, 4, 0**; fire queue cap hit on 12 ticks | no stall | pass |
| 6 | hits/min vs three, masher | 9.7 [8.8, 10.7] | **9.6** [8.7, 10.4]; paired -0.55 [-1.50, +0.39] | 4-8 | **fail** |
| 6 | hits/min vs three, reader | 1.1 [0.8, 1.5] | **1.0** [0.7, 1.3]; paired -0.13 [-0.53, +0.28] | < 1.5 | pass |
| SV | a lone Surveyor fires >= 2 volleys: melee_only | 24% [19, 30] | **50%** [43, 57] | >= 90% | **fail** |
| SV | the same, reader | 5% [2, 8] | **12%** [8, 17] | >= 90% | **fail** |
| SV | reader - melee_only, median ticks to kill a lone one | -91 [-112, -73] | **-53** [-66, -42] (214 vs 267) | reader faster | pass |
| CP | gold orb met (perfect or scuffed, not hit) at 20 / 30 / 45 px, swing N after the lock | (perfect impossible at 20, 30) | best **N 16**: **100%** [98, 100] at each range, all perfect; with jitter 3: 100 / 100 / 100% [98, 100]. N 10-24 all meet 90% | >= 90% each | pass |
| FI | larger patch, first ignition to last cell (50 seeds) | 1.30 s | **2.50 s** (p10 2.45, p90 2.62) | 2.0-4.5 s | pass |
| | unfair, trapped (all fights) | 0, 0 | **0, 0** | 0 | pass |

Other figures, paired against round 2 (held, hits/min):
- **masher vs three:** fire -1.76 [-2.35, -1.21], hard orbs +1.53 [+0.69, +2.33]. The hard orbs are 190 of its 251 hits.
- **melee_only:** +2.34 [+1.42, +3.24] vs three, +3.51 [+2.76, +4.29] vs one (10.8 a minute against a lone Surveyor).
- **circuit vs three:** +1.29 [+0.26, +2.30].

The crowded volley is the cause: standing in melee range now costs a pip per volley.

## Ruling 3: the levers, in order (tune seeds, three Surveyors; masher / reader hits per minute)

The lever order and the result: **rest** made it worse, and it breaks the art contract. **tokenHold** helps but moves Q3 out of band
past about 60. **playerGrace** helps until fire no longer hurts at all. No setting inside the allowed levers gets the masher under 8
without breaking Q3 or making fire harmless. On held seeds it landed at 9.6. **I could not meet this mark.** The crowded volley (ruling 1)
is why: hard orbs at point blank. I did not trade ruling 1 away.

- rest x tokenHold, grace 45, 100 fights (crowd 45). Any rest above 50 also breaks the art's rest clip (50 ticks): `smoke-play` and
  `content shape` would fail. So it was a probe only, with `clips.rest.ticks` set to match.

  | rest \ tokenHold | 40 | 60 | 75 | 90 |
  |---|---|---|---|---|
  | 50 | 11.00 / 1.15 | 9.76 / 1.05 | 9.10 / 0.52 | 9.34 / 0.64 |
  | 65 | 11.39 / 1.01 | 10.30 / 0.73 | 9.91 / 0.78 | 9.77 / 0.51 |
  | 80 | 10.49 / 1.01 | 9.60 / 0.47 | 9.57 / 0.66 | 9.68 / 0.66 |

  rest 65 and 80 also drop the SV volley mark to 21-24% (melee_only) and 1-2% (reader).
- tokenHold x playerGrace, rest 50, 200 fights:

  | tokenHold \ grace | 45 | 60 | 90 | 120 |
  |---|---|---|---|---|
  | 40 | 10.90 / 1.35 | | | |
  | 60 | 9.80 / 1.09 | 9.21 / 1.09 | **8.61 / 1.09** (committed) | 8.41 / 1.09 |
  | 75 | 9.60 / 0.61 | 9.18 / 0.61 | 8.37 / 0.61 | 8.30 / 0.61 |
  | 90 | 9.21 / 0.62 | 8.72 / 0.62 | 8.02 / 0.59 | 7.83 / 0.59 |

- Q3 (reader perfect, jitter 3, tune) by tokenHold at grace 90: 40 -> 79.1%, 60 -> 83.3%, 70 -> 85.4%, 80 -> 85.2%, 90 -> 86.6%. Spaced
  volleys make the parry easier. With the crowding off (crowd 0, tokenHold 90): 83.6%.
- **Grace above 90 is a trap.** Cells burn 90-150 ticks. With a grace of 120, a single burning cell under a still Bram usually burns out
  before he is hurt, and fire stops being a hazard (the masher's fire hits go to 0). I kept grace <= burnMin, and `content shape` now
  fails if the grace reaches the longest burn.
- These Q3 rows (about 320-430 attempts each) are within about +-4 points of the 85 edge, and the masher's 8.6 vs 8.0 is inside its
  interval too. Tune data does not cleanly separate tokenHold 60 from 90 on either measure; what it shows is a drift, Q3 up and masher
  down as the hold grows. Held-out Q3 at 60 came in at 80%.
- What I committed: tokenHold 60 (the largest whose tune Q3 point stays <= 85%) and grace 90. Tune: masher 8.6 [7.7, 9.5], reader 1.1,
  Q3 83%. Held: masher 9.6.
- If the lead prefers Q6's point estimate to Q3: tokenHold 90 gives masher 8.02 on tune (still just over 8), but Q3 86.6%, outside
  60-85 at the point.

`crowd` (the SV marks against the masher, tune seeds):
- tokenHold 40, grace 45, 100 fights. melee_only / reader >= 2 volleys, then masher:
  - crowd 45: 51 / 15%, 11.00;
  - crowd 30: 58 / 33%, 11.13;
  - crowd 15: 74 / 49%, 11.37;
  - crowd 1: 76 / 50%, 11.75.
- tokenHold 90, grace 120, 200 fights: crowd 45: 51 / 16%, 7.83; crowd 30, 20 and 10: 55 / 24%, then 8.42 / 8.70 / 9.02. A long token hold
  caps the second volley.

- **At the committed settings** (tokenHold 60, grace 90), 200 fights, tune seeds. melee_only / reader >= 2 volleys, masher, reader:
  - crowd 45: 51 / 16%, 8.61, 1.09;
  - crowd 30: 55 / 28%, 9.06, 1.24;
  - crowd 15: 73 / 49%, 9.36, 1.14;
  - crowd 1: 73 / 49%, 9.61, 0.73.
  melee_only's hits a minute against a lone Surveyor go 11.5 -> 15.9 as crowd falls.

Even crowd 1 cannot reach 90%: the Surveyor dies first.
- melee_only kills a lone one in a median 267 ticks.
- A second volley needs about plant + aim + fire + rest + crowd = 109 + crowd ticks after the first.
- The reader's perfect parry plus the 60-tick stun ends the fight before a second cycle.

Surveyor hp, stun and slug damage are the lead's numbers, and the bots are off limits. So I kept the lead's crowd 45, and the SV marks fail.

## Every number changed in round 3

| number | before | after | why |
|---|---|---|---|
| `surveyor.crowd` | (none) | 45 | ruling 1 (the lead's start value). Lower raises SV a little (above) and costs the masher |
| `surveyor.lensNear` | (none) | 24 | the smallest start distance that lets the close gold orb meet the band (above) |
| `surveyor.tokenHold` | 40 | 60 | Q6. Now able to outlive the rest |
| `fire.spreadMin` / `spreadMax` | 4 / 8 | 8 / 15 | ruling 2. Tune 2.50 s, held 2.50 s |
| `fire.playerGrace` | 45 | 90 | Q6, the last lever. Kept <= burnMin |
| `sim.interactR` | (none) | 34 | ruling 5 |
| `grid.maxDelay` | (literal W - 1) | 15 on the grid | the wheel clamp as data, for the planted fault |

Unchanged: `surveyor.rest` 50 (the art contract), orb speed, the bots, Bram's health, the sweet band.

## combat.md edits these numbers need (the lead owns combat.md)

- **Surveyor:** "It keeps 90-130 px from Bram with a clear line, then:" add: "If Bram has stayed inside 90 px for 45 of its move ticks in
  a row, it plants where it stands (it still needs the line and the token). Until then it backs away." Add: "A volley never starts nearer
  than 24 px to Bram's chest: close in, the lens slides back along the aim."
- **Tokens:** "the token stays taken 40 ticks after the volley" -> "60 ticks after the volley (it can outlive the rest)".
- **Floor:** "after 4-8 ticks" -> "after 8-15 ticks".
- **Bram in fire:** "nothing for his first 45 ticks in fire" -> "90 ticks". Also note that the grace must stay under a cell's burn time.
- **Practice yard:** "E within 34 px of a prop's centre interacts with the nearest; the pitcher switches on and off on E." Add: "The yard is a
  safe room: a hit plays out but never takes the last pip."
- **Rooms:** exits fire when Bram's feet enter while the room lets him leave. A fight room opens on clear.
- **Question 6:** the masher's band (4-8) is not met with the crowded volley in play (9.6 held). The lead must decide whether the
  band, the crowded rule or the hard orbs' spread at close range gives.
- Carried over from round 2: the sweet band, Surveyor 96 hp, slug 48, the burn-spark reconciliation, 22 -> 20 per stack.

## Weak spots

- The close-range drill is one bot standing still. It does not dodge after the lock, so its hard-orb figures are a worst case. They are
  also the masher's reality.
- CP at the best N is 100% by construction: a fixed press against a fixed geometry. The jitter-3 column is the honest one (N 14-20 keep
  >= 93%).
- The SV mark is measured with bots that rush; a person who waits at range would see more volleys.
- Q6 tune (8.6) and held (9.6) differ by a whole hit a minute: the masher figure is noisy at 200 fights. Round 2's held masher was 9.7.
  The paired change (-0.55 [-1.50, +0.39]) cannot be told from zero.
- The heap group failed once before any change, at 2618 B/tick against its 2600 bound. The load average was 120; the clean child gives
  2030-2300 on that tree.
  - After this round it reads 1250-1290 B/tick. Ignitions are equal (1168) and volleys nearly so (118 vs 123).
  - The drop is the crowding rule: the same probe with crowd 0 and lensNear 0 reads 2417, and the spread or grace put back moves it
    little. The probe's Bram stays close, so its Surveyors plant and stand rather than walk, and walking is where the boxed doubles were.
  - The garbage control still reads 3356 against the 2600 bound (3 runs), so its margin holds. I did not change the bound.
- Perf, back to back with the round 2 tree (load average 57): p50 2.2 / 2.2 us, p95 24.5 / 24.6, p99 69 / 77 and 61 / 57, max 7-11 ms on
  both. No change I can see; the max is the machine.

## NOT WIRED / notes for the lead

- **`src/play/lesson.js:37` still switches the pitcher on E.** The sim now does it too, so in the live game E is a no-op (two switches)
  until that line goes. The `yard` group plants exactly this fault and catches it.
- `exit` is emitted; nothing in the glue changes rooms on it yet. A fight room must set `sim.canLeave = false` at its start. The sim
  opens it on clear.
- `room.safe` must be set on the Hollow (`src/world/rooms/hollow.js`); it is not mine.
- Audio reads `sim.alive`; it already had the right meaning.
- `interact` answers for every prop type (barrel, crate, oak...). Only the pitcher does anything with it in the sim.
- `smoke-play` passes: 4 hits taken, hp 2 at the end. The round 2 tree on the same script took 6 hits and ended at hp 0.

## Files (scratch: `<scratch>/`)

- `r2/`: the round 2 tree (f9c36eb) exported. `r2-tune.*` and `r2-held.*`: that tree on tune and held seeds.
- `r3-tune.txt` (tokenHold 90, grace 90, first CP) and `r3-tune2.*` (as committed): tune runs. `r3-held.*`: the held run above.
- `marks.mjs` (SV and Q6 on a seed set with an override), `q3.mjs` (Q3 at jitter 3), `pair.mjs` (paired by seed against round 2).

# Round 4 (2026-12-06): the Authority's animal ranks in the sim (Bulwark, Intern, Bailiff)

Spec: `docs/design/combat.md` "The Authority's ranks". Sim rules only, no art. `sim.spawn('bulwark' | 'intern' | 'bailiff', x, y)`
works, and each enemy has `anim {clip, t}` like the Surveyor. The clip tables are frozen. Every state that shows a fixed clip lasts
exactly the sum of its holds, and the `roster lengths` group watches each state run and checks this. Each
`src/content/enemies/<kind>.js` exports `CLIPS` (clip name -> holds) as the painters' contract, and `roster shape` checks it against
the tables in combat.md. The decisions where the spec was silent are written in combat.md under each enemy, so they are not repeated here.

## What changed outside the three new kinds

- **The shove's wall bonus works now (a pre-existing bug).** `stepShove` set `e.shoveWall` and the enemy step cleared it on the same
  tick, so "driven into a wall" never fired. It is now 2 (set), then 1 (read by the enemy step), then 0. **This changes Surveyor
  fights too**: a shove into a wall now does its bonus damage, and a Bulwark shoved into a wall is stunned.
- **Oil** is grid state OIL (4), already in the renderer's contract, so the cell has no new state byte. The grid gains `hot` (Uint8Array, 1
  while an oiled cell burns) and `oiled` (count). `rules/fire.js` gains `oil: { burnMin 100, burnMax 140, spreadMin 2, spreadMax 4,
  dmgMul 2 }`. `ignite` still draws the rng once per neighbour, so the fire stream of a fight without oil is unchanged.
- **The tank blast and the powder blast share `splash`** in combat.js, in the same order as before.
- `stun()` is generic: any kind with `stun` in content and a `stun` clip. A whistling Intern or a vaulting Bailiff is not stunned.
- Shots and swings that meet the Bulwark's front end in `shieldBlocks` (enemies.js). Shots end with reason 6.
- **The attack token comes back** when a Bailiff dies mid-fire or is stunned mid-rest, and a Surveyor then aims. This is tested in the
  `bailiff` group, with a leaked-token control.
- The new kinds leave the pool one tick after their die clip ends, so its last cel shows for its full hold. The Surveyor still
  leaves at `dieTicks` and shows 29 of its 30 die ticks. That is pre-existing and I left it.
- **Heap probe**: it now measures the object heap (heap used minus V8's code and trusted spaces). The new `heap roster` group fights a
  Bulwark, a Bailiff and a Surveyor, with an Intern respawned whenever none is alive. On `heapUsed` its retained figure crept with run
  length: 223 KB after 5,000 ticks, 395 KB after 20,000, 450 KB after 40,000. Over a further 20,000 ticks the old space shrank by 14 KB
  while code + trusted grew by 41 KB, so the growth is JIT code for each fresh Intern, not sim objects. On the object heap: clean
  1.9 KB/tick, retained about -15 KB. The leak control retains 430 KB and the garbage control allocates 3.5 KB/tick, so both still
  trip. The bounds (2,600 B/tick, 150 KB) are unchanged.

## Bots (`node tools/bots/roster.mjs --n 40 --seed 7000`; grey-box yard, Bram 6 pips, 90 s limit)

`careful` reads tells and rolls through blows. `masher` swings and fires on cooldown and walks in. The mixed fight is a Bulwark, 2
Interns and a Bailiff.

| fight | bot | clear | ttk s (range) | hits / fight | hits / min | hurt by | Bailiff third shots: fired / struck / scuffed / hit |
|---|---|---|---|---|---|---|---|
| bulwark | careful | 40/40 | 4.4 (3.3-10.5) | 0.35 | 4.1 | slam | |
| bulwark | masher | 40/40 | 5.5 (3.0-9.2) | 1.13 | 10.9 | slam | |
| intern | careful | 40/40 | 4.6 (3.3-6.2) | 0.15 | 1.7 | blast | |
| intern | masher | 40/40 | 2.6 (1.7-4.7) | 0.50 | 9.2 | blast | |
| bailiff | careful | 40/40 | 3.2 (1.4-5.0) | 0.15 | 2.3 | hard shot | 43 / 7 / 7 / 0 |
| bailiff | masher | 40/40 | 3.8 (1.7-6.1) | 1.45 | 19.6 | hard shot | 44 / 22 / 13 / 0 |
| mixed | careful | 40/40 | 9.3 (5.3-12.4) | 0.82 | 4.9 | slam .38, blast .28, hard .15, gold .03 | 59 / 21 / 7 / 1 |
| mixed | masher | 40/40 | 6.9 (4.0-10.8) | 2.45 | 19.5 | hard .97, slam .75, blast .60, fire .07, gold .05 | 70 / 34 / 23 / 2 |

In every run: unfair hits 0, trapped 0, peak hostile shots ≤ 6 (cap 150), no shot created off screen, none dropped by the cap.

## Findings (what I would change; clip holds and state lengths are frozen, so those are reported, not changed)

Levers below are measured with `rosterFight` on seeds 7000..7039 (a different set from the table's: the mixed baseline there reads
careful 10.1 s / 1.02 hits, masher 6.4 s / 2.33, so expect about ±0.2 hits a fight between seed sets).

- **Spec deviation: the Bailiff does not vault hedges in Hollow.** The spec says he vaults "hedges and low fences". The sim vaults
  `SOLID.LOW`, and Hollow's hedges are WALL, so there he vaults only the fire pit, stump, barrel and log. I want one of these: hedges
  marked LOW (they would then stop bodies but not shots, which changes cover), or a vault over WALL runs at most 1 tile thick. That is
  a world/ruling call, so I left it.
- **Every fight is winnable. Alone, each animal is won with little threat by a careful player** (0.10 to 0.35 hits a fight). The
  mixed fight has real threat: the masher takes 2.3 to 2.5 hits in about 6.5 s (about 19.5 a minute), careful 0.8 to 1.0.
- **Bulwark**: health is a weak lever. With hp 140 / 240 / 300, careful kills him in 4.3 / 5.4 / 6.0 s and takes 0.35 / 0.40 / 0.42
  hits; the masher takes 5.3 / 6.8 / 7.6 s and 1.15 / 1.27 / 1.38 hits. A shorter rest (12, 12) makes him *easier* for careful (0.03
  hits), so the 40-tick rest is not what makes him soft, and I do not recommend changing it. **I would set hp 240** so that he lasts
  past two openings (+1.1 s, more time under his slam). I left the spec's 140.
- **Bailiff**: the cheapest threat lever is **his band, 90-120 -> 110-140**: careful goes from 0.10 to 0.47 hits a fight, the masher
  from 1.57 to 1.77, with 0 unfair. I left it at the spec's numbers. Shot speed 2.6 adds little (0.17). A longer stun (48, holds 16,
  16, 16) does not add threat: it only shortens the masher's fight (3.8 -> 3.4 s). It is a reward for striking the ball back, which
  feels thin at 16 ticks from 90 px. I would use 48 if the parry should pay, but the clip is frozen, so that is reported only.
- **Intern**: little threat alone (careful 0.15). whistleRange 30 changes nothing, and blast r 56 gives 0.23. He is meant as a mob
  unit, and in the mixed fight he causes about a third of the careful bot's hits. I would leave him.
- **Surveyor die**: shows 29 of its 30 ticks (pre-existing; `dieTicks` 30 against `e.t >= dieTicks`). I would make it `e.t >
  dieTicks`, as the new kinds do. I left it so as not to move Surveyor replays in this change.
- **Surveyor fights are otherwise unchanged.** Three Surveyors for 3,000 ticks on 6 seeds, in the grey-box and in Hollow, with and
  without shoves, give event streams identical to HEAD~1 (sha1 compared). Only a shove into a wall changes, because of the fix above.
- **Heap bound**: unchanged at 2,600 B/tick, but on the object heap three Surveyors read 1.5 KB/tick, so the bound now sits about 70%
  over that probe, not 20%. The roster probe reads 1.9 KB. The garbage control (3.5 KB) still trips both, so I kept one bound for both.

## Weak spots (what I would not trust yet)

- The bots are scripted, not players. `careful` rolls far more than it parries. The Bailiff's gold shot is
  measured mostly by the masher's accidents.
- Vaulting is tested on grey-box fences. It has not been tested in Hollow's real layout (its LOW props are the fire pit, stump,
  barrel and log; its hedges are WALL, so he does not vault them).
- The oil fire's 2-cell jump is tuned to a 6 px drip on a 4 px grid. If either changes, the trail can break into pieces.
- I tested the slam against a standing or rolling Bram, not against a Bram shoved into the arc by something else.
- The shoveWall fix changes old fights. Old seeds' hashes are not part of any test, but any saved replay that used a wall shove will play differently.

## Wiring list (for render, fx, audio; nothing in those folders was touched)

- **Kinds**: `bulwark`, `intern`, `bailiff` (`sim.enemies[i].kind`).
- **Clip and tick**: `e.anim.clip` (a name from that kind's `CLIPS`) and `e.anim.t` (ticks into the clip, 1-based; a fixed clip's
  last tick shows t = its length). `idle`, `walk` (`run` for the Intern) loop. Painters read holds from `CLIPS` in
  `src/content/enemies/<kind>.js`.
- **States** (`enemy_state` k): bulwark `move|plant|slam|rest|hurt|stun|die`; intern `move|whistle|hurt|stun|die`; bailiff
  `move|vault|whistle|fire|rest|hurt|stun|die`.
- **Enemy fields**: `e.face` (radians; the Bulwark's shield heading, the way the others look), `e.facing` (8-way), `e.oil` (px since the
  last drip), `e.vx0, e.vy0, e.vx1, e.vy1` (the Bailiff's vault take-off and landing feet; during `vault`, `e.anim.t` gives the arc),
  `e.vaultCd`, `e.stunT`.
- **Grid**: state OIL (4) cells; `grid.hot[i]` = 1 while an oiled cell burns (brighter or longer flame); `grid.oiled` = cells in OIL.
- **Events**: `enemy_warn` (a tell starts: k = plant|whistle, d = the tick the blow lands), `slam`, `shield`, `oil`, `tank_blast`
  (`enemy_die` follows), `vault`, `enemy_fire` (Bailiff: one per shot, d = 1..3, k = muzzleL|muzzleR|both), `shot` (k = gold on the
  third), `shot_end` n = 6 (met the shield), `player_hurt` k = slam|blast.
- **Sockets the sim assumes**: Bulwark `rim` (the slam's x,y is the rim on the ground), Intern `valve` / `drip`, Bailiff `muzzleL` /
  `muzzleR` (the shot's start x,y is `lens` px along the aim from his chest, not the socket; draw the flash at the socket).
- **Stats** (`sim.stats`): `shieldBlocks, pistolShots, slams, slamHits, tankBlasts, oilDrips, vaults, hostilePeak`.

# P3 (2026-12-07): the duel pass, the frame contracts wired

Spec: `docs/design/combat.md` "Frame contracts"; what changed and the numbers: combat.md "The duel pass: what changed and the numbers".
Each contract is a commit with its own test group and planted faults.

- **The roll's tail** (`bram.roll.again`, 12). `endRoll` (a roll run out, or cut into a swing or a shot) sets `p.rollCd = again + 1`;
  it counts down on Bram's own ticks with `fireCd` and `shoveCd` (not while his hit-stop holds him), and a roll begins only at 0. A
  roll pressed in the tail stays in the buffer for the buffer's usual 7 ticks: pressed in the last 7 ticks of the tail it begins on
  the first free tick, pressed earlier it expires. Mashed, rolls start 28 ticks apart: immune 11 in 28 (39.3%). Group `roll tail`.
  `roll mash` now measures over 3600 ticks, not 600: at the contract the 600-tick window ends right after an immune burst and reads
  40.3% (242 of 600), which is the window's edge, not the rule.
- **A roll cuts swing recovery** (`hedge_cleaver.swings[i].rollFrom`: 2, 2, 4). In `stepSwing`, after the chain check: from recover
  tick `rollFrom`, a buffered roll with `rollCd` 0 ends the swing (the string's lapse starts as if it had run out) and runs its first
  roll tick in the same step. Pressed earlier in the recovery it waits in the buffer; the tail still holds it. A shot, a shove or a
  swing pressed in recovery waits for the swing to end (a chained swing still begins from `nextFrom`). Group `roll cut`. A bot that
  rolls, cuts the roll into a swing on tick 12 and the swing into a roll as soon as it may is immune 44.6% of the time (the tail is
  what holds it there; the mash alone is 39.4%).
- **A blocked swing stops** (`feel.block`: stop 3, push 3 over 3). `swingHits` marks the Bulwark (`e.blockPend`) and Bram
  (`p.blockE`) when `shieldBlocks` turns the blade; `resolve` then holds both for `block.stop` (so both are held on the same next three
  steps; the player steps before the enemies, so a stop set inside `swingHits` would have held the boar one tick early) and knocks Bram
  `block.push` px along the line from the boar to him, which runs after his stop. `hitBy` already kept the rest of that swing off the
  boar, and `shield` fires once. **`applyStop(sim, o, s, force)`**: a forced stop is never swallowed by the 4-tick gap (still the
  longest wins, never adds). Which stops are forced is data, `feel.always` (`['block']` here). Group `block`.
- **The boar's feet hold** (`bulwark.feet`: `plant`, `slam`, `rest`). `separate()` treats a body as anchored when it is `fixed` (the
  dummy) or its kind's `feet` lists its state: the other body (Bram, walking or rolling, or another enemy) takes the whole overlap.
  Only separation reads it; `e.fixed` is not set, so a shove's and a blast's knockback move him as before. Group `feet`.
- **The hound's lock** (`bailiff.lock`, 6). Whistle and fire run on one aim clock (`c` = whistle tick, or whistle length + fire tick).
  Shot j leaves on `c = W + shots.at[j]`; from `c = W + at[j] - lock` to the shot the aim holds (`aimA`, `aimX/aimY`, `face`), and
  the first held tick emits `enemy_lock` and sets `locked`, `lockTick`. So he aims where Bram was on whistle tick 12 and fire ticks 8
  and 22. `aimA` and `locked` are now hashed (they carry across ticks). `lock: 0` tracks to the shot, as before. Group `lock`; the
  `bailiff` group's aim check now reads Bram's position on the last tick before each lock. The `roster determinism` control that
  turned a Bulwark 1 degree at tick 300 now does it in his first plant, slam or rest after tick 200: under P3's fight flow he is
  walking at tick 300 in all three seeds, and in his walk he turns 3 degrees a tick and closes the nudge on the next tick.
- **Stops** (`feel.always`: `block`, `kill`, `parry`). A killing blow by Bram's hand forces its stop on the dying body and on Bram
  (`resolve` passes `force` for the kill's own stop and for Bram's hand stop when a kill came from it); a parry forces its stop on
  Bram and on the struck shot. Any other stop inside the 4-tick gap is still swallowed. The shot's stop reads one less than Bram's at
  the end of the parry's step, because shots step after Bram (pre-existing, unchanged). Group `stops`.
- **The rush loses** (`bram.hurt.immune` 60 -> 12). The cause, the ablations and the bar table are in combat.md "The duel pass".
  New groups: `careful` (the careful bot clears the mixed fight and each single fight at least 9 in 10 on seeds 1-200, median hits in
  the mixed fight at most 1) and `masher` (not both faster and safe, and dead in at least 1 run in 4; marked expected-fail until P6:
  it dies in 36 of 200). `rush` lost its mark; it now also fails if the rush runs out of time instead of dying, and a third control
  puts the immunity back at 60.
