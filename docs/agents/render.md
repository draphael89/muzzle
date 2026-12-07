# render agent log (2026-12-06)

## What changed

- **`src/render/`** is the renderer, ported from FARSICK and reworked for daylight. It contains:
  - `renderer.js`, the API;
  - `gpu.js`, which holds the passes and targets;
  - `gl.js`, `atlas.js` and `bench.js`, ported as they were (gl.js now sets floats through `*fv` with a scratch array);
  - `pack.js`, which owns the Buf → G-buffer bytes, `PART` → class mapping, the ramp tables and `stepped()`;
  - `room.js`, the per-room upload: floor, `floorAlt`, occluder grids and dapple;
  - `grid.js`, the living-floor states and dirty-rect helpers (DOM-free);
  - `dapple.js`, the leaf mask from hand-typed stamps plus coverage (DOM-free);
  - `moods.js`: `noon`, `morning`, `smoke`, `lowsun`, with `mixMood`;
  - the shaders in `shaders/common|gbuffer|light|post.js`;
  - `index.js`.
- **`src/fx/overlay.js`** is FARSICK's overlay as it was. Only its import changed, to `core/math.js` (`dsin`, `dcos`, `datan2`).
- **`src/shell/`** contains:
  - `loop.js` (as it was) and `camera.js` (the feel import removed, `shake: 6`);
  - `input.js` (the combat.md actions plus the lab keys);
  - `font.js` (3x5);
  - `registry.js` (kind → actor module, with stand-in boxes);
  - `draw.js` (scene → frame);
  - `labroom.js` (the lab painter) and `lab.js` (the lab scene and stress);
  - `debug.js` (`window.__game`) and `app.js`.
- **`src/main.js`** sets up error and warning capture and boots the app. **`index.html`** is the page.
- **`tools/`** contains:
  - `headless.mjs`: FARSICK's harness. It also collects warnings and refuses SwiftShader, software and llvmpipe renderers.
  - `serve.mjs`: port 8110.
  - `play.mjs`: `boot`, `capture`, `determinism` and `perf`.
  - `test-render.mjs`: 145 checks.
- Nothing outside these paths was touched. FARSICK was only read. No art, rooms, moods or refs were copied from it. The far-sky water,
  void parallax, eclipse, farsight, iris and postal features were all stripped.

## Pass marks (as run)

| Mark | Result |
|---|---|
| `node tools/play.mjs boot` | PASS on Metal (Apple M5 Max). 0 errors, 0 warnings (console and `Log`), no GL error, 120 ticks. Its own controls: `--plant warn` and `--plant gl` each exit 1. |
| `node tools/play.mjs determinism` | PASS. Two fresh loads at seed 7 give `7f541b1b:242290d8` for step(120) and then a scripted fire and bloom run. Seed 8 gives `43d31885:1a19f387`, so the control differs. |
| `node tools/test-render.mjs` | 145 passed, 0 failed (final run below; 137 and 143 on the two runs before the last sections were added). Every check that can carry a planted fault has one (see the list below). |
| Noon turf | Sunlit turf (steps 3–4) is at OKLab L p50 .516 (p10 .47, p90 .52). Shaded turf is at p50 .359. Both are tested, and planting `keyShadow: 0` makes the test fail. |
| 4x lab capture | `lab-noon-4x.png`, `lab-floor-4x.png` (cut, fire, ash and the bloom ring), `lab-morning-4x.png`, `lab-lowsun-4x.png`, `stress.png` and `lab-views-*.png` (all regenerated at 17:19) in the lead's `scratchpad/render/`. Written by `play.mjs capture` through `src/art/tools/png.mjs`. |

What `test-render` covers. Each item lists its planted-fault control where it has one.

