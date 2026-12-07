// MUZZLE master palette: every colour in the game's art comes from here. Art never stores RGB, only (ramp, step).
// A ramp is one MATERIAL, 8 steps, 0 darkest .. 7 lightest. Painters use 2..5 for form, 6 for lit edges, 7 for glints, 1 for creases.
// Steps 0-1 and 6-7 are foot room and head room for the renderer's light. Hue turns along a ramp: shadows cool, lights warm.
// Dark ends meet in one shared warm ink, light ends lean to one parchment cream. That sharing is what makes forty ramps one painting.
//
// APPEND-ONLY while art is in flight: never reorder, rename or retune a ramp another painter may be using. Add new ramps at the end
// of their group's comment block but at the END of DEF (ids are positional). Ask the lead before changing an existing ramp.
//
// Reading rules of this game (docs/brief/02-farsick-addendum.md R8, R9, section 9.3):
//   danger  hostile shots and attack warnings ONLY. No art, prop or UI may use it. Hue band 340-358 is forbidden to everything else.
//   gold    "strike this back" (the turning ring round the one shot a swing returns, the parry's star) and the hero's own sparks ONLY.
//           Brass trim is capped at L .72 so gold above L .75 always means that.
//   flame   fire only: ragged, rimless, never round.          jade   pickups, the Reclamation Bloom, alchemical glow.
//   glim    the hero's steel: the weapon smear, the hits it lands, and the one enemy shot it can send back (a pale ball, which flies
//           back as his slug in the same light).  scarf is Bram's alone: no enemy wears red or orange.  blaze white is Bram's alone.
//   Enemies own one mid-value body hue each (patina, plum, iron, soot) at L .30-.62 and never rise above L .78.
// DOM-free: runs in the page, a worker, and Node.

export const STEPS = 8;

/** OKLCH -> sRGB bytes. L 0..1, C 0...4, h degrees. */
export function oklch(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
  return oklab(L, a, b);
}
export function oklab(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return lin.map((v) => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); });
}
export function toOklab(rgb) {
  const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}

