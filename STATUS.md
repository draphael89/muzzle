# MUZZLE: status and ground rules

Read this first, every session and after every context compaction. Agent logs: `docs/agents/<agent>.md`.

A browser pixel-art action roguelike. Bram the badger fights the Briarwood Land-Clearing & Zoning Authority with a
blunderbuss and a hedge-cleaver. No engine, no image files, every pixel authored in code.

- The concept (what the game is): `docs/brief/01-concept.md`
- The FARSICK addendum (how to build it; its rulings win on drawing, rendering, timing, checking): `docs/brief/02-farsick-addendum.md`
- Combat as built (wins over the concept where they differ): `docs/design/combat.md`
- Palette: `src/art/palette.js`

## The audit plan (7 December): pass ledger

Two outside audits of PR #1 were checked claim by claim and turned into one plan. Every bar below was written before
its pass began. Frame numbers the passes share are in `docs/design/combat.md` "Frame contracts". Update this table as
each pass lands; it is the record that survives a context summary.

| Pass | What changes | Judge and bar | State |
|---|---|---|---|
| P0 Instruments | `verify` fails on an unknown name or zero checks; the hash covers a shot's kind, side and owner; new checks land marked expected-fail (an expected-fail that passes fails the run); hosted checks | each new check fails on `eb6a6c9` and catches a planted fault | **landed.** The instruments commit was merged alone first: all seven marked groups failed on the old rules as marked (mutual kill, roll into fire, roll last tick, the notice, roster scoring, rush, roll mash). Rush on keys 167 of 200, straight 91 of 200; roll mash immune 69.2% |
| P1 Effects | the burnt floor, the written effects language and its checks, the hit flash | blind before-and-after, both orders: wins explosions and melee contact, no loss on clarity; Bram's lost outline on burnt ground within 5 points of grass; the same for enemies | **landed.** Two blind reads of the same ticks, three builds each, in different orders: the new build above the old on explosions, melee contact, struck bodies, ground and clarity in both. Grades, old then new: read 1 explosions 38 to 72, contact 45 to 76, clarity 40 to 65; read 2 explosions 38 to 64, contact 44 to 74, clarity 41 to 62. Burnt ground, held-out seeds 41 to 46: Bram lost 9.5% (grass 10.7%), enemies 15.6% (15.6%). **The flash:** two tones ranked above flat white on clarity in read 1 (71 to 65) and level with it in read 2 (the reader could not tell the two apart), so by the rule written before the reads flat white stays and the fault stays open (`fx.flashTone = 0.9` is the two-tone setting). Both reads fault, in every build: the grass fire as a wall that hides who stands in it (since changed: a line with open char behind it, checked), a blast that ends hot with no smoke, the slam's flat wedge, pale effects on pale ash, the hero's three white ticks |
| P2 The loop | pause, mute, the notice starts a lethal fight, damage before outcome, defeat and victory screens, R retries the seed, the two roll fixes | scripted run from the default page: enter, pause, resume, win, lose, retry; the retry's hash equals the first attempt's | **landed.** `node tools/play.mjs loop` (a verify row) walks to the notice on real keys, pauses, mutes, blurs, loses, retries with R, wins with the careful bot, and replays to the same hash after R and after a fresh load; `--prove` plants a pause that does not stop the step and a room that stays safe, and both are caught. Clarified: the retry starts the fight again on the same seed (the walk to the notice is not replayed). The notice has no drawing or sound of its own yet (P8, P5) |
| P3 One truthful duel | the boar holds when planted and shows his opening; a blocked swing stops; the hound locks his aim; the roll's tail; a roll cuts swing recovery | bots on fresh seeds: the walk-and-swing rush wins at most 1 run in 5 (61% and 82% at `eb6a6c9`); roll-mash immune at most 40% (69%); the careful bot clears 9 in 10 taking at most 1 hit; mashing is not both faster and safe | **landed; every bar met only after P6.** All six frame contracts are wired, each with its own group and planted faults (roll tail, roll cut, block, feet, lock, stops). Bram's hurt immunity went 60 to 12 ticks: over the 167 winning rush runs his immunity had swallowed 4.3 hits a run on top of the 4.5 he took. On the tuning seeds the rush then won 24 and 23 of 200, but **on seeds the pass never saw it won 48 of the first 200 on keys (over the bar; 174 of 1000 over a hundred seeds)** and the masher died in 28 of 200 (the bar is 50). P6 closed both; the numbers are in its row and in `docs/design/combat.md`. Cost, stated: a Bram who stands through the hound's volley now takes all three shots |
| P4 Art and effects | Bram's east head, typed roll and idle, back and side strides, muzzle point; hound and boar deaths; kills, rim flash, powder cloud, pips, the tank's reach | gate 3 on unseen seeds, read blind: hero 12 of 12, strike-back 10 of 12, no "programmer art" word or meaning; a reader names who died in 3 of 3 blast frames | **gate 3 passed on `c0468bd`; gate 4, on the round-6 build as it stood before the screen-edge mirror, met both counted marks and missed the art mark by one word; who died named in 3 of 3 (one by description only).** Gate 4 (seeds 43-60, twelve frames, two outside reads, taken because round 6 redrew the light under every shot): hero 12 of 12, strike-back 12 of 12 with no hard shot called strikeable. Both readers put the maker as 'a small indie team ... or a very strong solo generalist with real pixel-art chops' ('not a generator or template tool', 'far too much bespoke hand-pixeled environmental craft ... for an asset-flip or automated tool') and the finish nearest Moonlighter, with 'a clear VFX/UI polish gap'. **The art mark is missed:** one reader wrote that the smoke puffs 'sit ungrounded on the grass like placeholder sprites' (a ring of 'near-identical, flat pale-grey cloud puffs') and called the combat effects 'more programmatic than the handcrafted world'; the other wrote that the blast's thin red ring 'reads like a temporary debug radius pasted on top of finished art'. Also named: the blast's flat white mass swallowing Bram's head and a flashed tripod, Bram's back view merging with a foe in a melee, tripods lost on burning or charred grass, embers as 'pixel confetti', floating numbers. One reader found a strip of the void at the screen's edge in a shaken frame; that is fixed (the finished picture is mirrored past the room's edge). Gate 3, twelve frames on unseen seeds (27-42), build `c0468bd`, two outside reads of six frames each, scored from the readers' coordinates against the game's own record: hero 12 of 12, strike-back 12 of 12 with no hard shot called strikeable, and neither reader used the word or its meaning (one: 'commercial-release quality, not programmer art or an asset-pack kitbash'; the other: 'not an asset flip and not generated art', but 'slightly rougher, noisier combat VFX' than the world). Both put the finish nearest Moonlighter and Hyper Light Drifter. What both say still hurts, none of it fixed: the blast's flat white mass fusing with a white-flashed body beside it, the gold ring lost over fire, Bram's dark body on burnt ground, grey smoke lumps 'like scattered pebbles', the burnt patch 'a concrete-grey slab', the `+` pips over enemies 'like debug marks', the 1 px dashed aim line. Who died (three blast strips, seeds 91-93, one outside read): the right body in 3 of 3, the boar and the tripod by kind, the rat as 'a small pig or boar' whose cause the reader 'cannot tell' while guessing it blew itself up (it did). The same read faults: Bram cut out dark inside a second blast reads as a dying body (two strips), and the tripod stands whole and teal again for some ticks between its dark cut-out and its break-up. Landed and checked: the slam's landing as strokes of the brush in a dark bed (it reads on the Timberline's pale sedge); rings as strokes; a blast that ends as dark smoke which breaks into lumps; a kill throws the figure's own pieces (the theodolite's head, a tripod leg, the hound's whistle, the rat's strap and cap) and pops by rank; the tank's shards; Bram's side head redrawn as a wedge; the grass fire as a line with open char behind it. **Merged with the bar not met** (three blind reads each, the last not seen by any reader): the hound's death ('reads alive, a dive or sprint'; at 1x 'a blue and orange figure stretched flat'; pistols at 1x 'twigs or hooks'), the rat's ('a rat lying on its side' at 4x; at 1x 'a brown hump with a pink tail'; the tin halves 'pills or batteries' at 1x), the boar's (his planted pose read 'hittable', his rest 'shield slung on his back'). **Unread changes** (in no blind stimulus yet): the hero's flash stepping from white to two tones after one tick, the kill pieces, the smoke lumps, the slam's bed, Bram's head. Not done: typed roll and idle, back and side strides, the muzzle point, the rim flash, the powder cloud as one bank, the tank's reach drawn on the ground |
| P5 Audio | gain staging, a high-pass on the punch path, a cap on voices per tick, four new sounds | at most -0.5 dB before the ceiling in a fight (+1.1 at `eb6a6c9`); then a person's ears | **landed by rule; never heard.** The punch path high-passed at 40 Hz, a pan law, a per-tick voice cap with eviction by priority, the buses re-staged, the loop's four sounds (the notice torn, the fight's start, a prop leaving, the room cleared). The fight peaks at -0.91 dBFS before the ceiling and the demo at -1.61. `enemy_wake` has no sound. Nobody has heard any of it |
| P6 Balance | rerun the bots on the changed rules; apply or drop each pending number; allocation budgets on a quiet machine | the bands already in this file, on held-out seeds | **landed (two numbers); allocation budgets not rerun.** Only the first swing of a string strikes a gold shot back (the second and third block it), and a blow knocks a whistling rat 24 px, not 48, so his blast still reaches whoever struck him. On seeds no pass tuned on (201-400 and 401-600): the rush wins 0 of 1000 on keys and 30 and 24 of 1000 walking straight; the masher dies in 78 and 70 of 200 and is faster only at five times careful's hits; careful clears 198 and 196 of 200 at a median of 1 hit; roll mash 39.4%. Immunity stays at 12: with the parry rule in, 24 ticks gives the rush 34% walking straight. The lesson shows BLOCKED. STRIKE ONCE, EARLY after a blocked orb. Whether 12 ticks feels fair needs a person |
| P7 Docs and the PR | README, package scripts, this file, the agent logs, the PR description | no home paths in tracked files; a clean clone verifies from the README | **landed.** This file and the agent logs are current through round 7 and the second outside read of the opening views, and carry no home paths (grep). The README and the package scripts were read against the tree and needed no change. The PR description was rewritten on 7 December for the work since `eb6a6c9`. `npm run verify` passes in a clean checkout of `ab9d24c` (14 of 14); the one commit after it changed notes only |
| P8 The world | the Hollow as a place under threat worth walking round; the notice; the exit leads to a second place with its own look | a blind first-frame read on three fresh seeds: the reader names at least three things to walk to, finds the way out in 3 of 3, describes the place as meant, and uses no "programmer art" word | **read twice from outside, on `c0468bd` and on the branch's head: the fourth mark missed both times.** Things to walk to and the way out were met both times; the place as meant was met on `c0468bd` and in two of three views on the head, where the Hollow seen cold read as a homestead and not as a place under threat. The first read, three opening views (the Hollow on seeds 41 and 43 with the lesson off, the Timberline on 42): five, five and four things to walk to; the way out found in 3 of 3 (the lane north-east past the staked line; the ruts out east past the arrow post, with the hedge mouth as the way back); the places described as meant ('a woodland ranger's home base against a colossal hollow tree' whose trail someone 'has been marking or cordoning off'; 'a clear-cut logging camp and active land-survey site' worked by 'an organized animal crew'), and the staked line read as the survey 'already encroaching on the badger's front yard'. **Missed:** the reader said a stranger would call parts of every view programmer art: the HUD's black outlines (all three views), the staked line's string as 'a raw line primitive' (all three), the chalk mark and the notice on the trunk as 'flat grey decals', read as crossed swords and a scroll (both Hollow views), Bram's cast shadow as 'a distorted spiky silhouette' (both), and in the Timberline the 'flat, solid-coloured khaki-grey ground' with nothing shading the feet of its stumps, and the bear's 'stiff, flat' back. It put the finish nearest Hyper Light Drifter, by 'a solo developer-artist ... using some procedural or code-assisted passes that haven't been fully hand-polished into unity'. Landed: a second room, the Timberline (a felled wood with a survey camp: tent, sawpit, log stacks, a track, an old oak), with its own ramps and its crew at work; the two rooms are one world (his feet in an open exit take him through; the lane north opens when the Hollow is won; a won room is remembered; R fights the room he is in; the yard gate says it is barred), walked by `node tools/play.mjs travel` with three planted faults. **Merged with the bar not met:** three fresh readers each named the landmarks, the story and the way on, and each called the ground machine-made (grass 'texture fills', stumps 'a spawn pattern', the track 'a filled polygon', puddles 'procedural decals'). Since merged: the Timberline's ground redrawn (cut-over in three tones, ruts with rain standing in them), the Hollow dressed as a place under threat (the staked line, the chalk mark, the notice in three states, the barred lane), grass in ranks of blades, burnt ground with a charred rim, shadows kept by their casters. Each change and the blind read behind it is in `docs/agents/env.md`, rounds 4 and 5. **Round 6, after the outside read:** the things it named were taken one at a time. The staked line is a sagging cord with shade under it; the trunk carries the chalk X alone, as limewash with the bark's grooves through it (the trunk notice is gone); stumps shade their feet; the HUD's edges are the world's ink (a thinner edge lost its blind pair 3 of 3); the Timberline's grass clumps have three tones (won 3 of 3). A fresh in-house reader on three new views (the Hollow on 49 and 51, the Timberline on 51) named six things to walk to in each, found the way out in 3 of 3 and read the X as 'someone has marked this tree, probably to fell it'; it did not name the HUD, the cord or the trunk's mark. **The fourth mark is still missed:** it called the open ground of both rooms programmer art ('flat greens in big soft blobs with stepped edges', 'looks like a noise threshold, not painted ground'; the Timberline's 'flat khaki ... placeholder fill') and the cast shadows of Bram and the scarecrow ('ragged splats'). Not touched: Bram's shadow, the bear's back. **Round 7, the ground by another method: tried, read, not kept.** The Hollow's lower-right meadow was laid by rule (one plain tone, the lee only by the hedges, wear only on the yard and the lane, every value edge in grass teeth, a steadier scatter of clumps) with its mark written first: two fresh readers, one new seed each, do not name that ground. Both named it, and both put it below the untouched ground under the oak ('one flat value with tufts scattered over it' against 'a dense, multi-tone mottled texture that looks worked or painted'). The trial is out of the tree; `docs/agents/env.md` round 7 has it. What those readers took for a hand under the oak is leaf shade from the light pass, not paint; a densely painted floor has not been tried. **The second outside read, on the branch's head** (the Hollow on 63 and 65, the Timberline on 64; seeds, mark and expectation written first): six, six and five things to walk to; the way out in 3 of 3; the Timberline as 'an active logging and land-surveying site', the Hollow as 'a lived-in woodland homestead' when seen cold and 'a home under imminent threat' once the Timberline had been seen. **Missed again:** it names the staked line's cord ('a raw line primitive') and the HUD's outlines in all three views, Bram's shadow ('an automatic skew-and-darken transform') and the pitcher ('unreadable') in both Hollow views, and in the Timberline the 'wide uniform grey-tan ground plane' with no shadows under its figures, the signpost and the 'stiff symmetrical' bear. Round 6's cord and HUD were kept on in-house pairs and did not clear the outside reader. It did not name the Hollow's lawn as unfinished or as programmer art. Nothing it named has been worked on |

Polish as a whole had one more bar: a blind before-and-after on five moments (a shot, a hit, a kill, a parry, a blast)
against `eb6a6c9`, which the new build must win on at least 4 of 5 in both orders. **Met on `c0468bd`:** 5 of 5 with the
old build on top, 4 of 5 with the new build on top (same seed, the moments picked from each build's own event log by a
rule written first; one outside read per order). Grades, old then new: effects 42 to 76 and 42 to 72, world and ground
44 to 74 and 46 to 74, clarity 48 to 72 and 48 to 68, where 100 is Enter the Gungeon and Nuclear Throne and 50 a
competent game-jam shooter. So the build is judged well above the old one and still about a quarter short of those two
games. The moment the new build lost: the blunderbuss shot, whose grey-blue pellet streaks fade over burnt ground where
the old bright pellets held on open grass. Both orders call one thing in the new build wrong in kind: the flash's light
on the ground, 'an oversized translucent disc stamped onto the ground' with a hard edge. The lost moment is not fixed.
The flash's light was redrawn after these reads (round 6: the muzzle lamp smaller, shorter and cream, every banded
lamp's edge broken by a dither fixed to the world's pixels) and won two blind pairs in-house, 4 of 4 each; the
before-and-after has not been read from outside again on that build. After this the only judge is a person playing
with the sound on.

