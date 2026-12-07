# Addendum for the developer of the woodland game: what FARSICK learned, and how to build on it

**Read this after the concept document** (the one that ends with the 36-colour palette). The concept says *what* the game is: Bram the badger, Powder & Spark, the Live Fuse, the Zoning Authority, the Briar Hollow, the Clearcutter. This addendum says *how* to build it so that it reaches the quality of FARSICK, a browser pixel-art action roguelike built the same way you are about to build this one: no engine, no image models, every pixel authored in code, by agents.

FARSICK ran bake-offs, lost blind tests, shipped two commits that did not boot, repainted its theme, and wrote down what it learned each time. You are getting the conclusions without paying for them again. Where this addendum and the concept disagree about *how something is drawn, rendered, timed or checked*, **this addendum wins**, because its rulings come from tests that were lost and won. Where they disagree about *what the game is*, the concept wins. The owner wins over both.

Two labels are used throughout:

- **[F]** proven in FARSICK: measured, or decided by a blind test, or learned from a failure. Treat as law unless you run a better test.
- **[N]** new for this game: FARSICK never built it (daylight, grass, spreading fire, hundreds of bullets, a free-aimed gun). These are my best extension of FARSICK's principles. Prototype each one and gate it before you build on it.

If you have read access to `draphael89/farsick`, read these first, in this order (about an hour): `docs/research/00-summary.md`, `docs/research/06-code-authored-pixel-art.md`, `docs/design/02-art-bible.md`, `docs/decisions/01-renderer.md`, `docs/decisions/02-art-methods.md`, `docs/design/03-architecture.md`, `docs/design/10-render-contract.md`, `docs/design/09-env-contract.md`, `docs/design/11-plan.md`, `docs/design/14-gaps.md`. Then open `src/art/buf.js`, `src/art/palette.js`, `src/art/rig/kit.js` and `src/art/hero/views/s.js` to see what authored pixel art looks like as code. Port the plumbing (`buf.js`, the palette expander, the rig kit, `tools/png.mjs`, `tools/sheet.mjs`, `tools/onion.mjs`, `tools/headless.mjs`, the loop, the camera, the verify runner); do not port the art. If you have no access, everything you need is restated below.

---

## 1. The twelve laws

1. **Colour is data.** Art stores `(ramp, step)` per pixel, never RGB. One palette file is the only place a colour is defined.
2. **Clusters, not shading.** Two or three flat tones per material in big deliberate shapes. No gradients, no noise, no dithering on characters.
3. **Finished pixels are never transformed.** No rotation, no scaling, no squash by resampling. Re-rasterise from the description at the new angle or shape.
4. **Drawn maps own identity, pose data owns motion, hand patches finish it.** No capsule limbs. No sprite sampled from a model or a simulation.
5. **Light belongs to the renderer and is smooth.** The art carries the pixel structure. Albedo stays calm and clean.
6. **The floor is quiet where the fight is.** Detail lives at the edges of a room.
7. **Signal colours are spent once.** One hue means "this will hurt you" and appears nowhere else. White belongs to the hero, the hero's cut and the hit flash.
8. **Nothing fades by alpha.** Effects shrink, hollow out or break apart.
9. **The sim owns time.** 60 Hz integer ticks, deterministic. Cel holds are the only source of a move's timing. The hit volume, the smear and the sound share one sampled weapon path.
10. **Events flow one way.** Sim to effects, audio and renderer. The shell holds no game state. Art, world and sim code never touch the DOM.
11. **Judged in the engine, blind, with the pass mark written first.** A check only counts if a planted fault makes it fail.
12. **Nothing ships standing in, and content never outruns art.** If it is not drawn, it is not offered to the player.

The rest of this document is these twelve laws with their numbers.

---

## 2. Rulings on the concept

The concept is strong on design and tone. Several of its technical instructions contradict what FARSICK measured, and others need a test before you rely on them. Each of the fourteen rulings gives the concept's line, the evidence, and what to do.

**R1. Light is not stepped.** *Concept:* "crisp stepped light bands rather than muddy smooth alpha gradients." *Evidence [F]:* the same scene was rendered three ways and judged blind by three fresh judges: smooth RGB light 7.6 / 7.6 / 7.5, hybrid 7.0 / 7.2 / 6.5, ramp-stepped 5.2 / 5.2 / 5.5. Unanimous. "Stepped light drew rings across the tiles; ramp-only light read as painted stains." *Ruling:* light is continuous in linear RGB. The pixel look comes from the art under it, and texture inside each surface breaks the falloff. Only air may be banded: mist and shafts in about four flat tones with ragged edges.

**R2. The 36 hex colours are anchors, not the frame buffer.** *Concept:* "the entire game renders strictly from these 36 hex values." *Evidence [F]:* once light moves, a frame holds thousands of colours, and that is correct. What must be strict is the *albedo*. *Ruling:* rebuild the 36 as named ramps of 8 steps in OKLCH (section 4.1). Art may use only ramp steps. The lit frame is RGB.

**R3. No universal outline pass.** *Concept:* "a single 4-neighbour 1px outline pass in #161216." *Evidence [F]:* the measured craft bar has no all-round outline; the silhouette separates by value, with a dark edge only where the form turns away from the light. A uniform dark ring is one of the first things a critic calls "programmer art", and it eats 30% of a 24 px sprite. *Counter-evidence [N]:* this game has a busy sunlit floor and hundreds of bullets, and its genre peers do outline. *Ruling:* default to a **selective** edge: 1 px, in the darkest step of the material it borders (not one global colour), on the lower and right sides, broken on lit top-left runs of 3 px or more. Before mass art, run one blind three-way test (none, selective, full) with the real hero on real turf, in hedge shade and beside fire. Bullets always carry their own dark rim regardless.