const INK = [0.17, 0.028, 315]; // the shared warm bark near-black (the concept's #161216, a touch more violet so darks read as colour)
// name: [[step, L, C, h], ...] anchors in OKLCH; between anchors the ramp is interpolated along the hue path written here.
const DEF = {
  // ---- grounds and growth ----
  turf: [[0, ...INK], [2, 0.38, 0.08, 152], [4, 0.47, 0.105, 138], [6, 0.58, 0.13, 126], [7, 0.7, 0.14, 116]], // mown meadow: the quiet combat floor (steps 3-4)
  grass: [[0, ...INK], [2, 0.4, 0.06, 112], [4, 0.55, 0.085, 103], [6, 0.67, 0.1, 97], [7, 0.74, 0.1, 94]], // tall DRY grass: straw, the thing that burns
  clover: [[0, ...INK], [2, 0.31, 0.07, 160], [4, 0.44, 0.11, 150], [6, 0.58, 0.14, 140], [7, 0.68, 0.14, 132]], // lush green accents, moss, ferns
  hedge: [[0, ...INK], [2, 0.23, 0.05, 176], [4, 0.31, 0.07, 163], [6, 0.41, 0.09, 151], [7, 0.5, 0.1, 143]], // hedgerow walls, deep bramble
  leaf: [[0, ...INK], [2, 0.27, 0.06, 168], [4, 0.4, 0.1, 148], [6, 0.56, 0.13, 132], [7, 0.67, 0.135, 122]], // canopy masses
  bark: [[0, ...INK], [2, 0.24, 0.035, 20], [4, 0.34, 0.05, 40], [6, 0.47, 0.06, 55], [7, 0.57, 0.06, 65]], // trunks, roots
  wood: [[0, ...INK], [2, 0.36, 0.055, 45], [4, 0.53, 0.075, 62], [6, 0.7, 0.08, 75], [7, 0.8, 0.07, 82]], // sawn timber: fences, crates, stump faces, signs
  loam: [[0, ...INK], [2, 0.33, 0.045, 40], [4, 0.46, 0.06, 55], [6, 0.59, 0.065, 68], [7, 0.68, 0.06, 75]], // packed dirt paths
  stone: [[0, ...INK], [2, 0.34, 0.02, 260], [4, 0.5, 0.02, 240], [6, 0.66, 0.02, 200], [7, 0.76, 0.025, 140]], // ruin stone, creek pebbles
  creek: [[0, 0.16, 0.04, 270], [2, 0.3, 0.06, 245], [4, 0.45, 0.075, 225], [6, 0.64, 0.07, 205], [7, 0.8, 0.05, 190]], // brook water
  ash: [[0, ...INK], [2, 0.22, 0.015, 300], [4, 0.33, 0.016, 300], [6, 0.495, 0.016, 290], [7, 0.555, 0.016, 285]], // burnt ground, scorch: a cool grey that the warm sun turns to ash grey (the old olive top went khaki in the sun and read as dry earth)
  heather: [[0, ...INK], [2, 0.36, 0.09, 310], [4, 0.52, 0.12, 312], [6, 0.68, 0.11, 315], [7, 0.78, 0.09, 318]], // wildflowers (edges only)
  petal: [[0, 0.3, 0.05, 60], [2, 0.55, 0.08, 80], [4, 0.74, 0.1, 92], [6, 0.87, 0.095, 98], [7, 0.94, 0.06, 100]], // butter-yellow flowers: chroma kept under gold
  // ---- Bram ----
  fur: [[0, 0.13, 0.02, 290], [2, 0.21, 0.025, 275], [4, 0.31, 0.03, 262], [6, 0.44, 0.03, 250], [7, 0.54, 0.028, 240]], // badger charcoal (tones on 2, 4, 6)
  blaze: [[0, 0.3, 0.03, 300], [2, 0.58, 0.03, 300], [4, 0.8, 0.025, 80], [6, 0.94, 0.02, 92], [7, 0.985, 0.015, 95]], // badger white. The only white on any body
  mist: [[0, 0.25, 0.03, 285], [2, 0.38, 0.03, 275], [4, 0.52, 0.03, 270], [6, 0.68, 0.025, 265], [7, 0.8, 0.02, 260]], // cool greys: the shade of pale things
  leather: [[0, ...INK], [2, 0.3, 0.05, 30], [4, 0.44, 0.07, 50], [6, 0.6, 0.085, 65], [7, 0.71, 0.085, 75]], // jerkin, belts, pouches, gun stocks
  scarf: [[0, 0.2, 0.07, 350], [2, 0.36, 0.13, 15], [4, 0.55, 0.19, 28], [6, 0.68, 0.17, 38], [7, 0.78, 0.13, 50]], // Rebel Vermilion. Bram's alone
  // ---- the Authority and shared metals ----
  iron: [[0, ...INK], [2, 0.27, 0.025, 265], [4, 0.39, 0.03, 255], [6, 0.53, 0.03, 245], [7, 0.63, 0.028, 238]], // cast iron: shields, barrels, the skillet
  steel: [[0, ...INK], [2, 0.42, 0.025, 260], [4, 0.64, 0.022, 245], [6, 0.86, 0.018, 225], [7, 0.97, 0.01, 110]], // blade edges only
  brass: [[0, ...INK], [2, 0.36, 0.06, 55], [4, 0.51, 0.09, 72], [6, 0.65, 0.105, 84], [7, 0.72, 0.1, 90]], // TRIM only, at most a third of a body, capped at L .72
  patina: [[0, ...INK], [2, 0.3, 0.05, 225], [4, 0.44, 0.07, 210], [6, 0.58, 0.075, 198], [7, 0.66, 0.07, 190]], // the Surveyor's oxidised teal
  plum: [[0, ...INK], [2, 0.28, 0.07, 330], [4, 0.4, 0.1, 325], [6, 0.53, 0.11, 320], [7, 0.62, 0.1, 318]], // the Bailiff's coat
  paper: [[0, 0.25, 0.04, 320], [2, 0.48, 0.04, 40], [4, 0.64, 0.045, 75], [6, 0.76, 0.045, 88], [7, 0.8, 0.04, 92]], // signs, clipboards, notices (capped under white)
  soot: [[0, 0.12, 0.015, 300], [2, 0.19, 0.015, 290], [4, 0.27, 0.015, 280], [6, 0.37, 0.015, 270], [7, 0.46, 0.015, 260]], // boilers, treads, powder grains
  oil: [[0, 0.11, 0.02, 280], [2, 0.16, 0.03, 265], [4, 0.22, 0.04, 240], [6, 0.34, 0.06, 215], [7, 0.52, 0.07, 200]], // pitch and tar, teal sheen on top
  smoke: [[0, 0.34, 0.015, 250], [2, 0.46, 0.016, 240], [4, 0.6, 0.016, 225], [6, 0.73, 0.022, 105], [7, 0.79, 0.022, 100]], // powder smoke: cool shade, faintly green-cream lights (neutral grey reads mauve on turf). Puffs use 4 and 6; 6 (L .73) stays under Bram's white and the ball to strike (gate 1: white smoke swallowed his head)
  // ---- reserved signals (see the reading rules above) ----
  danger: [[0, 0.3, 0.14, 348], [2, 0.45, 0.2, 350], [4, 0.64, 0.25, 352], [6, 0.8, 0.16, 350], [7, 0.96, 0.04, 350]],
  gold: [[0, 0.38, 0.09, 60], [2, 0.58, 0.14, 72], [4, 0.78, 0.17, 86], [6, 0.9, 0.17, 98], [7, 0.975, 0.07, 100]],
  flame: [[0, 0.3, 0.12, 25], [2, 0.48, 0.19, 32], [4, 0.66, 0.2, 45], [6, 0.78, 0.18, 62], [7, 0.86, 0.15, 78]],
  jade: [[0, 0.3, 0.08, 170], [2, 0.48, 0.13, 162], [4, 0.68, 0.18, 155], [6, 0.84, 0.17, 150], [7, 0.95, 0.08, 145]],
  glim: [[0, 0.3, 0.06, 285], [2, 0.5, 0.07, 265], [4, 0.74, 0.07, 235], [6, 0.92, 0.04, 200], [7, 0.99, 0.01, 180]],
  // ---- the Authority's animals (appended at the end: ids are positional). No enemy body goes above L .78 or into red, orange or white ----
  hide: [[0, ...INK], [2, 0.28, 0.05, 30], [4, 0.4, 0.07, 42], [6, 0.53, 0.075, 55], [7, 0.63, 0.07, 62]], // boar bristle: warm rust umber
  dun: [[0, ...INK], [2, 0.33, 0.025, 50], [4, 0.46, 0.03, 62], [6, 0.6, 0.035, 72], [7, 0.69, 0.035, 80]], // rat and mouse fur: dun taupe
  fawn: [[0, ...INK], [2, 0.37, 0.06, 55], [4, 0.52, 0.085, 68], [6, 0.66, 0.095, 78], [7, 0.74, 0.085, 84]], // hound coat: tan, livelier than leather
  flesh: [[0, ...INK], [2, 0.4, 0.05, 12], [4, 0.56, 0.065, 20], [6, 0.69, 0.065, 30], [7, 0.76, 0.055, 40]], // snouts, ears, tails, tongues: dull salmon, far under the scarf's chroma
  indigo: [[0, ...INK], [2, 0.27, 0.075, 288], [4, 0.39, 0.105, 281], [6, 0.52, 0.11, 274], [7, 0.61, 0.1, 270]], // the Bailiff's coat: blue-violet, about 70 degrees from danger and from the Surveyor's patina
  // ---- the Timberline (appended at the end: ids are positional) ----
  sedge: [[0, ...INK], [2, 0.385, 0.03, 165], [4, 0.495, 0.035, 112], [6, 0.6, 0.04, 92], [7, 0.67, 0.04, 88]], // the clear-cut's floor: dead grass trodden flat, pale and cold (steps 3-5); turf is living green, grass is standing straw
  mire: [[0, ...INK], [2, 0.27, 0.02, 215], [3, 0.32, 0.024, 72], [4, 0.37, 0.028, 52], [6, 0.48, 0.032, 64], [7, 0.55, 0.032, 72]], // cold trampled mud: the lane, the cart track, the sawpit's spoil; loam is the Hollow's warm path
  canvas: [[0, ...INK], [2, 0.37, 0.025, 235], [4, 0.53, 0.03, 120], [6, 0.68, 0.035, 96], [7, 0.75, 0.032, 92]], // the site tent's sailcloth: khaki grey, capped well under Bram's white
};

