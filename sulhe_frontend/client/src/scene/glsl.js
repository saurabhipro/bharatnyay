// Shaders for the Dubai model. One material draws every solid thing; the `aMat` attribute says what kind of surface it is.
export const COMMON = /* glsl */`
precision highp float; precision highp int;
uniform vec3 uSun,uSunC,uZen,uHor,uLow,uGround; uniform float uNight,uTime,uFog,uMist;
uniform sampler2D tShadow,tHeight; uniform mat4 uShadowM; uniform float uShadowTexel,uShadowWorld;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
vec3 sky(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(h,.47));c=mix(c,uLow,smoothstep(0.,-.35,d.y));
  float s=max(dot(normalize(d),uSun),0.);return c+uSunC*(pow(s,6.)*.05+pow(s,60.)*.16+smoothstep(.9994,.9998,s)*2.)*(1.-uNight*.7);}
float shadow(vec3 P,vec3 N){vec4 q=uShadowM*vec4(P+N*uShadowWorld*2.4,1.);vec3 s=q.xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;
  float a=h21(gl_FragCoord.xy)*6.283,r=0.;for(int i=0;i<TAPS;i++){float t=(float(i)+.5)/float(TAPS),g=a+float(i)*2.4;vec2 o=vec2(cos(g),sin(g))*sqrt(t)*2.6*uShadowTexel;r+=step(s.z-.0006,texture2D(tShadow,s.xy+o).r);}
  r/=float(TAPS);vec2 e=smoothstep(.5,.44,abs(s.xy-.5));return mix(1.,r,e.x*e.y);}
vec2 huv(vec2 p){return vec2(p.x,-p.y)/120.+.5;}
// how much sky a point can see, read from a height picture of the whole city
float skyvis(vec3 P,vec3 N){float o=0.;vec2 j=(vec2(h21(gl_FragCoord.xy+7.),h21(gl_FragCoord.yx+3.))-.5);
  for(int i=0;i<4;i++){float l=1.+float(i)*1.15,w=exp2(l)*${(120/1024).toFixed(5)};float h=textureLod(tHeight,huv(P.xz+N.xz*w*.8+j*w),l).r;o+=clamp((h-P.y-.03)/(w*1.5),0.,1.)*.25;}
  return 1.-o*.82;}
vec3 fogged(vec3 c,vec3 P,vec3 V,float dist){vec3 d=-V;vec3 f=sky(normalize(vec3(d.x,max(d.y,.015),d.z)));float a=1.-exp(-pow(dist*uFog,1.5));float m=uMist*exp(-max(P.y,0.)*.42)*(1.-exp(-dist*.03));return mix(c,f,clamp(a+m,0.,1.));}
vec3 tone(vec3 x){x*=.88;x=max(mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.08),0.);x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);x=clamp(x,0.,1.);return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));}
`;
const LATTICE = /* glsl */`
float lattice(vec2 uv){vec2 p=abs(fract(uv)*2.-1.);float a=max(p.x,p.y),b=(p.x+p.y)*.7071,star=min(a,b);
  float k=step(abs(star-.6),.085);k=max(k,step(abs(max(a,b)-.33),.06));k=max(k,step(min(p.x,p.y),.075)*step(.6,a));k=max(k,step(.93,a));return k;}
`;
const VERT = /* glsl */`
attribute vec3 aColor;attribute vec4 aMat;varying vec3 vC,vP,vN;varying vec4 vM;varying vec2 vU;
void main(){vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
p=modelMatrix*p;vP=p.xyz;vN=mat3(modelMatrix)*n;vC=aColor;vM=aMat;vU=uv;gl_Position=projectionMatrix*viewMatrix*p;}`;
export const SOLID = { vertexShader: VERT, fragmentShader: COMMON + LATTICE + /* glsl */`
varying vec3 vC,vP,vN;varying vec4 vM;varying vec2 vU;
uniform sampler2D tScript,tGold,tRug;uniform float uClip,uLinear;uniform vec3 uLamp[3];uniform float uLampOn;
float line(float x,float w){float f=fwidth(x);float d=abs(fract(x)-.5);return mix(1.-smoothstep(w-f,w+f,d),w*2.,smoothstep(.35,1.1,f));}
void main(){
  if(uClip>.5&&vP.y<0.)discard;
  int k=int(vM.x+.5);if(k==5&&lattice(vU)<.5)discard;
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;
  vec3 a=vC,em=vec3(0);float gloss=vM.y,metal=vM.z;
  bool wall=abs(N.y)<.35;vec2 w=vec2(dot(vP.xz,normalize(vec2(-N.z,N.x)+1e-5)),vP.y);
  float grain=noise(vP.xz*7.+vP.y*5.)*.5+noise(vP.xz*23.+vP.y*19.)*.5;
  if(k==0||k==1)a*=.93+.13*grain;
  if(k==1&&wall){vec2 c=w/vec2(.34,.46);vec2 f=fwidth(c);vec2 q=abs(fract(c)-.5);float m=(1.-smoothstep(.25-f.x,.25+f.x,q.x))*(1.-smoothstep(.31-f.y,.31+f.y,q.y));float far=smoothstep(.45,1.2,max(f.x,f.y));m=mix(m,.34,far);
    float r=h21(floor(c)+floor(vC.xy*50.));a=mix(a,vec3(.07,.17,.2),m*.86);gloss=mix(.03,.75,m);em+=vec3(1.,.56,.2)*m*mix(step(.6,r)*(.25+r*.6),.22,far)*uNight;}
  if(k==2){vec2 c=w/vec2(.3,.5);float fin=line(c.x,.13),fl=line(c.y,.1);vec3 g=a*.62;if(wall){a=mix(g,a*1.25,max(fin*.75,fl*.55));float r=h21(floor(c)+3.);float bnd=h21(vec2(floor(c.y/4.),floor(vC.x*90.)));float fr=smoothstep(.45,1.2,max(fwidth(c.x),fwidth(c.y)));em+=vec3(1.,.58,.24)*mix(step(.7-.2*bnd,r)*r*.62*(1.-fin)*(1.-fl),.17,fr)*uNight*vM.w;}}
  if(k==3){float s=texture2D(tScript,vU).r;a=mix(a,vec3(.03,.1,.12),s);gloss=mix(gloss,.8,s);metal*=1.-s;em+=vec3(1.,.8,.5)*s*(uNight*1.7);}
  if(k==4){float s=texture2D(tGold,vU).r;a=mix(a*.42,a*1.12,s);gloss=mix(.3,.62,s);em+=vec3(1.,.6,.2)*s*uNight*.5;}
  if(k==6){a=texture2D(tRug,vU).rgb;a*=a;a*=.82+.3*noise(vU*vec2(420.,300.));}
  if(k==7){a*=.72+.5*noise(vP.xz*3.+vP.y*4.);}
  if(k==8){vec2 c=vU*vec2(1.,10.);float s=line(c.y,.42);a=mix(a*.55,a,s);em+=mix(vec3(.2,.6,.75),vec3(1.,.5,.35),vU.y)*uNight*.45*s;}
  if(k==9){em+=a*(uNight*3.+.05);}
  float nl=max(dot(N,uSun),0.),s=nl>0.?shadow(vP,N):0.,ao=skyvis(vP,N);
  vec3 amb=mix(uGround*.72,mix(uHor,uZen,.55)*.8,N.y*.5+.5)*ao;
  vec3 c=a*(1.-metal*.55)*(uSunC*nl*s+amb);
  if(uLampOn>.01)for(int i=0;i<3;i++){vec3 L=uLamp[i]-vP;float d2=dot(L,L);c+=a*vec3(1.,.62,.3)*uLampOn*2.3*(max(dot(N,normalize(L)),0.)*.8+.2)/(1.+d2*1.5)*step(d2,60.);}
  vec3 r=reflect(-V,N);vec3 e=sky(r);e=mix(e,mix(uGround,uHor,.35)*.7,smoothstep(.1,-.25,r.y));float fr=pow(1.-max(dot(N,V),0.),4.);
  vec3 F=mix(vec3(.05+.6*fr),a*1.5,metal);c+=e*F*gloss*mix(.45,1.,ao);c+=uSunC*s*pow(max(dot(r,uSun),0.),mix(20.,260.,gloss))*gloss*.9*mix(vec3(.6),a*2.,metal);
  c+=em;c=fogged(c,vP,V,dist);gl_FragColor=vec4(uLinear>.5?c:tone(c),1.);
}` };
export const DEPTH = { vertexShader: VERT, fragmentShader: `precision highp float;varying vec4 vM;varying vec2 vU;varying vec3 vP;varying vec3 vC,vN;uniform float uH;${LATTICE}void main(){if(int(vM.x+.5)==5){if(uH>.5||lattice(vU)<.5)discard;}gl_FragColor=vec4(max(vP.y,0.),0.,0.,1.);}` };
export const SKY = { vertexShader: `varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader: COMMON + `varying vec3 d;uniform float uLinear;void main(){vec3 n=normalize(d);vec3 c=sky(n);
  if(n.y>.02&&uNight>.3){vec2 g=vec2(atan(n.z,n.x)*46.,n.y*60.);vec2 i=floor(g);float r=h21(i);c+=vec3(.8,.9,1.)*step(.965,r)*smoothstep(.16,.0,length(fract(g)-.5))*(uNight-.3)*1.1*smoothstep(.02,.3,n.y);}
  float cl=noise(vec2(atan(n.z,n.x)*5.+uTime*.004,n.y*26.))*.6+noise(vec2(atan(n.z,n.x)*13.,n.y*60.))*.4;c=mix(c,c*1.1+uSunC*.05,smoothstep(.5,.8,cl)*smoothstep(.0,.12,n.y)*smoothstep(.55,.2,n.y)*.75);
  c+=(h21(gl_FragCoord.xy)-.5)*.006;gl_FragColor=vec4(uLinear>.5?c:tone(c),1.);}` };
export const WATER = { vertexShader: `varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader: COMMON + `varying vec3 vP;uniform sampler2D tRefl;uniform vec2 uRes;uniform float uHasRefl;
  float wv(vec2 p){float t=uTime;return noise(p*1.1+vec2(t*.25,t*.12))*.55+noise(p*2.7-vec2(t*.3,-t*.2))*.3+noise(p*6.3+vec2(-t*.35,t*.4))*.15;}
  void main(){vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;float e=.05+dist*.002,h=wv(vP.xz);float amp=.16/(1.+dist*.02);vec2 g=vec2(wv(vP.xz+vec2(e,0.))-h,wv(vP.xz+vec2(0.,e))-h)/e;vec3 N=normalize(vec3(-g.x*amp,1.,-g.y*amp));
  float near=textureLod(tHeight,huv(vP.xz),4.2).r,sh=clamp(near*1.1,0.,1.);
  vec3 deep=vec3(.012,.15,.19),shal=vec3(.09,.5,.48);vec3 base=mix(deep,shal,sh*.8)*(uSunC*.33*shadow(vP,vec3(0,1,0))+mix(uHor,uZen,.5)*.8);
  float edge=textureLod(tHeight,huv(vP.xz+N.xz*1.5),1.6).r;base+=vec3(.75)*smoothstep(.04,.16,edge)*smoothstep(.5,.2,edge)*(.35+.65*noise(vP.xz*5.+uTime*.3))*(uSunC*.3+uHor*.3);
  vec3 r=reflect(-V,N);r.y=abs(r.y);vec3 rf=sky(r);if(uHasRefl>.5){vec2 s=gl_FragCoord.xy/uRes;s.y=1.-s.y;rf=texture2D(tRefl,clamp(s+vec2(N.x,-N.z)*.22,.002,.998)).rgb;}
  float F=.045+.9*pow(1.-max(dot(N,V),0.),4.2);vec3 c=mix(base,rf,clamp(F,0.,.92));c+=uSunC*pow(max(dot(reflect(-V,N),uSun),0.),240.)*1.6;c=fogged(c,vP,V,dist);gl_FragColor=vec4(tone(c),1.);}` };
export const JET = { vertexShader: `attribute vec4 aJ;uniform float uTime,uPx;varying float vA;void main(){float t=fract(uTime*.42+aJ.w);float beat=.55+.45*sin(uTime*.9+aJ.z*3.);float h=5.2*beat*(.7+.3*sin(aJ.z*2.));vec3 p=position;p.y+=4.*h*t*(1.-t);p.xz+=aJ.xy*t*1.1;vA=(1.-t)*.8;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(uPx*(.07+t*.13)/-v.z,1.,16.);}`,
  fragmentShader: `precision highp float;varying float vA;uniform float uNight;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.95,1.,1.),vec3(1.,.86,.62),uNight),smoothstep(.5,.05,d)*vA*.62);}` };