## Ground rules (binding for every agent)

1. Work only inside this worktree. Edit only the directories you own (table below). Need something elsewhere? Say so
   in your report; the lead wires it.
2. `~/ghq/github.com/draphael89/farsick` is a **read-only reference**. Port its plumbing (code structure, renderer,
   loop, tools). Never copy its art, palette values, room art, `refs/`, `out/` or `attempts/`.
3. Plain ES modules, JSDoc types, no build step, no framework, no npm dependencies. `src/core`, `src/art`,
   `src/world`, `src/game`, `src/content`, `src/fx`, `src/ui` are DOM-free: Node must be able to import them.
4. Sim code (`src/game`, `src/world`, `src/content`): no `Math.random`, no `Math.sin/cos/atan2/pow/exp/hypot`, no
   clock. Use `src/core/rng.js` (named streams) and `src/core/math.js`. No per-tick allocation: pools.
5. Time is integer ticks at 60 Hz. A cel's `hold` is in **ticks** (the art kit's docs say ms; here it is ticks).
6. Colour is data: art stores `(ramp, step)`. `src/art/palette.js` is append-only and only the lead edits it.
   `danger` is for hostile shots and attack warnings only; `gold` for "strike this" and Bram's sparks; `scarf` red
   and `blaze` white belong to Bram. Nothing fades by alpha: effects shrink, hollow or break.
