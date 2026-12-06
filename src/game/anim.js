// The drawing a body shows is the art's business: the sim reports only anim = { clip, cel, t }. clip is the state's clip name, t the
// 1-based tick inside that clip (for loops: ticks since the clip began, never wrapped). The glue picks the cel from t with the art's own
// holds. cel stays on the object for old readers and is always 0.
/** set anim to tick t (1-based) of clip `name` */
export function setAnim(anim, name, t) { anim.clip = name; anim.cel = 0; anim.t = t < 1 ? 1 : t; }
/** advance a looping clip: restart at 1 when the clip changes, else count up */
export function loopAnim(anim, name) { if (anim.clip !== name) { anim.clip = name; anim.t = 1; } else anim.t++; anim.cel = 0; }
