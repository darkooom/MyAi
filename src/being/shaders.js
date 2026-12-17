const HEAD = `#version 300 es
precision highp float;
`;
const CAMERA = `
uniform vec2 uView; uniform vec2 uShift; uniform float uScale, uYaw, uPitch, uTime;
vec3 turn(vec3 p){ float c=cos(uYaw), s=sin(uYaw); p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); c=cos(uPitch); s=sin(uPitch); return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c); }
vec4 lens(vec3 p){ float k=3.6/(3.6-p.z); return vec4(p.xy*k*uScale/uView*min(uView.x,uView.y)+uShift,0.,k); }
`;

export const points = {
  vert: `${HEAD}
layout(location=0) in vec4 aFrom; layout(location=1) in vec3 aFromN;
layout(location=2) in vec4 aTo; layout(location=3) in vec3 aToN;
layout(location=4) in vec4 aSeed;
uniform float uMorph, uChaos, uHeat, uVoice, uSize, uGlow; ${CAMERA}
out vec3 vColor; out float vAlpha; out float vSoft;
void main(){
  float t=smoothstep(aSeed.x*.45,aSeed.x*.45+.55,uMorph);
  vec3 p=mix(aFrom.xyz,aTo.xyz,t); vec3 n=mix(aFromN,aToN,t); float light=mix(aFrom.w,aTo.w,t);
  float swirl=sin(t*3.14159)*(.25+.5*aSeed.y);
  float a=swirl*1.6; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz*(1.+swirl*.5); p.y+=swirl*(aSeed.z-.5)*.8;
  // What has not been learnt yet drifts; what sits, stays put.
  float loose=uChaos*(.08+1.15*pow(aSeed.w,2.6));
  vec3 d=vec3(sin(uTime*.31+aSeed.x*40.+p.y*3.),sin(uTime*.27+aSeed.y*40.+p.z*3.),sin(uTime*.35+aSeed.z*40.+p.x*3.));
  p+=loose*(d*.55+normalize(p+vec3(.001))*.45*sin(uTime*.2+aSeed.y*20.));
  p+=d*.004;
  p*=1.+.012*sin(uTime*.8)+uVoice*(.05*sin(p.y*16.-uTime*9.)+.035*sin(p.x*11.+uTime*7.));
  vec3 q=turn(p), m=turn(n); vec4 c=lens(q);
  float lit=length(n)>.1?1.:0.;
  float key=mix(.75,pow(max(0.,dot(m,normalize(vec3(.75,.55,.35)))),1.3),lit);
  float rim=mix(0.,pow(1.-abs(m.z),2.5)*max(0.,m.x*.5+.6),lit);
  float facing=mix(1.,smoothstep(-.05,.45,m.z),lit);
  vec3 warm=vec3(1.,.52,.20), cold=vec3(.20,.52,.70);
  float heat=clamp(uHeat+(aSeed.y-.5)*.35*(1.-abs(uHeat*2.-1.)),0.,1.);
  vec3 tint=mix(cold,warm,heat);
  vec3 fill=mix(vec3(.07,.19,.27),vec3(.04,.12,.16),heat);
  vColor=(tint*(key*1.05+rim*1.25)+fill*.6)*light*uGlow;
  if(aSeed.w>.992) vColor*=3.2;
  float blur=abs(q.z-.45)*1.15+loose*.9;
  vSoft=clamp(blur*.55,0.,1.);
  float size=uSize*c.w*(.85+.7*aSeed.z)*(1.+blur*1.3);
  vAlpha=facing*mix(.85,.4,vSoft)/(1.+blur*blur*1.2);
  gl_Position=vec4(c.xy,0.,1.); gl_PointSize=max(1.,size);
}`,
  frag: `${HEAD}
in vec3 vColor; in float vAlpha; in float vSoft; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; float a=mix(exp(-d*d*3.2),smoothstep(1.,.82,d)*.5,vSoft); if(d>1.) discard; o=vec4(vColor*a*vAlpha,1.); }`,
};