7. Finished pixels are never rotated or scaled. Light is smooth and belongs to the renderer; the final frame is RGB
   (no palette snap, no dither on the lit frame).
8. Scratch output (sheets, captures, logs) goes in your own folder under
   `<scratch>/<agent>/`, never in the repo.
9. Headless browser: only Playwright's
   `~/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`
   (or `-1254`), with real GPU flags (`--enable-gpu --use-angle=metal`); assert the renderer string is not software.
   Never `/Applications/Google Chrome.app`. Kill every browser and server you start.
10. No paid image generation, no outside models, no network installs. Do not commit; the lead commits.
11. Console errors and warnings are test failures. A check only counts if a planted fault makes it fail.
12. Never grade your own art by looking at it once. Render the sheet, look at 1x and enlarged, write what is wrong,
    fix the earliest fault, repeat. Say in your report how many passes you made and what is still weak.
13. End every task with a log in `docs/agents/<agent>.md`: what changed; decisions and why; tried and dropped; weak
    spots; **NOT WIRED** (anything built but not connected); notes for the lead.

## Ownership

| Path | Owner |
|---|---|
| `src/art/palette.js`, `src/art/buf.js`, `src/art/rig/`, `src/art/tools/`, `src/world/room.js`, `docs/design/`, `STATUS.md` | lead |
| `src/art/bram/`, `src/art/parts.js`, `src/ui/`, `src/play/` (the glue: cast, game scene, room adapter), `tools/smoke-play.mjs`, `tools/verify.mjs` | lead |
| `src/render/`, `src/shell/`, `src/fx/overlay.js`, `src/main.js`, `index.html`, `tools/serve.mjs`, `tools/headless.mjs`, `tools/play.mjs` | render |
| `src/game/`, `src/content/`, `src/core/` (append-only), `tools/test-sim.mjs`, `tools/bots/`, `tools/proof-combat.mjs` | sim |
| `src/art/env/`, `src/world/rooms/`, `tools/env-preview.mjs` | env |
| `src/art/enemies/` | foes |
| `src/audio/` | audio |
| `src/fx/` (except `overlay.js`) | fx |

