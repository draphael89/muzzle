// The first minute in the Hollow: no menu and no text box. The wordmark hangs over the yard until Bram does anything; the pitcher
// then lobs gold shots at him and a key lights when it is time to strike; the dummy asks to be shot, then sparked. Each thing is shown
// until it has been done once and never again. The lesson reads the sim and the input; the only thing it does to the sim is switch the
// pitcher (the yard's own toy). Order does not matter: a player who fires first is not made to parry first.
// Last, the door: once the yard is learnt, or as soon as Bram walks near the barricade, [E] TEAR IT DOWN at the Authority's notice
// (a chevron over it from farther off). Tearing it is the sim's (src/game/sim.js startFight); the lesson only points.
//   const L = createLesson(S);   L.step(I) after each sim step   L.ui(overlay, cam) with the HUD   L.marks: tick each thing was first done
import { createTitle } from '../ui/title.js';
import { row, chevron } from '../ui/prompt.js';

const LEAD = 10; // ticks a person needs between seeing the key light and pressing
const MOVE = [['key', 'W'], ['key', 'A'], ['key', 'S'], ['key', 'D'], ['word', 'MOVE']];
const STRIKE = [['mouse', 'right'], ['or'], ['key', 'K'], ['word', 'STRIKE IT BACK']];
const BLOCKED = [['word', 'BLOCKED. STRIKE ONCE, EARLY']]; // shown after a scuff while the parry is unlearnt: only the first swing of a string strikes a shot back, and only in the outer band
const BLOCKED_SHOWN = 200;
const FIRE = [['mouse', 'left'], ['or'], ['key', 'J'], ['word', 'FIRE']];
const SPARK = [['mouse', 'right'], ['or'], ['key', 'K'], ['word', 'SPARK THE POWDER']];
const ROLL = [['key', 'SPACE'], ['word', 'ROLL'], ['key', 'SHIFT'], ['word', 'SHOVE']];
const SWITCH = [['key', 'E'], ['word', 'PITCHER']];
const TEAR = [['key', 'E'], ['word', 'TEAR IT DOWN']];
const TEAR_NEAR = 96; // px from the barricade at which the tear prompt shows whether or not the lesson is done; farther, a chevron points to it
const ROLL_SHOWN = 420; // ticks the roll and shove row shows once the yard is learnt

