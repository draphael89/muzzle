# env agent: the Briar Hollow

Owner of `src/art/env/`, `src/world/rooms/` and `tools/env-preview.mjs`. Nothing else was touched. `palette.js` was not edited, and no new ramp is needed.

## What changed

- `src/world/rooms/shapes.js` (new, sim-safe). Provides `curve` (Catmull-Rom), `wander` (deterministic jitter), `band`, `fillPoly`, `fillDisc`, `inPoly` and `coverage`.
- `src/world/rooms/hollow.js` (new). Holds `FEATURES` (plain data), `outlines(f)`, `masks(room)` and `hollow()`. The room is 36 x 23 tiles = 576 x 368 px.
  - Collision is pixel-mask driven: a tile is WALL at 50% or more wall coverage, and WATER at 40% or more brook. LOW tiles go under the fire, stump, barrel and log.
  - Material is set per 4 px cell by the cell centre.
  - The same masks drive the painter, so collision, material and art agree.
- `src/art/env/`. The modules are `kit.js` (with `field()`), `ground.js`, `hedge.js`, `trees.js`, `flora.js`, `water.js`, `props.js`, `parts.js`, `paint.js` (`paintRoom`) and `checks.js` (composition asserts).
- `tools/env-preview.mjs`. Usage: `node tools/env-preview.mjs hollow --out <dir> [--seed n] [--only albedo,z,normals,part,sil,alt,solid,first,soft] [--crop x,y,w,h --scale k] [--check --seeds 1,2,..] [--plant <fault>]`.

## The Painted shape (`paintRoom(room, seed)`)

```
{ w: 576, h: 368,
  floor: Buf,                                   // one big layer: ground, water, grass body, hedges 'nw','w','ne','ne2','e', oak trunk + roots, dressing
  floorAlt: { cut: Buf, ash: Buf, bloom: Buf }, // whole-floor clones; differ from floor ONLY inside GRASS cells (asserted)
  sprites: Sprite[],                            // sorted by gy, gx, id
  canopy: Sprite[],                             // 7 pieces, z = 64, gy = y0 + 64, cast: true; draw after all sprites
  lights: [{ kind, x, y, z, r, color: [ramp, step], power, flicker, shadow }],   // 'fire' (208,176) r92, 'lantern' (286,112,z14) r48
  occluders: [{ x, y, w, h, height }],          // 168 (trunk height 96 was tuned while fixing the preview's shadow, but it ships as game data: retune for the real sun): trunk in 6 px columns (height 96), root segments, hedge 16 px cells (interior skipped), stump, log, barrel, barricade
  dapple: { w: 128, h: 128, data: Uint8Array, tile: true },   // 0 = leaf shade, 255 = gap; tile it in world space
  dappleCover: { w: 72, h: 46, data: Uint8Array },            // per 8 px cell, 0..255 = how much the dapple applies (0 in the yard)
  emitters: [{ kind: 'embers'|'pollen'|'leaves', x, y, w, h, rate }],
  sway: [{ kind: 'grass', part: PART.GRASS }, { kind: 'reeds', ids: [...] }],
  dress: Uint8Array }                           // debug: 1 where dressing was placed (the asserts read it); renderer can ignore
```

`Sprite = { id, kind, buf?: Buf, anim?: { cels: Buf[], hold: number[] /* ticks at 60 Hz */ }, gx, gy, z?, cell?, cells?, cast?, blob? }`. The buf anchor (ox, oy) is the ground point, so draw it at (gx, gy - z).

| kind | count | notes |
|---|---|---|
| `fringe` | 93 | `fringe-<row4>-<band16>`. Holds the lowest 6 px of each blade rooted in one 4 px row and one 16 px band, plus any blade pixels standing outside the patch (the ragged top). `gy` = foot of the 4 px row. `cell` and `cells` = the GRASS cells it belongs to, so hide the sprite when all its cells are cut or burnt. A body standing in the patch loses 4-6 px (asserted). |
| `hedge` | 12 | `hedge-s-k`, `hedge-sw-k`: 48 px chunks of the south hedges, sorted at their foot so actors pass behind them |
| `reeds` | 7 | `reeds-N`, anim of 3 cels, holds [38, 26, 34] |
| `flame` | 1 | `fire`, 6 cels, holds [6, 5, 7, 5, 6, 5], part FLAME (unlit, em 170-255) |
| `fire-ring` | 2 | `fire-ring-back` at gy = fy-8 and `fire-ring-front` at gy = fy+9; the flame sits between them at fy+2 |
| `stump` `log` `barrel` `barricade` `lantern` `stake` | 1 each | lantern z 14, cast false; stake anim of 3 cels with holds [20, 16, 22] |

### Part tags (`Buf.part`) and render class (`PART_CLASS`)

| id | part | class | id | part | class |
|---|---|---|---|---|---|
| 0 | NONE | DEFAULT | 12 | GRASS | FOLIAGE (sways) |
| 1 | FLOOR | FLOOR | 13 | FLORA | FOLIAGE |
| 2 | DIRT | FLOOR | 14 | LITTER | FLOOR |
| 3 | WATER | WATER | 15 | PROP | DEFAULT |
| 4 | SHORE | FLOOR | 16 | METAL | METAL |
| 5 | STONE | DEFAULT | 17 | FLAME | UNLIT |
| 6 | WALL (hedge face) | FOLIAGE | 18 | GLOW | UNLIT |
| 7 | CAP (lit hedge top) | CAP | 19 | PAPER | DEFAULT |
| 8 | BARK | DEFAULT | 20 | STUBBLE | FLOOR |
| 9 | ROOT | DEFAULT | 21 | ASH | FLOOR |
| 10 | MOSS | DEFAULT | 22 | BLOOM | FLOOR |
| 11 | FOLIAGE | FOLIAGE | | | |

