import { HEAD, GBUF, COLOR, FLASHED } from './common.js';

// ---- bloom: emissive only (and the fx overlay's emissive). Mip texels are anchored to the world (uPar = camera mod 8) so halos do not crawl.
export const EXTRACT_FS = HEAD + GBUF + COLOR + FLASHED + `
uniform sampler2D uRamp,uFxR,uFxS,uFxE; uniform ivec2 uPar,uFxOff; uniform int uFxOn; out vec4 o;
void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*2-uPar, lim=textureSize(uG0,0); vec3 c=vec3(0.);
  for(int i=0;i<4;i++){ ivec2 p=b+ivec2(i&1,i>>1); if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,lim))) continue;
    if(uFxOn==1){ ivec2 q=p-uFxOff; if(all(greaterThanEqual(q,ivec2(0)))&&all(lessThan(q,textureSize(uFxR,0)))){ int r=int(texelFetch(uFxR,q,0).r*255.+.5); if(r>0){ float e=texelFetch(uFxE,q,0).r; c+=toLin(texelFetch(uRamp,ivec2(int(texelFetch(uFxS,q,0).r*255.+.5),r),0).rgb)*e*e*.8; continue; } } }
    Surf s=surf(p); if(s.em<=0.||flashed(s)||inked(s)) continue; vec3 a=toLin(texelFetch(uRamp,ivec2(s.step,s.ramp),0).rgb); // a body flashed white is a hard white shape with no halo: the glow round it read as a bubble
    float k=s.em*s.em; c+=a*k; }
  o=vec4(c*.25,1.); }`;
export const DOWN_FS = HEAD + `uniform sampler2D uSrc; uniform vec2 uPx; out vec4 o; void main(){ vec2 c=gl_FragCoord.xy*uPx; vec2 t=uPx*.5;
  o=.25*(texture(uSrc,c+vec2(-t.x,-t.y))+texture(uSrc,c+vec2(t.x,-t.y))+texture(uSrc,c+vec2(-t.x,t.y))+texture(uSrc,c+t)); }`;
export const UP_FS = HEAD + `uniform sampler2D uSrc; uniform vec2 uPx,uTexel; uniform float uK; out vec4 o;
void main(){ vec2 c=gl_FragCoord.xy*uPx; vec4 s=vec4(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(uSrc,c+vec2(x,y)*uTexel)*float((2-abs(x))*(2-abs(y)));
  o=s/16.*uK; }`;

/**
 * Everything after light accumulation: ambient (the shade), the sun (its own target), lamp light with the warm/cool split and the wash
 * (so firelight on green turf goes gold, not olive), emissive, contact key, see-through, haze, bloom, the fx overlay (unlit, above the
 * world), grade and vignette, debug views. Smooth linear RGB: no palette snap, no dither.
 */