- **DOM-free modules**: control is a planted `document`.
- **No `Math.random`**: control is a planted call.
- **No clock in lab or sim-side code**: control is a planted `performance.now()`.
- **`src/render` imports nothing from `shell`, `game` or `content`.**
- **Mood completeness**: control is a mood missing `keyShadow`. `mixMood` endpoints are also checked.
- **Dapple mask**: it is seeded, and it covers 35–65%.
- **Grid dirty rect** grows inclusively, in place.
- **Burn state** round-trips.
- **Frame purity**:
  - same pixels after drawing other views, after atlas eviction, and in a fresh page;
  - control: the next tick differs.
- **Context loss**: lost and then restored gives the same pixels.
- **Views**:
  - albedo, normals, z, light and shadow exist, and each differs from the final frame;
  - control: an unknown view throws.
- **Daylight**:
  - sunlit and shaded L are in band, and planting `keyShadow: 0` breaks the shade band;
  - the stand-in casts down and to the right;
  - the hedge shadow edge is crisp;
  - all four moods differ, and a cross-fade at k = 1 equals its target;
  - every mood keeps a shade step: noon ≥ .10 L, morning, smoke and lowsun ≥ .07 (measured .084, .077, .099). Control: a mood
    with `keyShadow` .1 fails. The other moods get a softer floor on purpose: hazier keys and brighter skies.
- **Dapple**:
  - covers 25–75% of the north third and none of the south;
  - forms clusters rather than noise (edge count);
  - holds still within a step; control: it moves between steps;
  - leaves emissive pixels unchanged.
- **Living floor**:
  - a state change outside the dirty rect is not uploaded; marked dirty, it is;
  - the rect is emptied in place;
  - NONE gives back the exact base floor, and a neighbouring cell never changes;
  - ash, bloom and burning each change the cell;
  - key 1 cuts, and cut cells skip their fringe sprites;
  - key 2 lights a fire that spreads and ends in ash;
  - key 3 makes a ring that leaves bloom;
  - every final pixel is opaque.
- **Overlays**: a hostile shot's core is `danger` 7 plus at most its own bloom (measured 255,239,255 against 255,231,246; within 12,
  never below), with a dark rim. Control: without the shot the pixel differs.
- **Bench**: `R.bench` under the live GPU timer leaves no GL error and the timer keeps sampling. Control: with the stand-aside flag
  defeated the queries nest and the gate fails.
- **Sprite options** on the hero and on a foe (the dummy): `flash`, `dissolve`, `tint`, `blob` and `cast` each change the frame, and clearing each gives the
  exact baseline back. A full flash is flat `blaze` 7 (control: not without it). Dissolve survivors stay world-anchored when the
  camera moves 1 px (control: the dissolved box differs from the whole one). `see` draws a ghost only where a prop hides the hero
  (behind the north stump it changes the frame; control: in the open it changes nothing).
- **UI overlay**: a 3x5 glyph drawn through `draw.onUi` reads back in `paper` 7 at its screen pixels. Control: without the hook, none.
- **fx under shade**: a hostile shot in the dappled hedge shade has the same core with `shadows` and `dapple` at 0. Control: the
  ground under it brightens from .359 to .52.
- **Real input**: CDP key events (hold D) walk the hero; after key-up it stops. A CDP mouse move sets the aim to exactly the room pixel
  under the pointer. Control: before the move the aim was the body.
- **Odd window**: 1500x900 CSS at dpr 2 boots clean, gives a 3000x1800 canvas, a 500x300 view at scale 6, and `pixels()` returns it.
  A real mouse move there aims at exactly the room pixel under it (device px = CSS px × 2, minus the view offset, ÷ 6).
- **Gate controls**: the clean gate every section uses passes on a clean page, and fails on a planted `console.warn` and on a planted
  GL error (INVALID_OPERATION).
- **Allocation**: under 64 B/frame. Control: a planted per-frame allocation in renderer code is seen. With `R.timing = false` the
  renderer allocates under 8 B/frame.

## Stress (`?scene=lab&stress=1`)

The stress scene is 300 hostile shots in the fx overlay (round, dark rim, `danger` body, `danger` 7 2x2 core, moving), 64 moving
lights (4 of them shadowed), and a fire front that lights one column of the south grass patch every tick.

