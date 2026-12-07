// All tuning data in one object. createSim takes an optional override that is deep-merged over a fresh copy of these defaults,
// so tests can plant faults and tools can sweep numbers without touching the files.
import bram from './player/bram.js';
import hedge_cleaver from './weapons/hedge_cleaver.js';
import blunderbuss from './weapons/blunderbuss.js';
import surveyor from './enemies/surveyor.js';
import bulwark from './enemies/bulwark.js';
import intern from './enemies/intern.js';
import bailiff from './enemies/bailiff.js';
import dummy from './props/dummy.js';
import pitcher from './props/pitcher.js';
import powder from './rules/powder.js';
import fire from './rules/fire.js';
import feel from './rules/feel.js';
import sim from './rules/sim.js';

export const DEFAULTS = { bram, hedge_cleaver, blunderbuss, surveyor, bulwark, intern, bailiff, dummy, pitcher, powder, fire, feel, sim };

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function clone(v) { if (Array.isArray(v)) return v.map(clone); if (isObj(v)) { const o = {}; for (const k of Object.keys(v)) o[k] = clone(v[k]); return o; } return v; }
function merge(a, b) { for (const k of Object.keys(b)) { if (isObj(b[k]) && isObj(a[k])) merge(a[k], b[k]); else a[k] = clone(b[k]); } return a; }
/** a fresh, private copy of the content with `over` deep-merged in (arrays are replaced whole), or `over(copy)` called to edit it in place */
export function makeContent(over) { const c = clone(DEFAULTS); if (typeof over === "function") over(c); else if (over) merge(c, over); return c; }