export const RESOLVE_FS = HEAD + GBUF + COLOR + FLASHED + `
uniform sampler2D uRamp,uLight,uSun,uBloom,uNoise,uGhost,uFxR,uFxS,uFxE,uOcc;
uniform int uDebug,uFxOn; uniform ivec2 uCam,uPar,uFxOff; uniform vec2 uView; uniform float uT;
uniform vec3 uAmbUp,uAmbSide,uDir,uKeyCol,uHaze,uLift,uGain,uVoid;
uniform float uHazeAmt,uBloomK,uVignette,uSat,uWash,uAdapt,uHeroFill,uActorFill,uExposure,uKnee,uSkirt,uCream,uAmber,uKey,uKeyFoe,uSunWrap,uFaceSun;
uniform vec4 uPost0; // hurt vignette, danger, flash, freeze
out vec4 o;
float noise(vec2 w){ return texture(uNoise,w/128.).r; }
float stepped(float v,float n){ return floor(v*n+.5)/n; }
// roll off above 1 by hue: the strongest channel is compressed, the others keep their ratio, so warm cores stay warm
vec3 shoulder(vec3 L,float k){ float m=max3(L); return m<=1.?L:L*((1.+k*(1.-exp(-(m-1.)/k)))/m); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), wp=p+uCam;
  /* a kick or a shake looks a few px past the room's edge: the finished picture again, mirrored. The floor alone was mirrored before
     (gbuffer.js), and a room edged by hedge sprites has no floor under them, so every shake at the edge showed a strip of the void.
     Only along an axis where the room fills the view (the buffer is the view plus 2 px a side): a room narrower than the view stands
     between bars of the void, and mirrored there the bars filled with a second stream and a second hedge */
  if(uDebug!=15){ ivec2 rs=textureSize(uOcc,0), bs=textureSize(uG0,0);
    if(rs.x>=bs.x-4) wp.x=wp.x<0?-1-wp.x:wp.x>=rs.x?2*rs.x-1-wp.x:wp.x;
    if(rs.y>=bs.y-4) wp.y=wp.y<0?-1-wp.y:wp.y>=rs.y?2*rs.y-1-wp.y:wp.y;
    p=clamp(wp-uCam,ivec2(0),bs-1); }
  Surf s=surf(p); vec3 srgb=texelFetch(uRamp,ivec2(s.step,s.ramp),0).rgb, alb=toLin(srgb);
  vec2 w=vec2(wp); bool no=unlit(s.cls), empty=s.ramp==0, hero=s.obj==O_HERO, actor=s.cls==C_ACTOR;
  vec4 lb=texelFetch(uLight,p,0), sn=texelFetch(uSun,p,0); vec3 bloom=texture(uBloom,(gl_FragCoord.xy+vec2(uPar))/(vec2(textureSize(uBloom,0))*2.)).rgb*uBloomK;
  float ao=sn.a; /* 1, or the contact mark under a body that stands in shade (light.js KEY_FS); in the sun its mark is shadow, in sn.r */
  // the shade: sky light, cool blue-green; floors take it from above, faces from the side
  vec3 amb=mix(uAmbSide,uAmbUp,clamp(s.n.z,0.,1.)); if(s.cls==C_PART) amb=mix(uAmbSide,uAmbUp,.8);
  if(actor) amb=mix(amb,vec3(lum(amb)),hero?.45:.25)+(hero?uHeroFill:uActorFill);
  amb*=ao;
  // the sun: Lambert with a little wrap; bodies are lit as one upright plane facing the viewer, so no band of light crosses them
  vec3 n=s.n; float nl=s.cls==C_PART?.7:actor?max(0.,(dot(vec3(0.,.55,.83),uDir)+.35)/1.35)*uFaceSun:max(0.,(dot(n,uDir)+uSunWrap)/(1.+uSunWrap));
  vec3 sun=uKeyCol*nl*sn.r*uKey;
  // lamplight: next to no blue, so what is left above the blue is fire. Its hot part washes the surface toward its own grey, ramping with intensity
  vec3 W=lb.rgb*uExposure, cool=min(W,vec3(W.b)), hot=W-cool; float m=max3(hot), warm=m>1e-4?smoothstep(.02,.3,m/max(max3(W),1e-4)):0., core=smoothstep(.5,5.,m);
  if(warm>0.&&!actor){ hot.g*=mix(uAmber,1.,smoothstep(1.,9.,m)); W=hot+cool; }
  vec3 Wc=shoulder(W,actor?.7:uKnee); if(!actor) Wc=mix(Wc,max(Wc.r,Wc.b)*vec3(1.,.62,.2),warm*uCream*smoothstep(2.,12.,m)); // the hottest ground runs to cream gold
  // a fire's faint skirt only brightens the surface in its own hue: weak orange on green is olive. Its colour comes in with strength
  if(!actor&&warm>0.){ vec3 own=alb/max(lum(alb),1e-3); Wc=mix(lum(Wc)*mix(own,vec3(1.),.35),Wc,smoothstep(.25,2.,m)); }
  float sat=(max3(alb)-min3(alb))/max(max3(alb),1e-4);
  vec3 wa=mix(alb,vec3(lum(alb))*1.12,uWash*warm*mix(uSkirt,1.,core)*(actor?.22:s.cls==C_FOLIAGE?.6:1.)*(1.-.7*smoothstep(.45,.8,sat)*step(alb.b,alb.r)*step(alb.g,alb.r)));
  vec3 L=amb*(1.-(actor?.3:.8)*uAdapt*warm*core)+sun;

  if(uDebug>0&&uDebug!=8&&uDebug!=15){
    if(uDebug==1){ o=vec4(empty?vec3(0.):srgb,1.); return; }
    if(uDebug==2){ o=vec4(s.n*.5+.5,1.); return; }
    if(uDebug==3){ o=vec4(toSrgb(no?vec3(0.):shoulder(L+Wc,2.)*.4),1.); return; }
    if(uDebug==4){ o=vec4(srgb*s.em,1.); return; }
    if(uDebug==5){ o=vec4(vec3(s.z/96.),1.); return; }
    if(uDebug==6){ o=vec4(sn.g,sn.b,1.-ao,1.); return; } // shadow: R = out of shadow, G = out of the leaves, B = contact AO
    if(uDebug==7){ o=vec4(toSrgb(bloom),1.); return; }
    if(uDebug==9){ o=vec4(fract(float(s.cls)*vec3(.37,.61,.83)+.1),1.); return; }
    if(uDebug==10){ o=vec4(fract(float(s.obj)*vec3(.37,.61,.83)),1.); return; }
    if(uDebug==11){ ivec2 q=wp; o=vec4(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,textureSize(uOcc,0)))?vec3(0.):texelFetch(uOcc,q,0).rgr*vec3(4.,0.,1.)+srgb*.3,1.); return; }
    if(uDebug==12){ vec4 g=texelFetch(uGhost,p,0); o=vec4(g.r,g.g,0.,1.); return; }
    if(uDebug==13){ ivec2 q=p-uFxOff; vec3 f=vec3(0.); if(uFxOn==1&&all(greaterThanEqual(q,ivec2(0)))&&all(lessThan(q,textureSize(uFxR,0)))) f=texelFetch(uRamp,ivec2(int(texelFetch(uFxS,q,0).r*255.+.5),int(texelFetch(uFxR,q,0).r*255.+.5)),0).rgb; o=vec4(f,1.); return; }
    if(uDebug==14){ o=vec4(toSrgb(no?vec3(0.):Wc*.5),1.); return; }
  }
  vec3 c; bool ink=inked(s), white=flashed(s)||ink;
  if(empty) c=uVoid;
  else if(ink) c=s.step==S_INK2?toLin(texelFetch(uRamp,ivec2(4,R_SCARF),0).rgb):s.step==S_INK3?toLin(texelFetch(uRamp,ivec2(7,R_FLASH),0).rgb):vec3(.012,.010,.016);
  else if(white||no) c=alb;
  else { float dom=warm*smoothstep(.06,.6,lum(Wc)/(lum(L)+.04)); c=mix(alb,wa,dom)*L+wa*Wc; if(s.em>.02) c=max(c,alb*s.em*1.2); } // where a fire outshines the day, the daylit surface greys too, or warm on sunlit green reads lime. By how much it outshines: no disc edge
  // contact key: where a body meets the hero's, the other body gives up a 1 px dark line; two foes part more softly. No outline anywhere else
  if(s.obj>O_HERO&&s.obj<O_PROP&&!empty){ float k=0.; for(int i=0;i<4;i++){ ivec2 q=p+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0); if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,textureSize(uG0,0)))) continue; int nb=int(texelFetch(uG0,q,0).a*255.+.5);
    if(nb==O_HERO) k=1.; else if(nb>s.obj&&nb<O_PROP) k=max(k,uKeyFoe); } c=mix(c,c*vec3(.1,.1,.14)+vec3(.002,.003,.004),k*uKey); }
  if(!empty&&!white&&!no) c=mix(c,uHaze*(.6+.4*lum(L)),uHazeAmt);
  // the halo is a tint, never a veil: it rolls off as it gets strong, and over a body it is cut to a quarter, so a blast beside the hero cannot wash him out (gate 1: he went cream inside his own detonation)
  bloom/=1.+lum(bloom)*1.6;
  { float bl=lum(bloom), bq=bl<.045?0.:bl<.12?.07:bl<.26?.17:.32; bloom*=bq/max(bl,1e-4); } // the halo steps: three hard bands and no tail. A smooth glow round a flash read as engine bloom (two outside reads, juice pass)
  c+=bloom*(white?0.:empty?.3:actor?.25:1.);
  // see-through: what hides an actor shows its shape, one step lighter, with a rim
  vec4 gh=texelFetch(uGhost,p,0); if(gh.r>.25){ vec3 gc=toLin(texelFetch(uRamp,ivec2(min(7,s.step+(gh.r>.75?3:1)),s.ramp),0).rgb); c=gh.g>.5?mix(max(c*1.25,gc*.9),vec3(.75,.72,.6),gh.r>.75?.55:.15):mix(max(c*1.15,gc*.7),vec3(.3,.34,.3),gh.r>.75?.35:.1); }
  if(uDebug==8){ o=vec4(toSrgb(c),1.); return; }
  bool fx=false;
  if(uFxOn==1){ ivec2 q=p-uFxOff; if(all(greaterThanEqual(q,ivec2(0)))&&all(lessThan(q,textureSize(uFxR,0)))){ int r=int(texelFetch(uFxR,q,0).r*255.+.5); if(r>0&&!ink){ fx=true; c=toLin(texelFetch(uRamp,ivec2(int(texelFetch(uFxS,q,0).r*255.+.5),r),0).rgb)+bloom*.35; } } }
  // grade
  vec2 dv=(gl_FragCoord.xy/uView-.5)*vec2(1.12,1.); float rr=length(dv), vig=1.-uVignette*smoothstep(.4,.85,rr);
  c*=fx?mix(1.,vig,.4):vig; c=c*uGain+uLift; c=max(vec3(0.),mix(vec3(lum(c)),c,uSat));
  if(uPost0.w>0.&&!fx) c=mix(c,pow(vec3(lum(c)),vec3(.92))*vec3(.82,.92,1.12),uPost0.w*.55);
  float edgeN=noise(w*1.3)*.16, ed=smoothstep(.36,.74,rr+edgeN-.08);
  if(uPost0.y>0.){ float pulse=.72+.28*sin(uT*.09); c=mix(c,vec3(.09,.004,.03),stepped(ed*uPost0.y*pulse,5.)*.7); }
  if(uPost0.x>0.) c=mix(c,vec3(.3,.012,.04),stepped(smoothstep(.5,.82,rr+edgeN-.08)*uPost0.x,4.)*.8);
  if(uPost0.z>0.) c=mix(c,vec3(1.,.97,.9),uPost0.z);
  o=vec4(toSrgb(c),1.);
}`;

