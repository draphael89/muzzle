// The Briar Hollow as a scene the shell can run: the authored room, painted once, with the sim, the effects and the air in it.
// DOM-free: the shell makes the audio (it needs a user's gesture) and hands it in.
//   const S = createHollow({ seed, audio?, foes?, cast?, pitcher?, lesson? });   lesson: false = no wordmark and no prompts (tests, the gate)
import { hollow } from '../world/rooms/hollow.js';
import { paintRoom } from '../art/env/paint.js';
import { adaptPainted } from './adapt.js';
import { createGame } from './game.js';
import { createFx } from '../fx/index.js';
import { createLesson } from './lesson.js';

const PAINTED = new Map(); // seed -> the painted room (half a second of work; a restart must not pay it again)

export function createHollow({ seed = 1, audio = null, foes = 0, cast = null, pitcher = false, lesson = true } = {}) {
  const room = hollow();
  // the first screen (480 wide) must hold the hearth, Bram, the dummy and the pitcher at once: he wakes east of the fire, so the camera
  // rests with the yard in view and the first gold shot is seen leaving the pitcher, not arriving from off the screen
  room.spawn = { x: 280, y: 208 };
  room.safe = true; // the yard teaches: a hit plays out but never takes his last pip
  let painted = PAINTED.get(seed); if (!painted) { painted = adaptPainted(paintRoom(room, seed), seed); PAINTED.clear(); PAINTED.set(seed, painted); }
  for (const r of painted.sprites) if (r.cells) r.cell = r.cells[0]; // a restart: every fringe stands again
  const S = createGame({ seed, room, painted, fx: createFx({ seed }), audio, foes, cast });
  S.name = 'hollow'; S.stress = false;
  if (pitcher && S.sim.setPitcher) S.sim.setPitcher(true);
  if (lesson) S.lesson = createLesson(S);
  return S;
}