export function createLesson(S) {
  const sim = S.sim, p = sim.player, title = createTitle();
  // a gold shot this near lights the strike key: the far edge of the parry's reach, plus what the shot flies during the swing's wind-up
  // and a person's reaction (about 70 px with round 2's numbers; the press then works from about 51 px in to 27 px)
  const W = sim.C.hedge_cleaver, sw = W.swings[0], speed = sim.C.pitcher ? sim.C.pitcher.speed : 1.7;
  const CUE = sw.reach + W.parry.reachPad + speed * (sw.wind + sw.active + LEAD), NEAR = Math.max(12, sw.reach + W.parry.reachPad - (W.parry.sweet || 14) - 2);
  const L = { title, marks: { act: -1, parry: -1, fire: -1, powder: -1, spark: -1, free: -1 }, cue: false, orb: null, show: '', blocked: -1 };
  const dummyId = () => { for (let i = 0; i < sim.enemies.length; i++) if (sim.enemies[i].alive && sim.enemies[i].kind === 'dummy') return i; return -1; };
  const near = (x, y, r) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < r * r;
  const bar = sim.room.props.find((q) => q.type === 'barricade') || null;
  L.door = ''; // 'row' near the barricade, 'chevron' from farther off, '' while the notice is up and unasked or once it is torn

  L.step = (I) => {
    const M = L.marks, t = sim.tick;
    if (M.act < 0 && (I.mx || I.my || I.fire || I.swing || I.roll || I.shove)) { M.act = t; title.go(t); if (sim.pitcher && M.parry < 0) sim.setPitcher(true); }
    for (const e of sim.events) {
      if (e.type === 'scuff' && M.parry < 0) L.blocked = t;
      if (e.type === 'parry' && M.parry < 0) { M.parry = t; if (sim.pitcher) sim.setPitcher(false); } // the lesson is learnt: the yard goes quiet until he asks for more
      else if (e.type === 'fire' && M.fire < 0) M.fire = t;
      else if (e.type === 'powder' && M.powder < 0 && e.d > 0) M.powder = t;
      else if (e.type === 'detonate' && M.spark < 0) M.spark = t;
    }
    if (M.free < 0 && M.parry >= 0 && M.spark >= 0) M.free = t;
    // the gold shot coming at him, if any, and whether it is time
    L.orb = null; L.cue = false; let best = 1e9;
    for (const s of sim.shots) { if (!s.alive || s.friendly || s.kind !== 'gold') continue; const dx = p.x - s.x, dy = p.y - sim.C.bram.chestLift - s.y, d = Math.sqrt(dx * dx + dy * dy); if (dx * s.vx + dy * s.vy > 0 && d < best) { best = d; L.orb = s; } }
    if (L.orb && best <= CUE && best > NEAR) L.cue = true;
    const di = dummyId(), D = di >= 0 ? sim.enemies[di] : null;
    const pitcher = sim.pitcher && !sim.pitcher.gone ? sim.pitcher : null;
    L.show = M.act < 0 ? (t > 40 ? 'move' : '') : M.parry < 0 && (L.orb || (L.blocked >= 0 && t - L.blocked < BLOCKED_SHOWN)) ? 'strike' : M.powder < 0 && D ? 'fire' : M.spark < 0 && D && D.powder > 0 ? 'spark' : M.free >= 0 && t - M.free < ROLL_SHOWN ? 'roll' : pitcher && near(pitcher.x, pitcher.y, 34) && M.act >= 0 ? 'switch' : '';
    L.target = (L.show === 'fire' || L.show === 'spark') && D ? D : null;
    const close = bar && near(bar.x, bar.y, TEAR_NEAR), done = M.free >= 0 && t - M.free >= ROLL_SHOWN;
    L.door = !bar || (sim.fight && sim.fight.on) || p.dead ? '' : close ? 'row' : done ? 'chevron' : '';
    if (sim.fight && sim.fight.on && M.act < 0) { M.act = t; title.go(t); } // the fight began without a step from him (a retry): the wordmark goes
  };

  /** prompts and the wordmark, in screen pixels. cam = the view's top-left in the room */
  L.ui = (ui, cam) => {
    const t = sim.tick, vw = ui.w, vh = ui.h; title.draw(ui, t, vw, Math.max(14, Math.round(vh * 0.12)));
    if (!L.show || p.dead) return;
    const bx = Math.round(p.x - cam.x), by = Math.round(p.y - cam.y), above = by - 56, y = above < 30 ? by + 10 : above, cx = Math.max(60, Math.min(vw - 60, bx));
    if (L.show === 'move') row(ui, MOVE, cx, y, ((t >> 4) & 3) === 0);
    else if (L.show === 'strike') row(ui, STRIKE, cx, y, L.cue && ((t >> 1) & 1) === 0 ? true : L.cue);
    else if (L.show === 'fire') row(ui, FIRE, cx, y, ((t >> 4) & 3) === 0);
    else if (L.show === 'spark') row(ui, SPARK, cx, y, ((t >> 4) & 3) === 0);
    else if (L.show === 'roll') row(ui, ROLL, cx, y, false);
    else if (L.show === 'switch') row(ui, SWITCH, Math.max(40, Math.min(vw - 40, Math.round(sim.pitcher.x - cam.x))), Math.round(sim.pitcher.y - cam.y) - 46, false);
    /* a blocked orb says why, under the strike row (which stays up while it does) */
    if (L.marks.parry < 0 && L.blocked >= 0 && t - L.blocked < BLOCKED_SHOWN) row(ui, BLOCKED, cx, y + 14, false);
    if (L.target) chevron(ui, Math.round(L.target.x - cam.x), Math.round(L.target.y - cam.y) - 44, t);
  };
  /** the door: drawn even while another row shows (it is at the barricade, not over Bram) */
  const door = (ui, cam) => {
    if (!L.door) return;
    const t = sim.tick, x = Math.round(bar.x - cam.x), y = Math.round(bar.y - cam.y);
    if (L.door === 'row') row(ui, TEAR, Math.max(50, Math.min(ui.w - 50, x)), Math.max(4, Math.min(ui.h - 16, y + 14)), ((t >> 4) & 3) === 0);
    else chevron(ui, Math.max(8, Math.min(ui.w - 8, x)), Math.max(4, Math.min(ui.h - 12, y - 20)), t);
  };
  const ui0 = L.ui; L.ui = (ui, cam) => { ui0(ui, cam); door(ui, cam); };
  return L;
}
