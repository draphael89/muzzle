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
  - State: `state` (`free` | `roll` | `swing` | `shove` | `dead`), `t` (1-based tick in the state), `anim: { clip, cel, t }`.
  - Swing: `swing` is `null` or `{ n, phase: 'wind'|'active'|'recover', t, angle, reach, half }`. One preallocated object; `half` is
    in radians.
  - Roll: `roll` is the roll tick, 0 when not rolling.
  - Immunity: `immune` is ticks of hurt immunity left. `shotImmune` is true when any immunity applies this tick.
  - Feel: `flash`, `stop`.
  - Fire: `fireT` counts ticks in fire. A `hurt_grace` event fires `fire.graceWarn` (9) ticks before the grace runs out.
  - Timers: `fireCd`, `shoveCd`.
- **`sim.enemies`** (pool of 16):
  - Identity and body: `alive, kind` (`surveyor` | `dummy`), `x, y, lift, r, hp, maxHp, powder`.
  - State: `state` (`move | plant | aim | fire | rest | stun | die`, or `idle` for the dummy), `t`, `facing`, `anim`.
  - Feel: `flash, stop`.
  - Telegraph: `aimX, aimY` (the telegraph's far end, Bram's hurt centre, frozen at the lock), `aimA`, `locked`, `lockTick`.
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
- **`sim.stats`**: counters the tools read.

### Event table

Every event has the shape `{ tick, type, x, y, dir, n, d, r, id, k }`. The objects are pooled and reused: copy what you keep.
`emit` throws on an unknown type. The test group `events` fails if this table and `events.js` disagree, or if a listed type is never
emitted.

<!-- events -->
| type | fields |
|---|---|
| `step` | a footfall while running. x,y feet, n = foot 0/1, k = floor material name |
| `roll` | a roll starts. dir = roll direction |
| `swing` | a swing starts its wind. n = hit 1..3, dir = arc centre (fixed for the swing), r = reach, d = half angle (radians), k = clip |
| `swing_active` | first active tick of a swing (the whoosh). n = hit, dir, r = reach |
| `swing_hit` | a swing struck an enemy. id, n = damage, dir = arc centre, k = feel (light/third) |
| `mow` | a swing cut tall grass. x,y = chest, dir, n = cells cut |
| `fire` | the blunderbuss fired. x,y = muzzle, dir, n = shells left (whole), d = pellets |
| `dry` | fire pressed with no shell. x,y |
| `shell` | shells gained. n = thirds of a shell now, d = thirds gained, k = hit/parry |
| `pellet_hit` | a pellet struck an enemy. id, n = damage, d = powder stacks now |
| `powder` | powder stacks changed on a body. id, n = stacks now, d = stacks added |
| `shove` | the shove starts. dir |
| `shove_hit` | the shove struck an enemy. id, n = damage, d = 1 if it was driven into a wall |
| `roll_end` | a roll ended or was cancelled into a move. n = tick it ended on |
| `hurt_grace` | Bram is standing in fire and the grace is running out. n = ticks in fire, d = grace |
| `player_hurt` | Bram lost health. x,y, dir = from, n = pips lost, d = health left, k = shot/fire, r = warning ticks (fairness) |
| `player_die` | Bram reached 0 health. x,y |
| `cloud` | a smoke cloud appeared. id = zone index, x,y, r = radius now, n = life, k = blunderbuss/surveyor |
| `cloud_end` | a smoke cloud faded without being blasted. id = zone index, x,y |
| `spark` | a spark. x,y, id = body it sits on or -1, k = swing/mote/slug/shove/burn/chain, d = depth |
| `detonate` | powder on a body went off. id, x,y, n = stacks, r = blast radius, d = depth |
| `cloud_blast` | a smoke cloud went off. id = zone index, x,y, r = blast radius, d = depth |
| `blast_drop` | a blast was dropped by the per-tick cap. x,y, d = depth |
| `ignite` | cells caught fire this tick. n = count, x,y = first cell centre |
| `burnout` | cells burnt out to ash this tick. n = count, x,y = first cell centre |
| `shot` | a hostile shot was created. id = shot index, k = hard/gold, x,y, dir, r = radius |
| `shot_end` | a shot ended. id = shot index, k = kind, x,y, n = reason (0 spent, 1 wall, 2 struck a body, 3 left the room, 4 parried) |
| `parry` | a gold shot was struck back. id = shot index (now a slug), x,y, dir = new heading, d = target enemy or -1, k = swing/shove |
| `slug_hit` | a reflected slug struck an enemy. id, n = damage |
| `mote` | a spark mote was thrown. x,y, dir |
| `enemy_state` | an enemy changed state. id, k = new state, x,y |
| `enemy_tell` | an aim telegraph starts. id, x,y = lens, dir, n = aim ticks, d = absolute tick the aim locks |
| `enemy_lock` | the aim locked (the line flashes pale). id, x,y = locked point, dir |
| `enemy_fire` | an enemy fired. id, x,y = lens, dir, n = shots |
| `enemy_hurt` | an enemy lost health. id, n = damage, d = health left, k = feel, x,y |
| `enemy_stun` | an enemy was stunned. id, n = ticks |
| `enemy_die` | an enemy died. id, k = kind, x,y, dir = blow direction |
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
- Fire does not cancel a swing's recover. Fire and swing may begin from roll tick 12. Fire is an instant action in `free`, with a
  cosmetic 8-tick clip.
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