**R4. No squash by scaling, no rotation by resampling.** *Concept:* "integer-snapped recoil squash (1.18× wide / 0.84× tall)" and "nearest-neighbor rotation + post-rotate outline cleanup." *Evidence [F]:* both destroy clusters and make lines of uneven thickness; rotated 1 px details are guessed. *Ruling:* squash and stretch are *alternative drawn maps* (a wide landing torso, a tall leap torso) that conserve mass. Weapons are re-rasterised from spans at 32 quantised angles, with an authored map for the identity part (the skillet's pan, the blunderbuss's bell, the cleaver's head) at 0, 22.5, 45, 67.5 and 90 degrees, reflected with the highlight redrawn.

**R5. The hero is not a four-frame puppet.** *Concept:* "4 frames max", "2 facings only", sine-driven feet, a head that lags one frame, "almost zero frame art required." *Evidence [F]:* three hero methods were built to one brief and judged blind. Authored pixel maps stamped on authored per-cel pose data won (ranks 1, 2, 1). The figure sampled from a 3D model lost every rank: "sampling a model makes pixels boil however good the poses are." A purely procedural goblin had earlier lost three blind rounds as a "mush of capsules": equal-width limbs, equal values, everything moving smoothly. Sine motion on every part is exactly that failure. *Ruling:* section 5. Budget for real cels: the hero is on screen every second of the game.

**R6. Cloth is not simulated per frame.** *Concept:* a live 6-node Verlet scarf rasterised as discs. *Evidence [F]:* FARSICK's hero braid and coat tails ended up as authored control points per cel, lagging the body by one cel ("a cel behind the hips"), drawn as a tapered strand with crease tones. Per-frame simulation changes the silhouette every 16 ms, which reads as boiling next to a body animated on held cels; discs read as beads. *Ruling:* the scarf is a tapered polygon with two tones and one fold line, drawn from 4 or 5 control points. Those points may come from a Verlet bake **[N]**, but they are sampled once per drawn cel and rounded to whole pixels, never per frame. Start by authoring them by hand for idle and run; only then decide whether a bake is worth building.

**R7. The hero is too small at 20×24.** *Concept:* 20–24 px characters. *Evidence [F]:* FARSICK's research proposed 24 and its measurement overruled it: the craft bar's heroes stand 34 px (p90 40) with a mean colour cluster of 13–18 px, and FARSICK shipped 38. At 24 px a figure has about 250 pixels; you cannot keep clusters of 10 and still separate head, mask, coat, scarf, hands and boots. *Counter-evidence [N]:* a bullet-hell needs open floor, and a badger is a simpler, wider mass than a slim human. *Ruling:* draw the static front, side and back badger at three heights (24, 28, 32 px, about two thirds as wide) and choose blind on real turf. My expectation is 28–30. The hurt circle is small and separate from the sprite (radius 4 at the chest), which is what gives the dodging room back. Cell 64×64, weapons and smears as separate trimmed sprites.

**R8. The hostile-shot colour collides with fire and with the hero.** *Concept:* Zoning Magenta `#ff2e63` for unparryable shots. *Evidence, measured in OKLCH:* Zoning Magenta is L .65, hue 14°. Rebel Vermilion (the scarf) is L .58, hue 29°. Furnace Ember (fire) is L .69, hue 37°. So the colour that means "this kills you" sits 15° from the hero's own scarf and 23° from the flames that will routinely cover the floor, at the same lightness. FARSICK's rule [F] is that the danger hue appears in telegraphs and hostile shots and *nowhere else*, and it moved its hero's hair and its lamps to protect that. *Ruling:* move the danger ramp to a true hot magenta (hue 345–355°, chroma ≥ .22) and forbid that hue band to everything else. Then separate by **shape** as well, because colour alone fails in a fire and fails colour-blind players: hostile shots are round with a dark rim and a near-white core; parryable shots are a distinct silhouette (a ring with a notch, or a diamond) that pulses; your own and reflected shots are elongated along their travel; fire is ragged, rimless and never round. Test in section 9.3.

**R9. Brass is everywhere, and it is the parry colour.** *Evidence, measured:* the enemies' highlight, Polished Gilt (L .79, hue 86°), is .07 OKLab from Parry Gold (L .78, hue 65°): the glint on every enemy is the colour that means "hit this back". Their main colour, Syndicate Brass, is L .61, the same lightness as sunlit turf (Sunlit Clover, L .61), and powder smoke (Smoked Pewter, L .61) matches it too. *Evidence [F]:* FARSICK's fights were unreadable until a recolour with measured gates: every enemy owns one mid-value hue; enemy pixels above L .78 fell from 30–53% of a body to 0–2.3%; bodies sit in L .30–.62 and at least .12 OKLab from the hero's coat on 99% of pixels; enemies part from the floor by **hue and chroma**, checked as the share of outline pixels at least .09 OKLab from the floor beside them. *Ruling:* keep those gates. Brass is trim, at most a third of a body, capped at L .70, so that gold above L .75 always means "parry me" or "spark". Each enemy owns a body hue (section 6). Measure the .09 gate three times: in sun, in shade and beside fire. Powder smoke goes pale and cool (L ≥ .75) or it disappears on lit grass.

**R10. Global hit-stop on everything will stutter.** *Concept:* 3 to 8 frame freezes on parries, detonations and chain reactions. *Evidence [F]:* hit-stop is a per-entity counter (attacker and victim hold; the world keeps moving), the longest wins and they never add up, and a new stop may start at most every 4 ticks. The whole world freezes only when the player is hit (7 ticks), on the last kill of a fight (8), on a boss phase (12) and a boss kill (18). A chain of six powder detonations with global freezes would hang the game for half a second. *Ruling:* use FARSICK's table (section 9.1). A parry is a per-entity stop of 4–5 plus a 1-tick world hold **[N]**; test whether even that survives three parries in a second.

**R11. The renderer is raw WebGL2, not Canvas 2D layers.** *Concept:* "raw pixel buffer / WebGL2 quad + offscreen Canvas2D layers." *Evidence [F]:* bake-off, one scene, three renderers. Raw WebGL2: blind score 7.0, CPU .03 ms p50. Canvas 2D: 6.8, 2.5 ms p50 (over the 2 ms gate), 13.5–20 ms under 4× CPU throttle with moving lights. Three.js tied on GPU, cost 419 KB and had to have most of itself switched off. *Ruling:* section 8.

**R12. "Thousands of individual stalks" must not become thousands of sprites or a noisy floor [N].** The living, burnable floor is the concept's best idea and its biggest risk to readability and frame time. *Ruling:* it is a cell grid in the sim and a data texture in the renderer (sections 8.4 and 11.3), the combat floor is short quiet turf with tall grass in patches, and it is prototyped with 300 bullets before any art depends on it.

**R13. The boss is too small at 56×48.** *Evidence [F]:* FARSICK's first boss, at 110 px, was called a "cute pudgy cartoon". The fix was a sprawl 170–190 px wide, two steps darker, read by its silhouette, a black contact shadow and a rim light, with weight coming from lag: parts arrive one and two cels late. It is a parts rig that moves by whole pixels, 135 cels in 3 facings (8 facings would have been 1080 cels). "Never a scaled-up 40 px painter." *Ruling:* the Clearcutter is at least 120 px wide, built from chunks (hull, cupola, each saw, stack, treads) that animate separately and late.

**R14. "Sound enabled immediately" is impossible.** Browsers block audio until a gesture. Start the audio context on the first key or click and make every sound call a no-op before that and in headless runs.

**Still open, to be decided by test, not argument:** stage flow (open clearings or locked rooms: grey-box both for an hour); bullet cap (start 150 hostile, measure); whether the scarf is baked or authored; the size ruling in R7; the outline ruling in R3.

---

## 3. Architecture

Plain ES modules, JSDoc types, **no build step, no framework, no game, physics or animation library.** `index.html` plus `src/`. This is not purism: it is what lets Node import the game's art and sim directly, which is what makes every tool in section 12 possible.

| Directory | Owns | May import | Touches the browser |
|---|---|---|---|
| `src/core/` | rng (named seeded streams), integer and table maths, events, save | nothing | no |
| `src/art/` | palette, `Buf`, the rig kit, every painter (actors, tiles, props, fx cels, UI glyphs) | core | no |
| `src/world/` | room description language, rooms, the run generator, hub layout, navigation | core, art | no |
| `src/game/` | the sim: player, combat, enemies, shots, the cell grid, the effects engine, the Fuse, meta | core, world, content | no |
| `src/content/` | data, one file per thing: weapons, charms, enemies, statuses, rooms' waves, lines of text | core | no |
| `src/render/` | the WebGL2 renderer, shaders, atlas, moods | art | yes |
| `src/fx/` | pixel effects drawn into CPU overlays; reads sim events | art | no |
| `src/audio/` | synthesis and score; reads sim events only | nothing | yes |
| `src/ui/` | HUD, menus, cards: drawn into the pixel overlay with the art kit | art | no |
| `src/shell/`, `src/main.js` | loop, input, camera, asset workers, save, the test handle | everything | yes |
| `tools/` | Node and headless tooling | everything | n/a |

Rules that held up:

- **One owner per module while agents work in parallel.** One of FARSICK's broken commits was an agent committing half of another's renderer edit.
- **The shell never holds game state.** It reads the sim and its views. Pause, a hidden tab and a transition simply stop calling `step`.
- **No `Math.random`, `Math.sin`, `Math.cos`, `atan2`, `pow`, `hypot` or any clock in sim, content or world code.** Use `core/rng.js` and `core/math.js` (tables and integer maths). Floating-point trig differs across engines and breaks replay hashes.
- **No per-tick allocation in the sim.** Everything that comes and goes (enemies, shots, hits, zones, pickups, particles) lives in a fixed pool created with the sim.
- **Console errors and warnings are test failures.**

### 3.1 The frame loop [F]

Fixed 60 Hz accumulator; at most 4 steps a frame; a frame delta within 1.2 ms of 16.67 is snapped to it so a step never lands twice in one frame and zero in the next; a delta over 250 ms (hidden tab, breakpoint) is treated as one tick. A tick is stepped as soon as any of its time is owed and drawn back from its end, so on a 60 Hz display the newest tick is on screen with no tick of lag. Input is read at step time; presses latch between steps. Everything drawn is interpolated between the previous and current tick, **then rounded to whole internal pixels**.

### 3.2 The camera [F]

Stepped at 60 Hz, drawn between steps. Dead zone 8 px, aim look-ahead 28 px, clamped to the room. The internal picture is 480×270 plus 2 px of overscan; the camera's sub-pixel remainder is applied as whole **device** pixels at present time, so scrolling is smooth and no pixel swims. One subtle rule: the hero is drawn on whole internal pixels and the camera on device pixels, so while the camera travels with the hero it must take on the hero's rounding, or the hero wobbles against the world. Shake and kick are whole pixels (`trauma² × 6 px`, re-rolled every 3 ticks) and may show up to 8 px past a room's edge, where the renderer mirrors the floor instead of showing void. Far parallax layers must be snapped so their edges never move backwards against the scroll.

### 3.3 The test handle [F]

From the first day the page exposes `window.__game = { step(n), press(seq), state(), capture(view), hash(), goto(scene|room), spawn(kind, x, y), grant(id), bot(name), perf(), errors[] }` and reads `?seed=7&paused=1&scene=…&room=…&mute=1&bot=mid`. `step` and `goto` wait for a room that is still being painted, never for time. Every tool, every golden frame and every judge's picture comes through this handle. Without it nothing below works.

---

## 4. The pixel-art pipeline

### 4.1 Palette [F]

- A **ramp** is 8 steps, 0 darkest to 7 lightest, defined by 4 or 5 OKLCH anchors and interpolated along an authored hue path. Hue shifts with light: shadows cool, lights warm, up to about 20° a step; chroma peaks mid-ramp.
- Painters use steps 2–5 for form, 6 for lit edges, 7 for glints, 1 for creases. Steps 0–1 and 6–7 are head-room and foot-room, because light will move a pixel about one step either way.
- **Every ramp's dark end converges on one shared near-black and every light end on one shared cream.** FARSICK's is a violet near-black (L .155) and a moon cream; yours is the warm bark `#161216` and the parchment `#fffcf0`. This sharing is what makes forty ramps look like one painting.
- Budgets: about 30–36 ramps in the world; **at most 5 ramps and 16 colours on any one actor**, the weapon included; a boss 24.
- Two reserved ramps: `danger` (hostile shots and telegraphs only) and one friendly-light ramp (your sparks, reflected slugs, pickups' glint). Lint fails any content file that names `danger`.
- Each biome gets its own floor, wall and foliage ramps. The actors' ramps are shared across biomes.
- Turn the concept's six ramps of six into named ramps this way: keep each listed hex as an anchor at the step whose lightness it matches, add the shared dark and light ends, and split by material (`turf`, `clover`, `hedge`, `bark`, `loam`, `creek`, `stone`, `iron`, `brass`, `fur`, `blaze`, `scarf`, `flame`, `spark`, `danger`, …). Apply R8 and R9 while you do it.

### 4.2 The buffer [F]

Every painter writes a `Buf`: an indexed pixel buffer with six byte channels per pixel.

| Channel | Meaning |
|---|---|
| `ramp` | ramp id, 0 = empty. There is no alpha: a pixel is there or it is not |
| `step` | 0..7 |
| `n` | normal id, from a small table: up, south face, billboard, and 16 azimuths × 3 tilts |
| `z` | height above the ground in px (default: rows above the anchor) |
| `em` | emissive 0..255 |
| `part` | a free tag: which body part, or which surface class |

The anchor `(ox, oy)` is the **ground point** (between the feet), so sorting, shadows and lighting all key off one point. Drawing API: `px`, `hline`, `rect`, `line` (Bresenham with L-corners removed), `poly` (pixel-centre sampling), `ellipse`, `span(points, widths)` (a limb of *uneven* widths, never a capsule), `stamp(rows, legend)` (an authored ASCII pixel map; ragged rows and unknown glyphs throw), `blit`, `mirror`. No function anywhere anti-aliases.

Finishing passes, each run once, each skipping pixels whose `part` is protected (eyes, glints, clasps): single stray pixels take the majority colour around them; clusters of 1 px merge into the largest neighbour of the same ramp; silhouette spurs are erased; where two parts of one ramp meet with less than 2 steps between them, the rear part's border darkens one step (the **inner seam**: this replaces interior black lines); a part about to be covered casts a 1 px shadow in its own shade tone; the selective dark edge is applied to right and lower silhouette pixels only.

### 4.3 The rules, with their lint gates [F]

1. Clusters: mean cluster ≥ 8 px on a hero-sized actor, aiming for 10; pixels with no same-colour neighbour ≤ 2.5%; silhouette spurs ≤ 5%. Do **not** fail a sprite for having small clusters: 21–39% of the craft bar's clusters are 2 px or less. Fail it for having *only* small ones.
2. One key light from the upper left. Form shadow is a chosen **shape**, at most 1 step of it baked into albedo. No pillow shading (shading inward from the outline). No banding (tone edges that hug the outline or end on the same row).
3. Adjacent body parts differ by ≥ .12 OKLab L or sit on different ramps. Far limbs are one whole step darker and 1 px shorter or hidden. Back views are redrawn, never recoloured front views; no face accents may survive in a back view.
4. Curves have orderly run lengths (4-3-2-1, never 3-1-3).
5. Asymmetry everywhere: cloth, wear, smear teeth.
6. A human-scale part list for a 40 px figure, to scale down for the badger: head and hair 12–14 wide by 12–13 high (a third of the height, no neck), shoulders 13–16, torso 9–11 high, legs 9–12, boot 4–5 × 3, arm 3 wide, hand 3×3, identity cloth 25–40% of the area. Realistic proportions read as a stick figure.
7. No 1 px limbs, ears or horns. Only held shafts and blades may be 1 px.
8. The signature shape (for Bram: the blaze and mask on a big head, and the scarf) is ≥ 15% of the silhouette and protrudes ≥ 4 px.
9. Nothing sits at a sub-pixel. If a part's position reads A-B-A under steady motion, hold it.

10. Enclosed holes of 1–3 px are closed: a 1–2 px notch of daylight inside a body flickers as a hole in motion.
11. **Anything paired reads as a face.** Two holes, two clasps, two lenses, two rivets side by side become eyes. Bram's real eyes must be the only pair on him.

Lint runs on every baked cel and prints a table; errors need a written waiver. Set limits per size class: a 48 px enemy legitimately has four times the clusters of a 30 px one, and thin-boned creatures need their own. FARSICK's working hero gate was mean cluster ≥ 8, lone pixels ≤ 2.5%, spurs ≤ 5%, 16 colours.

**The tells of code-made art**, from measuring hand-made sheets against early attempts. A critic who sees any of these says "programmer art":

- ellipse or capsule limbs, and line weapons of uniform width;
- the same number of tones on every material;
- every part reaching its peak on the same frame;
- sine motion with no hold ("a sum of sine and bob wobbled": the run became eight authored curves);
- 1 px rounding jitter;
- a full outline;
- per-pixel lighting that turns two flat tones into nine;
- texture made of confetti (one prop texture measured 53% lone pixels).

### 4.4 Tools you need before you draw anything [F]

- `tools/png.mjs`: Buf to PNG in Node, no dependencies.
- `tools/sheet.mjs <actor module>`: contact sheet at 1× and 4×, on the lightest floor, the darkest floor and a noisy one, with black silhouettes, all facings and the lint numbers.
- `tools/onion.mjs <actor> <clip> <facing>`: each cel over ghosts of the cel before and after, with the paths of the weapon tip, head and feet drawn over; all cels stacked; silhouettes; 1×. Most animation faults are visible here and nowhere else.
- A true-speed loop viewer in the page. **Never judge timing from stills.**
- `tools/env-shots.mjs`: rooms captured in the real renderer at 1920×1080.

---

## 5. Characters

### 5.1 How an actor is built [F]

An actor module exports `{ id, clips: { name: { loop, cels: [{ hold }] } }, frame(clip, cel, facing) → Buf[], sockets(clip, cel, facing) }`. Facings are 0..7 = S, SE, E, NE, N, NW, W, SW; you author 0..4 and mirror 5, 6, 7 from 3, 2, 1. Cels are baked once in a worker and packed into the atlas, clip by clip.

The files of one actor:

- **`kit.js`**: the tone table. Each glyph is `[ramp, step, plane]`, for example `H: ['fur', 6, 'up']`. Plus `shade` strings (light to dark: what a pixel becomes behind a seam or on a turned edge) and a `far` map (the glyph a far-side limb uses). Sixteen tones at most. Every pixel of the actor goes through these glyphs.
- **`maps.js`**: the drawn pixel maps, as arrays of strings: heads per view, torsos and their leaning and squashed variants, hands, boots, the lifted and planted leg at each run cel. This is where identity lives, and it is drawn by hand, glyph by glyph. Every map is validated at load.
- **`views/s.js`, `se.js`, `e.js`, `ne.js`, `n.js`**: per clip, per cel, the pose as data: where the head, torso and hips sit; polygons for cloth with their fold planes; limb paths with uneven widths; control points for the scarf; and small per-cel offset tables that encode overlap, such as `CHEST = [0,-1,0,1,1,0]` with the scarf one cel behind it. About 15–25 lines per cel per view.
- **`figure.js`**: composes the layers back to front (back cloth, far limbs, torso, near limbs, head, hand) with the finishing passes.
- **`index.js`**: clips, holds, mirroring, sockets.

Mirroring has traps: the weapon hand, a strap, a scar, painted highlights. Mirror the body maps, then solve the hand sockets in the unmirrored frame and draw the weapon there. Asymmetric gear is an overlay redrawn for the mirrored views.

**10–20% of cels need a hand patch** (a contact pose, a collapse, an ugly view). An actor with no patches is not finished.

Three habits that saved days:

- **Timing lives in sim data, never in art.** A move is `cels: [[clip, cel, hold], …]` plus `phases: 'wwarrr'` (wind, active, recover). The art module throws at load if its cel count or holds disagree with the move. Retiming a move is one edit, and art and sim cannot drift.
- **Lean is whole-row shifts; every cel is re-rasterised from its joints.** Root motion belongs to the sim: a cel never moves the body across the floor.
- **Adding a clip must leave every existing cel byte-identical.** Hash every layer, socket and shadow before and after (FARSICK compared 184).

### 5.2 Bram, in order [F method, N subject]

1. Kit and static S, E, N at the three candidate sizes. Blind choice against the bar. **If the static triad loses twice, redraw the maps. Do not animate a figure that does not read standing still.**
2. Test the read at 1×, filled black: a stranger names species, facing and action. Then in colour: at a glance it reads as *white blaze, dark mask, red scarf, dark feet*.
3. East run: contact and pass cels first. Silhouette must change by ≥ 18% between contact and pass; feet at least 5 px apart at the east contact (3 in S and N); the torso drops and turns, not just the legs; planted soles drift ≤ 2 px in world space.
4. One melee swing east, with its smear and its hit volume, in the engine, against one enemy. Gate it (section 13).
5. Only then the remaining views and clips.

Clip list and holds in ticks **[F numbers; adapt to the concept's frame data, which is compatible]**: idle 6 cels (breath: shoulders rise under a still head, hands dip last, cloth a cel behind; no whole-body sine); run 8 (4 ticks each, or by distance); roll 7; hurt 2 (3 / 7); death 8 (cloth settles last). Melee body clips are shared by weapon class, which is what makes six weapons affordable: *swing* (cleaver, 6 cels, wind 2/2, active 3, recover 3/3/3, contact on tick 5), *heavy* (skillet, 8 cels, contact near tick 12), *thrust* (spear, 6 cels). Ranged: *recoil* per weapon weight, 3 cels. Shove: 5 cels. Views: author all 5 for idle, run, roll and hurt. For attacks, the body faces the aim; start with S, E and N and add SE and NE if a blind reader notices the snap.

Every attack has the same five beats: anticipation *away* from the target (the longest hold before the hit), a one-cel jump to full extension with no in-between (the centre of mass moves 3–7 px in that one cel), the smear, a dead hold while scarf and ears overshoot, a recovery that dips and settles. Arcs: hands and weapon tips travel on arcs about a pivot, never a straight lerp.

Parts settle in a fixed order: hips, chest, head, fist, weapon point, coat, scarf. Cloth keeps its last direction for one cel, overshoots on the next and hangs on the third. Every recovery has one cel with the feet under the hips and the weapon half way home, and the last cel lands on the idle's feet with the weapon within 40° of its idle angle, so chaining never pops.

Motion gates a tool can check: planted feet lie on the contact shadow; in recovery, per cel, the head moves ≤ 10 px, the feet ≤ 14, the weapon point ≤ 50; the tip never reverses direction within a move. In the run, contacts are cels 0 and 4, cels 3 and 7 are airborne, the head travels 4–5 px, and the diagonal stride is foreshortened (19 px against 24).

What critics caught again and again on the hero, so check for it first: a coat that reads as a bell; front and back runs weaker than the side run; a hand in the same tone as the cuff beside it (it read as a "gold knob"); a hand in the same value as the floor (it vanished). Expect 4–6 blind rounds per view on the hero and budget for them.

### 5.3 Weapons and the free aim [N, on F rules]

The concept's detached, freely aimed weapon is right for this genre and FARSICK did not build it. Rules: 32 angles, re-rasterised (R4), with long-held poses snapped to even slopes (rise over run of 0, 1/6, 1/4, 1/3, 1/2, 1) so a held blade has clean stair-steps; computed from the hand joint and never placed by hand (FARSICK's blade "popped 18 degrees between snaps" until it was); length fixed per view and allowed to foreshorten to 60%; drawn at the hand socket of the current cel; the weapon sorts behind the body when aiming into the upper half-plane and in front otherwise; while a swing is active the weapon and smear sort *above the struck enemy* (FARSICK had to add this after blades vanished behind victims). Hands are drawn on the weapon: a floating gun reads as a cursor. The stowed weapon across the back is part of the back-view maps.

**The hit volume is the drawn blade [F].** For each melee move and each view, record the arc as the art draws it (pivot, reach from the chest to the tip, first and last angle) and build the sim's hit shape from that table. A test measures the art against the table and fails when someone redraws a cel. The smear may not promise more than 2 px beyond the hit shape. For a game whose central verb is a parry, this agreement is the feel.

---

## 6. Enemies and the boss [F]

- **Each enemy owns one mid-value hue that no other enemy has**, and none of them owns white. FARSICK's fights were unreadable until every foe was recoloured this way: "one white." Proposed **[N]**: Bulwark iron blue-black with a parchment sign, Surveyor verdigris green, Intern a jade tank on a dark boiler, Bailiff plum coat. Brass is trim on all of them and nothing on an enemy rises above L .78 (R9). Keep reds and oranges off enemies entirely: those belong to the scarf and to fire.
- **Silhouettes must be told apart filled black at 1×.** Size, posture and one protruding shape each: a wall of shield, a tripod, a hunched back-tank, a long-legged hound.
- **Choose the construction per creature, not one rig for all.** FARSICK used rings with a small depth buffer for a cloth creature, flat one-tone polygons for a bird ("real planes and a depth buffer gave slivers and gaps at this size"), and joinery for a box: edge vectors snapped to whole pixels so parallel edges share run lengths, one tone per plane so facets do not strobe. That last recipe is the one for your shields, boilers and tripods. A pure side profile of a boxy thing read as a stack of bands; it was cheated 18° toward the camera. For a one-handed creature, draw the mirrored views with hands swapped and then mirror, so the shield stays on its arm.
- **The telegraph is a pose first, a shape second.** Every attack has a held wind-up cel a player can learn (floor: 24 ticks; heavy attacks 36). The silhouette grows wider on each wind-up cel (one FARSICK enemy: 40, 52, 54, 61 px). **Tells must be far bigger than feels right:** a brief that asked for a 2–6 px glow was invisible at 1×; the shipped tells are 15 px and 21–52 px. The danger ramp appears on a body only in its last two wind-up cels. The ground warning is a filled shape with a solid 1–2 px edge in the danger ramp (no dashes), the edge is redrawn *above* bodies, the fill grows until the aim locks at 60% of the wind-up, the lock shows as a near-white edge for 2 ticks, and the shape stays up through the tick of the blow. **The warning is the hurt:** the drawn shape and the hit shape are the same data, and the player is hit only if 1 px inside the shape as it stood when the blow began. A hurt cel that resembles the tell is a bug.
- **Bodies never stack [F].** Enemies hold slots on a ring round the player, never overlap, and a lunge stops outside the drawn body of its target. Test: another body covers more than a third of the hero's box on ≤ 12% of ticks. Push bodies apart asymmetrically (each yields only to lower ids): symmetric pushes jammed packs in every one-tile gap, 40 runs of 40. Attack tokens limit how many may be winding up at once (FARSICK: 2 melee, 1 ranged, blows at least 8 ticks apart), and nothing off screen may start an attack.
- **Fair hits only.** The sim counts any damage that arrives without its warning having been on screen for the floor time as `unfair`, and the bots' runs must report zero.
- A hit shows as a 2–5 tick flash toward the ramp's top step *per pixel* (so a dark body flashes to its own light, not to flat white), plus a 1 px shake of the victim on alternate ticks along the hit axis during its hit-stop. The flash belongs to the effects layer alone: a flash painted into the hurt cel as well made every hit flash twice, and a death clip playing under the effect's own dissolve was "two deaths at once".
- Deaths are staged: a held pose, then the body comes apart into material pieces (rivets, a spring, a clipboard page), and one object stays on the ground. Kill debris clears in 14–18 ticks; FARSICK's first version hung for 30 and read as noise.
- **The boss** is chunks plus large authored key poses in 3 facings at most (R13). Its drawn reach is measured against the sim's reach like any weapon. Where a body is big enough to hide the hero, the hero shows through it as a dark cut-out with a rim. The boss is solid exactly where it is drawn. Its fight should last 75–150 s for any reasonable build and never under 60: FARSICK tested this with 25 random builds.

---

## 7. Environment

### 7.1 The contract [F]

`paintRoom(room, seed) → Painted`, DOM-free and deterministic in (room, seed), run in a worker:

| Field | Meaning |
|---|---|
| `floor` | one `Buf` the size of the room: everything flat or static, with baked AO |
| `sprites[]` | things sorted by `gy` with the actors: `{ buf or anim, gx, gy, z, breakable }` |
| `canopy[]` | drawn above actors (boughs, banners). Only within 64 px of the room's edge or above walls: the walkable centre stays clear |
| far layers | 2–3 parallax layers seen past the room's edge, each a measurably different value |
| `lights[]` | `{ kind, x, y, z, r, color: [ramp, step], power, flicker, shadow }`. An unknown `kind` must throw: FARSICK's silently took a default profile and drew a beige disc |
| `occluders[]` | ground rectangles with a height, for shadows. A light is never shadowed by its own stand: exclude the owner |
| `emitters[]`, `sway[]` | pollen, embers, leaves; things the wind moves |

The kit is a handful of modules (ground, hedge and wall runs, trees, flora, water, props, and `paint.js` which composes) plus one helper that matters more than the rest: `field(room)`, a per-pixel wildness from 0 to 1 that is low in the open centre and high near edges, walls and water. Every dressing decision reads it. Props are a registry of `{ variants, states, draw(state, cel, variant) → Buf, lights, emitters }` whose buffers are memoised and never mutated.

Two whole methods were built and judged blind: a painterly tile kit (6.4 / 7.0 / 5.3 / 6.9) and a whole-scene composition (7.2 / 7.3 / 7.5 / 7.7). The composition won on look and was then rebuilt as a kit. Draw one whole beautiful clearing first; extract the kit from it afterwards.

### 7.2 What made rooms look painted instead of generated [F]

- **Quiet centre, rich edges.** By floor area 70% quiet, 20% secondary, 10% accent. Value contrast inside the combat floor ≤ .06 L. Strong chroma (above .12) on at most 10% of a combat room's pixels.
- **The ground is a few big values, not a texture.** FARSICK's floor is three whole-slab values with neighbours at most one step apart. Failures on the way: sunk slabs read as holes, pale slabs as spotlights, evenly spaced boards as a picket fence. Fine wear went into the *normals only* (about one pit per 165 px²), so it shows when light rakes it and is silent otherwise. For turf **[N]** this means: two or three broad mown-and-worn values, blade texture mostly in normals, tufts as occasional authored stamps of 3–7 px clusters.
- **Drifts, not confetti.** Leaves, petals and litter gather in heaps at the feet of walls and trunks.
- **Trees:** trunk, forks and roots are one continuous body. Bark has one groove per 7–8 px that follows the limb; at 5 px it read as cable. A canopy is a heap of hand-cut leaf clusters in three sizes lit as *one mass*, never concentric fills. Sky shows between the limbs. Sway is 3 cels, on the twigs only.
- **Composition is enforced in code:** no dressing over a door (asserted for every room × mirror × seed); no straight edge of 26 px or more; the largest bare rectangle is 96×64 px; each kind of dressing has its own seed so changing one does not reshuffle the rest; the same landmark never appears twice within 230×160 px.
- **Painted mist always failed** (puffs read as rocks, bars as slabs). Air is the renderer's.
- **Every room has one thing you would screenshot, one thing that moves at rest, and one thing from somewhere else** (here: one intrusion of the Authority, such as a stake, a sign or a stump).
- **Look at all the rooms at once as 1-bit shapes.** That sheet exposed boxy duplicates that an overlap check had passed. Five rooms should break the grid on purpose: a curved bank, a path at an angle, a room that is mostly water.
- **The warm budget is measured.** After FARSICK's "orange is spent once" pass the share of hot orange in a frame fell from 3.13% to 0.87% and the hero was among the two brightest warm shapes in 12 of 12 scenes, up from 2 of 12. Your scarf is the same problem with more fire around it.

---

## 8. Renderer and light

### 8.1 The frame [F]

Internal 480×270 reference (the view may widen to 640×360 before letterboxing; integer scale only; one pixel density for everything, UI included). Projection is axis-aligned 3/4, never isometric, never perspective: `sx = gx − camX`, `sy = gy − z − camY`. Floor 1:1, height 1:1. Tile 16 px.

G-buffer, two RGBA8 targets, nearest sampling, `texelFetch`, no blending:

- RT0: ramp id, step (high 4 bits) | surface class (low 4 bits), emissive, object id.
- RT1: normal x, normal y, absolute z, AO.
- Classes: default, actor, metal, water, foliage, cap (casts no shadow), unlit, floor.

Order: static floor texture → ground decals → sprites sorted by feet `gy` (instanced from the atlas; **no depth buffer**) → canopy → particles → lights and shadows (instanced quads, additive into RGBA16F, lit in reconstructed ground space `gy = sy + z`) → resolve (ramp lookup, ambient by normal, light, grade) → water and far layers → mist and shafts → bloom from emissive only → **fx overlay** (unlit: smears, sparks, hostile shots, warning edges; above everything in the world) → vignette and grade → **ui overlay** → nearest-neighbour present.

The two overlays are indexed buffers drawn on the CPU with the same `Buf`-like API and uploaded with `texSubImage2D` on their dirty rectangle. All pixel effects and the whole UI go through them. This keeps every effect on the pixel grid and in the palette, and costs about 0.3 ms.

Sprite draw options that turned out to be needed: `flash` 0..1, `dissolve` 0..1 (ordered and world-anchored, never alpha), `tint`, a contact-shadow blob, `cast`, and `see` (the hero shows through canopy and tall props as a 1-step ghost and is never hidden). Plus a **contact key**: a 1 px dark line on whatever body pixel touches the hero's silhouette.

### 8.2 Light [F]

- Actors are lit **at their feet point**, with one normal per plane. No light band ever crosses a body. Dynamic light moves a pixel about one step either way.
- Every actor has a contact ellipse plus one cast shadow from the dominant light.
- Up to 96 lights a frame, 6 of them shadowed (nearest to the player first), shadows from ground rectangles (`occluders`) with a height.
- **Moods are data**: one flat record per mood (ambient on floors and on upright faces, the key light's direction, colour and shadow strength, fog, mist, bloom, lift, gain, saturation, vignette, void colour, warm and cool multipliers). Two moods cross-fade by mixing the records.
- "Never generically dark: every frame has at least one place glowing with welcome." Light on a surface must visibly change **hue and value** together; that contrast is a biome's identity.
- What the judges asked of the winner became requirements: pools tight and hot with a quick fall-off, gold not salmon, walls catch light and throw long crisp shadows, the hero the brightest actor, fewer and softer motes, no hard mist band under walls, no black holes where particles overwrite normals.
- **Warm light multiplied onto a cool surface goes olive.** The fix, in order: split each light into its hot and cool parts; let hot light wash a surface toward the surface's own luminance; make every such adjustment ramp with intensity, because anything that switches on at a pool's edge draws a "spilled paint" disc; let props keep their own colour. You will meet this the first time firelight falls on green grass.
- Bodies get a constant fill so that in a dark mood the floor sinks and the actors do not.
- **Light is judged only in the real renderer.** FARSICK's first environment critics scored a software preview and all their light scores had to be thrown away. Name any quick preview "layout, never light", and take the real captures last, stamped with the commit.

### 8.3 Daylight [N]

FARSICK is a night game of warm pools on cool stone. Yours is sun on grass, and that inverts the problem: the danger is a flat, evenly lit green frame. Translate the rules:

- The key light is the sun, from the upper left, matching the baked form shadow. Its job is **long crisp cast shadows** from trees, hedges, stumps and actors. Shadow is where the colour goes: sunlit turf warm yellow-green, shade cool blue-green, a clear step apart in value.
- "A place glowing with welcome" becomes: every frame has one patch of full sun and one body of deep shade. A room that is all sun or all shade fails.
- **Dappled canopy shadow is a mask on the key light in the light shader**: world-anchored, built from a few authored leaf-cluster stamps, drifting by whole pixels at 6–10 Hz. It is not a sprite overlay and not a multiply layer, because it must not darken emissive things or bullets.
- Fire and the campfire are real lights with tight hot cores. In daylight they need the shade to read, so put dry grass where the shade is.
- Moods per stage must be measurably different. FARSICK's test: every pair of moods differs by ≥ .08 in mean value or ≥ 25° in median hue, and a fresh reader sorts twelve thumbnails into the right places. Its first pass failed this: 26 of 30 rooms measured the same. Plan the slice's journey in light before painting it: for example cool morning haze, high noon, smoke-yellow, and a low orange sun for the boss.

### 8.4 The living floor [N]

- The renderer receives the sim's cell grid (section 11.3) as a small R8 data texture updated on its dirty rectangle. The floor shader reads it to choose, per cell, the standing, bent, cut, burning, ash or regrown look. All of those looks are authored maps in the atlas.
- Grass sway is a whole-pixel horizontal offset of `foliage`-class pixels that grows with their height above the root, driven by a wind phase that advances in steps (6–10 Hz), world-anchored. Smooth per-frame sway of thousands of pixels reads as shimmer.
- Tall grass is drawn in two parts so that actors wade *in* it: the patch body in the floor layer, and a fringe row that sorts in front of whatever stands in the patch and hides its lowest 4–6 px.
- Scars (scorch, casings, splinters) are stamped into the floor texture once and then cost nothing. Cap live debris; when the cap is reached the oldest piece is stamped and freed.
- The Reclamation Bloom is an expanding ordered-dissolve ring that flips cells to their regrown look. No alpha.
- Fire is authored flame cels of 2 or 3 flat tones (4–6 cels), emissive, ragged, with one pooled light per cluster of burning cells, not per cell.

### 8.5 Budgets [F]

At 1080p on a mid-range laptop: GPU p50 ≤ 2 ms measured with 4× amplification; CPU render p95 ≤ 1.5 ms; sim step p95 ≤ 1 ms; zero per-frame allocation in steady state; boot ≤ 3 s; room entry hitch ≤ 1 frame. Rooms are painted in a module worker and the rooms behind each exit are painted ahead; atlas uploads are spread over frames (about 1 ms a frame in play).

WebGL2 and headless traps that each cost hours: integer textures must be sampled NEAREST or they read 0, and integer attachments cannot blend; set `UNPACK_ALIGNMENT` to 1; passing fresh arrays to uniform calls allocated 1.4 KB a frame; GPU timer queries include other processes (.57–3.2 ms for the same frame), so gate on the lower of timer p50 and readback p50, best of five; headless Chrome must be launched with real GPU flags and the test must assert the renderer string, or you are measuring software; a CDP evaluate that does not await promises compared two hashes as `{}` and passed. One rounding rule for everything: effects once floored where sprites rounded and sat a pixel off. Draw anything that did not step this tick at alpha 1, or it shakes at 120 Hz.

Known traps: the atlas filled its 8 pages and began evicting mid-fight, and a sprite that fits nowhere while every page is in use is silently not drawn. Size the atlas from a measured worst case and count evictions in the perf check from the start. Context loss must be handled and tested. Performance numbers taken while other jobs are running are void, not passed. Golden frames are only comparable on one GPU family; record which.

---

## 9. Effects, hit feel and reading the fight

### 9.1 Feel table [F]

Per-entity hit-stop in ticks, camera trauma, knockback px over ticks, flash ticks:

| Hit | Stop | Trauma | Knock | Flash |
|---|---|---|---|---|
| light | 2 | .12 | 6 over 6 | 3 |
| heavy | 4 | .25 | 18 over 10 | 4 |
| big (spin, slam) | 6–8 | .40–.55 | 28–34 over 12–14 | 5 |
| effect or proc damage | 0 | .05 | 4 over 4 | 2 |
| kill by the hero's own hand | 5–6 | .22–.34 | 16–24 over 5–6 | 4 |

World freezes: player hit 7, last kill 8 then slow motion, boss phase 12, boss kill 18 then slow motion. Slow motion is an integer step ratio (for example 7 world steps in 20), never a fractional dt. Knockback starts after the stop. Only blows of the player's own hands stop the player; shots, rings and effects never do. A blow that does not kill still parts the victim from the blade by about 8 px, so the next swing has room.

### 9.2 Drawing effects [F]

- **Smear:** sample the weapon's hilt and tip over the true hit interval (≥ 6 samples), fill outer arc minus inner arc. A crescent 4–7 px thick at its leading third, tapering to 1 px at the oldest end. Two flat tones, opaque. Three cels: full; hollow, 50–90% of the arc, with 2–4 teeth on the inner edge; shards, about 20%. Never on anticipation or recovery. The smear is anchored to the painted blade through the hand sockets (FARSICK's first was 34° and 28 px off) and runs on a clock in real ticks from contact: tick 0 joined to the steel, 1 full, 2–3 held through the hit-stop, 4–8 eaten from the tail. It is joined to the blade for one tick only: "a white arc on a red shaft reads as a scythe."
- **Hit:** a white-core star for 3 ticks, 6–10 directional sparks, and bits of the victim's material. Dull materials get dull hits.
- **Damage is shown by effects and sound, never by numbers** (owner's call for this game; FARSICK had none and did not miss them).
- Dash after-images are two real preceding frames recoloured flat, not a blur.
- No alpha anywhere: shrink, hollow, break.
- Fewer, larger pieces beat many small ones. Ten noisy ticks after a kill was a named fault; the kill now runs on a clock (flash ticks 0–3, ring 2–8, debris from 4, pickups from 16) and the bright pixels at ticks 3, 4 and 6 after a finisher fell from 514 / 477 / 621 to 114 / 11 / 2.
- **Noise caps, enforced in the effects layer:** more than 6 procs in 30 ticks collapse into one glyph (the Fuse will hit this constantly, so design its burn as *one* travelling spark with small node pops); friendly effect pixels covering more than 8% of the hero for 3 ticks are cut out round the hero; friendly pale ramps stop at step 6, because white is the hero's.
- The flash is 3 real ticks, flat and unlit. Holding it through a freeze (11 ticks) was a bug.
- Wiring: `fx.consume(sim.step(input), sim)`. Every sim event type is either handled or listed as ignored with a reason, unknown types are counted, and a test proves the sim's hash is the same with effects on and off.

### 9.3 Reading a bullet-hell on a burning meadow [N, on F tests]

This is the test your game will live or die by, so run it early and keep running it.

- Hostile shots: full bright, unlit, in the fx overlay above everything, each with a ground shadow, a dark rim, a danger-ramp body and a near-white core of at least 2×2. Friendly shots elongated in the friendly ramp. Fire below both in brightness.
- **The colour order of the frame is ranked and written down.** FARSICK's line was "orange is spent once": the hero, then the way out and the reward, then fire, then everything else, and it dimmed two thirds of its lamps and halved its petals to hold that order. Your warm accents (scarf, flame, sparks, parry gold, brass, campfire, barrels) are far more numerous. Decide the rank and enforce it by value: for instance hostile shots, hero, parryable shots, fire, everything else.
- **Blind tests, on 12 frames drawn by seed from bot runs, with fire on screen:** a stranger points to the hero 12 of 12; names the next attack 10 of 12; counts the hostile shots within one; points to the parryable shot 10 of 12. Then blur each frame to 8 px: hero, hostile shots and exit are still found.
- Value bands to start from, daylight **[N, estimate]**: combat turf L .42–.52 with internal contrast ≤ .06; shade .28–.38; hedge and trunk faces .18–.30; props .34–.60; the hero parted from the turf by value (dark fur, white blaze); enemies at L .30–.62, parted from it by hue and chroma (the .09 OKLab outline gate of R9); signals .80–.97. Measure them in OKLab from captures, not by eye.

---

## 10. Audio [F]

- Everything is synthesised; there are no sample files. One-shots are baked at load with an offline audio context (FARSICK: 330 ids, about 1,000 buffers, 55 MB, about 1 s; the estimate had been 7.7 MB, so measure). Live oscillators only for music and loops. The bake makes the first 40 frames slow: do it behind the boot strip.
- `audio.handle(events, camera)` after each sim step. It has its own RNG, never mutates an event, and is a no-op headless and before the first gesture (R14).
- **Warnings own a frequency band.** Tells put at least 75% of their power in 700–1800 Hz and the player's own hits at most 5% there. This is tested. In a game where you parry by ear as much as by eye, give the parryable shot its own unmistakable note.
- Ducking takes the deepest duck, never the sum (the same rule as hit-stop). A volley is one sound event, not thirty.
- The music grid never restarts; layers come in on the next beat or bar.
- New content needs no audio code: the cue derives from the item's id prefix and its `look.ramp`.
- Use `setTargetAtTime`; an exponential ramp to 0 throws. Any console warning the audio stack prints breaks the zero-console gate, so catch them in the audio layer.

---

## 11. The sim

### 11.1 Conventions [F]

`const sim = createSim({ seed, room, loadout }); const events = sim.step(input);` The event list is cleared at the start of each step and every event carries its tick; effects, audio and the renderer consume it and never write back. Input is `{ mx, my, aimX, aimY, …buttons }`, with buttons true only on the tick they go down. Seeded RNG **streams** by purpose (`ai`, `spawn`, `drop`, `fx`), so adding an effect cannot change where an enemy walks. A state's first tick is `t = 1`. The order of work inside a step is written down and fixed. A `hash()` of the sim state must be equal for equal seed and inputs: the determinism check plays six games twice, and it hashes a rolling trace every 20 ticks, because a hash of the last tick alone missed a planted random-damage fault ("everybody was dead either way").

The event table is closed: `emit` throws on an unknown type, and a test checks that the document and the code list the same words. Hits queue during a step and resolve at its end in a fixed order; reaction clips start on the tick a hit resolves, not after its hit-stop. Input buffering is one slot, newest press wins, held 6–8 ticks. FARSICK's numbers for reference: dash 26 ticks with ticks 1–16 immune (the concept's roll of 16 with 11 immune is quicker, which suits a bullet-hell); 60 ticks of immunity after being hurt.

### 11.2 Content is data [F]

One file per thing, file name = id, one default export, an index generated by a tool and checked in (the check fails if it is stale):

```js
export default {
  id: 'cinder_burr', type: 'charm', kind: 'payload', name: 'Cinder-Burr',
  v: { n: 2, d: 14 },                                   // every number the player is told lives here
  line: 'Throws {n} embers that hunt.',                 // the card's face: 12 words and one number at most
  text: 'Launches {n} homing embers, {d} damage each. Each is a spark.',
  fx: [{ on: 'fuse', do: [['shot', 'homing', '$n', '$d', { spark: true }]] }],
  look: { ramp: 'spark', icon: 'a burr with a lit tail' },
};
```

Text is filled from `v`, so a card cannot lie. Effects are `{ on: trigger, if: [conditions], do: [verbs], cd }` over a closed vocabulary (`damage`, `status`, `zone`, `shot`, `push`, `pull`, `refund`, `next`, `echo`, …); a named verb in its own file is the escape hatch. **Safety:** effect damage carries `depth = parent + 1`, nothing fires at depth 3, at most 64 verbs run in a tick and the 65th is dropped and *counted*, and the fuzz run requires that count to be zero. Every hit records which item caused it, so the pause screen and the fuzzer can say what a build did.

The Live Fuse is exactly this engine with one addition: a burn is a sim object that walks the nodes at one node per 6 ticks and fires each as a trigger. Backdraft Coil and Split-Wick are why the depth cap and the verb cap exist. The three "broken" builds in the concept must be broken *on purpose and within bounds*: the build fuzzer plays hundreds of random fuses and fails any that leaves 0.6–6× the damage of the bare weapon, drops an effect, or never fires. An item's worth is tested with an `outcome()` hash of the fight that excludes the build itself: an item that never changes it does nothing and fails. Prove the lint by feeding it broken items (FARSICK fed 12 and all 12 were named).

Rules that came from audits: a card's face is twelve words and one number, with the exact account behind a hold; FARSICK's first cards had a median of 26 words and nobody read them. No pixels, ticks or decimals in anything a player reads. Statuses are icons only.

### 11.3 Powder, oil, grass and fire as a cell grid [N]

- A grid of 4 px cells over the room (a 34×20-tile room is 136×80 cells). Per cell: a material (turf, tall dry grass, green grass, dirt, stone, water) and a state byte (oil, powder, burning with ticks left, ash, bent, cut).
- It lives in the sim, steps on integer ticks, and uses its own RNG stream. Fire spreads by a fixed rule (the concept's 0.15 s a tile is 9 ticks a tile, about 2 ticks a cell) with a per-tick work cap, processed from a queue in a fixed order, so the same seed burns the same way.
- Gameplay reads cells; it never reads pixels. The renderer reads the same grid as a texture (8.4).
- Clouds (powder smoke) are pooled zone objects with a radius, not cells.
- Bots and fuzzers must run with fire on, and "the player burned to death in their own napalm with no way out" is a fairness failure to count.

### 11.4 Proving the game is fair and long enough [F]

- **Bots play the real game through the real inputs**: a masher, a middling bot and a careful reader. Targets FARSICK used: a masher takes 4–8 hits a minute from three basic enemies, a reader under 1.5; a first fresh run by the middling bot wins 3–8% of the time.
- Bots found what nobody would have: a boss with 1300 HP that died in 19–48 s (it ended at 3100), and a 99% flinch lock. But balance tuned on a set of seeds is not evidence on those seeds: unseen seeds failed 2–4 checks. Keep a held-out set. A person is 1.5–2× slower than the skilled bot.
- **"Nobody has played any of this by hand" recurs through FARSICK's logs.** Bots are not a substitute. Put a person on the build every day.
- A monkey presses random buttons through every screen and the game must not throw or stall.
- Every event or choice path is walked to its end.
- 500 run seeds are generated and each room is checked reachable.

---

## 12. Verification

One command, `node tools/verify.mjs --fast`, under a minute, run after every change; the full run takes some minutes. Parts, as FARSICK ended up with them:

1. Content lint: schema, text rules, every item has art or is counted as *owed*, everything reachable.
2. Sim units: timing, immunity windows, statuses, each enemy; the drawn-blade measurement.
3. Determinism: the same hash twice.
4. Rooms and run seeds.
5. Build fuzz and the monkey.
6. Bots: whole runs, balance bands, zero unfair hits.
7. Regressions: every fixed bug gets a test.
8. **Golden frames:** fixed, paused, seeded states of the real game captured at 1× and compared. A changed frame is not a failure, it is "look, then update": the tool draws old, new and difference on one sheet before it accepts.
9. Performance: a fight, the boss, ten rooms; void if the machine is busy.
10. Console: no error, no warning.

Exit codes carry meaning: 0 green; 1 a new failure; 2 only failures already written in a known-failures file; 3 nothing failed but pictures changed or timings were void. A known failure that *stops* failing is also red, so the list cannot go stale. "Not yet" never counts as a pass.

Before any of that exists, build **one whole-stack scripted fight**: real sim, real room, real hero and one enemy in the real renderer, driven by a script, with a `--check` mode. FARSICK's found most of its integration faults (hit poses starting late, the blade hidden behind its victim, reach that did not match the art, a double flash) before there was a game to play.

Three things made this trustworthy rather than decorative:

- **Planted faults.** For every check there is a control that puts one fault into a *copy* of the tree and proves the check fails and names it. FARSICK had 58. A check with no control is assumed not to work. A changed or void check is never counted as passed.
- **Clean boot.** `tools/clean-boot.mjs --staged` archives exactly what is about to be committed into a temp folder, boots it headless (title, hub, one fight) and fails on any page error. Run before *every* commit. FARSICK shipped two commits that did not boot because a working tree full of other agents' files hid the missing ones.
- **Recipes are executable.** The "how to add a weapon, a charm, an enemy" document is run by a tool in a throwaway copy, so it cannot rot.

---

## 13. Process

### 13.1 Order of work

Depth of finish before depth of content. FARSICK built 23 boons, 18 evolutions and 12 events before its hero had all the cels she needed, and then had to freeze content, pull a weapon and three items out of the game, and write the sentence "depth of content is finished; depth of finish is not." Do it the other way round.

1. **Foundations.** Palette, `Buf`, PNG and sheet tools, the loop, the test handle, a grey-box room.
2. **Five proofs, each small, each with a pass mark written first:** (a) the static badger triad at three sizes; (b) the outline three-way; (c) one clearing in the real renderer in daylight with dappled shade; (d) the living floor with 300 bullets and 64 lights under 4× CPU throttle; (e) grey-box combat on ticks: roll, swing, parry, a powder cloud and a spark, with rectangles.
3. **The gate.** Bram with idle, run, roll and one swing; the Theodolite Surveyor (it is the parry lesson); one dressed clearing; one parry and one detonation; all in the real renderer, judged blind. **Nothing else is drawn until this passes.**
4. **The first minute.** Page load to first parry in the Hollow. Then one stage, then the remaining enemies, then the boss, then the Fuse's breadth.
5. Counts in the concept (6 weapons, 12 charms, 4 enemies) are **ceilings**. Every item carries an art-cost number, and anything whose art is not drawn is held out of the offer by a list in one file. A verify part counts what is owed.

### 13.2 Working with several agents [F]

- **Shared-tree edits collide.** One agent's palette ramp edit turned another's finished asset orange; determinism runs differed while `src` was being edited under them. Give each agent a private scratch directory, take every capture for judging from a clean archive of a commit, and make the palette file append-only while art is in flight.
- **Ownership walls leave work unwired.** Agent logs kept ending in a "NOT WIRED" list. Name one integrator, and make registering a new actor, prop or item a single line in a single file.
- **Critics judged the wrong thing** three times: stand-ins captured 15 minutes before the real art landed, a software preview, and swapped names. Stamp every capture with its commit, and expose `state().standins` so a capture can refuse to be taken while anything is standing in.
- **A check that lives in a scratch folder cannot be rerun.** Commit it.
- **A ruling made mid-task strands work built on the old one.** Mark the section that wins and give a map from old to new.
- A log format that worked: what changed; conflicts and how they were decided; tried and dropped; weak spots; notes for the lead.

### 13.3 Judging

- Write the pass mark before you see a score.
- **Subagents of your own session are not blind**: they can see commit titles and project memory. For a truly blind read use a different model family from a folder outside the repo, and keep commit titles neutral until judging is over.
- Hide unchanged frames and one identical pair in every set. One FARSICK judge ranked the same still 2nd and 7th.
- Ask two questions, "which is more finished?" and "which would you ship?" They disagree, and the first finds the craft gaps.
- Swap sides between two runs. A result that flips is no result.
- Show a thing in its scene, not as a crop.
- Never judge your own painting. Never judge per cel: judge seeded frames and true-speed strips from the engine.
- Critics speak in RGB and impressions; map each note to the nearest (ramp, step) or pose change, and when two critics conflict, pick one and log why.
- **Two critic rounds at most on anything.** Then one fix round on the high-severity findings, then move on with the mediums logged.
- High severity means a stranger would say one of four things: "programmer art", "AI art", "can't read it", "feels dead". Pass means no high-severity finding.

### 13.4 Records

- `STATUS.md`: the global record and the ground rules, read first after every context compaction.
- `docs/agents/<agent>.md`: each agent's log of what it tried and what it found.
- `docs/decisions/NN-*.md`: one page per bake-off with the scores.
- A gaps file written for someone who was not there: each gap says what is wrong, how you know, where it lives and what would close it.
- Research numbers are labelled sourced, measured or estimate. FARSICK's research was mostly estimates and said so; that honesty is why the bake-offs happened.

### 13.5 Reference images

FARSICK kept a folder of locked reference pictures as a target to look at and measure against, with a hard rule: **no tool may read a reference's pixels into game data.** No pixeliser, no trace, no palette dump. Art is authored from looking. If the owner allows generated or collected references for this game, the same rule applies, and where a rule and a reference disagree the rule wins (references carry per-pixel noise and soft glows that are model artefacts). Paid generation needs the owner's yes each time.

---

## 14. What "done" means for the vertical slice

- A stranger loads the URL and is moving within 3 seconds, parries within 15, and can say what the Fuse did after one run.
- Twelve seeded fight frames with fire on screen pass the reading tests in 9.3.
- 80% of seeded stills are called "shipped" by blind judges, and nothing at game speed draws a high-severity finding.
- `verify` exits 0 from a clean archive with an empty known-failures list, and every check has a planted fault.
- 60 fps at 1080p on one mid-range laptop that is not the development machine.
- A bot's full random run reports no stand-ins and no unfair hits.
- Someone has played for fifteen minutes with sound on. No FARSICK judge ever listened to the game; do not repeat that.

When you report progress, say plainly what is not done, not proven, or below the bar, and keep that list in the gaps file. That habit is the most valuable thing FARSICK has to hand over.
