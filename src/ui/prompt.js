// Prompts: the few pictures that teach a button. A keycap, a mouse with one button lit, a word, a bouncing chevron. Drawn into the ui
// overlay with a soot edge so they hold on any ground. Paper faces and one vermilion accent: never danger, never gold.
//   keycap(ui, 'K', x, y, down)   mouse(ui, 'left' | 'right', x, y, down)   label(ui, 'STRIKE', x, y)   chevron(ui, x, y, tick)
import { font } from '../shell/font.js';

const SOOT = ['soot', 0], FACE = ['paper', 6], LIT = ['blaze', 7], SIDE = ['paper', 3], INK = ['soot', 1], HOT = ['scarf', 5], HOT_LIT = ['scarf', 7];
const pen = (ui, c) => ui.set(c[0], c[1]);

/** a word with a 1 px soot edge. Returns its width */
export function label(ui, str, x, y, c = FACE) {
  pen(ui, SOOT); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) font.draw(ui, str, x + i, y + j);
  pen(ui, c); font.draw(ui, str, x, y); return font.width(str);
}
export const labelWidth = (str) => font.width(str);
export const keyWidth = (str) => font.width(str) + 6;

/** a keycap with its letter (or a word: SPACE). 11 px tall; down = pressed (the face sinks a pixel and lights). Returns its width */
export function keycap(ui, str, x, y, down = false) {
  const w = keyWidth(str), d = down ? 1 : 0;
  pen(ui, SOOT).rect(x + 1, y + d, w - 2, 11 - d).rect(x, y + 1 + d, w, 9 - d);
  if (!down) pen(ui, SIDE).rect(x + 1, y + 8, w - 2, 2); // the key's side, seen from the front
  pen(ui, down ? LIT : FACE).rect(x + 1, y + 1 + d, w - 2, 7);
  pen(ui, INK); font.draw(ui, str, x + 3, y + 2 + d); return w;
}

const MOUSE = [ // 9 x 13; L and R are the buttons, w the wheel, p the body
  '..#####..',
  '.#LL#RR#.',
  '#LLL#RRR#',
  '#LLLwRRR#',
  '#LLL#RRR#',
  '#########',
  '#ppppppp#',
  '#ppppppp#',
  '#ppppppp#',
  '#ppppppp#',
  '#qpppppq#',
  '.#qqqqq#.',
  '..#####..',
];
/** a mouse with one button in vermilion. Returns its width (9) */
export function mouse(ui, which, x, y, down = false) {
  for (let j = 0; j < MOUSE.length; j++) for (let i = 0; i < 9; i++) {
    const ch = MOUSE[j][i]; if (ch === '.') continue;
    const hot = (ch === 'L' && which === 'left') || (ch === 'R' && which === 'right');
    pen(ui, ch === '#' ? SOOT : hot ? (down ? HOT_LIT : HOT) : ch === 'q' ? SIDE : ch === 'w' ? INK : FACE).px(x + i, y + j);
  }
  return 9;
}

/** a small arrow pointing down at something, bouncing two pixels on the tick */
export function chevron(ui, x, y, tick) {
  const b = [0, 1, 2, 1][(tick >> 3) & 3]; y += b;
  pen(ui, SOOT).rect(x - 4, y - 1, 9, 3).rect(x - 3, y + 2, 7, 1).rect(x - 2, y + 3, 5, 1).rect(x - 1, y + 4, 3, 1);
  pen(ui, HOT).hline(x - 3, x + 3, y).hline(x - 2, x + 2, y + 1).hline(x - 1, x + 1, y + 2).px(x, y + 3);
}

/** a row: parts are ['key', 'K'] | ['mouse', 'right'] | ['or'] | ['word', 'STRIKE']. Centred on cx, top at y. down lights the buttons */
export function row(ui, parts, cx, y, down = false) {
  let w = 0; for (const p of parts) w += (p[0] === 'key' ? keyWidth(p[1]) : p[0] === 'mouse' ? 9 : p[0] === 'or' ? 5 : labelWidth(p[1])) + 3; w -= 3;
  let x = Math.round(cx - w / 2);
  for (const p of parts) {
    if (p[0] === 'key') x += keycap(ui, p[1], x, y + 1, down) + 3;
    else if (p[0] === 'mouse') x += mouse(ui, p[1], x, y, down) + 3;
    else if (p[0] === 'or') { pen(ui, SOOT).rect(x, y + 4, 5, 5); pen(ui, FACE).px(x + 3, y + 5).px(x + 2, y + 6).px(x + 1, y + 7); x += 8; }
    else x += label(ui, p[1], x, y + 4) + 3;
  }
  return w;
}