## Order of work (addendum 13.1)

1. Foundations: palette, Buf, tools, loop, test handle, grey-box room.
2. Five proofs, pass mark written first: (a) Bram standing in S, E, N at three sizes; (b) outline three-way;
   (c) one clearing in the real renderer in daylight with dappled shade; (d) the living floor with 300 shots and 64
   lights under 4x CPU throttle; (e) grey-box combat on ticks with bots.
3. **The gate:** Bram (idle, run, roll, one swing), the Surveyor, one dressed clearing, one parry and one detonation,
   in the real renderer, read blind. Nothing else is drawn until it passes.
4. The first minute (load to first parry in the Hollow), one stage, the other enemies, the boss, the Fuse.

Counts in the concept are ceilings. Nothing ships standing in.

## Contracts settled at integration (lead)

- **Part tags are local to the art module; the renderer reads a class.** A module publishes `classes` (a 256-entry
  part -> class table from `src/art/parts.js`); the glue hangs it on every Buf it hands over (`buf.cls`). A Buf
  without one uses the renderer's default table in `src/render/pack.js`.
- **The sim owns time, the art owns its holds.** The sim gives a clip name and a tick inside it; the glue
  (`src/play/actors.js` `celAt`) picks the drawing from the art module's holds. The sim never names a cel.
  `tools/smoke-play.mjs` fails when a fixed clip's holds do not add up to the sim's ticks.
- **The grid's dirty rect is inclusive** (empty when x1 < x0); the renderer empties it in place.
- **Painted rooms** come out of `src/art/env/paint.js` in the painter's shape and go through
  `src/play/adapt.js` once: `gx, gy` -> `x, y`, class tables, light kinds, animated sprites on sim ticks.

## Timeline

- 2026-12-06: repo skeleton; art kit and core maths ported; palette v1 (32 ramps); combat v0 written.
- 2026-12-06: Bram drawn (5 views, 32 aims, idle, run, roll, 3 swings, shove, hurt, die), 8 look-and-fix passes,
  lead's eyes only. Foes (Surveyor, dummy, pitcher) drawn and checked. Sim round 1: 15 test groups, 44 planted
  faults caught; parry (94%) and masher hits (9.0/min) outside their bands, round 2 running. HUD. Glue and its
  smoke test. Hollow painted (env), renderer ported (render): reports pending review.

