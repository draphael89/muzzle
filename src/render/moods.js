// Moods as data: one flat record each. Colours are linear light, not palette entries. A mood is flattened into one Float32Array so two
// can be mixed per frame with no garbage: mixMood(a, b, k, out). Daylight game: the key light is the sun; shade is where the colour goes.
//   ambientUp / ambientSide   sky light on floors / on upright faces: this IS the shade (cool, blue-green)
//   keyDir, key, keyShadow    the sun: where it comes FROM (x east, y south, z up; z/horizontal = tan of its elevation, so low z = long
//                             shadows), its colour * power, and how much of it a shadow takes away (1 = all)
//   shadowLen                 how long a body's shadow lies on the ground, in its own heights. The shadow ray keeps keyDir's bearing and
//                             takes this length, not keyDir's own elevation: the low sun stays on every upright face (form), and the
//                             shadow stays by the thing that casts it. flatMood and mixMood derive shadowDir from the two
//   dapple                    how much of the sun the canopy mask takes where a room marks dapple (0..1)
//   haze, hazeAmount          air colour and how much of it lies over everything that is not an overlay
//   warm                      multiplier on point lights (fire, campfire)
//   bloom                     halo strength (emissive only)
//   lift, gain, saturation, vignette   grade
//   void                      colour where the room is not (and the letterbox)
const N = {
  ambientUp: [0.205, 0.285, 0.32], ambientSide: [0.17, 0.24, 0.285], keyDir: [-0.55, -0.5, 0.43], key: [1.9, 1.62, 1.12], keyShadow: 1, shadowLen: 0.7, dapple: 0.72,
  haze: [0.6, 0.66, 0.6], hazeAmount: 0.03, warm: 0.45, bloom: 0.8, lift: [0.004, 0.005, 0.006], gain: [1, 1, 1], saturation: 1.04, vignette: 0.22,
  void: [0.012, 0.016, 0.014],
};
export const MOODS = {
  // high noon in the meadow: warm yellow sun from the upper left, cool blue-green shade a clear step down, hard shadows that stay by their
  // casters (0.7 of a body's height: at 1.73, the sun's own angle, three blind readers named them the least finished thing on screen,
  // "a second figure lying on the grass"; 0.7 was preferred to 1.73 and to 1.0, and a shadow strength of 0.8 was not seen at all)
  noon: { ...N },
  // cool morning haze: a lower, paler sun, shade almost lilac, air you can see
  morning: { ...N, ambientUp: [0.217, 0.251, 0.342], ambientSide: [0.182, 0.211, 0.296], keyDir: [-0.7, -0.35, 0.33], key: [1.45, 1.38, 1.18], keyShadow: 0.9, shadowLen: 1, haze: [0.62, 0.68, 0.8], hazeAmount: 0.14, saturation: 0.9, gain: [0.98, 1, 1.04], vignette: 0.18, warm: 0.8 },
  // the Authority's burning: a smoke-yellow sun through a lid of soot, flat brown shade, fire reads from far off
  smoke: { ...N, ambientUp: [0.205, 0.182, 0.137], ambientSide: [0.171, 0.148, 0.114], keyDir: [-0.4, -0.6, 0.55], key: [1.5, 1.08, 0.5], keyShadow: 0.7, shadowLen: 0.7, dapple: 0.6, haze: [0.5, 0.4, 0.22], hazeAmount: 0.16, saturation: 0.86, gain: [1.04, 0.98, 0.88], vignette: 0.32, warm: 1.25, bloom: 1 },
  // the boss: a low orange sun, the longest shadows in the game (1.4 of a body), shade gone violet-blue
  lowsun: { ...N, ambientUp: [0.148, 0.16, 0.285], ambientSide: [0.125, 0.137, 0.251], keyDir: [-0.82, -0.3, 0.24], key: [2.6, 1.35, 0.56], keyShadow: 1, shadowLen: 1.4, dapple: 0.9, haze: [0.7, 0.42, 0.3], hazeAmount: 0.08, saturation: 1.08, gain: [1.02, 0.98, 1], vignette: 0.3, warm: 1.1, bloom: 0.95 },
  // the Timberline: overcast. A high white sun behind cloud, most of the light from the sky, shade soft and short and only a little
  // cooler, air a pale grey; the lantern and the kettle fire are the warm things in the frame
  timberline: { ...N, ambientUp: [0.4, 0.43, 0.47], ambientSide: [0.33, 0.36, 0.41], keyDir: [-0.3, -0.38, 0.88], key: [0.7, 0.72, 0.74], keyShadow: 0.5, shadowLen: 0.55, dapple: 0.5, haze: [0.7, 0.73, 0.76], hazeAmount: 0.07, warm: 1.1, bloom: 0.85, lift: [0.006, 0.007, 0.009], gain: [0.98, 1, 1.03], saturation: 0.86, vignette: 0.24 },
};
export const MOOD_NAMES = Object.keys(MOODS);

/** field -> offset in the flat array */
export const MF = {}; let size = 0;
for (const k of Object.keys(N)) { MF[k] = size; size += Array.isArray(N[k]) ? 3 : 1; }
MF.shadowDir = size; size += 3; /* derived: never a field of a mood */
export const MOOD_SIZE = size;
function norm(out) {
  const o = MF.keyDir, l = Math.hypot(out[o], out[o + 1], out[o + 2]) || 1; out[o] /= l; out[o + 1] /= l; out[o + 2] /= l;
  const d = MF.shadowDir, hl = Math.hypot(out[o], out[o + 1]) || 1, L = Math.max(0.05, out[MF.shadowLen]), sx = (out[o] / hl) * L, sy = (out[o + 1] / hl) * L, sl = Math.hypot(sx, sy, 1);
  out[d] = sx / sl; out[d + 1] = sy / sl; out[d + 2] = 1 / sl; return out;
}
/** flatten a mood object; missing fields fall back to noon */
export function flatMood(m, out = new Float32Array(MOOD_SIZE)) {
  for (const k of Object.keys(N)) { const v = m[k] ?? N[k], o = MF[k]; if (Array.isArray(v)) { out[o] = v[0]; out[o + 1] = v[1]; out[o + 2] = v[2]; } else out[o] = v; }
  return norm(out);
}
const FLAT = Object.fromEntries(MOOD_NAMES.map((n) => [n, flatMood(MOODS[n])])), custom = new WeakMap();
/** name, mood object, or flat array -> flat array */
export function moodOf(m) {
  if (m instanceof Float32Array) return m; if (typeof m === 'string') { if (!FLAT[m]) throw new Error('unknown mood ' + m); return FLAT[m]; }
  let f = custom.get(m); if (!f) custom.set(m, (f = flatMood(m))); return f;
}
/** linear mix of two flat moods (the sun direction is mixed then renormalised) */
export function mixMood(a, b, k, out) {
  if (k <= 0) { out.set(a); return out; } if (k >= 1) { out.set(b); return out; } for (let i = 0; i < MOOD_SIZE; i++) out[i] = a[i] + (b[i] - a[i]) * k;
  return norm(out);
}
