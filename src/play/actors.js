// The cast: which art module draws each kind, and which of its drawings shows at a tick. DOM-free. Lead-owned glue.
// The sim owns time (a clip name and a tick inside it); the art owns its holds (ticks per cel). celAt joins the two, so the sim never
// names a drawing and the art never keeps a clock.
import * as bram from '../art/bram/index.js';
import * as surveyor from '../art/enemies/surveyor/index.js';
import * as bulwark from '../art/enemies/bulwark/index.js';
import * as intern from '../art/enemies/intern/index.js';
import * as bailiff from '../art/enemies/bailiff/index.js';
import * as dummy from '../art/enemies/dummy.js';
import * as pitcher from '../art/enemies/pitcher.js';
import { CLASS, classTable } from '../art/parts.js';
import { register } from '../shell/registry.js';

export const ART = { bram, surveyor, bulwark, intern, bailiff, dummy, pitcher };
/** the Authority's ranks that fight: every one has the sim's clip names (the sim's `anim.clip` is a clip of the art) */
export const RANKS = ['surveyor', 'bulwark', 'intern', 'bailiff'];
const BODY = classTable({}, CLASS.ACTOR);
const CLASSES = { bram: bram.classes, surveyor: BODY, bulwark: BODY, intern: BODY, bailiff: BODY, dummy: BODY, pitcher: classTable({}, CLASS.DEFAULT) };

const TOTAL = new WeakMap();
const total = (clip) => { let n = TOTAL.get(clip); if (n === undefined) { n = 0; for (let i = 0; i < clip.cels.length; i++) n += clip.cels[i].hold; TOTAL.set(clip, n); } return n; };
/** the cel of `clip` showing on its tick t (1-based). A loop wraps; anything else holds its last cel */
export function celAt(clip, t) {
  const c = clip.cels, n = c.length, T = total(clip); let k = t < 1 ? 1 : t | 0;
  if (clip.loop) k = ((k - 1) % T) + 1; else if (k > T) return n - 1;
  for (let i = 0; i < n; i++) { if (k <= c[i].hold) return i; k -= c[i].hold; }
  return n - 1;
}
export const clipTicks = (kind, name) => total(ART[kind].clips[name]);
export const hasClip = (kind, name) => !!(ART[kind] && ART[kind].clips[name]);

/** Bram is drawn for an aim and a gun recoil as well as a cel: the scene sets these before it is drawn (there is one Bram) */
export const BRAM = { aim: 90, kick: 0 };
const tag = (bufs, cls) => { for (let i = 0; i < bufs.length; i++) bufs[i].cls = cls; return bufs; };

let done = false;
/** register every kind with the shell. Each Buf handed over carries its module's part -> class table (buf.cls) */
export function installActors() {
  if (done) return; done = true;
  register('bram', { clips: bram.clips, frame: (clip, cel, facing) => tag(bram.frame(clip, cel, facing, BRAM.aim, BRAM.kick), CLASSES.bram), sockets: (clip, cel, facing) => bram.sockets(clip, cel, facing, BRAM.aim, BRAM.kick) });
  for (const kind of [...RANKS, 'dummy', 'pitcher']) {
    const m = ART[kind], cls = CLASSES[kind];
    register(kind, { clips: m.clips, frame: (clip, cel, facing) => tag(m.frame(clip, cel, facing), cls), sockets: m.sockets });
  }
}
