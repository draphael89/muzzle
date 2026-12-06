# fx: agent log

Owner: the fx sub-agent. It owns `src/fx/` (all files except `overlay.js`, which belongs to render), `tools/fx-sheet.mjs` and this file.
Status: built and checked, but **not wired into the game**. The lead does that; the steps are below.

## What exists

| file | what it holds |
|---|---|
| `src/fx/index.js` | `createFx({seed, fault?})` returns an `Fx` with `consume / draw / reset / out`. It also exports `LIGHT_KINDS` and `CAP`. |
| `src/fx/pool.js` | Struct-of-arrays pools, allocated once. They throw if a field name clashes with a pool member, which once hid the detonation. |
| `src/fx/cels.js` | Text-authored cels compiled to the overlay cel format: orb, diamond plus trail, hit stars, flame heights, casing, stun star, paper, leaf, petal, ash. |
| `src/fx/muzzle.js` | The muzzle flash, built in a (forward, side) frame and re-rasterised once for 32 directions into cels. No finished pixels are ever rotated. |
| `src/fx/paint.js` | Procedural helpers: `puff`, `brokenRing`, `celBroken`, `bars`. |
| `tools/fx-sheet.mjs` | `node tools/fx-sheet.mjs <outdir>` writes the strips. `--check` runs the proofs. |

All of fx is DOM-free. It never calls `Math.random` and reads no clock; the only fault hook (`fault:'random'`) exists to prove the check. Time is counted in sim ticks. Nothing fades by alpha: effects end by shrinking, hollowing (ring phase), breaking (gaps that grow) or dropping a ramp step.

## Contract

```js
import { createFx } from './src/fx/index.js';
const fx = createFx({ seed });

fx.consume(sim);                       // once after every sim.step(); deterministic, no per-tick allocation
const out = fx.draw(scene, sim, { ground, fx: fxLayer }, alpha);  // once per rendered frame, after overlays.begin()
fx.reset();                            // on room change or restart
```

- **`consume(sim)`** reads `sim.events` for this tick, plus `sim.shots`, `sim.zones`, `sim.grid`, `sim.enemies`, `sim.player` and `sim.worldSteps`.
  - Pools only age when `worldSteps` advances. So freeze and slow-motion hold the effects as well as the sim.
  - The fx rng (`Rng(seed,'fx-vis')`) is used here and only here.
- **`draw(...)`** is pure. Drawing the same state twice gives identical pixels; `--check` redraws every 50 ticks to prove it. Variety in `draw` comes from `rnd(hash)`, not from the rng.
  - `alpha` is accepted for interpolating shot positions.
  - If `scene` is passed, `draw` sets `scene.post`, `scene.bloomRing` and `scene.particles`.

### Output shapes (`out`, one reused object)

| field | shape | notes |
|---|---|---|
| `lights` | array of up to 24 records `{kind, x, y, z, r, color:[ramp, step], power>0, flicker, shadow}` | `kind` is always in the renderer's list (`campfire fire flame lamp ember glow water muzzle shot spark bloom`); `--check` asserts it. The records are pooled and the array is reused, so only its length changes. |
| `post` | `{vignette 0..18, hurt, flash, danger, freezeTint}` | `setPost` reads `vignette`, `flash`, `danger` and `freezeTint`. `hurt` is an fx-side value that is already folded into `vignette`. |
| `shake` | `{x, y}` | Whole pixels, clamped to ±6. Trauma model plus directional kicks. |
| `bloomRing` | `{x, y, r}` or `null` | The clear bloom. r = min(150, t·2.2) over 84 ticks. |
| `flash` | `Float32Array(enemies.length)` | White hit-flash, 0..1, per enemy slot. |
| `flashBram` | number 0..1 | White hit-flash for Bram. |
| `particles` | `{n, x, y, z, size, ramp, step, em}` typed arrays, cap 1536 | Lit particles: embers, sparks, petals. |

### What draw paints, back to front

| layer | what goes there |
|---|---|
| ground | decals (soot, scorch) → shot shadows (y+10) → cloud mass in three smoke tones → ground puffs → bits → fire bed and coals |
| fx | cloud wisps → flame cels → embers → fx puffs → blasts → rings → sparks → marks (powder specks and pips, stun stars, the dummy number) → friendly shots (pellets, slugs and their trails) → muzzle flashes → stars (hit and parry) → tells → **hostile shots last**, so nothing covers them |

### Colour discipline (checked per row by `--check`)

| ramp | used only for |
|---|---|
| danger | hostile shots and tells |
| gold | the parryable shot and the parry flash |
| flame | fire, the muzzle flash and the detonation |
| jade | the bloom and its petals |
| glim | sparks, slugs, hit stars and the parry ring |

## Integration steps for the lead (NOT WIRED)

1. Create one fx at boot with `createFx({ seed: runSeed })`. Call `fx.reset()` on each room load.
2. After every `sim.step()`, call `fx.consume(sim)`. Do this for every step, including a step that changes nothing in the world, because fx reads `worldSteps` itself.
3. Before building the scene:
   - add `out.shake.x/y` to the camera (they are already whole pixels);
   - copy `out.flash[i]` to each enemy actor's `flash`;
   - copy `out.flashBram` to Bram's `flash`.