Classes: DEFAULT 0, ACTOR 1, METAL 2, WATER 3, FOLIAGE 4, CAP 5, UNLIT 6, FLOOR 7.

## Decisions

- **One mask set for everything.** Each feature is a polygon, smoothed with Catmull-Rom and then given a deterministic wander. It is filled once into pixel masks. Collision (tile coverage), material (cell centre) and the painter all read the same masks. Tiles still quantise the masks at 16 px, so art and collision can disagree by up to half a tile at a wall's edge. A strict on-tile test failed: 5.5% of wall pixels by screen y, 14.3% by foot y + z, almost all inside the wall mask but on tiles under 50% covered. The check therefore allows 6 px. With that allowance 99.25% pass on seed 1, and that 6 px is the honest measure of the gap.
- **Raised forms use a heightfield.** `raise()` paints each ground pixel as a column, north to south, with nearer columns overwriting farther ones. The oak and the hedges are toned from the height-gradient normal, never from the top/face flag, which gave stripy dither.
- **The oak is one body.** The trunk is a cylinder of bark 5/4/3. The tone bands meander along the grain. There is one groove per 7-8 px with dsin drift, lit plate edges east of each crack, three knots and shade at the foot. The roots share the trunk's heightfield, with a buttress flare, and their grooves run along each spine.
- **Hedges are masses.** Each has a lumpy height, a lit top, a darker face and leaf clusters (dense on top, sparse on the face). Leaning trunks with flared feet are drawn after the leaves.
- **The turf is three big values.** Step 3 is lush (near edges and in oak shade), 4 is plain and 5 is worn. Step 5 now covers only the desire line from the fire to the path and pads in the yard. A mode filter and island drop keep the shapes big. Turf 3 never touches turf 5, and the contact shade cannot break that (a lift pass). There is no noise and no dither.
- **Dressing goes on separate seed streams by kind** (tufts, ferns, clover, litter, flower drifts), so retuning one kind does not reshuffle the others.
- **The fringe holds only the blade bases.** The rest of each blade stays in the floor, behind actors, so a badger in the grass reads as standing in it. It does not vanish.
- **No Math.sin, cos, hypot or fractional powers in art code either.** Art uses dsin/dcos and sqrt; the two fractional `**` powers were replaced with sqrt forms. The aim is identical results across engines. `src/world` has no banned calls and no clock, and there is no Math.random anywhere. `x ** 2` remains in places: it is exact in V8 but not formally guaranteed by the spec. Only V8 was tested, where two separate `node` processes give the same digests (seed 1 and seed 7).

## Room changes the lead should know about (they move gameplay numbers)

| item | brief | built | why |
|---|---|---|---|
| oak trunk base | about 180 px wide, centred near x 240 | about 186 px (x 150-336), centred about 243 | as asked |
| roots | sprawl down to about y 70 | down to about y 136 (west tip to y 92) | at y 70 they sit above the first screen. The camera clamps to (0, 77) at the spawn (232, 212), so roots ending at y 70 were invisible |
| lantern | "in a root alcove" | (286, 112, z 14), between the stub root and the south-east root | in view on the first screen |
| path | runs north at x 464-528 | the lane at the north edge is still x 464-528; from (496, -14) it curves south-west to (398, 148) | a straight north path is off the first screen. The curve puts about 60 px in view, top right, leading the eye to the barricade |
| barricade | about y 40 | x 464-528, foot at y 44 | as asked |

- The barricade sign shows "SITE 04" in 1 px letters and a pixel smudge line. The brief said not to try for legibility. At 1x it reads as a smudge, but at 3x and above it is readable. Blur it if you want it strictly illegible.
- The yard polygon got extra control points in this pass to stop its top and east edges driving straight turf contours: `[[376,126],[412,119],[450,129],[490,120],[524,126],[530,192],[536,262],[494,256],[452,263],[440,246],[376,214],[369,170]]`. Its area is about the same.
- The hearth's west edge and hedge `w` and `e` got extra control points in this pass. They broke straight runs of 27-31 px that showed on some seeds.
- The grass patch is in full sun, at about 346-436 x 250-316, as placed. The addendum suggests dry grass in shade, so move it if that matters.
- The dummy (416, 168) and pitcher (488, 232) are in `room.props` for the foes agent. I paint nothing under them beyond the yard's worn pads.

## Pass log (look, then fix)

1. Hedge and root tops showed stripy dither from the raise top flag. They are now toned from the height-gradient normal plus the column fraction, then a 3x3 majority pass.
2. The roots read as tusks cut off from the trunk. Fixed with a steep buttress flare near the trunk and wider bases.
3. There were dark rectangles at the trunk foot. Core pixels are now always trunk face.
4. Groove dots read as confetti. They are now polylines projected along the spines.
5. Moss read as flat stickers. It is now clover leaf clusters along the lit crest.
6. Tufts were an even sprinkle. They are now tussocks: 3-8 tufts around a clump centre placed by wildness.
7. The turf showed camouflage blobs and a pale spotlight at the spawn. Fixed with island drop, no spawn wear, and lushness weighted toward the edges.
8. The grass patch was a hard rectangle. It now has a ragged outline and shorter edge blades.
9. Hedge trunks read as posts. They are now drawn after the leaves, flared, leaning, and kept away from the oak.
10. Occluders went from 383 to 152 (16 px hedge cells, interior skipped). The first screen was recomposed (roots, lantern, path curve), and verge undergrowth was added along the hedges and roots.
11. First run of the asserts, which found five failures:
    - a 27 px straight dirt edge at the hearth (a cell boundary), now fixed in the outline
    - turf 4 touching turf 2 from the contact shade (turf now stays in steps 3-5)
    - stubble and cluster shade leaking outside GRASS cells (the clip is now honoured)
    - the wall test was rewritten to use the pixel foot y + z
    - the fringe hid 9-13 px, so it was rebuilt as 4 px rows of blade bases (now 4-6)