- 2026-12-06 (later): audio and effects landed with their checks (audio unheard; the detonation and the grass fire
  were below the bar, fx round 2 running). Lead: Hollow scene factory (`src/play/hollow.js`), ambient motes
  (`ambient.js`), the first minute (`src/ui/title.js`, `src/ui/prompt.js`, `src/play/lesson.js`), `tools/verify.mjs`
  (every check, one command) and `tools/gate.mjs` (the gate's frames, by a rule fixed before any frame is seen).

- 2026-12-06 (evening): **the real game runs in the browser shell** (`?scene=hollow`). First frame about 0.55 s warm,
  1.5 s cold in the headless browser. Shade fixed from the first in-engine frame: the leaf mask's contract, tree and
  hedge shadows cast from a per-pixel height field (`occluderField`, see below), dry grass lit as ground. Effects
  round 2 (a detonation that is not a disc, fire as a ragged front) and sim round 3 (the crowded Surveyor fires,
  `interact`, exits, the safe yard, `powder_clear`) merged; `scuff` and `powder_clear` now have an effect, `scuff` a
  sound. `node tools/verify.mjs`: all ten checks pass.
- 2026-12-06 (evening): **animation compared with FARSICK, blind** (Gemini, two reads, order swapped): FARSICK 86 and
  84, MUZZLE 45 and 38. Cause: Bram is one standing pose per view slid by offset tables, on 4-7 px legs; FARSICK
  types a whole pose per cel per view. Proof of the fix in `src/art/bram2/` (run and first swing facing E as typed
  poses, legs 4 px longer). **The gate is held until Bram is re-posed**, because re-posing him voids its frames.
- 2026-12-06 (night): **Bram re-posed.** The proof was read blind against the old Bram, order swapped, the win rule
  written first: old 29 and 34, new 62 and 69; both reads would ship the new one. Folded into `src/art/bram/`: he
  stands 33 px (hips at y -11), the fight plane rises from 10 to 14 px to cross his chest (`chestLift`), and a clip is
  whole typed poses per cel per view (`views/<view>.js`) on one shared beat (`views/beat.js`). Typed so far: run and
  first swing facing E and S (the swing is now a chop down across his front). Silhouette change per cel, body only:
  run E 39% (was 24%), run S 34% (was 17%; FARSICK's measures 35%), swing E 49%. One mark missed: the swing's mass
  travel is 30% of his height against a 35% mark taken from FARSICK, whose art carries the root travel the sim
  carries here (6 px). The roll is a 19 x 17 wheel with the cleaver whirling; the death is six cels and his weapons
  end on the ground. Look-and-measure tool: `node src/art/tools/bram.mjs sheet|motion`.
- 2026-12-06 (late night): **every fighting clip is typed in all five views**: run, the three swings, hurt and shove
  (one worker per view per round; marks set first; sheets read by the lead only). Silhouette change per cel now runs
  32-49% for swing one, 37-46% for two, 42-56% for three (the fallback gave 20-35%). The three swings are three
  silhouettes: a chop down, a backhand up onto the toes, a high wind-up into his deepest crouch. West-side swings are
  true mirrors. Seen from behind the arc is drawn under him; its last flecks never touch him.
- 2026-12-06 (night): **the gate ran and failed.** Twelve seeded frames at `aa294f3`, read blind by Gemini in two
  sets of six. Set A: hero found 6 of 6 (within 9 game px). Parry read 0 of 6: the reader found every gold shot within
  a pixel and called it "dodge", and called every pink orb "strike back" ("a classic Cuphead-style pink parryable
  ball"; the gold one "reads as hot/unblockable hazard"). Art: it did not say "programmer art" but it said the same
  thing in other words, "strong hand-pixeled set pieces colliding with raw programmer/engine FX", so that mark is
  missed by meaning. Set B timed out unread (two calls were run at once); with 0 of 6 the parry mark could not be
  reached, so it was not bought again. The reader's three hurts: white smoke blobs and grey splatters that swallow
  Bram's head and the dummy's number; a soft radial glow on the shots, and a gold shot that is small and shares its
  hue with fire and embers; blotched dark grass against a flat lime slab, and tile seams in the bottom canopy.
  Frames, the read, the truth and the scorer: the lead's deliverables folder, outside the repo (`gate-1`).
- 2026-12-06 (night): **the two shots are turned round** (lead's decision, `99725c3`). Three repaints were screened
  blind in one call; all three read the right way; the pale ball in a gold ring was read surest (85 in 100, against 75
  for a gold ball and 55 for a pink one). The shot to dodge is a magenta burr with a dark heart and eight spikes; the
  shot to strike is a pale blue-white ball, bigger, inside a turning gold ring. Gold now means the ring, never a
  shot's body; the ball is the colour of the slug it becomes. Shots carry low emissive, so no soft halo. The screen's
  frames and read: the lead's deliverables folder, outside the repo (`shot-screen`).
- 2026-12-06 (night): **David: "Let's make sure the enemies have plenty of animals too - shouldn't just be robots."**
  The concept's four enemies were all constructs. Three become animals (`ef85ec2`, spec in
  `docs/design/combat.md`): the Bulwark is a boar behind the iron shield, the Defoliant Intern a rat under the tank,
  the Cinder Bailiff a hound in a plum trench coat. The Surveyor stays a machine. Every Authority animal wears a brass
  badge and a band of the Surveyor's teal. Four fur ramps appended (`hide`, `dun`, `fawn`, `flesh`). In flight: art
  for each (one worker each), their rules in the sim (one worker), a rook notary and a fox Commissioner named for later.

- 2026-12-06 (night, later): **after the failed gate.** Ground and canopy round 3 merged (`4620f35`, `8c63e8e`): a
  256 px leaf mask of lobed clusters, shade that thins to nothing on the lawn, blade clumps and tongues across the
  meadow's tone bands, and hedges no longer cast sun shadows (that was the 48 px seam). Bram stays readable inside
  his own blast (`ae30366`): the bloom veil rolls off with its own brightness and is cut to a quarter over actors,
  and the swing's arc is drawn behind his head. The burr casts no ground light and the ball only a 12 px touch
  (`8f74910`). Effects round 4 (smoke and dust as typed cels in place of the computed blob) is still out.
- 2026-12-06 (night, later): **three animals are drawn; none is in the game yet.** The rat Intern (`1912300`,
  `39bfea0`; 200 frames), the hound Bailiff (`8356035` to `ee7c69d`; 280 frames) and the boar Bulwark (`6354883`;
  232 frames): every clip in five drawn views, twelve look-and-fix passes each by its painter, gates with planted
  faults in `src/art/enemies/check.mjs`, logs in `docs/agents/{rat,hound,boar}.md`. The clip tables in
  `docs/design/combat.md` are frozen; the Bailiff's fire holds are 2, 12, 2, 12, 2, 8. Their rules in the sim are a
  separate worker, still out.
- 2026-12-06 (late night): **the animals fight.** Sim round 4 merged (`3341a04`; 28 test groups, 128 planted
  faults): the Bulwark plants and slams a sector and his shield stops pellets and the blade from the front; the Intern
  drips oil, whistles and blows; the Bailiff keeps his distance, vaults low props and fires three shots, the third to
  strike back. Wired into the room (`b4972dd`): `?cast=bulwark,intern,bailiff` spawns them, animals' bodies lie where
  they fall, `tools/smoke-play.mjs` checks every cel's hold against the sim's tables and fails on a planted wrong
  hold. Effects round 4 merged (`fd203b5`): smoke, dust and scorch are typed cels. Open ruling: the Bailiff does not
  vault the Hollow's hedges (they are walls; he vaults only low props).
- 2026-12-06 (late night): **the animals read blind** (one outside read, Gemini). Species were named right (boar 95 %
  sure, rat 90, hound 85). Quality out of 100: Bram 76, boar 66, Surveyor 58, rat 48, hound 38; "not ready to ship".
  The hound's pistols read as knives, his NE view as his N view, his whistle's warning vanished into the plum coat;
  the rat's tank read as a striped hat from the front and swallowed him from behind; both deaths read as smears.
  Sheet, brief and read: the lead's deliverables folder, outside the repo (`animals/blind-read`). Round 2 of the hound and the rat is out.
- 2026-12-06 (late night): **David: "Let's improve the combat polish and juice. Treat enter the gungeon and nuclear
  throne as the gold standard. Grade the current combat from 0-100."** New tools: `tools/clip.mjs` records a seeded
  fight tick for tick with an event log; `tools/strips.mjs` cuts tick strips round named events
  (`tools/feel-moments.json`, `-more.json`; the reference fight is seed 21, 1200 ticks, cast bulwark, bailiff,
  intern, surveyor). The outside grade of the build at `fd203b5`, from six strips and the feel numbers: **46 of 100**
  (gun 34, melee 46, enemy reaction 48, kills 42, blasts 54, hero hurt 40, enemy warnings 44, clarity 56). An
  earlier read of the build before the smoke merge, with cell labels one tick early, gave 38. Both reads and the
  strips: the lead's deliverables folder, outside the repo (`juice`). A model cannot grade feel in the hand: the grade is from frames and
  numbers.
- 2026-12-06 (late night): **the juice pass, pass mark set before the first edit.** The same fight, seed and moments
  as the baseline, read blind (files a and b, no word on which is newer), twice with the order swapped: the new build
  must win both times on gun, melee, enemy reaction, kills and blasts, and must not lose on clarity; the effects
  check's limits (hero cover, smoke budget, number clear of smoke) pass unchanged. Two halves. A: effects, glue,
  render and camera with the sim untouched, so the comparison is on identical ticks. B: the feel numbers. Gate 2 is
  held until the juiced build, then run once on unseen seeds; the build before the pass is `80eb397`.
  A, the lead's part (`c81a444`): the strike-back holds Bram in his contact drawing through the stop and has no
  screen veil; a hit on Bram is white for 3 real ticks (the freeze held it for 15), then he blinks while he cannot be
  hurt, and the shot breaks on him; cleaver hits throw more sparks and scrape dust; 16 bodies lie two minutes; flash
  lights and the glow fall off in hard bands (two reads called the smooth halo wrong in kind for pixel art).
  More of A since (lead): a blow rattles the Surveyor's aim line while he is white (`a2a6d2d`); the cleaver's
  contact burst sits on the far side of the body with a bar star and 2 px sparks (`8115661`); the hound's shot is
  drawn from just ahead of his pistol's muzzle for six ticks, then on its aim line (draw only, `c840c0d`). Burnt
  ground was tried one step darker (`1e6dc15`) and put back (`f552ba7`): the measure that chose it compares palette
  colours before light, and the second blind read said the near-black char loses Bram's dark legs in a lit frame.
  B, the feel numbers (merged after the comparison, `407c345`): knockback 6/18 -> 10/24, a kill 20 -> 28, a slug
  4 -> 10; a hit on Bram freezes 4 ticks (was 7) and shoves him 12 px over 8 ticks. Roster of 20 seeds before and
  after: every fight cleared, nobody dead, unfair or trapped; mixed careful 9.0 -> 9.9 s.
- 2026-12-06 (night's end): **merged into the pass.** Rat round 2 (`062cfa2`, 13 passes: a cream tin worn low on
  straps, a hose, a 17 px lying death with the tank in halves) and hound round 2 (`dc6661d`, 15 passes: indigo coat on
  a new `indigo` ramp, brass pistols 2 px thick, a 3x3 whistle off the coat, ears flung up as flaps, NE its own view,
  a hound lying on his side). Neither has been read by an outside eye yet. Their own weak spots: the rat reads as
  "rat with a pack" from the front and the tin is as wide as he is from behind; the hound's pistols are faint on
  straw, his vault ears lean towards horns from the front. Effects for the ranks (`dc80b23`, 10 passes, new
  `src/fx/ranks.js` and `cels-ranks.js`): the boar's slam has a dashed ground sector for its whole wind-up, a pale
  flash, clods and a crack that stays; the shield a spang; the rat's oil blots, steam and a tank that bursts into
  drops and shards; the hound's whistle rings, pistol stars and a vault kick; the effects check now fails if a sim
  event is neither drawn nor listed with a reason (52 emitted, 36 drawn, 16 listed). Its weak spots: the slam's flash
  is speckled over burning straw, the tank's pieces are hard to find in a busy fight, the crack hides under smoke, the
  vault was checked only on the sheet. The merge had left the Surveyor's fire puff inside a line comment: repaired.
  **Ruling: the Bailiff does not vault the Hollow's hedges.** The vault is for a fight room's low props; the Hollow
  is the safe yard.
- 2026-12-06 (night's end): **the gun, blasts and kills, and audio round 2 merged; half A is whole.** The gun
  (`30e39a3`, 11 passes, `src/fx/gun.js`, `cels-gun.js`): a white flash typed at 0, 22.5 and 45 degrees (116 px of
  near-white on tick 0, gone by tick 6), pellets with a 2x2 white head and a tail, hit stars capped per shot, a casing
  that bounces and stays (newest 96), two small muzzle puffs, and the powder cloud as 6-10 separate puffs. Its miss:
  the seven pellets spawn under 2 px apart, so they read as one bar until t+5 (the sim's spread; not touched). Blasts
  and kills (`2493f16`, 10 passes, `src/fx/blast.js`, `kill.js`, `cels-boom.js`): a blast opens on a white core for
  two ticks (glim, held to those ticks by a check), then typed fireballs, a ring that ends at the sim's reach, ember
  streaks, small puffs and a scorch that stays (newest 24); a kill is a 16 px pop and 6-10 scraps in the body's own
  materials that stay (newest 128), no blood. Its weak spots: the pop is held through the hit-stop, scraps are small
  at 1x and vanish under bushes, the bloom softens the core. Audio round 2 (`ea6c0f1`, `33e22f3`): ten sounds for
  the ranks, the low end of gun, kill and blast routed round the main compressor (gun peak -4.6 -> -2.0 dB), and a
  check that every one of the sim's 52 event types has a sound or a reason for silence. **Every gunshot now touches
  the soft ceiling, and pile-ups pass full scale before it catches them (+1.1 dB in a real fight): nobody has
  listened, and that needs ears.** WAVs: the lead's deliverables folder, outside the repo (`juice/audio`). Camera (lead, `256a213`,
  `2059b45`): gun 4 px, light blow 1, third 3, kill 3.5, strike-back 3.5, hurt 4, blast 3.4-6; shake is
  trauma^1.5 x 7 (under trauma^2 x 5 nothing below a shove moved the screen). In the reference fight the camera is
  off centre on 360 of 1,200 ticks (was 236), 2.4 px on average (was 1.7). These numbers are set by the standard, not
  felt: they need hands.
- 2026-12-06 (after the merges): **the blind before and after: half A passed in both orders.** The same fight,
  seed and six moments, baseline `fd203b5` against `2059b45`, files a and b with no word on which is newer. Order 1
  (a = before): b wins all eight parts (gun, melee, enemy hit reaction, kills, explosions, the hero's hurt, enemy
  attacks, clarity); before 35, after 70. Order 2 (a = after): a wins all eight; before 38, after 70. Pairs, briefs
  and reads: the lead's deliverables folder, outside the repo (`juice/ab`).
  After those reads (`53f858b`, `f552ba7`): the hurt ring and shards in Bram's scarf red (both reads called the
  danger-coloured ring a collision with hostile shots; the amendment that allowed it is withdrawn, and `danger` is
  hostile shots and attack warnings only); the slam lands as a band that runs outward (the filled wedge swallowed
  Bram's flash); scraps and shards at rest two steps darker; camera tails shorter (gun 4 px over 5 ticks, kill 3.5
  over 5, blast up to 6 over 8); a struck enemy shudders 1 px through its hit-stop; the audio's open filter clamped
  to the device's ceiling (a 24 kHz device logged a warning on every hurt); the burnt ground tried darker and put
  back.
  B merged (`407c345`). The merge showed two things in the tests, both repaired (`1c355fa`): the heap probe's roll
  and shove had been swallowed by a line comment, and its planted-garbage control was missed two runs in five (a
  scavenge inside the 500-tick chunk took the garbage out of the reading; the probe now runs with a 16 MB young
  generation and held seven runs in seven); the smoke test's animal fight depended on a script that stands in the
  open surviving on 6 hp (it died at tick 654, was 1,045), so that fight now keeps its hero alive.
  A body on the ground is drawn half way down to step 1 in its own colours (`dc8a3dc`; a sprite's tint may now be
  `['own', step, amount]`).
- 2026-12-06 (later): **the third blind read: the final build against the one graded 70.** `dc8a3dc` against
  `2059b45`, six pairs of the same kind of moment (the fights are no longer on the same ticks), order drawn at
  random. The final build wins the gun, melee, enemy hit reaction and kills; it LOSES the hero's hurt and the second
  after it (48 against 55), enemy attacks and warnings (53 against 59) and clarity (51 against 63). Overall 59
  against 56. The cause of all three losses was the lead's own fix after read 2: the blink at 0.85, three ticks on
  and three off, is the white of a hit ("hit ten times in a row", aim and facing gone on half the ticks). Reads 1 and 2 had
  seen no blink in the old flicker (0.6 on every second tick); read 3 saw it and could read him through it.
  **The same judge gave `2059b45` 70 twice and 56 here, on other moments: its absolute grade moves 14 points between
  calls. Only the order inside one call carries weight.** Pairs, brief and read:
  the lead's deliverables folder, outside the repo (`juice/ab-final`).
  After it (`ee59e37`, read by nobody outside): the blink is a lift of 0.6 that keeps his colours, three on and
  three off; a dying body is drawn dark from its first tick (it stood 8 ticks and more in live colours); the slam's
  ground warning keeps a thin outline between pulses (it went out for 40 % of the wind-up).
  The reference fight on the final build: camera off centre on 468 of 1,200 ticks, 2.3 px on average, in a busier
  fight than before (30 blows, 15 blasts, 5 hurts against 21, 12 and 3). Strips, two whole frames and the fight
  before and after as video: the lead's deliverables folder, outside the repo (`juice/final`).
  What the three reads still fault, not done: the slam's warning and the aim line share the shots' magenta (kept:
  the palette rule; all three reads wanted another hue); the dying hound stands upright 8 ticks before he falls (the
  clip's holds, frozen in combat.md); the slam's landing is a flat two-tick shape with little dust; a kill is not far
  enough from a hit (no ground mark under a body); sparks sit on the body where they should leave by its far side; no
  enemy squash or lean; the seven pellets read as one bar until t+5; the hurt freeze of 4 ticks was called light by
  one read (7 with no knockback was called a hitch by the same read). Feel numbers are set by the standard and by
  bots: nobody has played them.
- 2026-12-06 (last): **gate 2, half read: hero 6 of 6, strike-back 6 of 6, the art mark missed again.** Twelve
  frames from seeds 15-26 at `ee59e37` (seed 14 never met the rule). Frames 01-06 read blind: Bram found in all six
  (within 9 game px); the pale ball in its gold ring called "strike back" and every magenta burr "dodge" in all six
  (gate 1: 0 of 6). The reader ruled out a tool or AI, guessed "a skilled solo developer or tiny 2-3 person indie
  team" and named Unsighted and Sparklite, but called a blast "mismatched, stacked programmer-particle explosion
  VFX": the art mark is missed by meaning, as at gate 1, and now on the effects alone. Its three hurts: fire and
  char swallow Bram and enemies standing in them (frame 1); a blast piles soft fireball discs, a dotted arc, a 1 px
  ring and flame sprites with no common line weight (frame 2); a white-flashed enemy, the white cleaver arc and the
  pale hit star fuse into one white clump (frame 3). **Frames 07-12 were not read** (the session was wrapped up
  first), so the gate is not passed and not finished. Frames, truth, read and score:
  the lead's deliverables folder, outside the repo (`gate-2`).

## Contracts added at the browser integration (lead)

- **`occluderField`** (`{ w, h, height, id }`, one byte each per room pixel) rides beside the rect `occluders` from
  `src/art/env/paint.js` through `src/play/adapt.js` to `src/render/room.js`. Trees and hedges cast from it, so a
  shadow keeps its caster's outline; props stay rects. Casters above z 80 are cut off by the sun ray's length.
- **The leaf mask is the renderer's** (`src/render/dapple.js` `dappleMask(seed)`: 0 = gap, 1..255 = cluster id); the
  env painter supplies only the 8 px coverage map (`dappleCover`). The painter's own `dapple(seed)` is unused.
- **A hit flash is light, not paint.** Every actor flashes to the top of `blaze` for 2-4 ticks; rule 6 ("blaze
  belongs to Bram") governs authored pixels only.
- **Past a room's edge the finished picture is mirrored** (`src/render/shaders/post.js`, the resolve pass): a kick or a
  shake shows the room again, sprites and light included, never the void; only along an axis where the room fills the
  view, so a room narrower than a wide window still stands between plain bars. The floor's own mirror in `gbuffer.js` alone
  left a dark strip wherever hedge sprites edge a room (found by the gate-4 reader).
- **The sim owns `interact`.** The lesson no longer switches the pitcher; `room.safe` is set by the Hollow factory
  (`src/play/hollow.js`). A fight room must set `sim.canLeave = false` at its start; the shell changes rooms on the `exit` event (`src/shell/app.js`).

## Gaps (what is not done, not proven, or below the bar)

- **Gate 3 passed on all three marks on `c0468bd`; gate 4, on the round-6 build, passed the two counted marks and
  missed the art mark**, each judged by one outside model family from stills. Gate 1 failed (parry 0 of 6, art mark
  missed by meaning, half unread) and gate 2 was half read with the art mark missed. Gate 4 used seeds 43-60; a fifth
  run needs seeds from 61 up. The miss is two effects: the smoke puffs ('placeholder sprites') and the blast's thin
  red ring ('a temporary debug radius'). The rest of what the readers fault is in the P4 row and is not fixed. Any
  change drawn over Bram, the shots or the blast voids a pass until it is read again.
- **The opening views miss their fourth mark from outside on the branch's head.** The outside reader names the
  staked line's cord and the HUD's outlines (all three views), Bram's cast shadow and the pitcher (both Hollow
  views), and in the Timberline the flat ground with no shadows under its figures, the signpost, the bear and the
  slash bank on the right edge. Round 6's cord and HUD were kept on in-house pairs and did not clear it. None of it
  has been worked on since the read (`docs/agents/env.md`, last section).
- **In-house readers still call the open ground of both rooms machine-made; the outside reader names the
  Timberline's and has never named the Hollow's as a fault.** Six rounds changed its tones; round 7 laid one region
  of the Hollow by rule (a flatter lawn, one repeated clump) and lost its own mark in both frames. What those readers
  credited under the oak is leaf shade from the light pass, not paint. A densely painted floor has not been tried,
  and whether it would cost the fight is not measured.
- **Cast shadows are named second in every opening-view read** (Bram's 'bigger and blobbier than the figure', the
  dummy post's 'a blob with prongs', leaf shade read as 'shadows with nothing to cast them'). Not touched since
  round 5.
- **Bram's animation: the fighting clips are typed, three things are not.** Idle is still the standing pose breathed
  by offset tables; the roll's dive and rise are generic crouches; the lying death is one drawing for every view. The
  shove's barge is the weakest typed pose. No blind read has scored the folded-in Bram against FARSICK: the 62-69 was
  against the old Bram, which that same judge scored 4-10 points lower than beside FARSICK.
- The Surveyor's animation is untouched: a small tell (the aim line carries it), feet planted through `aim`, tilted
  head maps that read as jagged. Its legs go on the last death cel, but it is dissolving by then (ticks 18-30).
- Proof (a) (three sizes) was not run. Proof (b) (outline three-way) is folded into the gate's captures.
- Combat, round 3, held-out: the masher still takes 9.6 hits a minute (band 4-8), and a lone Surveyor fires twice in
  only 50% (melee) and 12% (reader) of fights against a 90% mark: it dies first. Hp, stun, slug damage and the bots
  are the lead's levers and have not been pulled. Open choices: `lensNear` 24 or 28, `tokenHold` 60 or 90.
- Shade: the leaf clusters read a little regular; the open lawn keeps a 0.1 floor of leaf cover.
- Effects: the smoke and the scorch are computed blobs (a density field against noise) where FARSICK's are typed cels;
  three rounds of tuning swung between stones and white cotton. Round 4 retypes them. The blast's first tick still
  reads as a sticker star; a blast costs 0.14-0.35 ms; the blast's light whitens Bram for 2-4 ticks.
- The animal enemies are in the room and fight by their rules; their blows and warnings are drawn and sounded. The hound and the rat scored 38 and 48 blind; round 2 of both is merged and has not been read
  from outside. The boar's shield notice is noise and his NE view is close to N. The sim worker's balance notes are not applied (Bulwark 140 -> 240 hp, Bailiff
  band 110-140, Bailiff stun 16 -> 48).
- Audio has been checked by rule and never heard by anyone.
- Perf figures were taken on a loaded machine and are void; the per-tick allocation budgets are not met.
- Only one outside model family (Gemini) has judged anything. Codex is back above its quota floor and was not used.
- Pickups, the Live Fuse, stages and the boss are not built. There are two rooms and one walk between them.
