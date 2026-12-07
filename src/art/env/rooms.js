// Which room's masks a painter reads: each room module owns its outlines; the shared painters (kit.field, hedges, grass, checks) ask here.
import { masks as hollowMasks } from '../../world/rooms/hollow.js';
import { masks as timberlineMasks } from '../../world/rooms/timberline.js';

/** the pixel masks of any room (cached by the room module) */
export const masks = (room) => (room.id === 'timberline' ? timberlineMasks(room) : hollowMasks(room));