12. Seeds 1-8 found straight runs of 27 and 31 px on hedges `w` and `e`, fixed with lumps in their outlines. All checks pass on all 8 seeds.
13. In the soft view the trunk threw a 136 px staircase shadow across the yard. The trunk occluders are now 6 px columns, height 96.
14. The grass patch read as a flat mat:
    - blade density and height now follow tussocks
    - the tops are ragged, with blade tips outside the patch carried by the fringe
    - the 2 px hash thatch, which was noise, was replaced by a flat thatch with soft patches
15. The yard's step-5 slab became worn pads, and the worn lane was narrowed.
16. The trunk read as three flat panels. The bands now meander along the grain, with lit plate edges, knots and foot shade.
17. The alt floors were cell-blocky and the cut floor was busy. They are now clipped to the patch mask with sparse stubble. The preview hides the fringe on alt floors, as the renderer should.
18. Prop lint found lone pixels on the stake (5.9%), the reeds (up to 7.9%) and the barricade (2.7%). Fixes: a foot flare and a 2 px tag number on the stake, and `despeckle()` on the reeds and the barricade (nails and the sign are kept). The worst cel is now 1.98%.
19. Review follow-up: prop lint ran only on seed 1. On all 8 seeds, a seed-7 reed cel was at 3.6%. Two lone pixels that neighbour each other were swapping colours on every batch pass, so despeckle now recolours in place, in scan order, and clears pixels with no neighbour at all. The limit is now strict (under 2.5%), and the worst cel on any seed is 1.79%.
20. The brief says no straight edge of 26 px "anywhere", so turf value boundaries were measured too. They ran up to 50 px, from the fire-to-yard lane band, the yard's straight top and east edges, and the oak-shade term. Fixes: a 10 px wobble on those distances, more control points on the yard, and `jogRuns`, which moves a boundary 2 px after 16 px of straight run while keeping the same value pair, so 3 never meets 5. This is now a check, and the longest run on any seed is 15 px.
21. Check 1 now also reads part tags (flora, litter, moss, grass), not only the painters' dress mask. With nothing planted, the only non-floor pixels on the path are 44 hedge-edge pixels. Two fractional `**` powers in art code were replaced with sqrt forms.

## Asserts (`--check`) and the fault that proves each one (`--plant`)

| check | result, seed 1 (seeds 1-8 all pass) | planted fault that trips it |
|---|---|---|
| no dressing on path, yard or within 20 px of spawn (dress mask and part tags) | 0 px | `tuft-on-path` (mask), `flora-on-path` (part tag only) |
| no straight bank edge of 26 px or more | longest 7 | `straight-bank` |
| no straight dirt edge of 26 px or more | longest 25 | `straight-dirt` |
| no straight hedge-line edge of 26 px or more | longest 22 | `wall-off-tile` (an 80 px slab) |
| no straight turf value edge (3/4/5) of 26 px or more | longest 15 | `straight-turf` |
| no bare 97x65 box outside the yard | largest bare 252x33 | `bare-slab` |
| strong chroma (above .12) on at most 10% of pixels | 0.14% | `chroma` |
| no danger, gold, scarf or blaze; flame only on fire | 0 / 0 | `gold` |
| turf neighbours at most .06 L apart | max .055 | `turf-3-by-5` |
| area split: quiet 60-82%, accent at most 12% | 75.7 / 20.7 / 3.6 | `flowers-everywhere` |
| canopy within 64 px of the edge or over walls | 0.00% | `canopy-centre` |
| floorAlt equals floor outside GRASS cells | 0 px | `alt-leak` |
| at least 97% of wall pixels (z 4 or more) stand within 6 px of a WALL tile | 0.69% off | `wall-off-tile` |
| fringe hides 4-6 px of a body in the patch | 6, 6, 6, 5, 4 | `fringe-gone` |
| prop lint: lone pixels under 2.5% on every cel, every seed | worst 1.79% | `speckle-prop` |
| deterministic: two paints are equal and seed+1 differs. The digest covers every buffer channel, sprite placements, canopy, lights, occluders, emitters, sway, dapple and cover | ok. Two separate node processes also agree (seed 1 `8ec64fff`, seed 7 `8474db91`, before the last turf pass) | none (not plantable; it is checked each run) |

Each plant trips its target check. Three also trip a second check, for a stated reason:
- `wall-off-tile` trips the hedge-line check: the slab has an 80 px straight edge.
- `bare-slab` trips the turf-edge check: the slab is a rectangle.
- `flowers-everywhere` trips the dressing check: its flora lands on the path. Node imports every module with no DOM. paintRoom takes about 0.35-0.8 s in Node.

## Tried and dropped

- Per-pixel dither and hash texture on the turf and the thatch: it is noise and breaks the no-noise rule.
- Dots for bark grooves and sticker moss.
- Contact shade down to turf 2, which broke the .06 L rule against turf 4.
- Full-height fringe blades, which hid 9-13 px, so a badger vanished in the grass.
- 12 px trunk occluders at height 220, which threw a staircase shadow over half the room.
- Wall-tile test on screen y: raised pixels sit north of their foot by design, so it measured the projection, not the art.
- Large noise wobble (22 px) on the turf distances to break straight contours: it brought back the camouflage blobs. A 10 px wobble plus a deterministic jog pass replaced it.

## Weak spots (honest)

- The jog pass keeps every turf boundary run at 15 px or less, by moving the boundary 2 px after 16 px of straight run. On long gentle contours this could read as faint regular stepping at 3x. At 1x it does not show.

