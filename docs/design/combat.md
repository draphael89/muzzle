# MUZZLE combat, v0 (unplayed: the grey-box proof decides every number)

This is the contract the sim, the bots, the effects and the audio are built to. It replaces the combat sections of
`docs/brief/01-concept.md` where they differ. `docs/brief/02-farsick-addendum.md` still rules on how things are timed and
checked. Units: ticks (60 a second) and ground pixels. Every number lives in `src/content/` data, never in code.

## What changed from the concept, and why

1. **No weapon swap.** One ranged weapon on Fire, one melee weapon on Swing, both always live. The concept's loop
   (coat with powder, then spark it) needed a swap between every pair of actions; two buttons make it a two-finger
   rhythm. Seen done: Hyper Light Drifter (sword hits refill the gun).
2. **Only gold can be struck back.** Hostile shots come in two kinds that differ by colour *and shape*. Magenta round
   shots must be dodged; a swing does nothing to them. Gold diamond shots are reflected by a swing. This keeps melee
   from being a bullet eraser and gives every pattern a readable rhythm. Seen done: Cuphead's pink parry.
3. **Two reagents, not four.** Powder (on enemies, and as smoke clouds) and fire on dry grass. Oil arrives with the
   Pitch-Flask later. Resin and cinder-tar are cut until the first two are proven fun.
4. **Your own powder never hurts you.** A melee spark is always at point-blank range, so powder blasts skip the player.
   Fire on the ground does hurt, after a grace window.
5. **Shells come from steel.** The gun holds a few shells and has no reload. Melee hits and parries make shells. You
   cannot stand back and shoot for long, and you cannot run dry while you are willing to swing.
6. **Cut grass does not burn.** A swing mows tall grass in its arc. That is a firebreak the player can cut on purpose.

## Controls

| Action | Mouse and keys | Notes |
|---|---|---|
| Move | WASD or arrows | 8-way, normalised |
| Aim | mouse position | the body faces the aim |
| Fire | left button, or J | needs a shell |
| Swing | right button, or K, or F | no cost |
| Roll | Space | along the move input, else along the aim |
| Shove | Shift, or Q | Bram's active skill, on a cooldown |
| Interact | E | hub and pickups |

Input per tick: `{ mx, my, ax, ay, fire, swing, roll, shove, interact, fireHeld, swingHeld }`. `mx, my` are -1, 0 or 1;
`ax, ay` is the aim point in room pixels; the five verbs are true only on the tick they go down. Presses are buffered
in one slot, newest wins, held 7 ticks.

## Bram

- Body: wall collision is a circle of radius 5 at the feet. The **hurt circle is radius 4**, centred 14 px above the feet (his chest; `chestLift`: shots, aims and swings all act on this plane).
- Health: 6 pips. An ordinary hit costs 1, a heavy one (saw, boss slam) 2. After a hit: 12 ticks immune (60 before the duel pass, below), 7-tick world
  freeze. Death at 0.
- Move: 1.6 px a tick. Full speed after 3 ticks of input, stopped 2 ticks after release. While winding or swinging: 35%.
- **Roll:** 16 ticks. Ticks 1-11 immune to shots, blasts and fire, at 3.25 px a tick; ticks 12-16 ease down to walking
  speed and are not immune. From tick 12 a swing or a shot may begin. No cooldown beyond that.
- **Swing (Hedge-Cleaver):** a three-hit string. Each swing has `wind`, `active`, `recover` ticks and an arc
  (`reach` from the chest, `half` angle either side of the aim, fixed when the swing starts).

  | Hit | wind | active | recover | reach | half | damage | notes |
  |---|---|---|---|---|---|---|---|
  | 1, 2 | 4 | 5 | 9 | 30 | 65° | 12 | the next swing may begin from recover tick 4 |
  | 3 | 6 | 6 | 14 | 34 | 105° | 20 | throws 3 spark motes 28 px along the aim; each is a spark |

  The body steps 6 px along the aim over the first 3 active ticks. A string lapses 24 ticks after a swing ends.
  A melee hit on an enemy is a **spark** on it, makes **a third of a shell**, and mows tall grass in the arc.
