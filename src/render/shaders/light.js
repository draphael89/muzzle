import { HEAD, GBUF, COLOR } from './common.js';

export const MAX_CASTERS = 24;

// Shadow tests, shared by point lights and the sun. Positions are world pixels.
const SHADOW = `
#define MAX_CASTERS ${MAX_CASTERS}
uniform sampler2D uOccFine,uOccCoarse; uniform sampler2DArray uA0; // occupancy: fine 1 px cells RG = height, occluder id; coarse 8 px = max height
uniform vec4 uCast0[MAX_CASTERS],uCast1[MAX_CASTERS],uCast2[MAX_CASTERS]; // gx,gy,z,obj | atlas anchor x,y,page | atlas rect x0,y0,x1,y1
uniform int uCasters; uniform ivec2 uCam; uniform float uSoft;
int occId(vec2 p){ ivec2 c=ivec2(floor(p)); return all(greaterThanEqual(c,ivec2(0)))&&all(lessThan(c,textureSize(uOccFine,0)))?int(texelFetch(uOccFine,c,0).g*255.+.5):0; }
// two-level march: 8 px DDA over max heights, 1 px samples only inside cells the ray could hit. Binary: a pixel is lit or not
float gridVis(vec3 A,vec3 B,int skipA,int skipB){
  vec2 pa=A.xy/8., dd=(B.xy-A.xy)/8.; ivec2 c=ivec2(floor(pa)), st=ivec2(sign(dd)), lim=textureSize(uOccCoarse,0), flim=textureSize(uOccFine,0);
  vec2 inv=1./max(abs(dd),vec2(1e-5)), tm=abs(vec2(c)+max(vec2(st),0.)-pa)*inv; float t0=0., len=length(B.xy-A.xy);
  for(int i=0;i<48;i++){
    float t1=min(min(tm.x,tm.y),1.);
    if(all(greaterThanEqual(c,ivec2(0)))&&all(lessThan(c,lim))){
      float h=texelFetch(uOccCoarse,c,0).r*255., zLo=min(mix(A.z,B.z,t0),mix(A.z,B.z,t1));
      if(h>zLo){ int n=int(ceil(len*(t1-t0))); for(int k=0;k<n&&k<14;k++){
        vec3 q=mix(A,B,mix(t0,t1,(float(k)+.5)/float(n))); ivec2 fq=clamp(ivec2(floor(q.xy)),ivec2(0),flim-1); vec2 f=texelFetch(uOccFine,fq,0).rg*255.; int id=int(f.g+.5);
        if(f.r>q.z&&id!=skipA&&id!=skipB) return 0.; } }
    }
    if(t1>=1.) break; t0=t1; if(tm.x<tm.y){ tm.x+=inv.x; c.x+=st.x; } else { tm.y+=inv.y; c.y+=st.y; }
  }
  return 1.;
}
// actors: the sprite itself, turned to face the light, is the blocker: a true silhouette on the floor from any direction.
// L = light (w 0 = direction toward the light; w 1 = position). A bit per tap (light offset -side, 0, +side).
int spriteHits(vec3 A,vec4 L,vec2 side,int self,int bits){
  int hit=0;
  for(int i=0;i<uCasters;i++){
    if(((bits>>i)&1)==0) continue; vec4 k=uCast0[i]; if(int(k.w)==self) continue; float t,h; vec2 u;
    if(L.w>.5){ vec2 toL=L.xy-k.xy; float dl=length(toL); if(dl<3.) continue; u=toL/dl; float sA=dot(A.xy-k.xy,u); if(sA>=0.) continue; t=-sA/(dl-sA); h=mix(A.z,L.z,t); }
    else { float l=length(L.xy); u=L.xy/l; float sA=dot(A.xy-k.xy,u); if(sA>=0.) continue; t=0.; h=A.z-sA*L.z/l; }
    vec2 w=vec2(u.y,-u.x); if(w.x<0.) w=-w; float lA=dot(A.xy-k.xy,w)*(1.-t), lS=L.w>.5?dot(side,w)*t:dot(side,w)*.5;
    vec4 r=uCast2[i]; vec2 q=uCast1[i].xy+vec2(lA,k.z-h); if(q.x<r.x-2.||q.x>r.z+2.||q.y<r.y||q.y>=r.w) continue;
    for(int n=0;n<3;n++){ float f=q.x+lS*float(n-1); if(f>=r.x&&f<r.z&&texelFetch(uA0,ivec3(ivec2(f,q.y),int(uCast1[i].z)),0).a>.5) hit|=1<<n; }
    if(hit==7) break;
  }
  return hit;
}
int ownOcc(vec2 g){ int k=occId(g); if(k==0) k=occId(g-vec2(0.,1.)); if(k==0) k=occId(g-vec2(0.,3.)); return k==0?255:k; }
`;

