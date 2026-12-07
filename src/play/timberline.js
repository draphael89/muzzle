// The Timberline as a scene the shell can run: the authored room, painted once per seed, with the sim, the effects and the air in it,
// under its own overcast light. The crew (room.crew) is at work when he walks in and the room is lethal and shut until they are down;
// a room already won (cleared) is entered at peace. cast: the tools' own ranks in place of the crew.
//   const S = createTimberline({ seed, audio?, cast?, fight?, cleared?, banners? });
import { timberline } from '../world/rooms/timberline.js';
import { paintRoom } from '../art/env/paint.js';
import { adaptPainted } from './adapt.js';
import { createGame } from './game.js';
import { createFx } from '../fx/index.js';

const PAINTED = new Map(); // seed -> the painted room (a restart must not pay for it again)

export function createTimberline({ seed = 1, audio = null, cast = null, foes = 0, fight = true, cleared = false, banners = true } = {}) {
  const room = timberline();
  if (cleared || cast || !fight) room.crew = [];
  let painted = PAINTED.get(seed); if (!painted) { painted = adaptPainted(paintRoom(room, seed), seed); PAINTED.clear(); PAINTED.set(seed, painted); }
  for (const r of painted.sprites) if (r.cells) r.cell = r.cells[0]; // a restart: every fringe stands again
  const S = createGame({ seed, room, painted, fx: createFx({ seed }), audio, foes, cast });
  S.name = 'timberline'; S.stress = false; S.mood = room.mood; S.banners = !!banners; S.winText = 'THE TIMBERLINE IS QUIET'; S.winHint = 'THE WAY BACK IS OPEN';
  if (room.crew.length) S.sim.startFight(); // all five are there at tick 1; the sim shuts the room and opens it when the last is down
  return S;
}