- **Parry:** on any active tick, and on the last 2 wind ticks, **of the first swing of a string** (the balance pass, below; the
  second and third swings only block it), a **gold** hostile shot whose centre is inside the arc
  (reach + 6, half + 10°) is struck back. It becomes a friendly slug: speed ×2.2 (at least 4 px a tick), aimed at the
  enemy that fired it if alive, else the nearest enemy within 60° of the aim, else along the aim; it turns toward its
  target by up to 3° a tick, deals 48, pierces one enemy, and is a spark where it lands. The parry makes **one shell**,
  cuts 60 ticks off the shove cooldown, holds attacker and shot for 4 ticks and the world for 1.
  **The sweet band (round 2):** only a shot met in the outer 14 px of that reach (centre in [reach + 6 − 14, reach + 6]
  from the chest) is a perfect parry. One met nearer, inside the arc, is a **scuffed block**: the shot is gone, Bram
  takes nothing and stops for 1 tick, and nothing else happens (no slug, no shell, no stun). A shove through a gold
  shot is always a perfect parry. Without the band the proof's bot parried 94% of attempts; the swing was a wall.
- **Fire (Flintlock Blunderbuss):** costs 1 shell of 4. 7 pellets across 32°, 6 px a tick, alive 18 ticks, 5 damage
  each. Each pellet that hits an enemy adds one **powder** stack to it (at most 2 per blast, 3 on a body). The blast
  leaves a **smoke cloud** 14 px ahead of the muzzle: radius 16 growing to 22 over 30 ticks, alive 150. Recoil pushes
  Bram 8 px back over 4 ticks. 22 ticks between shots.
- **Shove (Flint-Shoulder Shove):** 10 ticks, 44 px along the aim, immune to shots while moving. An enemy struck is
  pushed 48 px (20 bonus damage if it meets a wall) and takes a spark. A gold shot struck counts as a parry. Cooldown
  270 ticks.

## Powder, spark, fire

- **Powder** sits on an enemy in stacks of 0 to 3. It does nothing until sparked.
- **Smoke clouds** are pooled circles with a radius and a life. At most 24 exist.
- A **spark** is an event at a place or on a body. Sources: a melee hit, a spark mote, a reflected slug landing, a
  shove, a burning cell under an enemy (once per 20 ticks per enemy), and a blast reaching powder.
- **Detonation** (spark on a body with powder): 20 damage per stack to that body, stacks cleared. A blast of radius
  26 + 6 per stack deals 10 per stack to other enemies, pushes them 14 px, lights burnable cells, and after **4 ticks**
  sparks every powdered enemy and every cloud it reached. That delay is the visible domino.
- **Cloud blast** (spark touching a cloud): 18 damage within the cloud's radius + 8, a 14 px push, cells lit, and
  the same delayed chain.
- Chain safety: a blast carries a depth; nothing chains past depth 6, and at most 64 blasts resolve in a tick.
- **The floor** is a grid of 4 px cells with a material (turf, tall dry grass, dirt, stone, water) and a state (none,
  burning with ticks left, ash, cut, oiled). Only tall dry grass burns. A burning cell lights each burnable neighbour
  after 8-15 ticks (the `grid` RNG stream decides; round 3: a front you can read, about 2.5 s across a patch), burns 90-150 ticks, then turns to ash. Work per tick is capped and
  processed from a queue in a fixed order.
