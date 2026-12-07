import { HEAD, CLASSES, COLOR, SWAY, FLASH, FLASH_LIT, FLASH_TWO, RAMPS } from './common.js';

/**
 * The living floor. Per 4 px cell the grid state picks which painted floor shows: base, cut, ash (also under fire) or bloom.
 * A Reclamation Bloom ring (uRing = x, y, r, on) shows the bloom floor inside its radius, with an ordered (Bayer, per cell) edge.
 * Burning cells get stand-in flame tongues (flat flame tones, emissive, ragged, stepped at 7.5 Hz) only while uFire is 1: a scene whose
 * effects paint the fire themselves (frame.ownFire) gets the ash floor under burning cells and nothing else from here.
 * Foliage pixels sway by whole pixels, more the taller they stand (z), on a stepped wind. Water gets a stepped sheen.
 */
export const FLOOR_FS = HEAD + CLASSES + COLOR + SWAY + RAMPS + `
uniform sampler2D uF0,uF1,uC0,uC1,uX0,uX1,uB0,uB1,uState; uniform ivec2 uCam,uSize,uBleed; uniform int uGridOn,uFire; uniform vec4 uRing; uniform float uT;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
int cellState(ivec2 c){ if(uGridOn==0||any(lessThan(c,ivec2(0)))||any(greaterThanEqual(c,textureSize(uState,0)))) return 0; return int(texelFetch(uState,c,0).r*255.+.5); }
// the cell a floor pixel belongs to: its own, or a neighbour's where a hashed 2 px block leans over the line, so burnt, cut and bloomed ground end on a torn edge and not on 4 px steps
ivec2 cellOf(ivec2 w){ ivec2 b=w>>1; float h=hash(b), g=hash(b+ivec2(37,11)); return (w+ivec2(h<.3?-2:h>.7?2:0,g<.3?-2:g>.7?2:0))>>2; }
int lookOf(ivec2 w){
  ivec2 c=cellOf(w); int st=cellState(c), lk=st==1?1:(st==2||st>=16)?2:st==3?3:0;
  if(uRing.w>0.){ float r=length(vec2(c*4+2)-uRing.xy); if(r<uRing.z-8.*bayer(c)) lk=3; } return lk;
}
void fetchLook(int lk,ivec2 w,out vec4 a,out vec4 b){
  if(lk==1){ a=texelFetch(uC0,w,0); b=texelFetch(uC1,w,0); } else if(lk==2){ a=texelFetch(uX0,w,0); b=texelFetch(uX1,w,0); }
  else if(lk==3){ a=texelFetch(uB0,w,0); b=texelFetch(uB1,w,0); } else { a=texelFetch(uF0,w,0); b=texelFetch(uF1,w,0); }
}
bool tall(vec4 a,vec4 b,float h){ return (int(a.g*255.+.5)&15)==C_FOLIAGE&&b.b*255.-64.>=h-.5; }
// flame tongue height (px above the top of a burning cell) for column x at this flame cel
int tongue(int x,int cel,int cy){ float h=hash(ivec2(x,cel*31+cy*7)), g=hash(ivec2(x>>1,cel*17+cy)); return int(floor(h*h*5.+g*3.)); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), w=p+uCam;
  if(any(lessThan(w,-uBleed))||any(greaterThanEqual(w,uSize+uBleed))){ o0=vec4(0.,float(C_UNLIT)/255.,0.,0.); o1=vec4(128.,128.,64.,255.)/255.; return; }
  w=ivec2(w.x<0?-1-w.x:w.x>=uSize.x?2*uSize.x-1-w.x:w.x,w.y<0?-1-w.y:w.y>=uSize.y?2*uSize.y-1-w.y:w.y); // a kick looks a few px past the edge: the floor again, mirrored
  int lk=lookOf(w); fetchLook(lk,w,o0,o1);
  if(uWind>0.){ int k=swayAt(w); if(k!=0){ // blades lean with the wind: a pixel shows the blade that leans into it, the taller the further
    for(int m=2;m>=1;m--){ ivec2 q=clamp(w-ivec2(k*m,0),ivec2(0),uSize-1); vec4 a,b; fetchLook(lookOf(q),q,a,b); float h=m==2?7.:2.;
      if(tall(a,b,h)||tall(o0,o1,h)){ o0=a; o1=b; break; } } } }
  int st=cellState(cellOf(w)), cls=int(o0.g*255.+.5)&15;
  // under a fire the ground is char, two steps under the ash it will be, and pales as the cell burns out (pale ash under a fire's light went peach; three steps down swallowed the dark coats standing on it)
  if(st>=16&&int(o0.r*255.+.5)==R_ASH){ int s=int(o0.g*255.+.5)>>4, left=st-16; s=max(1,s-(left>8?2:1)); o0.g=float((s<<4)|cls)/255.; }
  if(cls==C_WATER){ // sheen: short flat glints that step along the rows
    int ph=int(uT)/9; float h=hash(ivec2((w.x+ph*(1+(w.y&1)))/6,w.y)); int s=int(o0.g*255.+.5)>>4;
    if(h>.94){ o0.g=float((min(7,s+2)<<4)|C_WATER)/255.; o0.b=max(o0.b,.35); } else if(h<.04) o0.g=float((max(1,s-1)<<4)|C_WATER)/255.;
  }
  // fire: inside a burning cell the flame body; above one (a burning cell just below), its tongues. Three flat tones, no rim
  st=cellState(w>>2); int cel=int(uT)/8, sub=w.y&3, below=cellState((w>>2)+ivec2(0,1)); bool body=st>=16, lick=below>=16&&!body;
  if(uFire==1&&(body||lick)){
    int hgt=tongue(w.x,cel,(w>>2).y+(lick?1:0)), up=lick?4-sub:0; // up: px above the burning cell's top edge
    if(body||up<=hgt){
      int lifeLeft=body?st-16:below-16; float fade=clamp(float(lifeLeft)/24.,0.,1.); int tone=up==0&&body?(hash(ivec2(w.x>>1,cel+w.y*3))>.55?7:5):up<hgt-1?4:2;
      if(fade<.3) tone=max(1,tone-2); if(body&&fade<.15&&hash(ivec2(w.x,cel))>.5) tone=-1; // dying: patches go out
      if(tone>=0){ o0=vec4(float(R_FLAME),float((tone<<4)|C_GLOW),float(150+tone*15),0.)/255.; o1=vec4(128.,128.,64.+float(up),3.)/255.; }
    }
  }
  o0.a=float(O_FLOOR)/255.; o1.a=1.;
}`;

