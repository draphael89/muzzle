// The Timberline as a scene the shell can run: the authored room, painted once per seed, with the sim, the effects and the air in it,
// under its own overcast light. Nothing else: the door from the Hollow and the fight are the lead's to wire.
//   const S = createTimberline({ seed, audio?, cast? });
import { timberline } from '../world/rooms/timberline.js';
import { paintRoom } from '../art/env/paint.js';
import { adaptPainted } from './adapt.js';
import { createGame } from './game.js';
import { createFx } from '../fx/index.js';

const PAINTED = new Map(); // seed -> the painted room (a restart must not pay for it again)

export function createTimberline({ seed = 1, audio = null, cast = null } = {}) {
  const room = timberline();
  let painted = PAINTED.get(seed); if (!painted) { painted = adaptPainted(paintRoom(room, seed), seed); PAINTED.clear(); PAINTED.set(seed, painted); }
  for (const r of painted.sprites) if (r.cells) r.cell = r.cells[0]; // a restart: every fringe stands again
  const S = createGame({ seed, room, painted, fx: createFx({ seed }), audio, cast });
  S.name = 'timberline'; S.stress = false; S.mood = room.mood;
  return S;
}