- A burning cell under an enemy: 4 damage every 10 ticks, and a spark every 20. Under Bram: nothing for his first 90 ticks (round 3; it must stay under a cell's 90-150 tick burn) in
  fire (counted while standing in it, drained at the same rate out of it), then 1 pip with the usual immunity.

## Hostile shots

| Kind | Look | Rule |
|---|---|---|
| `hard` | a magenta burr: dark heart, hot rim, eight spikes, turning | cannot be struck. Roll through it or step round it |
| `gold` | a pale blue-white ball, bigger than the burr, inside a turning gold ring | a swing strikes it back. It flies back as Bram's slug, in the same pale light |

The look was turned round on 2026-12-06 after the first blind gate: an outside reader called the old gold diamond "dodge" and the old
round pink orb "strike back" in six frames of six (round and pink is the genre's parry ball; pointed and fire-coloured is a hazard).
Three repaints were screened blind and all three read the right way round; this one was read surest (85 in 100). The sim still calls
the kind `gold`. Gold now means the ring ("strike this"), never the body of a shot.

Both cost 1 pip. Shots are circles (radius 3 or 4) against the hurt circle. At most 150 hostile shots exist.
A shot that would be created off screen, or by an enemy off screen, is not created.

## The Theodolite Surveyor (the parry lesson)

96 health (round 2: it lives to fire twice; its own orb returned takes half), radius 7, walks 0.8 px a tick. It keeps 90-130 px from Bram with a clear line. If Bram has stayed inside 90 px for 45 of its move ticks in a row, it plants where it stands (it still needs the line and the token); until then it backs away. A volley never starts nearer than 24 px to Bram's chest: close in, the lens slides back along the aim. Then:
`plant` 12 ticks (legs set) → `aim` 39 ticks (a thin line in the danger colour from lens to target; the aim locks at
tick 23 and the line flashes pale for 2 ticks) → `fire`: three orbs 18° apart at 1.7 px a tick, radius 4, **the
centre one gold**, and a small smoke cloud at its lens (radius 12, alive 120) → `rest` 50 ticks → move again.
Struck by its own orb: 60 ticks stunned. Only one Surveyor may be in `aim` at a time (attack tokens), and the token stays taken 60 ticks after the volley (round 3; it can outlive the rest).

## The Authority's ranks: animals who run machines

David, 2026-12-06: "Let's make sure the enemies have plenty of animals too - shouldn't just be robots." The concept's four enemies
were all constructs. From here on the Briarwood Land-Clearing & Zoning Authority is staffed by animals, and its machines are the
tools they carry or drive. Of the four core enemies three are animals; the Surveyor stays a machine. Every Authority animal wears
the same two marks so they read as one outfit at a glance: **a brass badge or helmet, and one band of the Surveyor's patina teal**
(an armband, a sash or a collar). None wears red, orange or white (those are Bram's), none goes above L .78, brass stays under a
third of the body, and the danger colour shows only in the cels of a tell.

All holds are ticks at 60 Hz. The art throws at load if its cels disagree with these tables, as the Surveyor's does. The tables are
frozen while the painters and the sim are both building on them: a state that maps to a clip lasts the sum of that clip's holds. If
a length turns out wrong in play, it is reported to the lead and changed in one place, here, never in the sim or the art alone.

### The Eminent Domain Bulwark: a boar

A wild boar, upright, broad as a door, behind a riveted cast-iron shield as tall as his chest with NO TRESPASSING stencilled on it
(two worn lines of paper-coloured marks, not readable letters). Tusks and a small brass surveyor's helmet show over the rim. Rust
umber bristle (`hide`), ivory tusks (`paper`), iron shield, brass helmet and rivets, a teal sash. About 34 px tall, 26 to 28 wide:
the widest body in the game. Slow and relentless.

Behaviour: walks 0.45 px a tick straight at Bram behind the shield. The shield covers the front 140 degrees: pellets and motes that
meet it ricochet and do nothing; a blast, fire underfoot, anything from behind, or a shove that turns him, gets past it. Inside
40 px he plants the shield (`plant`, the tell, 27 ticks: the shield rises, the rim flashes in the danger colour on the last two
cels) and slams it down (`slam`): a shockwave arc 34 px deep and 100 degrees wide in front of him, 1 pip, which a roll passes
through. Then `rest`, shield low, open from the front for 40 ticks. 140 health, radius 9.

| Clip | Holds | In words |
|---|---|---|
| `idle` | 12, 12, 12, 12 | breathes behind the shield; an ear flicks |
| `walk` | 7, 7, 7, 7, 7, 7 | a heavy march, the shield rocking with each step, never lifting off the line of his body |
| `plant` | 6, 7, 7, 7 | sets his hind trotters, heaves the shield up over his head; the rim is hot on the last two cels |
| `slam` | 2, 4, 8 | the shield comes down edge first; held low and buried; a short recoil |
| `rest` | 20, 20 | leaning on the grounded shield, blowing: the opening |
| `hurt` | 3, 7 | a flash, then knocked back a step off the shield |
| `stun` | 8, 8 | shield arm hanging, head rolling |
| `die` | 4, 4, 5, 5, 6, 6 | drops the shield, sits down hard, tips over; the shield falls flat last |

Sockets: `rim` (top middle of the shield, where the slam starts), `head`, `feet`.

Decisions where the spec is silent (sim round 4, `src/content/enemies/bulwark.js`):
- **He turns 3 degrees a tick** toward Bram while he walks, so circling him works and "behind" exists. His shield faces the way he walks.
- **What the shield stops**: pellets, motes, slugs and Bram's swing, when they come from inside 70 degrees of his heading. A blocked shot
  ends with reason 6 and a `shield` event; a blocked swing does no damage, gives no spark and leaves no shell. A blast and fire still
  get through. The shield is open (no front) in `rest`, `hurt`, `stun` and `die`.
- **The slam lands on slam tick 3**, the first tick of the "held low and buried" cel. It is a sector from his centre, 9 + 34 px deep and
  100 degrees wide, tested against Bram's hurt circle. He plants only when Bram is inside 40 px (feet to feet) and inside that arc.
- **A shove turns him** to face along the shove, so his back is toward Bram for a moment. A shove that drives him into a wall
  stuns him (16 ticks, the stun clip).
- **Hurt**: a hit of 20 or more that gets past the shield while he walks knocks him back a step.

### The Defoliant Intern: a rat

A young rat in an apron far too big for him, hunched under a sloshing brass-banded tank strapped to his back with a hose that
drips. Big ears, a long bare tail, a pencil behind one ear. Dun fur (`dun`), dull salmon ears, nose and tail (`flesh`), a tank of
dark glass over amber-green liquid (`oil` with a `jade`-free green: use `clover`), brass bands, a teal apron string. About 24 px
tall with the tank, the smallest body in the game, and the fastest.

Behaviour: sprints at Bram at 1.5 px a tick, dripping a trail of OIL (one cell every 6 px). At 22 px from Bram, or under a quarter
of his health, he stops and `whistle`s for 33 ticks (the tank swells and shakes, the valve strobes in the danger colour), then the
tank goes up: a 46 px blast that hurts Bram for 1 pip and everything else for 60, lights the oil, and ends the intern (he is thrown
clear, sooty and dazed; no gore). Shot or struck mid-whistle he is knocked 48 px along the blow and still goes off where he lands.
40 health, radius 6.

| Clip | Holds | In words |
|---|---|---|
| `idle` | 10, 10, 10, 10 | shifts under the weight, checks the gauge over his shoulder |
| `run` | 4, 4, 4, 4, 4, 4 | a flat-out scamper bent double, the tank bouncing a beat behind him, tail streaming |
| `whistle` | 6, 6, 6, 5, 5, 5 | skids, looks back at the tank, the tank swells in three steps, he covers his ears; the valve is hot from the third cel |
| `hurt` | 3, 7 | a flash, then bowled over backwards onto the tank |
| `stun` | 8, 8 | sat down, seeing stars, the tank ticking |
| `die` | 4, 4, 5, 5, 6 | thrown clear, tumbling, lands flat and sooty with one ear twitching |

Sockets: `valve` (the top of the tank), `drip` (the hose end), `head`, `feet`.

Decisions where the spec is silent (sim round 4, `src/content/enemies/intern.js`, oil in `src/content/rules/fire.js`):
- **A fuse, not a death**: damage never kills him. Lethal damage leaves him at 1 health, so he is under a quarter and whistles. Only his
  own tank ends him, which is why the die clip always follows a blast.
- **Mid-whistle knock**: shot or struck mid-whistle, he slides 48 px along the blow over at most 12 ticks. It takes fewer ticks when the
  whistle has fewer left, so he always lands before the tank goes. Burning does not knock him.
- **Hurt and stun**: a hit of 12 or more while he runs bowls him over (hurt). A shove that meets him while he runs sits him down (stun,
  16). Both end in `whistle` if he is under a quarter, otherwise he runs on.
- **The blast** pushes other bodies 20 px over 8 ticks (a powder blast pushes 14 over 6). It sets off powder on him first, if he
  carries any, and a roll passes through it.
- **Oil**: a cell of OIL burns 100 to 140 ticks (longer than grass, and longer than Bram's grace). Fire spreads into or out of it in 2
  to 4 ticks, and it jumps to oil up to 2 cells away, because a drip every 6 px leaves gaps in the 4 px grid. A body standing in
  burning oil takes twice the burn damage.

### The Cinder Bailiff: a hound

A lean lop-eared hound in a long plum trench coat with the collar up, a brass whistle on a cord, a spark-pistol in each paw. Long
muzzle, drooping ears, a whip tail out of the back vent of the coat. Tan coat (`fawn`) with a dark saddle (`hide`), the plum coat
(`plum`), brass buttons and whistle, a teal armband. About 38 px tall and narrow: as tall as the Surveyor, nothing like it in shape.

Behaviour: keeps 90 to 120 px from Bram and circles; vaults hedges and low fences (`vault`) to hold that range, so walls do not
pin him. `whistle` (the tell, 18 ticks: paw to mouth, the whistle shows the danger colour), then `fire`: three shots 14 ticks
apart at 2.2 px a tick, aimed where Bram is at each shot, the first two hard and **the third the ball to strike**. Then `rest`
for 45 ticks. Needs an attack token like the Surveyor. 70 health, radius 7.

| Clip | Holds | In words |
|---|---|---|
| `idle` | 10, 10, 10, 10 | weight on one hip, ears lift and drop, a pistol twirls once |
| `walk` | 5, 5, 5, 5, 5, 5 | a loose lope, coat tails swinging a beat late, ears trailing |
| `vault` | 4, 5, 6, 4 | gathers, springs with the coat spread, clears, lands in a crouch |
| `whistle` | 6, 6, 6 | pistols cross at his chest, head back, blows: cheeks puffed, ears flung up |
| `fire` | 2, 12, 2, 12, 2, 8 | left pistol, recoil, right pistol, recoil, both level for the third, a long recoil with the coat thrown back. The shots leave on the first tick of cels 0, 2 and 4: ticks 0, 14 and 28 |
| `rest` | 22, 23 | blows the smoke off one barrel, glances for the next hedge |
| `hurt` | 3, 7 | a flash, then folded over the hit with his ears up |
| `stun` | 8, 8 | swaying, pistols hanging |
| `die` | 6, 4, 4, 5, 5, 6 | spins on one heel, the coat wraps him, he goes down in a heap of plum with one ear out |

Sockets: `muzzleL`, `muzzleR` (the pistol mouths), `whistle`, `head`, `feet`.

Decisions where the spec is silent (sim round 4, `src/content/enemies/bailiff.js`):
- **Speed 1.1 px a tick**: faster than the Surveyor (0.8), slower than Bram (1.6), so Bram can catch him.
- **Holding the band**: inside 90 to 120 px he circles at 0.8 of his speed. Outside the band he closes or backs off. If Bram stays
  inside 90 px for 45 move ticks in a row, he whistles where he stands, as the Surveyor plants. He whistles only on screen, with a
  clear line to Bram, and with the attack token.
- **The token** is the Surveyor's `aim` token. He takes it at the whistle and frees it when his rest ends.
- **Shots** leave on fire ticks 1, 15 and 29 (the first tick of cels 0, 2 and 4), from the left pistol, the right pistol, then both.
  Each starts 8 px along the aim from his chest, and never nearer than 32 px to Bram's chest. The Surveyor's 24 left a Bram rushing
  him one tick short of the fairness bound. The third shot is the ball to strike: 4 px, gold. Struck back into him, it stuns him
  (16 ticks, the stun clip).
- **Vault**: he vaults over LOW tiles (fences, stumps, barrels, the fire pit). He never vaults a WALL, and Hollow's hedges are WALL. He
  vaults only when there is open ground within 48 px beyond. He is in the air over ticks 5 to 15 of the vault clip, then waits 30 move
  ticks before he can vault again.
- **Hurt**: a hit of 12 or more while he walks folds him over.

### Still to come

A rook notary that drops stamped notices from above, and the Clearcutter Mk. IV with its fox Commissioner in the cab.

## The practice yard (hub)

- **Dummy:** cannot die; takes powder and detonates; reports damage dealt in the last 3 seconds.
- **Pitcher:** when switched on, lobs one ball to strike (kind `gold`) at Bram every 132 ticks.

## Frame contracts (7 December, after the two outside audits)

Decided together so the rules and the drawings are made to the same numbers. The sim reads none of the new fields until
the pass named beside it lands.

- **Bram's roll.** Still 16 ticks, ticks 1-11 immune. Its six cels are held 2, 3, 3, 3, 2, 3 (were 2, 3, 3, 3, 3, 2):
  cels 0-3 are the dive and the tumble and cover exactly the immune ticks; cels 4-5 (ticks 12-16) are the landing and
  the rise, he is drawn open, and he can be hit. A swing or a shot may begin from tick 12, and it ends the roll in the
  same tick. After a roll ends no new roll may begin for 12 ticks (`roll.again`); a press in that tail waits in the
  buffer. Mashing the roll is then immune 11 ticks in 28 (39%), where it was 69%. He moves once on a roll's last tick.
- **Swing recovery.** A roll, and only a roll, may cut it: from recover tick 2 of swings one and two, from recover
  tick 4 of the third (`rollFrom`). Everything else still waits for the swing to end (a press in the last 7 ticks is
  held by the buffer).
- **A blocked swing.** A swing met by the boar's shield holds Bram and the boar for 3 ticks and pushes Bram back 3 px
  (`feel.block`).
- **The boar.** His rule does not change: the shield is closed while he walks, plants and slams, and open while he
  rests, is hurt or is stunned. His drawings change to say so: through the plant the plate stays between him and Bram,
  and in the rest the plate is off to one side with his chest open. While he plants, slams or rests his feet hold: a
  body that walks or rolls into him does not move him (a shove and a blast still do). His death is held
  4, 4, 5, 5, 6, 6 (was 6, 4, 4, 5, 5, 6; still 30 ticks): struck, staggering, knees going, tipping, down, settled.
- **The hound.** His aim stops following Bram 6 ticks before each shot leaves (`lock`): the last 6 ticks of the
  whistle for the first, fire ticks 9-14 and 23-28 for the second and third. Each lock emits `enemy_lock`.
- **Stops.** A killing blow and a parry always get their stop, whatever the 4-tick gap says.
- **The fight starts at the notice.** The Hollow is safe (a hit cannot take the last health) only until Bram tears
  down the Authority's notice with E. Then the survey crew walks in, the dummy and the pitcher are out of it, the room
  is lethal, and the outcome is decided after all of a tick's damage: if Bram and the last enemy fall together, it is
  a defeat.

## Feel table

Per-entity hit-stop (ticks), camera trauma, knockback (px over ticks), flash (ticks). The longest stop wins; stops never
add; a new stop may begin at most every 4 ticks. Knockback begins after the stop.

| Hit | Stop | Trauma | Knock | Flash |
|---|---|---|---|---|
| light swing | 2 | .12 | 10 over 6 | 3 |
| third swing | 4 | .25 | 24 over 10 | 4 |
| shove | 6 | .40 | 48 over 12 | 5 |
| pellet | 0 | .05 | 5 over 4 | 2 |
| slug (a ball struck back) | 0 | .05 | 10 over 5 | 2 |
| burn, blast | 0 | .05 | none; 14 over 6 | 2 |
| detonation (on the powdered body) | 3 | .30 | 14 over 6 | 4 |
| parry | 4, world 1 | .22 | none | 3 |
| kill by Bram's own hand | 5 | .28 | 28 over 8 | 4 |
| kill by a blast (powder, a cloud, a tank) | 3 on the body | as the blast | 44 over 14, out of the blast | 4 |
| kill by a shot (pellet, slug) | none | as the hit | 18 over 8, along the shot | 4 |
| kill by fire | none | as the hit | none: it falls where it stood | 4 |

Every kill throws the body. Until 7 December a body killed by anything but Bram's own hand dropped where it stood,
under the blast that killed it, and three blind strips of a blast kill could not say who had died. A body at the centre
of its own blast (its powder, or the Intern's tank) is thrown away from Bram. Check: sim group `thrown`.

On screen (the draw's business, not the sim's): a struck enemy is one flat white shape for the first tick of the blow
and two tones after it (white and a grey-mauve, so the pose is kept); a burn is never the flat shape. A body a blast
killed is cut out dark above the blast's white mass for its flash, and Bram is for the two ticks of the core, with his
scarf and his stripes (docs/design/fx-language.md, rule 4).

World freezes: Bram hit 4, and he is knocked 12 px over 8 ticks along the blow (fire does not knock); last kill of a fight 8 then slow motion (7 world steps in 20, for 30 ticks). Only blows of
Bram's own hands stop Bram.

## Fairness, counted by the sim

- `unfair`: damage to Bram whose warning (a shot on screen, a telegraph) was visible for fewer than 24 ticks.
- `trapped`: Bram hurt by fire with no unburnt cell within 40 px to step to.
- Bots report both; both must be zero.

## What the grey-box proof must answer

1. Does prime-then-spark kill clearly faster than swinging alone or shooting alone? Target: 1.6× to 3× the damage per
   second of the better single tool, for a bot that plays the circuit.
2. Is pure melee viable (a bot that never fires clears the test fight)? Is pure ranged *not* viable for long?
3. Is the parry window learnable and worth learning? A bot with a human reaction delay (12 ticks ± 4) and a timing
   error of 3 ticks should land a perfect parry on 60-85% of attempts, and the rate should fall by at least 15 points
   as the timing error grows from 0 to 9 ticks.
4. Does the shell economy hold? A circuit bot should rarely sit at 0 shells for more than 4 seconds, and rarely at 4.
5. How long do chains run, and do they ever stall the tick or kill everything at once?
6. Hits taken per minute against three Surveyors: a button-masher 4-8, a careful reader under 1.5.

## The duel pass: what changed and the numbers

P3, 7 December. The frame contracts above are now rules the sim runs, each with its own test group and planted faults; one more
number changed to make the walk-and-swing rush lose. Health and damage are unchanged. Seeds 1-200 throughout.

**The contracts, as wired.**

- The roll's tail (`roll`, `roll tail`): after a roll ends, run out or cut into a swing or a shot, no new roll for 12 ticks; a press
  in the tail waits in the buffer's usual 7 ticks. Mashed, rolls start 28 ticks apart: immune 11 in 28. The tail counts on Bram's own
  ticks, so it waits out his hit-stop.
- A roll cuts swing recovery (`roll cut`): from recover tick 2, 2 and 4; earlier presses wait; the tail still holds it. A shot, a
  shove or a swing pressed in recovery waits for the swing to end (a chained swing still from recover tick 4). Rolling, cutting into
  a swing on roll tick 12 and cutting that into a roll as soon as allowed is immune 44.6% of the time.
- A blocked swing (`block`): Bram and the boar hold the same 3 ticks, then Bram slides 3 px back along the line from the boar. The
  4-tick gap never swallows it.
- The boar's feet (`feet`): planting, slamming and resting, a walker, a roller or another body takes the whole overlap.
- The hound's lock (`lock`): he aims where Bram was on whistle tick 12 and fire ticks 8 and 22. Standing still, all three shots hit;
  moving after a lock, that shot misses.
- Stops (`stops`): a killing blow (on the body and on Bram) and a parry (on Bram and the shot) always get their stop; an ordinary
  hit inside the gap still gets none.

**Why the rush won.** Traced over every winning run of the rush on keys after the contracts (167 of 200, Bram's immunity 60), per
winning run:

- Bram took 4.5 hits (slam 2.1, hard shot 2.1, tank 0.4) and his immunity swallowed 4.3 more that reached him (1.8 slams offered
  while he was immune, 2.5 hostile shots that passed through him). With 6 health, the immunity was the margin.
- His swing, pressed every 10 ticks at the nearest enemy, keeps a parry window open about 7 ticks in 13 along the line that enemy's
  gold shot flies, so he struck back 3.1 gold shots by accident (1.8 the Surveyor's, 1.3 the hound's): 143 slug damage a run. The
  Surveyor dies to its own two orbs (0.6 swing hits each); the hound is stunned by his third shot 1.1 times.
- Not a stun lock: no enemy's wind-up is interrupted by a light hit (hurt applies only while they walk). Taking the light hit's
  interrupt away (`hurtMin` 999) leaves the rush at 157 / 164; its hit-stop away, 157 / 146; its knock away, 185 / 152; the block's
  stop away, 172 / 160.
- Single changes (keys / straight, of 200): immunity 40: 103 / 81; 20: 63 / 42; 15: 48 / 30; 12: 24 / 23; parries switched off
  (diagnostic only): 45 / 26; both, immunity 20 and no parries: 21 / 0.

The accidental parry has no lever in this pass: the orbs' start at point-blank (`lensNear`) is held by the `close parry` group, which
requires a perfect parry to be possible 20 px from a Surveyor. So the fix is the immunity.

| Number or rule | Before | After | Why |
|---|---|---|---|
| `bram.roll.again` (read) | not read | 12 | the contract; roll mash 69.2% -> 39.4% |
| `hedge_cleaver.swings[].rollFrom` (read) | not read | 2, 2, 4 | the contract |
| `feel.block` (read) | not read | stop 3, push 3 over 3 | the contract |
| `feel.always` | (none) | block, kill, parry | the contracts: stops the 4-tick gap never swallows |
| `bulwark.feet` | (none) | plant, slam, rest | the contract |
| `bailiff.lock` (read) | not read | 6 | the contract |
| `bram.hurt.immune` | 60 | 12 | the rush traded through everything; see above |

At 12 ticks, two consequences to know: a Bram who stands through a whole hound volley takes all three shots (14 ticks apart; at 60
one), and past the 90-tick grace fire takes a pip every 13 ticks (was 61). The `fire` and `fairness` groups still pass (no unfair
hit, nobody trapped).

**The bars, seeds 1-200.**

| Bar | Before P3 (5336293) | After the contracts | After the immunity | Mark |
|---|---|---|---|---|
| rush on keys, wins of 200 (at most 40) | 167 | 167 | **24** (176 dead) | met |
| rush walking straight (at most 40) | 91 | 124 | **23** (177 dead) | met |
| roll mash, immune share (at most 40%) | 69.2% | 39.4% | 39.4% | met |
| careful, mixed fight: clears (at least 180) and median hits (at most 1) | 198, 0.5 | 199, 0 | **199, 0** (81% of runs at 1 hit or none) | met |
| careful, single fights (at least 180 each) | 200, 200, 200 | 200, 200, 200 | **200, 200, 200** | met |
| masher: median clear (careful's), median hits (careful's), deaths (at least 50) | 6.5 s (9.7), 2 (0.5), 0 | 6.9 s (10.0), 3 (0), 2 | **6.6 s (9.9), 4 (0), 36** | deaths missed |

The masher bar is not met. It is faster than careful and takes more than twice careful's hits (4 against 0), so it is not "faster and
safe" by the first clause, but it dies in 36 of 200, short of 50. No lever allowed here reaches 50: below 12 ticks of immunity its
deaths stop rising (39 at 0); letting only the third swing, the shove and shots knock a whistling rat gives 37. What does reach it is
the rat's mid-whistle knock: at 24 px (from 48) the masher dies in 59 of 200 (rush 14 / 27, careful 199 with a median of 1 hit), at
12 px in 83. That is the lever I would need; it is a spec number, so it is left for the balance pass with health. The `masher` group
is marked expected-fail until P6.

## The balance pass: two numbers after the duel pass

The duel pass left the masher bar missed and named two causes it had no lever for. Both are settled here, and every bar was then
measured on seeds the duel pass never saw (it tuned on 1-200).

- **A parry is the opening stroke.** Only the first swing of a string strikes a gold shot back (`hedge_cleaver.parry.firstOnly`);
  the second and third swings block it and nothing more (a scuff). Mashed swings had been returning 3.1 orbs a run by accident.
  A deliberate player loses nothing: a string lapses 24 ticks after a swing ends, and the lesson's first swing is a first swing.
  Narrowing the window inside a swing instead (to its first 4 or 3 ticks) moved the rush by under 3 points and was dropped.
- **A struck rat stays close.** A blow or a shot mid-whistle knocks the Intern 24 px, not 48 (`intern.knockMid`). At 48 the blow
  carried him and his blast clear of whoever struck him, so mashing him was safe. At 24 the striker is still inside the blast and
  has the rest of the whistle to roll out. 16 was measured too: the masher dies more, but the rush walking straight wins 13%.
- **Immunity stays at 12 ticks.** With the parry rule in, longer immunity still hands the rush the fight (walking straight it wins
  34% at 24 ticks, 41% at 30, 48% at 45; measured with the knock at 16). The cost is real and stays: a Bram who stands through the hound's volley takes all three.

| bar | seeds 1-200 (in `test-sim`) | fresh seeds 201-400 | fresh seeds 401-600 |
|---|---|---|---|
| rush on keys, wins (at most 1 run in 5) | 0 of 200 | 0 of 1000 (seeds 201-300, ten swing phases each) | 0 of 1000 (401-500) |
| rush walking straight, wins (at most 1 in 5) | 5 of 200 | 30 of 1000 | 24 of 1000 |
| roll mash, immune share (at most 40%) | 39.4% | the same (no seed in it) | |
| careful, mixed fight: clears (at least 9 in 10), median hits (at most 1) | 199 of 200, 1 | 198 of 200, 1 (80% of runs at 1 hit or none) | 196 of 200, 1 (78%) |
| masher: deaths (at least 1 run in 4); faster only at twice careful's hits | 79 of 200; 6.7 s against 10.2 s, 5 hits against 1 | 78 of 200; 6.9 s against 10.3 s, 5 against 1 | 70 of 200; 7.0 s against 10.9 s, 5 against 1 |

Before these two changes, on the same fresh seeds, the duel pass's rules gave: rush on keys 174 of 1000 and 171 of 1000 (and 48 of
the first 200, over the bar), walking straight 144 and 127 of 1000; the masher dead in 28 of 200. The `masher` group has lost its
expected-fail mark; its control is the rules before this pass.

What the bots do not say: whether 12 ticks of immunity feels fair in the hand. That needs a person.