/** ground overlay over the floor: ramp, step and emissive only; height and normal stay the floor's */
export const GROUND_FS = HEAD + CLASSES + `
uniform sampler2D uR,uS,uE,uF1; uniform ivec2 uOff,uCam,uSize; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), q=p-uOff; if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,textureSize(uR,0)))) discard;
  int r=int(texelFetch(uR,q,0).r*255.+.5); if(r==0) discard; ivec2 w=p+uCam; if(any(lessThan(w,ivec2(0)))||any(greaterThanEqual(w,uSize))) discard;
  vec4 f=texelFetch(uF1,w,0)*255.; if(f.b>70.5) discard; // not up a wall
  float em=texelFetch(uE,q,0).r; int st=int(texelFetch(uS,q,0).r*255.+.5); o=vec4(float(r),float((st<<4)|(em>0.?C_GLOW:C_FLOOR)),em*255.,float(O_FLOOR))/255.; }`;

// sprites. instance: a = dst x,y,w,h (view px)   b = atlas x,y,page,object id   c = z, flags, flash, dissolve   d = tint ramp, step, amount, sway (anchor row)
// flags: 1 actor
export const SPRITE_VS = HEAD + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec4 d; uniform vec2 uView;
flat out ivec4 vR; flat out ivec2 vAt; flat out int vPage,vObj,vFlags; flat out vec4 vC,vD;
void main(){ vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1); float g=d.w>0.?3.:0.; vR=ivec4(a); vAt=ivec2(b.xy); vPage=int(b.z); vObj=int(b.w); vFlags=int(c.y); vC=c; vD=d;
  gl_Position=vec4((a.xy+vec2(-g,0.)+k*(a.zw+vec2(2.*g,0.)))/uView*2.-1.,0.,1.); }`;
const SPRITE_SAMPLE = `
uniform sampler2DArray uA0,uA1; uniform ivec2 uCam;
flat in ivec4 vR; flat in ivec2 vAt; flat in int vPage,vObj,vFlags; flat in vec4 vC,vD;
bool inside(ivec2 q){ return all(greaterThanEqual(q,ivec2(0)))&&all(lessThan(q,vR.zw)); }
ivec4 tap0(ivec2 q){ return inside(q)?ivec4(texelFetch(uA0,ivec3(vAt+q,vPage),0)*255.+.5):ivec4(0); }
ivec2 bend(ivec2 p,ivec2 q){ // wind: foliage slides by whole pixels, more the higher above the anchor row it is
  if(vD.w<=0.||uWind<=0.) return q; int k=swayAt(p+uCam); if(k==0) return q; int up=int(vD.w)-q.y; if(up<3) return q; if(up>9) k*=2;
  ivec4 a=tap0(q), b=tap0(q-ivec2(k,0)); return (b.a>0&&(b.g&15)==C_FOLIAGE)||(a.a>0&&(a.g&15)==C_FOLIAGE)?q-ivec2(k,0):q;
}`;
export const SPRITE_FS = HEAD + CLASSES + COLOR + SWAY + FLASH + FLASH_LIT + SPRITE_SAMPLE + `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), q=bend(p,p-vR.xy);
  ivec4 s=tap0(q); if(s.a==0) discard;
  if(vC.w>0.&&bayer(p+uCam)<vC.w) discard; // dissolve: ordered and world-anchored, never alpha
  int st=s.g>>4, cls=s.g&15, ramp=s.r; float em=float(s.b);
  if((vFlags&1)!=0) cls=C_ACTOR;
  if(vD.x>0.){ if(vD.x<254.5) ramp=int(vD.x); st=int(floor(mix(float(st),vD.y,vD.z)+.5)); } /* tint ramp 255 = the sprite keeps its own ramps and only its steps move */
  if(vC.z<-.5){ st=vObj!=O_HERO?S_INK:ramp==R_SCARF?S_INK2:(ramp==R_FLASH&&st>=4)?S_INK3:S_INK; ramp=R_FLASH; em=255.; cls=C_ACTOR; } // the cut-out: one flat dark shape (common.js inked)
  else if(vC.z>.99){ ramp=R_FLASH; st=S_FLASH; em=255.; cls=C_ACTOR; } // a full flash is one flat shape
  else if(vC.z>${FLASH_TWO}){ st=st>=LIT[ramp&63]?S_FLASH:S_FLASH2; ramp=R_FLASH; em=255.; cls=C_ACTOR; } // two-tone: lit and shadow clusters, so the pose is seen
  else if(vC.z>0.){ st=int(floor(mix(float(st),7.,vC.z)+.5)); em=max(em,vC.z*200.); }
  o0=vec4(float(ramp),float((st<<4)|cls),em,float(vObj))/255.; vec4 t=texelFetch(uA1,ivec3(vAt+q,vPage),0); t.b=clamp(t.b+vC.x/255.,0.,1.); t.a=1.; o1=t;
}`;
/** see-through: where something that is not an actor covers this sprite. .5 = interior, 1 = its edge */
export const GHOST_FS = HEAD + CLASSES + SWAY + SPRITE_SAMPLE + `
uniform sampler2D uG0; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), q=p-vR.xy; if(tap0(q).a==0) discard; ivec4 g=ivec4(texelFetch(uG0,p,0)*255.+.5);
  if(g.a==vObj||g.a==O_PART||g.a==O_FLOOR||(g.a<O_PROP)||(g.g&15)==C_ACTOR) discard;
  bool e=tap0(q+ivec2(1,0)).a==0||tap0(q-ivec2(1,0)).a==0||tap0(q+ivec2(0,1)).a==0||tap0(q-ivec2(0,1)).a==0; o=vec4(e?1.:.5,vObj==O_HERO?1.:0.,0.,1.); }`;

// contact blobs: one flat mark in the AO channel only. The sun pass makes it shadow (light.js KEY_FS): the same tone as the body's cast
// shadow, so the two are one shape that starts at the feet. instance: a = cx, cy, rx, ry
export const BLOB_VS = HEAD + `
layout(location=0) in vec4 a; uniform vec2 uView; flat out vec4 vA;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vA=a; gl_Position=vec4((a.xy+c*(a.zw+1.))/uView*2.-1.,0.,1.); }`;
export const BLOB_FS = HEAD + `
flat in vec4 vA; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 d=(gl_FragCoord.xy-vA.xy)/vA.zw; float r=dot(d,d); if(r>1.) discard; o0=vec4(0.); o1=vec4(0.,0.,0.,.5); }`;

// particles: opaque squares, own class (GLOW or PARTICLE). instance: a = x,y,size,z (view px)   b = ramp,step,em
export const PARTICLE_VS = HEAD + CLASSES + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec2 uView; flat out vec4 v0,v1;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); gl_Position=vec4((a.xy+c*a.z)/uView*2.-1.,0.,1.);
  v0=vec4(b.x,b.y*16.+float(b.z>0.?C_GLOW:C_PART),b.z,float(O_PART))/255.; v1=vec4(128.,128.,clamp(a.w+64.,0.,255.),255.)/255.; }`;
export const PARTICLE_FS = HEAD + `flat in vec4 v0,v1; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; void main(){ o0=v0; o1=v1; }`;