// point lights. instance: a = x, y (world ground), z, r   b = linear colour * power, shadow strength   c = caster bits, own occluder id, profile, -
// profile 0 = soft, 1 = hot (fire, campfire: gold core, amber body); c.w = bands (0 = smooth)
export const LIGHT_VS = HEAD + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c;
uniform vec2 uView; uniform ivec2 uCam; flat out vec4 vA,vB; flat out ivec2 vC; flat out vec2 vP;
void main(){ vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vA=a; vB=b; vC=ivec2(c.xy); vP=c.zw;
  gl_Position=vec4((vec2(a.x,a.y-a.z)-vec2(uCam)+k*vec2(a.w,a.w*1.4143))/uView*2.-1.,0.,1.); }`;
export const LIGHT_FS = HEAD + GBUF + COLOR + SHADOW + `
uniform float uWrap,uWallWrap,uRim,uFall,uFlat,uCore;
flat in vec4 vA,vB; flat in ivec2 vC; flat in vec2 vP; layout(location=0) out vec4 o;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); Surf s=surf(p); vec2 w2=vec2(p+uCam)+.5;
  if(unlit(s.cls)||s.ramp==0) discard;
  vec3 P=vec3(w2.x-.5,w2.y-.5+s.z,s.z), D=vA.xyz-P; float d=length(D); vec3 Df=vec3(D.xy,D.z*uFlat); float df=length(Df); if(df>=vA.w) discard;
  float q=1.-df/vA.w, hot=vP.x; if(vP.y>0.){ q=min(1.,floor(q*(vP.y+1.)+(bayer(p+uCam)-.5)*.3)/vP.y); if(q<=0.) discard; } // a flash falls off in hard bands, and its outermost ring is cut: no faint skirt. Each band's edge is broken by an ordered dither fixed to the world's pixels: with clean circular edges two outside reads took the bands for 'translucent discs stamped onto the ground'. The dither spans 0.3 of a band: at 0.6 a blind reader called the fringe 'a screen-door checkerboard' in 4 of 4 moments
  float fq=mix(q*q*(3.-2.*q)*q,pow(q,uFall),hot);
  float nl; vec3 n=s.n;
  if(s.cls==C_PART) nl=.8; else { float w=s.cls==C_ACTOR?.45:mix(uWallWrap,uWrap,clamp(n.z,0.,1.)); nl=max(0.,(dot(n,D/max(d,1.))+w)/(1.+w)); }
  float at=fq*nl;
  if(s.cls==C_ACTOR){ vec2 sd=vec2(D.x,D.y-D.z); ivec2 nb=p+ivec2(round(sd/max(max(abs(sd.x),abs(sd.y)),1.))); int ob=int(texelFetch(uG0,nb,0).a*255.+.5);
    if(ob!=s.obj&&ob<O_CANOPY) at+=fq*uRim*(s.obj==O_HERO?1.5:1.); }
  float peak=at*max3(vB.rgb); if(peak<(hot>.5&&s.cls!=C_ACTOR?.05:.015)) discard; float vis=1.;
  if(vB.w>0.&&s.cls!=C_CAP&&s.cls!=C_PART){
    vec3 A=vec3(P.xy+n.xy*1.5,s.cls==C_ACTOR?8.:P.z+.5); int skip=ownOcc(P.xy); vec2 side=normalize(vec2(-D.y,D.x)+1e-4)*uSoft;
    float g0=gridVis(A,vA.xyz-vec3(side,0.),skip,vC.y), g2=gridVis(A,vA.xyz+vec3(side,0.),skip,vC.y), g1=g0==g2?g0:gridVis(A,vA.xyz,skip,vC.y);
    int hit=g0+g1+g2>0.&&vC.x!=0?spriteHits(A,vec4(vA.xyz,1.),side,s.obj,vC.x):0;
    vis=(g0*float(1-(hit&1))+g1*float(1-((hit>>1)&1))+g2*float(1-((hit>>2)&1)))/3.; vis=mix(1.,vis,vB.w);
  }
  vec3 col=vB.rgb; if(hot>0.){ float m=max3(col); col=mix(col,m*vec3(1.,.59,.12),uCore*hot*smoothstep(.14,.6,fq)); } // the middle of a fire's pool runs to gold; the resolve takes it on to cream
  o=vec4(col*at*vis,(1.-vis)*min(1.,at*4.));
}`;

/**
 * The sun, full screen, into its own RGBA8 target (never into the lamp light, which gets the warm wash):
 *   r = what reaches the pixel (shadow and dapple), g = shadow only (occluders and actors), b = dapple only, a = the contact mark.
 * The ground under a body's feet (its contact blob, the G-buffer's AO channel) is in shadow: one tone with the cast shadow, which
 * therefore starts at the feet. Where the sun was already off there (under the oak, in another shadow) a = BLOB_SHADE and the resolve
 * takes that much of the sky light instead, so a body still stands on something in the shade.
 * Crisp on purpose: one ray, one tap, a pixel is lit or not. Bodies are lit at their feet: their ray starts 8 px up from the ground
 * row under each column, and they take the dapple as its mean over the cover, one value, so no leaf speckle crosses a body and
 * nothing blinks as it walks. Dapple on everything else is the mask projected along the sun to the pixel's height.
 */
export const KEY_FS = HEAD + GBUF + COLOR + SHADOW + `
uniform vec3 uDir; uniform float uKeyShadow,uDapple,uDMean; uniform int uKeyBits,uDappleOn; uniform sampler2D uDMask,uDCov; uniform ivec4 uDOff; layout(location=0) out vec4 o;
const float BLOB_SHADE=.72;
bool leaf(ivec2 g,float cov){ ivec2 sz=textureSize(uDMask,0); ivec2 a=((g+uDOff.xy)%sz+sz)%sz, b=((g+uDOff.zw)%sz+sz)%sz;
  int m1=int(texelFetch(uDMask,a,0).r*255.+.5), m2=int(texelFetch(uDMask,b,0).r*255.+.5);
  return ((m1&1)==1&&float(m1)<cov*256.)||(m2>0&&(m2&1)==0&&float(m2)<cov*256.); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); Surf s=surf(p); if(unlit(s.cls)||s.ramp==0){ o=vec4(1.); return; } vec2 w2=vec2(p+uCam); float gy=w2.y+s.z; bool actor=s.cls==C_ACTOR;
  float vis=1.;
  if(uKeyShadow>0.&&s.cls!=C_CAP&&s.cls!=C_PART){
    vec3 A=vec3(w2.x+.5,gy+.5,actor?8.:s.z+.5); if(!actor) A.xy+=s.n.xy*1.5; int skip=ownOcc(vec2(w2.x,gy)); float far=min((80.-A.z)/max(uDir.z,.1),190.);
    float g0=gridVis(A,A+uDir*far,skip,255);
    int hit=g0>0.&&uKeyBits!=0?spriteHits(A,vec4(uDir,0.),vec2(0.),s.obj,uKeyBits):0;
    vis=hit!=0?0.:g0;
  }
  float mark=1.; if((s.obj==O_FLOOR||s.obj==O_PROP)&&s.z<=4.&&s.ao<.9){ if(vis>0.) vis=0.; else mark=BLOB_SHADE; }
  float dap=1.; // blades take the leaf pattern where they show: per-blade heights would scatter it into noise
  if(uDappleOn==1&&s.cls!=C_PART){
    vec2 g=vec2(w2.x+.5,gy+.5); if(s.cls==C_FOLIAGE) g=w2+.5; else if(!actor) g-=uDir.xy*(s.z/max(uDir.z,.1)); float cov=texture(uDCov,g/(8.*vec2(textureSize(uDCov,0)))).r;
    if(cov>.004) dap=actor?1.-cov*uDMean*uDapple:leaf(ivec2(floor(g)),cov)?1.-uDapple:1.;
  }
  float v=mix(1.,vis,uKeyShadow); o=vec4(v*dap,v,dap,mark);
}`;
