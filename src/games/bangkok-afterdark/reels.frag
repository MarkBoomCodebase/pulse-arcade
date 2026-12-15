precision highp float;
in vec2 vTextureCoord;
in vec2 vUnit;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform vec4 uInputClamp;
uniform float uSpin;
uniform float uFlare;
uniform float uLevel;
void main(){
  vec2 uv=vTextureCoord;
  vec4 c=texture(uTexture,uv);
  if(uSpin>=0.){
    float reel=min(4.,floor(vUnit.x*5.));
    float time=clamp(uSpin/(.56+.11*reel),0.,1.);
    float speed=smoothstep(0.,.14,time)*(1.-smoothstep(.69,.98,time));
    if(speed>.0){
      vec2 d=vec2(0.,uInputSize.w*4.7*speed);
      for(int j=1;j<=3;j++){
        vec2 delta=float(j)*d;
        c+=texture(uTexture,clamp(uv-delta,uInputClamp.xy,uInputClamp.zw));
        c+=texture(uTexture,clamp(uv+delta,uInputClamp.xy,uInputClamp.zw));
      }
      c/=7.;
      c.rgb+=vec3(.08,.012,.072)*speed;
    }
    float snap=exp(-abs(time-.946)*54.);
    c.rgb+=snap*vec3(.58,.32,.1);
  }else{
    vec2 p=(vUnit-.5)*vec2(1.73,1.);
    float r=length(p);
    float a=atan(p.y,p.x);
    float rays=pow(.5+.5*sin(27.*a+uFlare*4.+2.*sin(11.*a-uFlare)),4.);
    float edge=exp(-26.*abs(r-.45-.04*cos(a*10.+uFlare*2.)));
    float ring=exp(-37.*abs(r-uFlare*1.1));
    float stars=pow(max(0.,sin(a*36.+uFlare*3.)),14.)*exp(-50.*abs(r-.48));
    float envelope=1.-smoothstep(.18+uLevel*.39,1.+uLevel*.55,uFlare);
    vec3 gold=mix(vec3(1.,.31,.05),vec3(1.,.05,.34),sin(a*5.+uFlare*2.)*.5+.5);
    c.rgb+=envelope*(gold*(rays*.73+edge*.96+1.4*ring)+vec3(stars))*max(.19,uLevel*.5)*c.a;
  }
  finalColor=c;
}