4. **`src/shell/draw.js` needs a hook.** `D.draw` calls `overlays.begin(camX, camY)` and then `R.frame` with nothing in between.
   - Add an `onFx(scene, overlays)` callback right after `begin()`. In it call `fx.draw(scene, sim, overlays, alpha)`.
   - Append `out.lights` to `scene.lights` before `R.frame`.
5. Delete the stand-ins in `draw.js` that draw shots and zones (the clouds); fx draws both now. Keep the render-owned actor drawing.
6. Render agent: drop the floor shader's stand-in flame tongues on burning cells. fx draws the fire (ground bed plus flame cels plus fire lights), and the two would double up.
7. Post: fx passes `vignette`, not `hurt`. `setPost` already reads that.
8. The renderer does not yet draw `bloomRing`. Until it does, the clear bloom shows only as jade petals and the bloom light. The sheet draws a jade marker ring for the strip only.

## Checks: `node tools/fx-sheet.mjs --check` (exits 0)

Each check is proven by a planted fault that makes it fail. The tool runs every fault itself and prints the failure it caught.

| check | what it asserts | planted fault, and what the check reported |
|---|---|---|
| determinism | Two 600-tick busy runs with every event type hash the same; draw is pure (a redraw every 50 ticks is identical). | `random` (rand → Math.random): "two runs differ: 1abeae2c vs 71f5a126" |
| no growth | A census of every array, typed array, Map and Set at tick 59 and tick 659 shows the same sizes (163 arrays). | `grow` (a push per spark): "fx.grow:104 -> 1076" |
| reserved ramps | Each of the 15 effect rows draws only its allowed reserved ramps. | `ramp` (gold pixel on hit stars): "melee draws gold" |
| output shapes | Lights, post, shake and flash keep the renderer's shapes over 400 ticks. | `lightkind` (kind 'torch'): "light kind the renderer does not know: torch" |
| real sim | 900 ticks of the real sim (greybox room, dummy, pitcher, 2 surveyors; 31 event types) are consumed and drawn with no throw and no table growth. | Relies on the growth census above. It has no fault of its own. |

The `node -e "import('./src/fx/index.js')"` import check passes.

Last-minute fixes to the check: the tell row now allows gold, because its script fires a gold shot at t=40. Both growth censuses now share `grown()`, which ignores `out.lights` length by design.

## Look-and-fix passes

Strips: `/private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/fx/final/`. Earlier passes are in `p1`–`p15` next to it. The strips are 3x scale on `GROUNDS.floor` and the dark green, with a 1x strip under each.

The brief asked for at least 6 passes on each key effect. I made fewer, and these are the true counts:

| effect | passes | main changes |
|---|---|---|
| shots | 4 | The gold diamond was a cross or sparkle; it is now a fat filled diamond, with the glint kept inside the shape. Trail diamonds are gated on distance flown, so none appear at spawn. Fixed the camera. |
| parry | 4 | The ring read as a crosshair. It is now glim only, delayed 2 ticks and smaller (r 12→22). The star is bigger, painted procedurally, and drawn after the friendly shots. Each star cel holds 3 ticks. |
| muzzle flash | 5 | It looked like an ellipse, and the dark reds read as blood. Now: star, then a three-prong cone, then a wisp, in flame 4–7 only, drawn over the pellets. Checked in all 32 directions (`muzzle-dirs.png`). |
| detonation | 4 | It was invisible: the pool field `n` overwrote the pool's capacity. Now a flame 6/7 disc, then a thick breaking ring (6→4→2 px), scaled down with chain depth, a soot speck band, and lighter soot puffs with no sphere highlight. |
| fire | 4 | It was a noisy carpet. Now a ground bed with winking coals, sparse flame cels from a better cell hash, and fewer embers. |
| smoke cloud, tell, foes, Bram, melee, shove, dry click | 1–2 each | |

One fix that applies everywhere: `step()` now runs before events, so the first cel of a new effect is actually shown.

## Weak spots

- **Puffs** (death smoke, dust) still read as small balls.
- **The smoke cloud** is a solid grey mass with a pixel edge. It should break into separate lumps and have a lit top.
- **The fire patch** follows the 4-px grid, so its edges are square.
- **The magenta orb's pulse** is subtle at 1x.
- **Debris** (casings, paper, leaves) is tiny at 1x.
- **Enemy head heights** (`HEAD = {surveyor 42, dummy 30, pitcher 26}`) are guesses. Stun stars and the dummy number float above these heights.
- **The dummy's digit font** is duplicated inside fx (`DIG`) instead of shared with render.

## NOT WIRED / needs from others

- **Lead:** do integration steps 1–5, including the `onFx` hook in `src/shell/draw.js`.
- **Render:**
  - drop the floor shader's flame tongues;
  - draw `scene.bloomRing`;
  - expose a head or socket height per actor so fx can stop using `HEAD`;
  - optionally export the digit font.
- **Sim:**
  - emit an event when `e.powder` is cleared on death (fx can only infer it now);
  - optionally put head-height data on enemy defs.
