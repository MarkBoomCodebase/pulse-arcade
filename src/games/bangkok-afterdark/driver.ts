import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Action } from './performer';

const up = new T.Vector3(0, 1, 0);
const smooth = (t: number) => T.MathUtils.smoothstep(t, 0, 1);
const mix = T.MathUtils.lerp;
function heartGem() {
  const path = new T.Shape();
  path.moveTo(0, 0.4);
  path.bezierCurveTo(-0.74, 1.4, -1.78, 0.24, 0, -0.95);
  path.bezierCurveTo(1.78, 0.24, 0.74, 1.4, 0, 0.4);
  const shape = new T.ExtrudeGeometry(path, {
    depth: 0.2,
    bevelThickness: 0.13,
    bevelSize: 0.1,
    bevelSegments: 3,
    curveSegments: 20,
  });
  shape.center();
  return new T.Mesh(shape, [
    new T.MeshStandardMaterial({ color: 0xff1161, emissive: 0xa90539, roughness: 0.18 }),
    new T.MeshStandardMaterial({ color: 0xffbe3b, emissive: 0xaf4b02, roughness: 0.25 }),
  ]);
}
function burstRing() {
  const geo = new T.BufferGeometry();
  const points = [];
  for (let i = 0; i < 92; i++) points.push(i * 2.4, (i % 17) / 17, (i % 13) / 13);
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  const mat = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new T.Color(0xffb43a) } },
    vertexShader: `
   uniform float uTime;varying float life;
   void main(){
     float a=position.x;
     float t=fract(uTime*1.8+position.y);
     life=sin(t*3.14159);
     float r=.025+t*(.10+.21*position.z);
     vec3 p=vec3(cos(a)*r,sin(a)*r+.08*t*t,.01);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     gl_PointSize=life*(5.+position.z*18.);
   }`,
    fragmentShader: `
   varying float life;uniform vec3 uColor;
   void main(){
     vec2 p=abs(gl_PointCoord-.5);
     float l=max(0.,1.-(p.x+p.y+22.*p.x*p.y)*2.);
     gl_FragColor=vec4(mix(uColor,vec3(1.),l*l),l*life);
   }`,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  const cloud = new T.Points(geo, mat);
  cloud.frustumCulled = false;
  return cloud;
}
// Rest-space facial landmarks for the Bangkok GLB, in metres. The supplied
// skeleton ends at the head. Apply eyelids before lighting and jaw before skinning.
function facialMotion(model: T.Object3D) {
  const blink = { value: 0 },
    laugh = { value: 0 },
    wink = { value: 0 };
  model.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    const mat = o.material as T.MeshStandardMaterial;
    mat.onBeforeCompile = (program) => {
      Object.assign(program.uniforms, { uBlink: blink, uLaugh: laugh, uWink: wink });
      program.vertexShader =
        'varying vec3 restPos; uniform float uLaugh;\n' +
        program.vertexShader.replace(
          '#include <begin_vertex>',
          `
    #include <begin_vertex>
    restPos=position;
    float jaw=smoothstep(.067,.095,position.z)*(1.-smoothstep(.019,.046,abs(position.x)))*
        smoothstep(1.417,1.45,position.y)*(1.-smoothstep(1.456,1.481,position.y));
    transformed.y-=.010*jaw*uLaugh;
    transformed.x+=position.x*.08*jaw*uLaugh;
    `,
        );
      program.fragmentShader =
        'varying vec3 restPos; uniform float uBlink;uniform float uWink;\n' +
        program.fragmentShader.replace(
          '#include <map_fragment>',
          `
    #include <map_fragment>
    float blink=max(uBlink,restPos.x<0.?uWink:0.);
    if(blink>.001&&restPos.z>.071){
      vec2 q=vec2((abs(restPos.x)-.034)/.021,(restPos.y-1.526)/.010);
      float bound=1.-smoothstep(.89,1.12,length(q));
      float curve=mix(.86-.56*q.x*q.x,-.28+.38*q.x*q.x,blink);
      float lid=smoothstep(curve-.24,curve+.05,q.y);
      vec3 skin=mix(vec3(.89,.425,.27),vec3(.46,.15,.094),smoothstep(.12,1.,q.y));
      float lash=1.-smoothstep(.075,.24,abs(q.y-curve));
      vec3 shade=mix(diffuseColor.rgb,skin,lid);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(shade,vec3(.021,.004,.004),lash),bound*smoothstep(.08,.58,blink));
    }
    `,
        );
    };
  });
  return (t: number, a: Action, p: number, cheer: number) => {
    const phase = (t + 1.25) % 3.25;
    const smile = a === 'afterdark' ? Math.max(0, Math.sin(p * 5 * Math.PI)) ** 4 : 0;
    blink.value = Math.max(Math.max(0, 1 - Math.abs(phase - 0.11) / 0.11) * 1.35, smile * cheer);
    wink.value = a === 'mega' ? smooth((p - 0.38) * 17) * (1 - smooth((p - 0.57) * 14)) : 0;
    laugh.value = cheer * (0.54 + 0.43 * Math.sin(26 * p));
  };
}
export async function createDriver() {
  const gltf = await new GLTFLoader().loadAsync('./driver.glb');
  const model = gltf.scene;
  const face = facialMotion(model);
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.setClearColor(0, 0);
  const canvas = renderer.domElement;
  canvas.id = 'driver3d';
  canvas.ariaHidden = 'true';
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.01, 8);
  const root = new T.Group();
  scene.add(root);
  root.add(model);
  model.updateMatrixWorld(true);
  const bone = (key: string) => model.getObjectByName(key) as T.Bone;
  const skull = bone('Head'),
    chest = bone('Spine'),
    waist = bone('Spine02');
  const rests = new Map<T.Object3D, T.Quaternion>();
  model.traverse((o) => {
    if (o instanceof T.Bone) rests.set(o, o.quaternion.clone());
  });
  const reset = (o: T.Object3D) => o.quaternion.copy(rests.get(o)!);
  const quat = new T.Quaternion();
  function localTurn(o: T.Object3D, pitch: number, yaw: number, roll: number) {
    reset(o);
    const rot = quat.setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ'));
    const parent = o.parent!.getWorldQuaternion(new T.Quaternion());
    o.quaternion.premultiply(parent.clone().invert().multiply(rot).multiply(parent));
    o.updateWorldMatrix(true, false);
  }
  const dir = new T.Vector3(),
    origin = new T.Vector3(),
    end = new T.Vector3(),
    target = new T.Vector3();
  const inverse = new T.Quaternion(),
    parentQ = new T.Quaternion(),
    adjust = new T.Quaternion();
  function aim(b: T.Bone, child: T.Bone, x: number, y: number, z: number) {
    reset(b);
    b.getWorldPosition(origin);
    child.getWorldPosition(end);
    dir.subVectors(end, origin).normalize();
    target.set(x, y, z).normalize();
    adjust.setFromUnitVectors(dir, target);
    b.parent!.getWorldQuaternion(parentQ);
    inverse.copy(parentQ).invert();
    b.quaternion.premultiply(inverse.multiply(adjust).multiply(parentQ));
    b.updateWorldMatrix(true, false);
  }
  const arms = (['Right', 'Left'] as const).map((name, i) => ({
    sign: i === 0 ? -1 : 1,
    arm: bone(name + 'Arm'),
    fore: bone(name + 'ForeArm'),
    hand: bone(name + 'Hand'),
    a: new T.Vector3(),
    f: new T.Vector3(),
  }));
  const hemi = new T.HemisphereLight(0xffeafa, 0xffd1c1, 1.45);
  function sun(hex: number, power: number, x: number, y: number, z: number) {
    const l = new T.DirectionalLight(hex, power);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  }
  scene.add(hemi);
  sun(0xffede5, 2.15, 2, 4, 4);
  sun(0x36e3ff, 3.4, 3, 1, -2);
  sun(0xff1068, 4.1, -3, 2, -1);
  const flash = new T.PointLight(0xff9620, 0, 1.5);
  scene.add(flash);
  const heart = heartGem(),
    stars = burstRing();
  scene.add(heart, stars);
  let mobile = false,
    w = 0,
    h = 0,
    elapsed = 0,
    scaleY = 1.08,
    top = 1.77;
  function layout() {
    const box = document.querySelector('#reels')!.getBoundingClientRect();
    mobile = innerWidth / innerHeight <= 1.2;
    w = mobile ? Math.round(box.width * 0.55) : Math.floor(box.x);
    h = mobile ? Math.floor(box.y - 2) : innerHeight;
    canvas.style.left = (mobile ? Math.round(box.x) : 0) + 'px';
    renderer.setSize(Math.max(1, w), Math.max(1, h));
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = 0,
    watch = 0,
    cheer = 0,
    reaching = 0,
    join = 0,
    wave = 0,
    bounce = 0;
  function update(dt: number, action: Action, progress: number, fx: boolean) {
    if (canvas.hidden) return;
    elapsed += dt;
    if (elapsed < 1000 / 46) return;
    dt = elapsed;
    elapsed = 0;
    if (!reduced) t += dt * 0.001;
    const p = reduced ? 0.33 : progress;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 0.014);
    const idle = action === 'idle',
      spin = action === 'spin' || action === 'anticipate';
    const energy = idle || spin ? 0 : smooth(p * 7) * (1 - smooth((p - 0.83) * 6));
    const lift = action === 'afterdark' || action === 'bonus';
    const affection = action === 'mega';
    const beat = lift ? Math.sin(p * 5 * Math.PI) : Math.sin(p * 4 * Math.PI);
    watch = mix(watch, spin ? 1 : 0, k);
    cheer = mix(cheer, energy, k);
    join = mix(join, affection ? energy : 0, k);
    reaching = mix(reaching, lift ? energy * (0.79 + 0.21 * beat) : 0, k);
    wave = mix(wave, action === 'big' || action === 'bonus' ? energy : 0, k);
    bounce = mix(bounce, energy * beat, k);
    const breath = Math.sin(2.65 * t),
      sway = Math.sin(1.62 * t);
    root.position.set(0.009 * sway, 0.005 * breath + 0.024 * cheer + 0.019 * bounce - 0.024 * watch, 0);
    const heading = 0.35 + 0.11 * sway + 0.16 * watch - 0.32 * cheer;
    localTurn(waist, 0.055 * watch, heading * 0.54, 0.035 * sway + 0.04 * bounce);
    localTurn(chest, 0.16 * watch - 0.09 * cheer, heading * 0.46, 0.022 * breath - 0.08 * reaching);
    localTurn(
      skull,
      -0.06 + 0.025 * breath + 0.13 * watch - 0.15 * cheer + 0.1 * bounce,
      0.065 * Math.sin(t * 1.32) - 0.15 + 0.43 * watch,
      0.045 * sway - 0.14 * join + 0.075 * wave,
    );
    for (const { sign: s, arm, fore, hand, a, f } of arms) {
      const primary = s < 0;
      const high = primary ? reaching : action === 'bonus' ? reaching : 0;
      const punch = (primary ? cheer : wave) * (1 - join);
      const close = Math.max(join, watch);
      const upperX = mix(0.12 - 0.04 * punch, 0.1, close) - 0.12 * high;
      const upperY = mix(-1 + 0.47 * punch, 1.05, high);
      const upperZ = mix(0.09 + 0.65 * punch, 0.5, close) + 0.58 * Math.sin(high * Math.PI);
      const foreX =
        mix(mix(primary ? -0.34 : -0.26, -0.19, punch), -0.47, close) +
        wave * 0.23 * Math.sin(t * 13) * (1 - high);
      const foreY = mix(primary ? -0.59 : -0.2, 0.94, Math.max(close, punch));
      const foreZ = mix(mix(0.7, 0.32, punch), 0.5, close);
      target.set(s * upperX, upperY, upperZ).normalize();
      a.lerp(target, k).normalize();
      target.set(s * foreX, foreY, foreZ).normalize();
      f.lerp(target, k).normalize();
      aim(arm, fore, a.x, a.y, a.z);
      aim(fore, hand, f.x, f.y, f.z);
      localTurn(hand, 0.12 * watch, 0, s * (0.06 + 0.22 * wave * Math.sin(t * 12)));
    }
    const right = arms[0].hand.getWorldPosition(origin);
    const left = arms[1].hand.getWorldPosition(end);
    heart.visible = join > 0.09;
    heart.position.lerpVectors(right, left, 0.5);
    heart.position.y += 0.083;
    heart.position.z += 0.12;
    heart.rotation.y = 0.25 * Math.sin(t * 5);
    heart.scale.setScalar(join * (0.072 + 0.007 * Math.sin(t * 10)));
    stars.visible = fx && cheer > 0.08;
    stars.position.copy(heart.visible ? heart.position : right);
    stars.position.z += 0.08;
    stars.material.uniforms.uTime.value = t;
    stars.material.uniforms.uColor.value.set(heart.visible ? 0xff1580 : 0xffc217);
    flash.position.copy(stars.position);
    flash.position.z += 0.25;
    flash.intensity = fx ? 0.115 * cheer : 0;
    const headroom = mobile ? Math.min(0.35, 62 / h) : 0.086;
    const minWidth = (mobile ? 0.56 : 0.54) + wave * 0.145 + 0.055 * reaching;
    scaleY = mix(scaleY, Math.max((minWidth * h) / w, (mobile ? 0.86 : 1.03) + 0.23 * reaching), k);
    top = mix(top, 1.73 + headroom * scaleY + 0.21 * reaching + 0.075 * wave, k);
    face(t, action, p, cheer);
    const half = (scaleY * w) / h / 2;
    camera.top = top;
    camera.bottom = top - scaleY;
    camera.left = -half;
    camera.right = half;
    camera.position.set(0, 0, 3);
    camera.up.copy(up);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function destroy() {
    canvas.remove();
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        for (const m of [o.material].flat()) {
          for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
          m.dispose();
        }
      }
    });
    renderer.dispose();
  }
  layout();
  return { update, layout, destroy, canvas };
}
