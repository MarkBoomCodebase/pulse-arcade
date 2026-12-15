precision highp float;
in vec2 vTextureCoord;
in vec2 vUnit;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform float uTime;
uniform float uPulse;
uniform float uWave;
uniform float uAspect;
uniform float uCenter;
uniform float uNight;
uniform float uRush;
float noise21(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.11369,.13787));
  p3+=dot(p3,p3.yzx+19.19);
  return fract((p3.x+p3.y)*p3.z);
}
float rain(vec2 p,float d){
  p.x+=p.y*.17;
  p*=vec2(165.,5.)*d;
  float rand=noise21(vec2(floor(p.x),d));
  p.y-=uTime*(3.8+rand*2.3)*d;
  p.y+=rand*125.;
  vec2 g=fract(p);
  float a=1.-smoothstep(.01,.115,abs(g.x-.5));
  float tail=smoothstep(.0,.118,g.y)*(1.-smoothstep(.118,.14,g.y));
  return a*tail*step(.69,noise21(floor(p)));
}
void main(){
  vec2 xy=vUnit;
  vec2 delta=(xy-vec2(.5,uCenter))*vec2(uAspect,1.);
  float rad=length(delta);
  float shock=exp(-abs(rad-uWave*.99)*39.)*(1.-uWave);
  float road=smoothstep(.62,.98,xy.y);
  vec2 uv=vTextureCoord;
  float t=uTime;
  float ripple=sin(xy.y*289.+3.*t+sin(xy.x*27.))*sin(xy.y*72.-2.*t);
  uv.x+=(ripple*road*2.9)*uInputSize.z;
  uv-=delta*.06*shock;
  uv = mix(uv, vec2(.5,.46), .038*uRush);
  vec3 c=texture(uTexture,uv).rgb;
  vec2 off=uInputSize.zw*vec2(3.5,2.0);
  vec3 glow=(texture(uTexture,uv+off).rgb+texture(uTexture,uv-off).rgb+texture(uTexture,uv+vec2(-off.x,off.y)).rgb+texture(uTexture,uv+vec2(off.x,-off.y)).rgb)*.25;
  float blink=.75+.17*sin(t*4.)+.08*sin(t*12.);
  c+=max(glow-.46,0.)*(.45+blink*.48);
  c*=vec3(.91,.81,1.)+uNight*vec3(-.24,.08,.21);
  c*=.84+.13*road+uPulse*.46;
  c+=vec3(.5,.68,.98)*(rain(xy*vec2(uAspect,1.),1.)*.34+rain(xy*vec2(uAspect,1.),1.68)*.18);
  c+=shock*vec3(1.,.34,.13);
  c+=vec3(.3,.045,.14)*uPulse;
  c*=1.-.65*smoothstep(.25,.75,length(xy-.5));
  // Moving edge streaks follow the acceleration and the recoil of each drop.
  float angle = atan(delta.y,delta.x+0.00001);
  float lane = floor((angle+3.15)*32.);
  float seed = noise21(vec2(lane,13.));
  float dash = fract(rad*1.9 - t*(1.4+seed) + seed*8.);
  float beam = pow(max(0.,sin((angle+3.15)*201.06)),12.) * smoothstep(.45,.98,dash);
  c += mix(vec3(.12,.8,1.),vec3(1.,.15,.33),seed)*beam*uRush*smoothstep(.23,.52,rad)*.86;
  finalColor=vec4(c,1.);
}