`node tools/play.mjs perf --stress` (throttle 4 by default, then an unthrottled phase) was run three times at about 17:25, after the
bench fix below. The tool records `uptime` before and after. **The machine was heavily loaded by other sessions** (1-minute load
averages 13–23), so by the lead's rule **every number below was taken under load and is void**. They are reported as measured, not as
passes. A quiet-machine run is still owed.

**The bench fix.** Until 17:22, `__game`'s one-frame-in-four GPU timer (in `debug.js`) wrapped `R.frame`, and `R.bench` called
`R.frame` inside its own timer query. Timer queries cannot nest. So the wrapper's `beginQuery` failed (INVALID_OPERATION), and its
`endQuery` ended the bench's query early, after 1–4 of the 4 amplified frames. **Every timer-query GPU figure from before 17:22 is
under-reported**, including the 0.36 ms in the earlier version of this file. The stuck queries also stopped the live timer for the
rest of the page (`gpuMs n: 0` in the unthrottled phase). Fixes:
- `R.bench` sets `R.benching`, and the wrapper stands aside while it is set;
- the wrapper drains finished queries every frame.
The `bench` test section checks both, and its control (the flag defeated) fails the gate with that GL error. The old runs are kept in
`scratchpad/render/perf-void-nested/`.

| Run | Load before → after (1/5/15 min) |
|---|---|
| 1 | 12.86 23.31 24.57 → 20.27 23.15 24.40 |
| 2 | 20.27 23.15 24.40 → 22.94 23.77 24.57 |
| 3 | 21.83 23.52 24.48 → 14.20 21.14 23.54 |

| Measure | Run 1 | Run 2 | Run 3 | Budget | Met? |
|---|---|---|---|---|---|
| GPU p50 per frame at 4x throttle: best of five benches (each 240 timer queries of 4 frames) | 0.48 ms | 0.37 ms | 0.41 ms | | |
| The five bench p50s, for spread | .62 .54 .54 .48 .54 | .40 .68 .72 .49 .37 | .60 .45 .66 .41 .47 | | |
| ×4 amplification, best of five (`gpuP50x4`) | 1.91 ms | 1.47 ms | 1.65 ms | ≤ 2 ms | yes, narrowly; void (load) |
| ×4 amplification, median of five | 2.15 ms | 1.97 ms | 1.89 ms | ≤ 2 ms | 2 of 3; void (load) |
| GPU p50 per frame, unthrottled benches | 0.39 ms | 0.43 ms | 0.31 ms | | |
| GPU, live loop, one frame in four timed singly (includes queueing) | p50 1.27 / p95 1.63 | 0.92 / 1.78 | 0.97 / 1.68 | | |
| CPU render p95, unthrottled tight probe (`cpuProbe(400)`: step+draw back to back) | 1.45 ms | 1.16 ms | 0.96 ms | ≤ 1.5 ms | see below |
| of which overlay upload p95 (same probe) | 1.41 ms | 1.11 ms | 0.93 ms | | |
| CPU render p95, unthrottled paced live loop (600 frames at 60 Hz) | 0.17 ms | 0.15 ms | 0.28 ms | ≤ 1.5 ms | yes; void (load) |
| CPU render p50 / p95, live loop at 4x throttle | 0.47 / 0.94 | 0.59 / 0.99 | 0.55 / 0.93 ms | | |
| Live loop at 4x throttle | 60 fps, 0 drops | 60, 0 | 60, 0 | | |
| Steady allocation, renderer (heap sampling, 600 frames of the live loop) | 53 B/frame | 50 | 50 | 0 | **not met** with `R.timing` on; about 1 B/frame with it off (tested, < 8) |
| Steady allocation, shell (loop, input, camera, draw, debug log) | ≈ 440 B/frame | ≈ 450 | ≈ 450 | 0 | **not met** |
| Steady allocation, lab stress step (test scene only) | ≈ 1.3 KB/frame | ≈ 1.35 KB | ≈ 1.35 KB | | |