/** Threads between cells. Brightness is the real weight; a thought runs along them. */
export const threads = {
  vert: `${HEAD}
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aInfo;
uniform float uThought, uShow; ${CAMERA}
out vec3 vColor;
void main(){
  vec4 c=lens(turn(aPos)); gl_Position=vec4(c.xy,0.,1.);
  float along=aInfo.x, power=abs(aInfo.y), fired=aInfo.z;
  vec3 tint=aInfo.y>0.?vec3(1.,.66,.36):vec3(.28,.58,.78);
  float head=exp(-pow((along-uThought)*9.,2.));
  float idle=exp(-pow((fract(uTime*.11+aInfo.w)*1.6-.3-along)*12.,2.))*.5;
  vColor=tint*power*uShow*(.16+idle*.6+fired*(.25+2.6*head));
}`,
  frag: `${HEAD} in vec3 vColor; out vec4 o; void main(){ o=vec4(vColor,1.); }`,
};

export const cells = {
  vert: `${HEAD}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aInfo;
uniform float uShow, uSize; ${CAMERA}
out vec3 vColor;
void main(){
  vec4 c=lens(turn(aPos)); gl_Position=vec4(c.xy,0.,1.); float f=aInfo.x;
  vColor=mix(vec3(.75,.52,.34),vec3(1.,.8,.55)*2.6,f)*uShow*(.35+f);
  gl_PointSize=uSize*c.w*(2.6+f*5.+aInfo.y*1.6);
}`,
  frag: `${HEAD} in vec3 vColor; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; o=vec4(vColor*(exp(-d*d*9.)+.18*exp(-d*d*2.5)*(1.-d)),1.); }`,
};

const QUAD = `${HEAD} out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
export const down = { vert: QUAD, frag: `${HEAD} in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx;
void main(){ vec3 s=texture(uTex,uv).rgb*4.; s+=texture(uTex,uv+uPx).rgb+texture(uTex,uv-uPx).rgb+texture(uTex,uv+vec2(uPx.x,-uPx.y)).rgb+texture(uTex,uv+vec2(-uPx.x,uPx.y)).rgb; o=vec4(s/8.,1.); }` };
export const up = { vert: QUAD, frag: `${HEAD} in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uWide;
void main(){ vec2 a=uPx*vec2(uWide,1.); vec3 s=vec3(0.); s+=texture(uTex,uv+vec2(-2.*a.x,0.)).rgb+texture(uTex,uv+vec2(2.*a.x,0.)).rgb+texture(uTex,uv+vec2(0.,2.*a.y)).rgb+texture(uTex,uv-vec2(0.,2.*a.y)).rgb;
s+=2.*(texture(uTex,uv+a).rgb+texture(uTex,uv-a).rgb+texture(uTex,uv+vec2(a.x,-a.y)).rgb+texture(uTex,uv+vec2(-a.x,a.y)).rgb); o=vec4(s/12.,1.); }` };

/** The look of the print: light bleeding red into the dark, soft corners, grain. */
export const print = { vert: QUAD, frag: `${HEAD} in vec2 uv; out vec4 o; uniform sampler2D uTex, uBloom, uFar; uniform vec2 uView, uCentre; uniform float uTime, uHeat, uFade;
float rnd(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 q=(uv-uCentre)*vec2(uView.x/uView.y,1.);
  float haze=exp(-dot(q,q)*3.4);
  vec3 c=mix(vec3(.0022,.0062,.0088),vec3(.0060,.0190,.0255),uv.y*.7+.1);
  c+=mix(vec3(.005,.018,.026),vec3(.030,.017,.008),uHeat)*haze;
  vec2 off=(uv-.5)*.0016;
  vec3 s=vec3(texture(uTex,uv+off).r,texture(uTex,uv).g,texture(uTex,uv-off).b);
  vec3 b=texture(uBloom,uv).rgb, f=texture(uFar,uv).rgb;
  c+=(s+b*.40+f*vec3(.46,.21,.12))*uFade;
  c*=1.-.42*smoothstep(.35,1.05,length((uv-.5)*vec2(1.05,1.2)));
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=pow(c,vec3(.4545));
  c+=(rnd(uv*uView+fract(uTime)*91.)-.5)*.035;
  o=vec4(c,1.); }` };
