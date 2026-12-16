import * as T from 'three';

// The plate provides distant islands only. Waves, the eclipse, the terminator,
// refracted flash at the sea surface and the travelling impact front are live.
export function makeSky(plate: T.Texture) {
  const uniforms = {
    plate: { value: plate },
    time: { value: 0 },
    aspect: { value: 1 },
    night: { value: 0 },
    solar: { value: 0 },
    rise: { value: 0 },
    impact: { value: 0 },
    phase: { value: 0 },
    glance: { value: 0 },
    eclipse: { value: new T.Vector2(0, 0.29) },
  };
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 coord;
 void main(){coord=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `varying vec2 coord;
 uniform sampler2D plate;
 uniform float time,aspect,night,solar,rise,impact,phase,glance;
 uniform vec2 eclipse;
 float hash(vec2 p){
   vec3 p3=fract(vec3(p.xyx)*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 void main(){
 vec2 xy=(coord-.5)*vec2(aspect,1.);
 vec2 s=xy-eclipse;
 float r=length(s);
 float shock=1.-smoothstep(.0,.035,abs(length(xy-vec2(0.,.21))-.78*impact));
 vec2 uv=coord;
 float portrait=1.-smoothstep(.58,1.32,aspect);
 uv.x=.50+(uv.x-.5)*mix(clamp(aspect/1.78,.79,1.),.72,portrait)+.02*glance;
 uv.y=uv.y*.94+.045+rise*.24-portrait*.165*sin(uv.y*3.14159);
 uv.y=1.-abs(1.-uv.y);
 float a=sin(uv.x*49.+time*.94+sin(uv.y*34.-time*.83));
 float b=sin(uv.y*70.-time*1.26+sin(uv.x*41.+time)*1.9);
 float sea=smoothstep(.73,.90,uv.y);
 float breaker=coord.y-phase-.104*abs(xy.x)+.018*a*b;
 float tide=exp(-abs(breaker)*21.)*step(.001,phase);
 uv+=vec2(a,b)*(.0015*sea+.025*tide);
 uv+=xy*shock*.029;
 vec3 col=texture2D(plate,uv).rgb;
 col*=.86+.14*sea*(a+b);
 col+=vec3(.055,.45,.50)*pow(max(0.,(a+b)*.5),6.)*sea;
 col*=1.-.53*smoothstep(.35,1.2,abs(xy.x));
 float horizon=smoothstep(.25,.61,coord.y);
 vec3 space=mix(vec3(.009,.035,.117),vec3(.0015,.004,.03),horizon);
 space+=col*mix(.12,.012,horizon);
 vec2 u=(xy+vec2(.002*time,0.))*208.;
 float k=hash(floor(u));
 float v=(1.-smoothstep(0.,.24,length(fract(u)-.5)))*step(.971,k)*(.65+.35*sin(k*430.+time*2.));
 space+=vec3(.66,.8,1.)*v;
 col=mix(col,space,night);
 float radius=mix(.11,.178,solar);
 float d=r-radius;
 float corona=exp(-abs(d)*135.)+.28*exp(-abs(d)*26.);
 float az=atan(s.y,s.x);
 float ray=pow(.5+.5*sin(az*67.+sin(az*19.-time*.33)*4.),5.);
 vec3 orb=vec3(1.,.39,.066)*corona*(1.5+ray*.45);
 orb+=vec3(1.,.85,.37)*exp(-abs(d)*430.)*3.;
 float point=length(s-vec2(radius*.708,radius*.707));
 orb+=vec3(1.,.79,.38)*exp(-point*61.)*4.;
 orb+=vec3(1.,.62,.26)*exp(-abs(s.y-radius*.707)*700.)*exp(-point*16.);
 col=mix(col, mix(vec3(.002,.004,.021),col,smoothstep(-.002,.002,d))+orb,solar);
 col+=vec3(.15,.6,.96)*tide*(.38+pow(abs(.5*(a+b)),2.)*1.7);
 col+=vec3(.22,.13,.04)*shock;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return {
    mesh,
    u: uniforms,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