**CPU render p95 sits on the budget line and is not reliably met.** Across the nine tight-probe runs today the p95 was 1.08, 1.52 and
1.30 (earlier code), 1.53, 1.94 and 1.35 (before the bench fix), then 1.45, 1.16 and 0.96. Four of the nine are over 1.5 ms. The p95
is almost all overlay upload: when 300 shots dirty the whole view, three R8 `texSubImage2D` calls of about 230k px each. The paced
live loop is ten times lower (0.15–0.28 ms), because the probe draws back to back without vsync and the upload waits on a busy GPU
queue. Under this load I cannot separate queueing from real cost. The fix to try is one RGBA8 overlay texture instead of three R8s,
or ping-ponged textures.

The renderer's residual 50 B/frame comes from the three `performance.now()` calls behind `stats.cpuMs` and `stats.overlayMs`.
`R.timing = false` removes them. The shell's ≈ 450 B/frame (`loop.js` ≈ 130, `input.js` sim and tick ≈ 180, `debug.js` log ≈ 86,
`camera.js` ≈ 25, `draw.js` ≈ 25) was not chased.

## Decisions and why

- **The sun has its own target.**
  - The KEY pass writes an RGBA8 `sun` target: R = shadow × dapple, G = shadow, B = dapple.
  - It is not added into the lamp target, because the olive fix's hot/cool wash would grey sunlit turf.
  - The resolve adds `key × N·L × sun.r` on top of the cool ambient.
- **Shadows are binary.**
  - One ray and one tap per pixel. Occluders use a 1 px fine grid under an 8 px coarse grid.
  - Actor casters use their atlas silhouettes, up to 24 of them.
  - Shadows are crisp (no soft taps, so no banding) and short: a mood's `shadowLen` is how long a body's shadow lies, in its own heights
    (noon .7). The shadow ray keeps `keyDir`'s bearing and takes that length; shading still uses `keyDir` itself, so the low sun stays on
    upright faces. At the sun's own angle (1.73) three blind readers named the shadows the least finished thing on screen; .7 was
    preferred to 1.73 and to 1.0 in blind pairs, and a strength of .8 against 1 was not seen at all.
  - A body's contact blob is part of its shadow: the sun pass reads the blob (the G-buffer's AO channel) as shadow, one tone with the
    cast silhouette, so the shadow starts at the feet. Where the sun is already off, the blob takes .72 of the sky light instead.
- **Bodies are lit at their feet.**
  - An actor's sun ray starts at height 8 above its ground row, and it takes the mean dapple × coverage instead of the speckle.
  - So no stripe of shadow crosses a body, and nothing blinks while it walks.
  - Floor pixels project the canopy mask to their own height. Grass blades (FOLIAGE) take it at their screen pixel, because
    per-blade heights scattered it into noise.
- **Dapple is a mask on the sun only.**
  - Ambient, emissive pixels and the fx and ui overlays never see it.
  - The mask is `dappleMask(seed)`: five hand-typed leaf stamps on three lattices, giving about 52% cover. Each texel is a cluster id.
  - A cluster shows where id < coverage × 256, so a coverage edge thins out in whole clusters.
  - There are two flutter sets (odd and even ids). Each gets its own whole-pixel offset, stepped every 8 ticks (7.5 Hz).
- **Noon tuning.**
  - The ambient was scaled to 0.57 of the first pass, so shade lands at .36 and sun at .47–.52.
  - The key is unchanged at `[1.9, 1.62, 1.12]`. `warm` is .45 at noon (fire is weaker against daylight).
- **Campfire in daylight: no olive.** Measured hue around the fire, by distance:

  | Distance | Hue | Chroma |
  |---|---|---|
  | 7–12 px | 78 (cream gold) | |
  | 12–20 px | 116 | .053 (muted) |
  | beyond | 141 (turf) | |

  Before the fix the hue was 104, olive, with chroma .10. Three changes made the difference:
  1. Where the fire outshines the day, the daylit term washes toward the surface's grey, scaled by how much it outshines. Scaling by
     that ratio leaves no disc edge.
  2. The saturation guard that kept warm surfaces from washing now applies only when red is the largest channel. It used to catch
     green turf.
  3. A faint skirt brightens in the surface's own hue.