export const RAMP_NAMES = Object.keys(DEF);
/** name -> ramp id (1-based; 0 means empty) */
export const R = Object.freeze(Object.fromEntries(RAMP_NAMES.map((n, i) => [n, i + 1])));

function expand(keys) {
  const out = [];
  for (let s = 0; s < STEPS; s++) {
    let i = 0; while (i < keys.length - 2 && s > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], t = (s - a[0]) / (b[0] - a[0]);
    let dh = b[3] - a[3]; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
    out.push([a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + dh * t]);
  }
  return out;
}
/** RAMP_LCH[id] = 8 x [L,C,h]; RAMP_RGB[id] = 8 x [r,g,b]. Index 0 unused. */
export const RAMP_LCH = [null, ...RAMP_NAMES.map((n) => expand(DEF[n]))];
export const RAMP_RGB = [null, ...RAMP_LCH.slice(1).map((r) => r.map((c) => oklch(...c)))];
export const rgb = (ramp, step) => RAMP_RGB[typeof ramp === 'string' ? R[ramp] : ramp][Math.max(0, Math.min(7, step))];
export const css = (ramp, step) => `rgb(${rgb(ramp, step).join(',')})`;

/**
 * The grounds the review sheets put every figure on: the usual floor, the darkest place it will stand and the brightest.
 * A figure that only reads on one of them is not finished.
 */
