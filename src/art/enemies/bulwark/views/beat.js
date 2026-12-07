// The beat of each clip, defined once for every view. A view file types where everything is on each cel; it never changes how many
// cels a clip has, how long they are held (../clips.js), or what happens on which cel. Read this before typing a view.
//
// IDLE, four cels (12 each): bored breathing behind the shield. 0 rest. 1 the chest rises a pixel. 2 the head follows it up a cel late
// and the near ear flicks back (the 'flick' head); the shield follows the chest a cel late. 3 the breath out: the snout drops a pixel
// below rest (bored), the helmet a cel behind it, the ear back up. The trotters never move.
//
// WALK, six cels (7 each): a heavy march, one leg per three cels, the body at 0.45 px a tick = 3.15 px a cel. 0 the near trotter
// lands ahead, the body drops on it, the shield rocks to that side. 1 the weight passes over: the body at its lowest, the shield
// bottoming out a cel late. 2 the far leg comes through, the body rises, the shield rocks back through upright. 3..5 the same on the
// other leg. A planted trotter slides back 3 px a cel (the body moves 3.15), so it stays put in the world (check.mjs measures it). The
// shield rocks on a clean slope (1 px per 9 rows) and never lifts off the line of his body; the helmet bobs a cel behind the head.
//
// PLANT, four cels (6, 7, 7, 7), the tell. 0 the gather: the hind trotters set wide, the body sinks 2, the shield dips to the ground.
// 1 the heave: the shield up to his chest, arms bent under it, the body rising. 2 the shield over his head, its top tilted back, the
// body stretched tall and open (belly, sash and both arms show), the rim hot. 3 held at the top a pixel higher, the ears flat, the
// helmet thrown back a pixel late, the rim hot. The silhouette doubles in height: the player cannot miss it in any view.
//
// SLAM, three cels (2, 4, 8). 0 the shield comes down edge first, tilted towards the blow, the body thrown forward and down. 1 the
// impact: the shield's foot buried in front of him, the body crouched lowest behind it, the helmet bouncing up off the head. 2 held low
// and buried; a short recoil: the body up 2, the helmet landing.
//
// REST, two cels (20 each): the opening. The shield grounded in front of him, tilted back towards him and low, his forearms hanging
// over its top, his chest open above it. 0 blowing out: the snout down, the belly sagging. 1 drawing in: the shoulders up 2, ears up.
//
// HURT, two cels (3, 7). 0 the flash (the whole figure ivory, kit.FLASH), thrown 2 back off the blow. 1 knocked back a step off the
// shield: the body leaning back 3, the shield left forward and tilted, one trotter lifted, the helmet knocked askew.
//
// STUN, two cels (8 each): the shield arm hanging, the shield dragging tilted at his side with its foot on the ground. 0 the head
// lolls to one side and down, the helmet slipping the other way. 1 the head rolls back the other way, the helmet slipping after it.
//
// DIE, six cels (6, 4, 4, 5, 5, 6). 0 the blow: he rocks back, the shield arm loosening. 1 the shield drops off his arm, toppling,
// its foot still down. 2 he sits down hard (the body 7 lower, the legs out in front), the shield half over. 3 he tips over onto his
// side, the helmet coming off. 4 lying on his side, the helmet rolled off beside his head. 5 the shield lands flat, last, in front of
// him; he lies still, lower and flatter than he stood.

const add = (q, d) => (q && d ? [q[0] + d[0], q[1] + d[1], ...q.slice(2)] : q);
const named = (q, v) => (q && v !== undefined ? [q[0], q[1], v] : q);
/**
 * A cel from a view's standing pose, every number typed by the view: body = [dx, dy] for the trunk (torso, head, helmet, tail, the
 * shoulders and elbows), head / helm = extra on the head (and the helmet with it) / on the helmet alone, sh = [dx, dy] on the shield
 * (and the gripping hand), st = the shield's state, hot = the rim burns, tv / hv / lv = a torso / head / helmet variant, legs / arms =
 * replacements, z = stacking overrides, ground = the contact shadow's spans.
 */
export function at(b, o = {}) {
  const body = o.body || [0, 0], hd = add(o.head || [0, 0], body), hl = add(o.helm || [0, 0], hd), sh = o.sh || [0, 0];
  const p = {
    torso: named(add(b.torso, body), o.tv), head: named(add(b.head, hd), o.hv), helm: o.helmOff ? null : named(add(b.helm, hl), o.lv),
    tail: b.tail && add(b.tail, body),
    legs: o.legs || b.legs,
    arms: o.arms || b.arms.map((a) => ({ ...a, p: [add(a.p[0], body), add(a.p[1], body), a.grip ? add(a.p[2], sh) : add(a.p[2], body)] })),
    shield: o.shield === null ? null : { ...b.shield, at: add(b.shield.at, sh), st: o.st || b.shield.st, hot: !!o.hot, ...(o.z && o.z.shieldBack !== undefined ? {} : {}) },
    z: o.z, ground: o.ground,
  };
  if (o.whole) { p.whole = o.whole; p.legs = []; p.arms = []; p.tail = null; }
  if (o.helmAt) p.helm = o.helmAt;
  return p;
}
/** a leg moved: dx, dy on the sole (and the hip by hy), lifted legs get a knee */
export const step = (l, dx, dy, hy = 0, kn = null) => ({ ...l, x: l.x + dx, y: l.y + dy, hip: [l.hip[0], l.hip[1] + hy], ...(kn ? { kn } : {}) });

// ---- IDLE: the same clock in every view; the axes are the view's own (all vertical here: a breath is up and down).
export const IDLE = {
  body: [0, -1, -1, 0], // the chest
  head: [0, 0, -1, 2], // extra on the head: up a cel late, then the snout drops below rest on the out-breath
  helm: [0, 0, 0, -1], // the helmet a cel behind the head
  sh: [0, 0, -1, -1], // the shield a cel behind the chest
  hv: [undefined, undefined, 'flick', undefined], // the ear
};

// ---- WALK: leg A is planted on cels 0..2 and swings on 3..5; leg B the other way round. PLANT[i] = the sole's offset from its standing
// place along the view's backward axis (px; +3 a cel while planted), SWING[i] = [along, lift] while it swings.
export const WALK = {
  bob: [1, 2, 0, 1, 2, 0], // the body sinks on each landing and is lowest a cel later
  head: [0, 0, 1, 0, 0, 1], // extra on the head: it arrives a cel late
  helm: [0, -1, 0, 0, -1, 0], // the helmet lifts off the crown as the head drops, and lands
  sh: [0, 1, 1, 0, 1, 1], // the shield bottoms out a cel behind the chest
  rock: [[9, -1], [6, -1], [0, 0], [9, 1], [6, 1], [0, 0]], // the shield's lean: to the planted side, deepest a cel after landing
  // a leg's place on each cel of the cycle, for the leg that lands on cel 0: [along the facing, lift]
  leg: [[3, 0], [0, 0], [-3, 0], [-2, -2], [1, -3], [3, -1]],
};
/** cel i of the cycle for a leg that lands on cel `ph` */
export const legAt = (i, ph) => WALK.leg[(i - ph + 6) % 6];