- **Living floor.**
  - One R8 texture of cell states, uploaded on the dirty rect only. The floor shader picks base, `cut`, `ash` (also under fire) or
    `bloom` per cell.
  - `bloomRing` shows the bloom floor inside its radius with a Bayer edge per cell. No alpha anywhere.
  - Burning cells draw flat flame tongues (three tones, ragged, stepped) as a stand-in.
- **The dirty rect is inclusive.**
  - The sim agent's grid (`src/game/grid.js`, `docs/agents/sim.md`) documents an inclusive rect, empty when x1 < x0, with a
    `clean()` that sets −1.
  - I first built a half-open rect, then switched the renderer and `src/render/grid.js` to the sim's contract.
  - The renderer empties the rect in place exactly as `clean()` does, so the sim must not also clean before the renderer has seen it.
- **No boxed doubles per frame.**
  - Float uniforms go through `uniform*fv` from Float32Arrays. Mood values use `m1` and `mm`, params use a Float32Array mirror
    (`P.v` at `P.i[name]`), and post uses a `Float32Array(4)`.
  - Sprite slot ids are frame-stamped rather than cleared from a Map, because `Map.clear()` reallocates.
  - Together these took the renderer from 2121 to about 52 B/frame, and about 0 with `R.timing = false`.

## Tried and dropped

- The dapple projected to every pixel's height on grass. It looked like noise, and was replaced by screen position for FOLIAGE.
- Washing the daylit term by a fixed 0.6 inside any lamp's radius drew a grey disc with a hard edge at the light's radius. It was
  replaced by the outshine ratio.
- A hedge face with a pure south normal and steps 2–3 came out as a black bar. The face normal is now tilted to (0, .8, .6) and uses
  steps 4–5.
- Ash on steps 1–3 read as holes. It is now on steps 4–5 with soot specks.

## Weak spots

- The lab room is flat fills, not art. Grass reads as straw noise, the turf patches are blobby, and the hedges are crude. That is the
  env agent's job.
- Flame tongues on burning cells are a shader stand-in until authored flame cels exist.
- A big fire, as in stress, saturates to cream-yellow, because bin lights overlap and add up. It needs a cap on the summed fire light
  per area, or fewer, larger bins.
- Overlay uploads are three R8 `texSubImage2D` calls per overlay. When shots cover the screen the dirty rect is the whole view, and
  under load the p95 spikes to about 1.5 ms. The next step would be to pack ramp, step and em into one RGBA8 texture, or ping-pong
  the textures.
- Shell steady allocation (≈ 450 B/frame, not test code) and the lab stress step (≈ 1.3 KB, test code) were not chased. `font.width`,
  the aim `toWorld` and the label case were fixed.
- In `lab-floor-4x.png` the cut cells are few (21) and sit next to the fire. Cut is shown better by the living-floor tests than by
  that capture.
- `morning`, `smoke` and `lowsun` were re-tuned (ambients ×0.57, lowsun key raised to `[2.6, 1.35, 0.56]`). Their shade steps are
  .08–.10 against noon's .16; tested at ≥ .07.
- The south stump stands in tall grass. The lit blades break up its shadow into speckle, so it reads less clearly than the shadows
  on open turf.
- The hostile shot core is not exactly `danger` 7: its own bloom lifts it by up to about 9 per channel.
- Readback rows are top-down (present flips). Tests index them as `y * w`.

## NOT WIRED