export const GROUNDS = { floor: rgb('turf', 4), dark: oklch(0.31, 0.06, 168), light: rgb('grass', 6) }; // sunlit turf, turf in hedge shade, sunlit dry grass

/** Ramps that carry a meaning instead of a material. Their hue is held on purpose, so the palette report does not ask it to turn. */
export const RESERVED = ['danger', 'gold', 'flame', 'jade', 'glim'];
/**
 * Ramp health, printed by tools/palette.mjs: hue turn across the working steps (2..6), the mean L gap between neighbouring working steps,
 * and `every`: how many steps apart two tones of this material must be to sit about 0.09 apart (1 = neighbouring steps).
 */
export function rampReport() {
  return RAMP_NAMES.map((name, i) => {
    const r = RAMP_LCH[i + 1]; let turn = r[6][2] - r[2][2]; if (turn > 180) turn -= 360; if (turn < -180) turn += 360;
    const gap = (r[6][0] - r[2][0]) / 4;
    return { name, hueTurn: Math.round(Math.abs(turn)), gap: +gap.toFixed(3), every: Math.max(1, Math.round(0.09 / gap)), reserved: RESERVED.includes(name) };
  });
}
/** L of a tone: for checking that the tones of one material are far enough apart to read as planes */
export const lightness = (ramp, step) => RAMP_LCH[typeof ramp === 'string' ? R[ramp] : ramp][Math.max(0, Math.min(7, step))][0];
