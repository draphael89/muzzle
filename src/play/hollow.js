// The Briar Hollow as a scene the shell can run: the authored room, painted once, with the sim, the effects and the air in it.
// DOM-free: the shell makes the audio (it needs a user's gesture) and hands it in.
//   const S = createHollow({ seed, audio?, foes?, cast?, pitcher?, dummy?, safe?, lesson?, fight?, banners? });
//   default    the yard as it wakes: the notice is up, the room is safe, the dummy and the pitcher stand, the lesson runs. E at the
//              barricade tears the notice: the crew (room.crew) walks in and the room is lethal
//   fight      the notice already torn: the crew arrives from tick 1, no dummy, no pitcher, no lesson (the retry, and ?fight=1)
//   cast       those kinds at once, east of Bram, the lesson off; no dummy or pitcher unless dummy: true or pitcher: true (on), and a
//              lethal room unless safe: true. The notice stays up (tearing it brings the crew as well)
//   lesson     false = no wordmark and no prompts (tests, the gate). Defaults to on, off with fight or cast
//   banners    the outcome banners (BRAM IS DOWN, THE HOLLOW STANDS) the shell draws. Default: on unless lesson: false was asked for
import { hollow } from '../world/rooms/hollow.js';
import { paintRoom } from '../art/env/paint.js';
import { adaptPainted } from './adapt.js';
import { createGame } from './game.js';
import { createFx } from '../fx/index.js';
import { createLesson } from './lesson.js';

const PAINTED = new Map(); // seed -> the painted room (half a second of work; a restart must not pay it again)

export function createHollow({ seed = 1, audio = null, foes = 0, cast = null, pitcher = false, dummy = false, safe = false, lesson, fight = false, banners, cleared = false, from = '' } = {}) {
  const room = hollow();
  // the first screen (480 wide) must hold the hearth, Bram, the dummy and the pitcher at once: he wakes east of the fire, so the camera
  // rests with the yard in view and the first gold shot is seen leaving the pitcher, not arriving from off the screen
  room.spawn = from === 'timberline' ? { x: 496, y: 76 } : { x: 280, y: 208 }; // back down the lane: he stands just inside the barricade, clear of the exit
  if (cleared) room.crew = []; // a won Hollow: nobody left to call, the yard's toys gone, the lane north open, no lesson
  room.safe = cast ? !!safe : true; // the yard teaches: a hit plays out but never takes his last pip (until the notice comes down)
  let painted = PAINTED.get(seed); if (!painted) { painted = adaptPainted(paintRoom(room, seed), seed); PAINTED.clear(); PAINTED.set(seed, painted); }
  for (const r of painted.sprites) if (r.cells) r.cell = r.cells[0]; // a restart: every fringe stands again
  const props = cast || cleared ? { dummy: !!dummy, pitcher: !!pitcher } : undefined;
  const S = createGame({ seed, room, painted, fx: createFx({ seed }), audio, foes, cast, props });
  S.name = 'hollow'; S.stress = false; S.banners = banners === undefined ? lesson !== false : !!banners;
  S.winText = 'THE HOLLOW STANDS'; S.winHint = 'THE LANE NORTH IS OPEN';
  S.sim.canLeave = !!cleared; // the barricade is shut: the lane north opens when the fight is won (the sim opens it on clear)
  if (fight && !cleared) S.sim.startFight();
  else if (pitcher && S.sim.setPitcher) S.sim.setPitcher(true);
  if (lesson === undefined ? !fight && !cast && !cleared : lesson) S.lesson = createLesson(S);
  return S;
}