- **The real sim in the app.** The lead's glue (`src/play/game.js`, commit `060f095`) builds a draw scene from the sim, and
  `tools/smoke-play.mjs` passes against my current `draw.js` contract (2400 ticks, 22 clips, 4 kinds; run at 17:18, no edits). But
  `app.js` only knows the `lab` scene. To play the sim in the page, add it to `SCENES` in `src/shell/app.js` with the
  `{room, painted, hero, step(input, view), ...}` shape the lab has. Input from `input.sim(toWorld, ...)` is already in the combat.md
  shape.
- **Real actor modules.** `src/art/bram`, `src/art/enemies` and `src/art/env` are not imported. Call `register(kind, module)` in
  `src/shell/registry.js`. Until a module is registered, the kind draws a stand-in box and is listed in `state().standins`.
- **Particles** (`frame.particles`) are passed through, but nothing in the shell makes any.
- **The UI layer** is created and uploaded but empty. `draw.onUi(ui, scene)` is the hook (tested with a glyph). The drawer is on
  `app.D`, and the last step's sim input on `app.I`.
- **Audio** does nothing. `?mute=1` is only read.
- **The `pause` action** is mapped (Esc, P) but unused.

## Notes for the lead

- Commit everything under `src/render`, `src/shell`, `src/fx/overlay.js`, `src/main.js`, `index.html`, `tools/serve.mjs`,
  `tools/headless.mjs`, `tools/play.mjs`, `tools/test-render.mjs` and this file.
- `src/game/grid.js` and my `src/render/grid.js` agree on the state bytes and the inclusive rect. Mine only adds helpers for
  painters and the lab.
- `PART` and the part → class table live in `src/render/pack.js` until art wants them (FARSICK kept them in `art/parts.js`). It is
  append-only.
- **Ruling needed: flash colour.** A full hit flash paints any actor flat `blaze` 7 (`R_FLASH` in `shaders/common.js`). STATUS.md
  gives blaze to Bram. Either flash stays blaze for everyone (the hit reads as one white) or foes get another flat colour. I left it
  as blaze.
- Shots are drawn by kind: `gold` (the parryable orb) in gold, friendly shot in grey `iron` and `steel`, hostile shot in `danger`.
  Zones are dashed `smoke` rings, never `danger`.
- The camera now takes the aim look-ahead (28 px, addendum 3.2). The default aim with no pointer is the body (`hero.y − 18`), so
  there is no look then.
- Pass `?seed=7&paused=1` for any capture. `__game.capture(view, {k, crop:[x, y, w, h]})` crops in internal pixels.

## The API as built

### Renderer (`createRenderer(canvas)` from `src/render/index.js`)

- **`loadRoom(painted)`**: uploads the floor, its alternates, the occluder grids and the dapple.
- **`setGrid(grid | null)`**:
  - Takes `grid = {cw, ch, mat, state, dirty}` with 4 px cells and an inclusive dirty rect.
  - A new grid object is uploaded whole; after that, only the dirty rect is uploaded, and then emptied in place.
- **`frame(f)`**: draws one frame. `f` is:

  ```
  f = { t, cam:{x,y}, mood?, post?, ground?, fx?, ui?, sprites?, canopy?, particles?, lights?, bloomRing?:{x,y,r}, bleed? }
  ```

  - `mood` is a name, `{a, b, k}`, `[a, b, k]` or a mood object.
  - `ground`, `fx` and `ui` are `Overlay` instances. World layers say which world pixel is their (0,0) via `cx`/`cy`; the UI's (0,0)
    is the view's top-left.
- **Sprite record**:

  ```
  { buf, x, y, gy?, z, slot?, cast?, flash?, dissolve?, tint?:[ramp, step, amount], blob?:{rx,ry}, see?, cell? }
  ```

  - `slot`: `'hero'` is the hero; `'prop'` or undefined means a prop; anything else gets an actor id per frame.
  - `cell`: the sprite is skipped (and casts no shadow) when that cell is CUT, ASH or burning.
  - Sprites are sorted by `gy`, falling back to `y`.
- **Light**:

  ```
  { kind, x, y, z, r, color:[ramp, step] | [r, g, b], power, flicker?, shadow? }
  ```

  - `kind` is one of `campfire fire flame lamp ember glow water muzzle shot spark bloom`. Any other kind throws.
