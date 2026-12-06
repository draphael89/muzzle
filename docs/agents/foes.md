# foes: the Theodolite Surveyor, the practice dummy, the pitcher

Agent: foes. Owns `src/art/enemies/` only. Date: 2026-12-06. Nothing committed (the lead commits).

## What changed

- `src/art/enemies/surveyor/`: `kit.js` (tones, part ids), `maps.js` (every typed map), `views/{s,se,e,ne,n}.js` (per-view standing
  joints and direction vectors), `clips.js` (holds and per-cel offset tables, the die sequence), `figure.js` (assembly and clean-up),
  `index.js` (module interface, the load-time hold check against the sim's timings, sockets, contact shadow).
- `src/art/enemies/dummy.js`: the practice dummy (one facing, idle / hit / blast, socket `body`).
- `src/art/enemies/pitcher.js`: the pitcher (one facing, off / on / wind / throw, sockets `spout`, `bell`).
- `src/art/enemies/check.mjs`: the checks (`node src/art/enemies/check.mjs`), with planted faults.

## The written figure

(Planned in my working notes before the first map; written up here at the end. The clip-in-words comments in `clips.js` were
written above each table before its numbers.)

**Who:** a walking survey instrument of the Briarwood Land-Clearing & Zoning Authority. A clerk who has already filed the paperwork
on your meadow: deadpan, officious, slightly ridiculous on its stilts, genuinely threatening when it plants its feet and rises.

**Known at 1x by:** (1) a boxy instrument head with a carry handle on top and one telescope barrel along the facing; (2) three long
splayed legs with brass knee clamps, much taller and thinner than the badger; (3) one lens, round and dark at rest and magenta when
it is about to fire.

**Materials:** patina body (owned hue, three tones L .58 / .44 / .30), brass trim (two tones, bands, dial ring, clamps, objective ring,
handle, plumb bob), iron (spike shoes, spindle, seams), dark glass (oil 2 rim, creek 3 glass, one steel 5 glint), paper (the punched
inspection tag). 11 colours at rest, 13 with the hot lens.

**Size:** 39-40 px tall standing, 26-28 px across the feet (badger: 30 px, stocky).

**What each facing shows:** S: the barrel end-on as a big round lens in a brass ring, the vertical circle edge-on on the left, two
front legs splayed at the camera and the rear leg behind the plumb bob. SE: the front face turned right with the lens on its end,
the instrument's right side and its circle (foreshortened) on the left. E: profile: the barrel runs through the centre of the
graduated circle and out past the housing to the objective; the rear leg trails. NE: the back face turned left, the objective
poking up past the top corner. N: the back of the housing with the eyepiece stub, circle edge-on on the right, tag on the left, the
rear leg now nearest and straight at the camera with both front legs splayed away. W side = mirror of E side (circle and tag swap
sides; accepted, nothing is handed).

**Clips in words:** written as comments above each table in `surveyor/clips.js` (idle, walk, plant, aim, fire, rest, hurt, stun,
die), cel by cel, before the numbers were set.

## Decisions and why

- **Head = three typed parts** (housing, barrel with the lens, collar) plus a plate. The barrel is separate so the draw tube can run
  out (`*_ext` maps), the lens can heat by a glyph swap (danger never typed in a map), and idle can "scan" by sliding the barrel.
- **E view is a real theodolite**: the vertical circle sits on the trunnion axis with the barrel through its centre. Passes 1-2 had
  the barrel behind / on top of the housing in the housing's own tone and the profile read as a plank or a hat brim.
- **Legs:** `limb` spans, half-widths 1.5 / 1.35 / 1.15 tapering to 1.0, uneven left and right, so a leg is 2-3 px wide everywhere
  and only the spike shoe's tip is 1 px. Near legs patina 6 / 4, far legs patina 4 / 2 (one whole tone darker). Brass 2x2 clamp at
  every knee (a real tripod's leg lock).
- **Thin-bone lint allowance:** stated and enforced in `check.mjs`: lone pixels under 2.5 % on the standing idle (it measures 1.46 %
  worst), under 4 % on posed cels (measures 2.02 % worst). Spurs are allowed up to about 7 % because spike tips and shoe ends are
  legitimately single (measures 6.8 % worst, all on feet and debris; checked by listing them). The only lone pixels at rest are the
  lens glint, the lens rim corners and the tag's punched hole (listed by part id during pass 9).
- **Motion is facing-relative integer offsets** (`f` along the facing, `s` to its left, `u` up) through each view's whole-pixel
  `fwd`/`side` vectors (SE = [1,1], NE = [1,-1]). Knees take half of the hub and foot motion, truncated toward zero. Every number is
  typed; nothing interpolates between poses. Per-view overrides are supported (`v.fix[clip][cel]`) but none were needed yet.
- **Walk:** a planted foot slides back exactly 4 px a cel (0.8 px/tick x 5 ticks) so it stays put in the world; one leg is in the air
  per cel (rear on 0-1, right on 2-3, left on 4-5); the hub sinks 2 on each lift-off and the head rides rigidly with it (a first
  draft had head and hub offsets that cancelled, freezing the head). Diagonal views (SE, NE) use their own gait table, 3 px per axis
  a cel, assuming the sim's 0.8 px/tick is the same on diagonals; `check.mjs` measures planted-foot drift (worst 0.73 px).
- **Die is read as six cels** (holds 6, 4, 4, 4, 5, 5) with the sixth held by the game (`holdLast: true`). If the lead meant a seventh
  cel with its own long hold, add one remnant cel.
- **Radial splay (plant, stance) is foreshortened**: x by `out`, y by `out/2`, so feet stay on the ground plane and do not sink
  below the ground line (pass 7 fix).
- **Aim:** head rises on an iron spindle 2 / 4 / 6 / 8 px and draws back 1 / 2 / 3 / 3 px against the facing; the silhouette gets
  taller every cel; draw tube out from cel 1; `danger` on the lens on cels 2 (warm: danger 3 glass) and 3 (hot: danger 5 glass,
  danger 3 rim). In N and NE the rise is not cancelled by the draw-back (per-view `fix`). In N the lens faces away, so no danger shows
  in N (the ground warning carries it there). Measured bounds (w x h) per aim cel: S 35x39, 35x42, 35x45, 37x46; SE 34x41 .. 36x48;
  E 36x40 .. 38x45; NE 34x41 .. 36x47; N 35x40 .. 37x46: the height grows every cel, the width only on cel 3. Plant: width 31, 33,
  35 (S) and 32, 34, 36 (E), height drops. Danger px on the body: aim cel 2: S 5, SE 1, E 3, NE 2; cel 3: S 16, SE 9, E 6, NE 5, N 0.
  The E/NE hot lens is small (5-6 px) even after cheating the objective's glass face toward the camera; the addendum says body tells
  need to be far bigger, so the ground warning and the aim line must carry the tell in those views.
- **Fire:** cel 0 the head is already 4 forward and down on its collar (from 8 up and 3 back: a 9 px drop and 7 px forward in one
  cel, no in-between); cel 1 recoil; cel 2 settle into the stance.
- **Hurt vs aim:** hurt is low, tilted (askew housing, E barrel pitched up via `E_up`), thrown back against the facing with one front
  foot kicked up; aim is tall, level and still. No flash painted (effects own it).
- **Die:** the legs do the splits while the housing tips off: c0 held askew pose; c1 legs burst out, spring and page fly; c2 plate
  sinks 14, housing tipping; c3 plate on the ground, legs flat, housing about to land; c4 housing on its side, legs broken short, page
  down; c5 (held) only the housing on its side, dead lens. No cel drops the head more than about 9 px (onion `die` E). One object
  (the housing) remains, per addendum section 6.
- **Tilted housings** (`HOUSING_ASKEW`, `E_up`) were drafted with a one-off stepping script (scratch `shear.mjs`, not in the repo),
  pasted as typed maps and corrected by hand: the E dial kept round (a circle stays a circle when tilted), the handle re-stepped.
- **Contact shadow:** turf 2 (the floor's own shade), a 3 px dab under each planted foot (none under a lifted one), a low patch
  under the plate; after the fall it lies under the housing.

## Pass log (Surveyor)

1. First S/E/N/SE/NE standing. Reads "instrument on a tripod" in black at 1x. Faults: legs drop to 1 px on diagonals (spider), E
   barrel hidden behind the housing, housing a plain box.
2. Legs widened to 2-3 px. E barrel moved in front, longer. Now E reads as a plank / brim: same tone as the housing.
3. E redrawn as a theodolite: dial on the trunnion with the barrel through it, brass rings, objective flare. Legs moved to mid/dark
   tones: E reads. But N fades 7.6 % into hedge shade.
4. Legs back to patina 6/4 near, 4/2 far (N shade loss to 0.6 %). Tag moved off the housing side onto a 3 px string with a punched
   hole (it read as a beige paw). SE lens enlarged to a 3x3 glass with a ring.
5. Enlarged look at SE / NE / N / E. E far front leg pulled out from under the near one. Accepted the box housing in S/N/SE/NE
   (see weak spots).
6. All clips first draft. Aim reads (spindle rise, heating lens). Faults: planted feet 5-6 px below the ground line in E (splay not
   foreshortened), crab legs from too wide a stance, die drops the housing ~20 px in one cel and the plate lands off the ground.
7. Splay y halved; stance out 4 / hub -3; aim and fire retuned to it. Onion: walk feet trace clean triangles (planted slide, lifted
   arc); fire head path one jump forward then back.
8. Die rebuilt as "the splits": the head descends 4-9 px a cel on a clean path (onion `die` E/S), remnant alone at the end.
9. Lint read: idle lone pixels 3.5 % from 2x2 clamps, shoes and the bob mixing two brass tones in single pixels. Clamps, shoes and bob
   re-typed so each brass tone pairs up: idle 1.46 %, worst posed cel 2.02 %.
10. Contact shadow added; first gate and onion sheets.
11. Review round (an advisor read the transcript; it did not see the pixels): idle feet slid 1 px (`out` dropped from idle; a check
   now fails if idle feet move); diagonal walk skated (own gait); the walk head was frozen (now rigid on the hub); the E eyepiece was
   glyph `E` and turned magenta with the hot lens (now iron); the swapped danger glyphs lost their lens part and clean-up ate the
   warm lens in E (danger glyphs protected); the E and NE hot lens enlarged; die cel 3 dropped 13-16 px to cel 4 in SE / N (cel 3
   height fixed, now 10 px on the socket, 8 px on the housing's base); N aim barely grew (draw-back cancelled the rise; per-view fix);
   the shadow's centre patch read as a floating bar (rounded, smaller). Looked at the gate static, aim in all five views, hurt, stun
   and the die onion in SE after it.

Dummy: 2 passes (gap between pot and sack in the whip cels: a broom-handle neck added; spring rows filled so the coil is not a
dotted chain). Pitcher: 2 passes (bell cord added so the bell stays hung when it swings; valve stem filled when it pops).

## Pass marks

| Mark | Result |
|---|---|
| Each module imports in Node with no DOM; `frame` for every clip, cel, facing 0..7; two bakes identical | PASS: surveyor 256, dummy 72, pitcher 64 frames; two fresh module instances hash identical (frames + sockets) |
| Cel counts and holds match the table; a check throws at load | PASS: `surveyor/index.js` throws on any mismatch (planted: aim 10,10,10,10 -> caught). Pitcher holds also checked at load. die = 6,4,4,4,5,5 with `holdLast: true` |
| Surveyor lint: <= 16 colours | PASS: 11 at rest, 13 worst |
| lone pixels < 2.5 % (thin-bone allowance stated) | PASS on the standing figure (1.17 % worst view); posed cels up to 1.81 %; allowance 4 % on posed cels, spurs ~6.4 % from spike tips |
| brass <= a third of opaque pixels | PASS: 29.0 % worst cel (die debris); about 20-25 % standing |
| zero danger outside the last two aim cels | PASS: danger found only in aim:2 and aim:3 (S, SE, E, NE); planted danger pixel caught |
| zero pixels above L .78 | PASS; planted white pixel caught |
| fade-into-ground <= 10 % on all three grounds in every authored view | PASS: checked on every cel of every authored view, worst 5.0 % (stun:1 E) |
| onion sheets for walk, aim, fire, die: clean arcs, no nudged copies | Mostly (planted-foot drift gate: 0.73 px worst): die and fire paths clean; walk feet trace slide-and-arc triangles; aim head path straight up-and-back (the action is a rise). See weak spots for walk S/N |
| >= 8 look-and-fix passes, weak spots stated | 11 passes on the Surveyor, logged above; weak spots below. No other eye has seen the pixels (the advisor read code and numbers only) |

## Tried and dropped

- Barrel behind the housing in E (hid the telescope); barrel on top in the housing's tone (read as a brim).
- Dark legs (patina 4/2 near): head became the light mass but legs faded on hedge shade.
- Tag hung straight off the housing side: read as a hand.
- A hard 7 px-per-cel death fall: impossible from 30 px in 4 cels without a supported collapse, so the legs now carry the body down.

## Weak spots (honest)

- **The housing is still a box with a handle in S, SE, NE and N.** Only E really shows theodolite construction (dial on the trunnion).
  A real theodolite's U-standards (two uprights with the barrel between them) would sell S and N; I did not get to it.
- **SE and NE are real three-quarter drawings but plainer than S/E**; the circle on SE's left face reads as a brass edge, not a dial.
- **Walk in S and N:** motion toward the camera is shown only by vertical foot slides; feet do not grow or overlap, so the front/back
  walk is weaker than the side walk. The walk's 2 px hub bounce at 6 Hz may read busy in game.
- **Idle scan is a 1 px barrel slide**: a real head turn would need its own maps.
- **Hurt and stun look alike** (both use the askew housing); stun's buckled knee is small at 1x. The S askew housing is only a 1-2 px
  row step, so hurt in S is the weakest hurt.
- **Hurt assumes the blow comes from the front** (thrown back against the facing). A side hit still plays the same snap.
- **Die uses one fallen-housing map** for every view (mirrored for N/NE).
- **The plumb bob** barely reads (a brass smear under the plate) and the far legs get thin on hedge shade at 1x.
- **Spurs at ~6.8 %** on some cels, all spike tips and debris, but above the people-measured 5 %.
- **Dummy and pitcher** had 2 passes each: the dummy's sack is a round lump, and the pitcher's trestle's far legs read like a comb in
  black. Neither has a death or a hurt flash (not asked for).
- Not judged in the real renderer, not judged blind, not seen by another eye.

## NOT WIRED

- Nothing imports these modules yet: no atlas bake, no sim hook-up. `clips` holds are ticks; `die` has `holdLast: true` (the game should
  hold its last cel; debris clearing in 14-18 ticks is the effects layer's job).
- `sockets.lens` is the orb/aim-line origin for every clip, cel and facing; `sockets.head`, `sockets.feet` (always three points; after
  the die collapse they sit under the housing); `tip` mirrors `lens` for the onion tool.
- Dummy socket `body`; pitcher sockets `spout`, `bell`. All modules export `shadow()` (a `'shadow'`-tagged layer, turf 2).
- `check.mjs` is not in any test runner; the lead may want it in the test list. Its gates each have a planted fault (danger pixel,
  white pixel, brass flood, floor-coloured figure, a cel past the end; the hold check was planted by hand: aim 10,10,10,10 throws).
- The pitcher's wind grows in height (23, 24, 25, 26 px) but narrows (27 -> 23 px wide) as the spout goes vertical.

## Notes for the lead

- Scratch sheets: `/private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/foes/final/`
  (gate-*.png with the shadow, sheet-*.png strips, onion-{walk,aim,fire,die}-{E,S,N,SE}.png, dummy.png, pitcher.png).
- The danger lens in N is invisible by construction (the lens faces away); the ground warning must carry the tell in N.
- If the sim's walk speed changes from 0.8 px/tick, the planted-foot slide (4 px a cel) in `clips.js` `GAIT` must change with it.
- The W side is a mirror; if a blind reader notices the dial or tag switching sides, author W-side overlays.
