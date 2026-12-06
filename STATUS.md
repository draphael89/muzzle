# MUZZLE: status and ground rules

Read this first, every session and after every context compaction. Agent logs: `docs/agents/<agent>.md`.

A browser pixel-art action roguelike. Bram the badger fights the Briarwood Land-Clearing & Zoning Authority with a
blunderbuss and a hedge-cleaver. No engine, no image files, every pixel authored in code.

- The concept (what the game is): `docs/brief/01-concept.md`
- The FARSICK addendum (how to build it; its rulings win on drawing, rendering, timing, checking): `docs/brief/02-farsick-addendum.md`
- Combat as built (wins over the concept where they differ): `docs/design/combat.md`
- Palette: `src/art/palette.js`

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
   `/private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/<agent>/`, never in the repo.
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

## Gaps (what is not done, not proven, or below the bar)

- **Nothing has been seen in the real renderer with the real art yet.** The gate has not run.
- Proof (a) (three sizes) was not run: Bram was drawn once at 28 px, inside the addendum's ruling. Proof (b)
  (outline three-way) is folded into the gate's captures.
- Bram: limbs still read a little tube-like; hips and legs are one dark mass; the roll ball is small beside the
  standing figure; S and N run are subtle; the death map is a first pass. Nobody but the lead has looked.
- Surveyor: only the E view reads as a theodolite at once; hurt and stun look alike.
- Combat: questions 3 (parry) and 6 (masher) failed in round 1.
- The first minute's lesson switches the pitcher itself on `interact` (a yard toy, not a sim rule yet), and the
  pitcher's shots hurt like any other: the yard can kill a new player. Not judged by anyone outside.
- Interact (in the sim), pickups, the Live Fuse, stages, the other three enemies and the boss are not built.