**Fire.** An ignition wheel of 8 slots. The work cap is 256 ignitions a tick, and the rest carry to the next slot in order (counted).
Each burning cell burns down every tick by a full scan, but only while something burns.

**Unfair.** The warning is the shot's ticks on screen plus the owner's aim telegraph ticks on screen. Fire's warning is the ticks in
fire.

**Trapped.** Bram is hurt by fire and no walkable, non-burning cell lies within 40 px.

## The human model and the bots

`tools/bots/index.mjs`. Each bot reads plain sim state but reacts to a shot only once its delay has passed: 12 +- 4 ticks per new
shot, uniform. It aims with an error of 3 degrees sd, re-rolled every 20 ticks. It cannot press any button within 8 ticks of its last
press. `jitter` is a separate, named motor-timing error on the parry press, sd in ticks; the default is 0.

- **A parry attempt** is a swing pressed with the intent to strike a specific gold orb. It succeeds if that orb was struck back.
- **masher**: chases the nearest enemy, swings, fires (30% when within 90 px with a shell), rolls at random (1 in 90 a tick). It never
  dodges.
- **circuit**: fires point-blank whenever the target has under 2 powder or the gun is nearly full, lets the string end to fire, swings
  to spark. It parries gold, side-steps hard orbs and rolls if one is under 5 ticks away.
- **reader**: as circuit, but it attacks only when nothing will arrive within 30 ticks and no Surveyor is deep in its aim. It keeps
  80-110 px otherwise and dodges with a wider margin.
- **melee_only, ranged_only**: as circuit with one tool. ranged_only out of shells only waits.

## Proof: results on held-out seeds (base 500000, 200 fights per bot per set)

Raw tables and the override files live in `/private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/sim/`:

- `held-tuned.txt`: as committed. `node tools/proof-combat.mjs --n 200 --seeds held`
- `held-spec.txt`: the combat.md numbers. Same command plus `--content /private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/sim/spec.json`
  (`{"powder":{"det":{"dmgPerStack":22}},"fire":{"playerGrace":27}}`).
- `held-flag.txt`: tuned plus `--content /private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/sim/flag.json` (`{"surveyor":{"tokenHold":40}}`).
- `held-gold26.txt`, `held-gold32.txt`: tuned plus `gold26.json` / `gold32.json` (`{"surveyor":{"orbs":{"goldSpeed":2.6}}}`, 3.2).
- `paired.txt` from `node /private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/sim/paired.mjs`: the paired Q6 comparison below.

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

**Added behind flags, off by default** (rule changes, so I did not switch them on):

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

- **Film strips:** `/private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/sim/strip-reader-3-s500011.png` and `/private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/sim/strip-masher-3-s500006.png`.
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