- The ash alt floor is near black (ash 1-3). It reads as a burnt hole, perhaps too heavy against the turf.
- Wildflower and litter drifts are still sparse. The edges are rich mostly from hedges, roots and the brook, less from flora.
- The lantern (7x14) and the survey stake are small at 1x. They read as specks until lit.
- The reeds are thin. After despeckle they still have spurs of up to 28%, which is their nature as single-pixel blades.
- Hedge occluders are 16 px cells, so hard shadows from them step. The renderer should soften them, or the hedge occluders could become outlines.
- The fringe depth depends on where a body stands within a 4 px row, varying 4-6 px. This is by design.
- The soft view is a layout aid only (ambient plus one sun plus a fire falloff). It is not the game's light.
- The grass blades are all one ramp (`grass`). A second dry ramp would help the patch, but it is not needed.

## NOT WIRED

- Nothing in `src/render`, `src/game` or `index.html` calls `paintRoom` or reads `hollow()` yet. Wiring is the lead's.
- The renderer must:
  - hide `fringe` sprites whose `cells` are all cut, burnt or bloomed, and swap the floor to `floorAlt[k]` for those cells
  - drive `sway` (the GRASS part and the reed ids)
  - spawn `emitters`
  - apply `dapple` x `dappleCover`
- No browser was run by this agent. All verification is Node-side PNG rendering plus the asserts, so console errors in the game page are untested.

## Notes for the lead

- Palette: no change needed. Ramps used: turf, loam, grass, clover, leaf, hedge, bark, wood, stone, creek, ash, soot, iron, brass, patina, leather, plum, paper, petal, heather, and flame on the fire only.
- The check run is `node tools/env-preview.mjs hollow --check --seeds 1,2,3,4,5,6,7,8`, and a non-zero exit means fail. It is worth adding to CI.
- `room.mat` is 4 px cells (144 x 92). `GRASS` cells are what the cut/burn/bloom alternates and the fringe `cells` refer to.

## Round 3: the meadow as one drawn surface (2026-12-06)

An outside art director read twelve gate frames blind. Their complaint about the ground was "noisy dark-green blotched grass against a flat lime slab, and repeating vertical tile seams in the bottom canopy". All the work below was judged in real `tools/gate.mjs` frames (seeds 1, 2, 5, 9, at 3x and 1x), not in painter sheets.

### What caused each fault

1. **The blotches were the oak's dapple, not the turf.** The albedo has none, and the patches fall across the dirt hearth too. Three causes:
   - `dappleCover` (paint.js) had a second term that bottomed out at 0.1 over the whole west and south, so about one leaf cluster in ten survived everywhere as an isolated dark island.
   - The mask's cluster ids (`render/dapple.js`) were a plain hash, so wherever cover was partial, clusters dropped out evenly scattered: confetti.
   - The mask was only ~2/3 leaf at full cover, and its typed stamps had diagonal sides, so a kept cluster's edge stepped in 45-degree stairs.
2. **The slab.** The open turf had three big values with smooth contour edges and almost nothing inside them. The yard is excluded from all dressing by design, so it was one tone.
3. **The seams.** The south hedge is cut into 48 px sprite chunks so it sorts with actors. Each chunk was a sun caster, and the sun pass skips only a pixel's own sprite, so each chunk threw a thin shadow onto the next chunk's first columns: a dark line every 48 px. Nothing in `trees.js` was involved.

### What changed

- `render/dapple.js` `dappleMask`: a new mask, default 256 px (was 128), same contract (0 = gap, id = threshold, odd/even = flutter sets).
  - Clusters are 2-4 round lobes, so their edges curve.
  - It is 93% leaf at full cover, so the shade is a dark field.
  - Flutter set (odd or even id) is chosen by bough from a coarse field, not per cluster. With per-cluster parity, the two sets drifting up to 4 px apart cracked the full shade open along every odd/even seam (92.5% leaf fell to 77% at offsets (2,1)/(-2,-1)). By bough it holds at 90-91%, and only bough edges shimmer.
  - Ids follow a slow warped tileable field plus a little jitter, so as cover thins the shade opens in drifts, and pools grow and join.
  - Where stamps overlap the lower id wins, so a cluster that stays is never bitten by one that dropped.
  - Slivers between stamps under 24 px close. Sun flecks (3-6 px, rounded) are cut in drifts where the field is high.
  - No leaf or gap region is under 4 px.
- `paint.js` `dappleCover`: the crown's shadow is a lobed outline over the north and west that holds the hearth, thinning over ~50 px to true zero. A west strip covers the hedge and the alder over the brook. Inside, cover sits at .9-.94, so a few of the mask's pools open.
- `moods.js` noon: `dapple` .85 to .72. The shade is now a continuous field, not patches, and at .85 it was heavy. Measured on seeds 1 and 2, the 5th-percentile shaded-turf luminance is .239, unchanged from before (.239-.246). Nothing in the shade gets darker than it already did.
- `ground.js` `meadowGrain`, painted into the turf material (part FLOOR, turf ramp):
  - Blade clumps one step off the turf under them, gathered in drifts.
  - Tongues of the neighbouring value pushed across every value edge, so band edges are drawn in grass and not contour lines.
  - On the yard, sparser clumps and up to 9 short curved scuffs (paler on plain turf, a step deeper on the worn pads).
  - A clump that would set 3 beside 5 is not painted, so the .06 L rule still holds.
  - Because this is material, not dressing, check 1 (no dressing on the yard) still measures the right thing and is unchanged.