- **Other methods and fields**:
  - `setView(v)`: `final albedo normals light emissive z shadow bloom resolve class object occluders ghost fx lamps ground ui atlas`;
  - `setParam(k, v)` (see `DEFAULTS`), `toWorld(dx, dy, cam, out)`, `readPixels()` (top-down rows), `sync()`, `bench(n, amplify)`;
  - `lose()`, `restore()`, `onrestore`, `evictAll()`, `destroy()`;
  - `size` (view w, h, scale), `stats`, `timing`.

### Painted fields consumed

| Field | Meaning |
|---|---|
| `floor` | Buf, room-sized, with VOID holes kept |
| `floorAlt.cut`, `.ash`, `.bloom` | Buf, same size as `floor`. Missing means the base floor. |
| `occluders` | `[{x, y, w, h, height}]` |
| `dapple` | `{w, h, data, tile}`. Optional; the default is `dappleMask(1)`. |
| `dappleRects` | `[{x, y, w, h, feather?}]`, or `dappleMap` (one byte per 8 px) |
| `mood` | Default mood name |
| `sprites` | Static records, drawn by `draw.js`. A record with `cels: [Buf]` animates at 7.5 Hz. |
| `lights` | Authored lights |

Part tags (`Buf.part`): `NONE 0, WATER 1, VOID 2, FLOOR 3, WALL 4, CAP 5, FOLIAGE 6, METAL 7, ACTOR 8, FLAME 9, FX 10, OUTLINE 255`.
CAP is never shadow-tested. FOLIAGE sways and takes dapple at its screen pixel. FLAME and FX are unlit.

### Scene → frame (`src/shell/draw.js`)

```
scene = { room, painted, actors:[{kind, x, y, z, px?, py?, facing, clip, cel, flash, dissolve, cast, cell?, slot?, tint?, blob?, see?}],
          shots:[{kind, x, y, z, vx, vy, friendly, alive?}], zones:[{kind, x, y, r, life, alive?}], grid, lights:[], cam:{x,y}, post:{},
          t, mood?, bloomRing?, particles?, labels?:[{x, y, text}] }
```

- Actors are interpolated with `px`/`py` when present, then rounded.
- Shots go to the fx layer, unlit, by kind. `kind: 'gold'` (the parryable orb) is a gold disc. Friendly shots are grey lead (`iron`
  with a `steel` glint; a `slug` is bigger). Hostile shots are a `danger` disc with a dark rim and a `danger` 7 core. Shots with
  `alive === false` are skipped. Their shadows go to the ground layer.
- Zones are dashed `smoke` rings on the ground, marching; never `danger`. `alive === false` is skipped.

### Registry (`src/shell/registry.js`)

`register(kind, { clips, frame(clip, cel, facing) → Buf[], sockets })`.

### Test handle (`window.__game`)

- `step(n)`, `press('right:30 lab2 .:20 right+down:10 aim 300 200')`, `state()`;
- `capture(view, {k, crop})`, which returns a PNG data URL; `pixels(view)`, the internal frame as `{w, h, b64}` (top-down RGBA),
  which `play.mjs capture` encodes with `src/art/tools/png.mjs`;
- `hash()`, which is FNV-1a of the final frame;
- `goto(scene)`, `spawn(kind, x, y)`, `perf()`, `resetPerf()`, `pause()`, `unpause()`, `cpuProbe(n)`;
- `errors`, the console errors and warnings, uncaught exceptions and rejections;
- `app` (`app.D` is the drawer, `app.I` the last step's sim input), `R` (the renderer: `R.timing = false` drops the three
  `performance.now()` calls; `R.benching` is set while `R.bench` runs), `scene`, `input`.

`state().standins` lists every kind standing in, plus the renderer-level stand-ins.

URL parameters: `?seed=7&paused=1&scene=lab&stress=1&mute=1`.
