import reelsFragment from './reels.frag?raw';
import { Filter, GlProgram, UniformGroup } from 'pixi.js';
import fragment from './rain.frag?raw';
const vertex = `
in vec2 aPosition;
out vec2 vTextureCoord;
out vec2 vUnit;
uniform highp vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
void main(){
 vec2 p=aPosition*uOutputFrame.zw+uOutputFrame.xy;
 p.x=p.x*(2./uOutputTexture.x)-1.;
 p.y=p.y*(2.*uOutputTexture.z/uOutputTexture.y)-uOutputTexture.z;
 gl_Position=vec4(p,0.,1.);
 vUnit=aPosition;
 vTextureCoord=aPosition*(uOutputFrame.zw*uInputSize.zw);
}`;
export function neon() {
  const float = (value: number) => ({ value, type: 'f32' as const });
  const scene = new UniformGroup({
    uTime: float(0),
    uAspect: float(1),
    uCenter: float(0.5),
    uWave: float(1),
    uPulse: float(0),
    uNight: float(0),
    uRush: float(0),
  });
  const filter = new Filter({
    glProgram: GlProgram.from({ vertex, fragment, name: 'afterdark-rain' }),
    resources: { scene },
    resolution: 1,
  });
  const cabinet = new UniformGroup({ uSpin: float(-1), uFlare: float(10), uLevel: float(0) });
  const lights = new Filter({
    glProgram: GlProgram.from({ vertex, fragment: reelsFragment, name: 'reel-lights' }),
    resources: { cabinet },
    resolution: 'inherit',
  });
  return { filter, values: scene.uniforms, lights, beams: cabinet.uniforms };
}