- `hedge.js`: hedge chunk sprites are `cast: false`. The hedges still shade the ground through the occluder height field, as before.
- `tools/test-render.mjs`: two dapple asserts encoded the old look (mask 35-65% leaf; lab north third 25-75%). They are now "80-96% leaf at full cover", "the lab's full-cover third is 60-95% shade", and a new one: at half cover the mask is 25-75% leaf with under .12 edges per pixel (it opens in drifts, not a scatter).
- Two more render tests sampled spots under the lab's leaf cover and had passed only because the old mask left those spots in sun:
  - "the stand-in casts down-right" now measures with the dapple off (it is about the sun's shadow alone).
  - "dapple does not darken emissive pixels" compared a plain max over a box, which was a sunlit fire-ring stone with the dapple off and the flame with it on. It now takes the brightest pixel the sun does not touch (equal with the sun out and at noon), requires it to be bright, and compares that one pixel with the dapple on and off (603 vs 603).

### Passes

1. Mask v1 (coherent ids, lower id wins): field with flecks, but slivery gaps and diamond-shaped pools. Warped the field and closed small gaps.
2. Game frame with the new cover: the blotches are gone, but stepped 45-degree shade edges remain. Replaced typed stamps with lobed discs.
3. Flecks read as evenly spaced dots: tied them to the field (cubic) so they drift. Lowered the dapple depth to .72.
4. Grain added, but nothing showed: the loop started at a fractional x, so every index was invalid. Fixed.
5. Grain visible, but evenly spread along band edges: tied edge tongues and clumps to the drift field. Fixed the yard scuffs, which were invisible because they matched the yard's step.
6. Found a stepped dark shadow under the log. Removing the log's box occluder did not change it: it is the log sprite's own cast shadow from the campfire, drawn by the renderer, so I left it alone. Checked the seams by eye and with a column-dip scan: the 48 px dips on seeds 1, 5 and 9 are gone.
7. Review pass: flutter check on the mask (it cracked the shade, fixed by bough parity, as above). Re-rendered the after frames from the final code, confirmed each seed in its truth.json, and looked at all four at 1x and at 3x crops. Bram reads clearly under the crown in a separate frame. Env check (seeds 1-8) and verify.

### Still weak (honest)

- The p5 frame of seed 1 showed one faint vertical mark at x≈191, where hedge chunks 3 and 4 meet. The sprite data has no gap there, and a fresh frame of the same spot (with and without shadows and dapple) does not show it. It is a single mark with no period, and I have not explained it.
- The campfire throws a hard stepped shadow from the log sprite onto the turf (renderer sprite casting, outside this round's files).
- The flat near-black band under the south hedge's leaves (the hedge's foot face) is still one tone along the bottom of the frame. It no longer repeats, but it is plain.
- The turf value bands are still big smooth shapes at frame scale. Their edges are now grass, but the worn lane from the fire to the yard still reads as a band.
- The grain is nine blade shapes. At 3x a patient eye could find repeats, though they are mirrored and scattered in drifts.
- The mask tiles at 256 px. Under the uniform full cover near the trunk a period could in principle be found. I could not find it in the four frames, but I am the only one who has looked.
- The farsick floor painters were skimmed only (`src/art/hither/lot.js` tufts), not studied.

## Round 4: the Timberline's ground and the Hollow under threat (2026-12-07)

### Part 1: the Timberline (commits e988f01, 08ef9d7, e59bf2b)

- The stump faces are now each their own: fresh, weathered, split and rotten, each with a lumpy outline. Old stumps were added, and fewer of them carry chalk marks.
- Grass clumps are green or straw, each with its own ramp, lean, spikes and raggedness. Tussocks and felling litter cover the open ground; the pale drifts were removed.
- Ground:
  - The trodden earth has its own plan code.
  - Logs leave scrapes with a ragged half-width.
  - The rut beds are painted as continuous strokes.
- Puddles: each has its own shape (blunt or drawn-out ends, necks, lying to one bank). The water is brown, with sky only near the far bank.
- Stakes are paced by hand with a slack string. Each has its own height, lean, tie and ribbon length. Some ribbons are faded and some are lost.
- Reads: 0 passes of 4. Every reader named the landmarks, told the story and found the way on, and every reader named something as machine-made. Read 4 named puddles like stamped dashes, stumps like stamped rings, generated shrubs and flat ground.

### Part 2: the Hollow (commits 8baf92f, 85297c4)

- **Barricade.** `barricadeStates(seed, w)` in `props.js` returns `{ shut, torn, open }`. All three are 72x38, anchored at 36,35. The Hollow's barricade sprite carries them as `states`; its `buf` is `states.shut`. To switch, set `sprite.buf = sprite.states.torn` (or `.open`).
- **Scrap.** `noticeScrap()` in `props.js` is 12x14 and anchored at its centre (6,7), with a ragged bottom edge. It is made for Bram to hold or drop.
- **Survey and marks.** In `hollow-threat.js`:
  - `features.survey` holds six stakes on a dead-straight line from the barricade to the oak's roots, joined by a slack cord. `surveyLine(f)` in `hollow.js` gives the stake points.
  - A hand-drawn chalk X and a weathered notice are on the trunk.
  - A cut sapling lies on the survey line.
- **Home.** In `hollow-threat.js`: a round door, a woodpile, a washing line and a kettle. Each stake and the woodpile is a LOW tile.
- **Reads.** 0 passes in 2. Both readers said unprompted that the tree had been surveyed and marked, read 2 adding "for felling". Both named the tall-grass patch (a box of identical dashes), the turf tufts (one stamp) and the hard shade shapes. The third read was not spent: after a failed read 2, it could not close the room.

### Checks added (each with its plant)

| Check | What it tests | Plant |
|---|---|---|
| 18 | no staircase of 16 px or more on a floor-tone edge (the old floor measured 26-38 px) | `stair-edge` |
| 19 | no alike stumps within 80 px | `alike-stumps` |
| 20 | lane width p90/p10 at least 1.4 | `even-lane` |
| 21 | the barricade's states share anchor and size, and each pair differs by at least 60 px | `torn-is-shut` |
| 22 | notices and chalk under Bram's white | `white-notice` |
| 23 | stakes within 1.5 px of the survey line, and the last stake within 6 px of the roots | `stake-off-line` |
| 24 | the new props stay off the lane mouth, the dummy, the pitcher and the hearth | `stake-in-lane-mouth` |
| 25 | the states and the scrap: no reserved ramp, lone pixels under 4% | `gold-on-open` |

### Lessons

- A reader asked "does anything look machine-made" will find the most regular thing in the frame, whatever it is. Fixing the thing they named moves the eye to the next one.
- Both rooms failed on inherited surfaces more than on new pieces:
  - the tall-grass patch's 1-px dash hatching;
  - the single tuft stamp;
  - the soft noise-threshold value bands;
  - the renderer's hard sprite shadows from the campfire.
- Most of those need a new technique, not tuning:
  - clumped blades with a dark core;
  - a family of tuft shapes;
  - value bands that follow a cause, such as wear, water or shade.
- Keep story marks out from under the title card: it covers world x 212-345, y 88-115 of the Hollow's first frame, and the X sits just above it, small.

### Still weak (honest)

- The Hollow's tall-grass patch still reads as a box of dashes. Its outline is set by 8 px GRASS cells, and those are gameplay.
- The shade wedges from the campfire are the renderer's sprite shadows, outside env.
- The light and dark turf bands have no visible cause.
- The X and the notice are small, and the title sits right below them.

## Round 5: grass, shadows, the burn, the ruts (2026-12-07, lead)

Every change here answered a blind read, and every choice between two versions was made by one. The readers were
fresh agents shown only a folder of frames and a brief; labels were drawn at random and kept outside the folder.

### What changed, and the read behind it

| Change | Where | The read |
|---|---|---|
| Tall grass as typed tufts in ranks: five tuft maps and three sprigs, a rank every 6 px rooted from the patch's top edge, blades 2 px wide, three flat tones; the patch outline a bean | `flora.js`, `hollow.js` | beat the dash-hatched patch blind ("a rendering glitch"); named correctly in 3 of 3 single frames |
| Grass tones 6/4/2 to 5/3/2 | `flora.js` | three-way on one frame: 5/3/2 first ("looks like it grew there"), 6/4/2 second ("too loud"), 5/4/3 last ("a decal") |
| Sun shadows 0.7 of a caster's height at noon (`shadowLen` per mood), a contact blob joined to the cast shadow, the campfire light casting none | `moods.js`, `light.js`, `paint.js` | 0.7 beat 1.73 and 1.0; darkness 0.8 against 1 was not seen at all |
| Actors and thin props with the blob only | not kept | lost both pairs: "floaty", "pasted on" beside props that still cast |
| The Hollow's path and hearth: turf tongues at the edges, stones in drifts, scuffs | `ground.js` `dirtGrain` | answered "one flat brown fill"; not named again in two reads |
| The Timberline's open ground: a third, bleached tone | `timber-ground.js` | a step, not a fix: the next two reads still said "flat" and "airbrushed" |
| Burnt ground: the same two pale tones in long drifts along the ranks, a rim charred in broken tongues, charred crowns | `flora.js` `grassAlts` | won its pair ("a scar pressed into the grass" against "a grey blob laid on top") |
| Ruts: width that wanders and goes shallow, a brown cut with slate only by water, a pale lip on the far wall; standing water that mirrors the sky | `timber-ground.js` | won its pair; water at mist 5 read "lit from inside", so it sits at 4 |

### Checks that decided something

- Check 11's fifth sample moved 12 px south so every sample stands 8 px inside the bean outline.
- "Notices and chalk under Bram's white" (limit 0.795) refused the chalk X at mist 7. It stays at 6.
- `tools/edges.mjs` refused a burnt floor one step darker: Bram lost 5.9 points of edge against a mark of 5.

### Lessons

- When a reader calls a ground mark a marker stroke, look at its hue before its shape. The rut's core was the one
  slate step on a brown ramp.
- A tone a check holds is not for trading against a remark. Change the shapes and keep the tone (the burn).
- A dark line all the way round a floor patch turns it into a slab. Char the rim in broken tongues.
- A pair that differs in one thing cannot tell you whether that thing is named unprompted. A single frame with
  "name each thing you see" can.
- `sprite.cast` feeds the sun pass and every lamp. Dropping it drops both.

### Still weak (honest)

- Both rooms' open ground is a few flat tone shapes with smooth edges. Every in-house single-frame reader has named it.
- The grass patch was still called "pasted on" with "a hard outline" by one of two readers after the tone change.
- The chalk X and the notice sit in the oak's shade beside the wordmark and read as ghosted icons.
- The Timberline's east slash heap is a dark mass with sticks; its cut logs are plain rectangles.
- `tools/edges.mjs` fails its contrast mark for Bram on burnt ground (0.19 against 0.206 needed) on this build and on
  the two builds before the shadow change. It is not a verify row.

## Round 6: the things one outside read called programmer art (2026-12-07, lead)

The outside read of three opening views on `c0468bd` met three of P8's four marks and missed the fourth. It named
six things: the HUD's black outlines, the staked line's string ('a raw line primitive'), the chalk mark and the
notice on the trunk ('flat grey decals', read as crossed swords and a scroll), Bram's cast shadow, the Timberline's
flat ground with nothing shading the feet of its stumps, and the bear's back. This round took them one at a time.
Every choice between two versions was made by a fresh reader who saw only a folder of frames and a brief, with
labels drawn at random and kept outside the folder.

| Change | Where | What the reads said |
|---|---|---|
| The staked line is a cord: it sags between stakes, three tones along it (pale, a step under, the Authority's teal every fourth pixel), a row of shade on the floor under it. One painter for both rooms | `timber-ground.js` `cord` | not named again in two opening-view reads |
| The trunk carries the X alone, as limewash: strokes 3 px thick with blunt ends, the wash two steps darker in the bark's grooves, three short runs. The trunk notice is gone (the notice that matters is on the barricade) | `hollow-threat.js` `chalkX` | with the notice beside it, redrawn and then shrunk, a reader still took the pair for 'debug markers'; alone, the next reader said 'someone has marked this tree, probably to fell it' |
| Stumps shade their feet (the floor's own ramp a step down, a ragged ellipse); one twig in three is long | `timber-ground.js` `paintSawdust`, `dressCutover` | the stumps' feet not named again; the ground still 'flat khaki' |
| HUD edges in the world's ink (`bark` 0) where they were `soot` | `src/ui/hud.js` | a thinner edge in each icon's own dark, with a cream paw, lost its pair 3 of 3: the paw and the empty cartridges fade on pale and on burnt ground. The outlined drawing stays; the HUD was not named in the next read |
| The Timberline's light (key shadow 0.9, shadows 0.9 long) | not kept | lost both views: the campfire's glow 'cut off by a hard rectangle', shadows 'hard-edged flat parallelograms' |
| The flash's light: the muzzle lamp 40 then 28 px over two ticks (was 64, 44, 44 over three), cream where it was orange, weaker; the strike-back lamp 34 px (was 44); every banded lamp's band edges broken by an ordered dither fixed to the world's pixels | `src/fx/index.js` `lights`, `src/render/shaders/light.js` | won 4 of 4 against the old lamp ('a large smooth disc ... painted with a soft brush, in another art style' against 'stays close to the muzzle and looks like pixel art'). The reader faulted the new one's 'checker patch', so the dither went from 0.6 of a band to 0.3 and won 4 of 4 again ('a screen-door checkerboard' against 'fades') |
| The Timberline's grass clumps: three tones two steps apart (shade, body, lit crown), the shade deeper up the east flank; the trodden lane's lying stalks one in four, each its own length | `timber-grass.js` `blade` | answered 'blurry, low-contrast blobs, almost filtered'; won 3 of 3 ('ruled stripes look like a rendering artifact' against 'two real tufts') |

One fix outside the art: a shake at the room's edge showed a strip of the void, because only the floor was mirrored
past the edge and the edge hedges have no floor under them. The resolve pass now mirrors the finished picture
(`src/render/shaders/post.js`). The gate-4 reader found it in one frame of six.

### The read after the changes

A fresh reader, three new opening views (the Hollow on seeds 49 and 51 with the lesson off, the Timberline on 51),
the same brief as the outside read. Taken before the grass-clump change. Not an outside read.

- Six things to walk to in each view; the way out found in 3 of 3; both places described as meant.
- Not named: the HUD, the cord, the trunk's mark.
- Still called programmer art: the open ground of both rooms ('two or three flat greens in big soft blobs with
  stepped edges', 'looks like a noise threshold, not painted ground'; the Timberline's 'flat khaki ... an unfinished
  placeholder fill'), the cast shadows of Bram and the scarecrow ('ragged splats that don't match their casters')
  and the wood rack's ('a hard dark parallelogram at a different angle').
- Least finished besides: the Hollow's dry grass ('a stamped texture inside a hard bean-shaped outline'), the
  tent ('flat planes', 'vector-built next to the detailed stumps') and its lantern's 'smooth airbrushed wedge'.

### Checks

Seeds outside the verify row fail on `c0468bd` and still fail, for reasons this round did not touch: the Hollow on
44 (a straight hedge line of 27 px), 47 and 52 (the fringe hides 7 rows), 50 (dressing on the path, a hedge line);
the Timberline on 48 (one lone pixel). The seeds the row runs, and 41-51 otherwise, pass in both rooms.

### Lessons

- Two marks side by side on a wall read as interface. One mark with the wall's own lines running through it reads
  as paint.
- A lamp's shape is drawn like anything else. A clean circle on the ground is a disc whatever its colour: make it
  small, short and pale, and break its edge with the world's own dither. Keep the broken band narrow; a wide one is
  a screen door.
- Five tones one step apart are a blur at play size. Three, two steps apart.
- Strokes of one length on every other row are ruled hatching, whatever they are meant to be.
- When a HUD's edge goes thin, its pale parts go with the ground. The dark edge is what holds on pale and on burnt
  floor; the edge's colour can still be the world's.
- A reader asked for the three least finished things will always name three. Count what stops being named.

### Still weak (honest)

- Both rooms' open ground: tone shapes thresholded from noise. Every in-house single-frame reader in six rounds has
  named it, and a new tone has never answered it. The outside reader named the Timberline's ground and not the
  Hollow's. It needs ground laid by hand (wear, edges, small things on every
  square), not another pass over the field.
- Cast shadows of thin casters (Bram, the scarecrow) are ragged, and the wood rack's is a slab.
- The Hollow's dry grass still has a hard rim; the Timberline's patches sit on 'a smooth bean-shaped plate', their
  toothed shade is 'too even', and the tan clumps 'pop like stickers'.
- The tent's planes and its lantern's wedge of light.
- The bear's back and Bram's shadow were named from outside and not touched.

## Round 7: the meadow laid by rule (2026-12-07, lead). Tried, read, not kept

The open ground is the one fault every in-house single-frame reader has named (the outside reader named the
Timberline's and never the Hollow's), and a new tone has never answered it. This round tried a different method on
one region and wrote its mark before any frame existed.

**The trial.** The Hollow's lower-right meadow (room x from 250, y from 140, behind a wandering border) took its turf
values from where things are instead of from thresholded noise: one plain tone; the deeper lee only within 12 px of a
hedge; the worn tone only on the practice yard and the lane to it from the fire; every value edge drawn in grass
teeth (the lower side's blades standing 1-3 px into the upper); blade clumps in a steadier scatter. The rest of the
room was left as it was, in the same frames, as the control.

**The mark.** A fresh reader, one frame each on two new seeds (61, 62), the opening-view brief: the lower-right
ground is not named in the least-finished list or in the programmer-art answer.

**The result: missed, in both frames.** Both readers named the laid ground, and both rated it below the old ground
under the tree:

- 'The light-lime field on the right and the dark and mid greens on the left meet at hard, stair-stepped contours
  ... like a low-resolution noise field thresholded into three tones.' 'The lime field looks generated: it is one
  flat value with tufts scattered over it.'
- 'Big flat fills with the same small tuft sprite scattered evenly over them.' 'They read as lighting or zone masks,
  not as ground.'
- Of the untouched upper left, under the oak: 'the most convincing region and could pass as hand-placed. The clumps
  vary in size and the tone sits naturally in the tree's shade'; 'a dense, multi-tone mottled texture that looks
  worked or painted'. One of the two still called it 'semi-hand, semi-generated'.

The trial is not in the tree. `tools/edges.mjs` on six seeded fights, for the record: laid with a plain yard, enemies
on green lost an eighth of their edge (0.141 to 0.124); laid with the yard whole and worn, they gained (0.151), and
Bram held (0.229, 0.221, 0.232).

### What this says

- A flat tone with an even scatter of one clump reads as a fill and a stamp, whatever rule placed them. An authored
  reason for a shape (this is the yard, this is the lane) does not show in a still.
- What both readers took for a hand under the oak is not paint. The unlit colour layer there (seed 61, looked at
  after the read) is the same two tones and small clumps as the rest of the lawn; the mottling they called 'worked or
  painted' is leaf shade laid by the light pass.
- The trial tested a flatter lawn with one repeated clump. It did not test a densely painted one, and whether a
  dense floor costs the fight is not measured (`tools/edges.mjs` measures exactly that). A dense floor is not
  attempted, not ruled out.
- Teeth on a horizontal edge do not hide a contour that still steps in blocks along its length.

### Also named in these two reads (not touched)

The cast shadows of Bram, the dummy post and the wood rack ('chunky, flat dark-green polygons with ragged, noisy
outlines', 'bigger and blobbier than the figure'); leaf shade on the lawn read as 'shadows with nothing to cast
them'; the dry grass ('a sticker laid on the grass'); the lantern's pool ('a flat, pale, see-through ellipse'); the
dummy post ('parts stacked together'); the barricade at the top of the path ('unreadable where the exit should be
clearest'); fireflies as 'evenly spaced single pixels'; the HUD's paw ('its job is unclear').


## The opening views read from outside a second time (2026-12-07, lead, the branch's head)

Asked because three of the six things the first outside read named had been changed and it had not been asked
since. The seeds (the Hollow on 63 and 65, the Timberline on 64: the next unused in order), the mark and what was
expected were written before the frames were taken. The brief is the first read's, unchanged. One read, one model
family, stills.

- Things to walk to: six, six and five. Met.
- The way out: found in 3 of 3 (the path out of the Hollow's top right, 'clearly the intended exit'; the rutted road
  out of the Timberline past the signpost, with the mud path at the bottom as 'the way back'). Met.
- The place: the Timberline as 'an active logging and land-surveying site' worked by 'an animal work crew'. The
  Hollow, seen first and cold, as 'a lived-in woodland homestead and ranger camp built into a giant tree', with the X
  unread ('a clan mark, trail rune, or warning'); seen again after the Timberline, 'a home under imminent threat',
  the X 'unmistakably readable as the loggers' fell-mark' and the stakes 'the logging crew's survey boundary'. **Met
  in two of three views:** the mark asks for a home a survey is closing in on, and cold the Hollow did not read as
  that. The first outside read, also cold, took the stakes as 'someone ... marking or cordoning off the trail into
  the clearing'; this one did not. One read each, so the difference may be the reader; the notice came off the
  trunk between the two (an inference, not tested).
- **Programmer art: missed again.** In the Hollow 'not the scene as a whole', but: the staked line's cord ('a raw
  line primitive', 'a harsh, aliased cyan pixel line drawn over the grass'), the HUD ('thick black-outlined',
  'clunky next to the lineless world'), Bram's shadow ('an automatic skew-and-darken transform'), the pitcher
  ('unreadable'). In the Timberline 'in more places': the cord ('a raw `drawLine()` overlay', 'no sag or depth'),
  the 'wide uniform grey-tan ground plane' with no shadows under the figures and tripods, the signpost ('a
  placeholder pixel box'), the bear ('stiff symmetrical'), the HUD.

**What was expected and was wrong.** The cord and the HUD were expected not to be named. The in-house reader stopped
naming both after round 6; the outside reader names both again, in every view. The round-6 pairs that kept them
were in-house, so those two changes are not proven from outside. What was expected and held: Bram's shadow and the
bear named again, the Timberline's ground named, the trunk's X not named as a fault.

**The Hollow's open ground** is in neither the least-finished list nor the programmer-art answer. It appears once,
in the comparison with a shipped game: 'large uniform ground stretches' in both rooms. Round 7 answered an in-house
remark.

**Least finished, in the reader's order.** The Hollow (both views): the pitcher ('fails to read as a recognizable
object at game scale'); the cord; the fallen log's shadow running down-left when every other shadow runs down-right
('a backwards shadow bug'), with Bram's shadow. The Timberline: the slash bank on the right edge ('never reads
cleanly as cliff, root wall, or brush pile'); the bear and the pale shape over its head ('completely unreadable');
the cord. Runners-up: the stepping stones ('pasted onto the water'), the log ends' rings ('flat and diagram-like').

**Maker and finish.** 'A skilled solo developer or tiny 2-person indie team'; nearest Hyper Light Drifter, short of
it on 'consistent pixel grammar', 'grounding and terrain variety' and 'prop/pose legibility'.

None of this has been worked on: the branch was wrapped up after this read.