/** internal frame -> screen: nearest, whole-number scale, sub-pixel camera as device pixels; UI on top, never shifted. */
export const PRESENT_FS = HEAD + COLOR + `
uniform sampler2D uSrc,uRamp,uUiR,uUiS; uniform int uScale,uUiOn; uniform ivec2 uOrg,uShift,uInner,uDev,uUiOff; uniform int uFlip; uniform vec3 uBars; out vec4 o;
void main(){ ivec2 d=ivec2(gl_FragCoord.xy); if(uFlip==1) d.y=uDev.y-1-d.y; d-=uOrg; ivec2 q=ivec2(floor(vec2(d)/float(uScale)));
  if(any(lessThan(d,ivec2(0)))||any(greaterThanEqual(q,uInner))){ o=vec4(toSrgb(uBars),1.); return; }
  if(uUiOn==1){ ivec2 u=q-uUiOff; if(all(greaterThanEqual(u,ivec2(0)))&&all(lessThan(u,textureSize(uUiR,0)))){ int r=int(texelFetch(uUiR,u,0).r*255.+.5); if(r>0){ o=vec4(texelFetch(uRamp,ivec2(int(texelFetch(uUiS,u,0).r*255.+.5),r),0).rgb,1.); return; } } }
  ivec2 D=d+uShift+2*uScale, n=D/uScale; o=vec4(texelFetch(uSrc,n,0).rgb,1.); }`;

/** debug: one page of the atlas */
export const ATLAS_FS = HEAD + `uniform sampler2DArray uA0; uniform sampler2D uRamp; uniform int uPage; out vec4 o;
void main(){ ivec4 s=ivec4(texelFetch(uA0,ivec3(ivec2(gl_FragCoord.xy),uPage),0)*255.+.5); o=s.a==0?vec4(.05,.04,.08,1.):vec4(texelFetch(uRamp,ivec2(s.g>>4,s.r),0).rgb,1.); }`;
