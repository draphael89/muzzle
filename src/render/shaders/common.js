import { R, RAMP_RGB } from '../../art/palette.js';
// Shared GLSL. p = ivec2(gl_FragCoord.xy), row 0 = top (see gl.js). World pixel = p + uCam.
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp isampler2D;
`;
export const FULL_VS = HEAD + `void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(p,0.,1.); }`;

/** object ids: 0 nothing, 1 floor, 2 the hero, 3..199 actors and casters, 200..249 props, 254 canopy, 255 particle */
export const CLASSES = `
const int C_DEFAULT=0,C_ACTOR=1,C_METAL=2,C_WATER=3,C_FOLIAGE=4,C_CAP=5,C_UNLIT=6,C_FLOOR=7,C_GLOW=8,C_PART=9;
const int O_FLOOR=1,O_HERO=2,O_PROP=200,O_CANOPY=254,O_PART=255;
bool unlit(int c){ return c==C_UNLIT||c==C_GLOW; }
`;
/** G-buffer decode. RT0 ramp, step<<4|class, emissive, object; RT1 nx, ny, z+64, ao */
export const GBUF = CLASSES + `
uniform sampler2D uG0,uG1;
struct Surf{ int ramp,step,cls,obj; float em,z,ao; vec3 n; };
Surf surf(ivec2 p){
  ivec4 a=ivec4(texelFetch(uG0,p,0)*255.+.5); vec4 b=texelFetch(uG1,p,0)*255.;
  vec2 n=(b.xy-128.)/127.; Surf s;
  s.ramp=a.r; s.step=a.g>>4; s.cls=a.g&15; s.em=float(a.b)/255.; s.obj=a.a;
  s.n=normalize(vec3(n,sqrt(max(0.,1.-dot(n,n))))); s.z=floor(b.z+.5)-64.; s.ao=b.a/255.; return s;
}
`;
export const COLOR = `
vec3 toLin(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
vec3 toSrgb(vec3 c){ c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
float max3(vec3 c){ return max(c.r,max(c.g,c.b)); }
float min3(vec3 c){ return min(c.r,min(c.g,c.b)); }
float bayer(ivec2 p){ p&=3; int a=p.x^p.y; return (float(((a&1)<<3)|((p.y&1)<<2)|(a&2)|((p.y&2)>>1))+.5)/16.; }
float hash(ivec2 p){ uint h=uint(p.x)*374761393u^uint(p.y)*668265263u; h=(h^(h>>13))*1274126177u; return float((h^(h>>16))&0xffffu)/65535.; }
`;
/** the full hit flash is the hero's white (blaze), never gold: gold here means "strike this back". Marked by emissive 255 on an actor; resolve draws it flat */
export const FLASH = `
const int R_FLASH=${R.blaze},S_FLASH=7,S_FLASH2=3,R_SCARF=${R.scarf},S_INK=0,S_INK2=1,S_INK3=2;
`;
/** a flash of FLASH_TWO..1 is two-tone: LIT[ramp] = the first step of that ramp that counts as lit (8 = none). The shadow tone is blaze 3,
 *  a plain grey-mauve: at blaze 5 the two tones were cream on white, and a fresh reader still saw one white shape ("a missing sprite") */
export const FLASH_TWO = 0.74;
const LIT = Array.from({ length: 64 }, (_, r) => { const q = RAMP_RGB[r]; if (!q) return 8; for (let s = 0; s < 8; s++) if (0.2126 * q[s][0] + 0.7152 * q[s][1] + 0.0722 * q[s][2] >= 84) return s; return 8; });
export const FLASH_LIT = `const int LIT[64]=int[64](${LIT.join(',')});
`;
export const FLASHED = FLASH + `bool flashed(Surf s){ return s.ramp==R_FLASH&&(s.step==S_FLASH||s.step==S_FLASH2)&&s.cls==C_ACTOR&&s.em>.998; }
bool inked(Surf s){ return s.ramp==R_FLASH&&s.step<=S_INK3&&s.cls==C_ACTOR&&s.em>.998; }
`;
/**
 * A flash below zero is the cut-out: a body struck inside a blast's white mass is drawn as one flat dark shape, above the effects (the
 * hero keeps his scarf, S_INK2, and the white of his face, S_INK3: beside a victim his cut-out is still his). White on the white mass was no shape at all: three blind strips of a blast kill could not say who died
 */
/** whole-pixel wind offset at a world pixel: -1, 0 or 1, coherent over about 30 px, drifting east. uWT is the wind's tick, advanced in steps (pack.js stepped) */
export const SWAY = `
uniform sampler2D uNoise; uniform float uWind,uWT;
int swayAt(ivec2 w){ float n=texelFetch(uNoise,ivec2((w.x>>2)-int(uWT*.16),(w.y>>2)+int(uWT*.045))&127,0).r; float k=.1/max(uWind,.01); return n>.5+k?1:n<.5-k?-1:0; }
`;
export const RAMPS = `const int R_FLAME=${R.flame},R_ASH=${R.ash};
`;
