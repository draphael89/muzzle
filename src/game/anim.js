// Clip lookup shared by Bram and enemies: a clip is { loop?, cels: [[clip, cel, hold], ...], phases? }, t is 1-based ticks into it.
export const clipLength = (clip) => { let n = 0; for (let i = 0; i < clip.cels.length; i++) n += clip.cels[i][2]; return n; };
/** set anim = { clip, cel, t } for tick t of a clip */
export function setAnim(anim, name, clip, t) {
  const L = clipLength(clip); let k = clip.loop ? ((t - 1) % L) + 1 : t > L ? L : t < 1 ? 1 : t, i = 0;
  while (i < clip.cels.length - 1 && k > clip.cels[i][2]) { k -= clip.cels[i][2]; i++; }
  anim.clip = name; anim.cel = clip.cels[i][1]; anim.t = t;
}
