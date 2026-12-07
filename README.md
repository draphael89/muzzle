# MUZZLE

A top-down black-powder action game in the browser. Bram the badger holds his wood against the Briarwood Land-Clearing &
Zoning Authority with a hedge-cleaver and a blunderbuss. Every pixel is drawn by code: there is no engine, no build step,
no dependency and no image file.

## Play

```bash
npm start          # node tools/serve.mjs, then open the address it prints
```

Node 22 or later (the checks; the game itself is static files). Any recent browser with WebGL2. Aim with the mouse: the body faces it.

| | Keys | Mouse |
|---|---|---|
| Move | W A S D or the arrows | |
| Swing the cleaver (three-hit string) | K or F | right button |
| Fire the blunderbuss | J | left button |
| Roll | Space | |
| Shove | Shift or Q | |
| Use (the pitcher, the notice) | E | |
| Pause, mute, fight the room again | Esc or P, M, R | |

What the game asks of you:

- **Strike the gold shots back.** A pale ball in a turning gold ring can be hit back at whoever fired it. Only the first
  swing of a string does it, met early; later swings only block. Magenta shots cannot be struck: roll or step aside.
- **Coat with powder, then spark it.** A shot coats what it hits in powder and leaves a cloud of powder smoke. A blow of the
  cleaver is a spark and sets it off. Your own powder never hurts you; fire on the ground does.
- **Shells come from steel.** The gun holds a few shells and has no reload: blows and struck-back shots make more.
- **The roll is short.** It is immune for part of its length and cannot be chained without a gap.
- **Tear the notice down** on the barricade to start the fight for the Hollow. Win it and the lane north opens onto the
  Timberline, where the Authority's crew is already at work.

## The two rooms

- **The Hollow**: Bram's yard. A practice dummy, a pitcher that throws gold shots to learn the parry on, and the
  Authority's barricade with its notice.
- **The Timberline**: a felled wood with a survey camp. Lethal from the moment he walks in, and shut until the crew is down.

A won room is remembered and entered at peace. `?scene=timberline` opens the second room directly; `?scene=lab` opens the
renderer's test room; `?seed=7` fixes the seed.

## Check it

```bash
npm test           # the fast rows: sim, smoke, rooms, effects (about a minute)
npm run verify     # everything, including the rows that drive a headless browser (three to four minutes)
```

`verify` needs Playwright's `chrome-headless-shell` for its browser rows: it looks in Playwright's cache, or set
`CHROME_HEADLESS` to the binary. It refuses to run the system Chrome. Every check carries planted faults: a row passes only if the real game passes and each planted fault is caught.

## Where things are

| | |
|---|---|
| `src/game/` | the simulation: 60 ticks a second, integer ticks, one seeded stream, no DOM |
| `src/content/` | every number: Bram, the weapons, the enemies, the feel table |
| `src/art/` | the figures, the rooms and the palette, typed as pixel maps |
| `src/fx/`, `src/audio/` | effects and sound, both driven by the simulation's events |
| `src/render/`, `src/shell/` | the WebGL2 renderer and the page |
| `tools/` | the checks, the bots and the capture tools |
| `docs/design/` | the design: combat, the effects language, the world |
| `STATUS.md` | what is done, what is proven and what is not |

## What is not proven

The grades in `STATUS.md` come from frames and numbers read by outside models. Nobody has yet judged how the game feels in
the hand or how it sounds: both need a person.
