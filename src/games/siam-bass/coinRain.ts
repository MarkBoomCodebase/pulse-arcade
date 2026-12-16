import {
  BufferGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedMesh,
  Object3D,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderer,
} from 'three';

type Cue = 'grand' | 'major' | 'drop';
const jets = { grand: 64, major: 36, drop: 28 };
const tau = 2 * Math.PI;

// Turn a bevelled cross section around the local Z axis. Separate ring heights
// keep the two faces and the milled edge independently shaded.
function mintGeometry() {
  const profile = [
    // radius, height, normal angle (degrees)
    [0, 0.096, 0],
    [0.92, 0.096, 0],
    [0.966, 0.109, 12],
    [0.99, 0.09, 48],
    [1, 0.066, 90],
    [1, -0.066, 90],
    [0.99, -0.09, 132],
    [0.966, -0.109, 168],
    [0.92, -0.096, 180],
    [0, -0.096, 180],
  ];
  const positions: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const segments = 80;
  for (let ring = 0; ring < profile.length; ring++) {
    const [radius, height, angle] = profile[ring];
    const tilt = (angle * Math.PI) / 180;
    for (let i = 0; i < segments; i++) {
      const a = (i * tau) / segments;
      const x = Math.cos(a),
        y = Math.sin(a);
      positions.push(x * radius, y * radius, height);
      normals.push(x * Math.sin(tilt), y * Math.sin(tilt), Math.cos(tilt));
      // Mirror the reverse-side artwork so the Thai detail and note read correctly.
      uv.push(0.5 + Math.sign(height) * x * radius * 0.49, 0.5 + y * radius * 0.49);
      if (ring) {
        const curr = ring * segments + i,
          next = ring * segments + ((i + 1) % segments);
        if (ring > 1) indices.push(curr - segments, curr, next - segments);
        if (radius) indices.push(curr, next, next - segments);
      }
    }
  }
  const mesh = new BufferGeometry();
  mesh.setAttribute('position', new Float32BufferAttribute(positions, 3));
  mesh.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  mesh.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  mesh.setIndex(indices);
  return mesh;
}

function goldFinish() {
  const face = new TextureLoader().load('/assets/siam-bass/coin.png');
  face.colorSpace = SRGBColorSpace;
  face.anisotropy = 2;
  return new ShaderMaterial({
    uniforms: { face: { value: face } },
    vertexShader: `
      varying vec3 vLocal, vNormal, vEye;
      varying vec2 vUv;
      void main() {
        mat4 m = modelViewMatrix * instanceMatrix;
        vec4 view = m * vec4(position,1.);
        vLocal = position;
        vNormal = normalize(mat3(m) * normal);
        vUv = uv;
        vEye = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D face;
      varying vec3 vLocal, vNormal, vEye;
      varying vec2 vUv;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vEye);
        float edge = 1.-smoothstep(.068,.095,abs(vLocal.z));
        float phase = 72.*atan(vLocal.y, vLocal.x);
        float groove = cos(phase)*(1.-smoothstep(1.,4.,fwidth(phase)));
        vec3 tint = vec3(.98,.49,.092);
        vec3 base = mix(texture2D(face,vUv).rgb,tint*(.61+.39*groove),edge);
        vec3 r = reflect(-v,n);
        // A broad softbox, a narrow white strip and the two coloured side rigs.
        float soft = max(0.,dot(r,normalize(vec3(-.5, .75, .6))));
        float strip = 1.-smoothstep(.015,.12,abs(r.y+.34*r.x-.38));
        float pink = pow(max(0.,dot(r,normalize(vec3(.9,-.18,.47)))),9.);
        float blue = pow(max(0.,dot(r,normalize(vec3(-1.,.18,.32)))),8.);
        float fresnel = pow(1.-clamp(dot(v,n),0.,1.),3.);
        vec3 color = base*(.52+.55*max(n.y,0.)+.48*abs(n.z)+soft*soft);
        color += vec3(1.,.82,.5) * (strip*.43+pow(soft,42.)*.93+fresnel*.38);
        color += vec3(1.,.035,.22)*pink*.85 + vec3(.1,.6,1.)*blue*.62;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
}

function toss(i: number, cue: Cue) {
  const side = i % 2 ? 1 : -1;
  const spread = cue === 'drop' ? 0.38 : 0.27;
  const delay = (i % 3) * (cue === 'grand' ? 0.41 : 0.24) + Math.random() * 0.32;
  const tilt = (Math.random() - 0.5) * 1.95;
  return {
    delay,
    x: side * (spread + Math.random() * 0.05),
    dx: side * (cue === 'drop' ? 0.08 : 0.16) * (Math.random() * 2 - 1),
    speed: 2.2 + Math.random() * 0.84,
    z: -0.42 + Math.random() * 0.65,
    dz: Math.random() * 0.44 - 0.08,
    radius: 0.018 + Math.random() * 0.026,
    spin: side * (4.5 + Math.random() * 7),
    axis: Math.random() * tau,
    tilt,
    // Thin disk: inertia about the face normal is twice the transverse inertia.
    spinRatio: -0.5 * Math.sin(tilt),
    phase: Math.random() * tau,
  };
}

// The WebGL layer is lazy and independent of the game clock. One instanced
// draw per frame, no physics loop or canvas compositing between celebrations.
export class CoinRain {
  private readonly renderer = new WebGLRenderer({ alpha: true, antialias: true });
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera((360 * Math.atan(0.25)) / Math.PI, 1, 0.1, 5);
  private readonly coins = new InstancedMesh(mintGeometry(), goldFinish(), jets.grand);
  private readonly pose = new Object3D();
  private readonly sizeObserver: ResizeObserver;
  private particles: ReturnType<typeof toss>[] = [];
  private start = 0;
  private frame = 0;
  private dead = false;

  constructor(private host: HTMLElement) {
    const canvas = this.renderer.domElement;
    canvas.style.cssText = 'display:none;width:100%;height:100%;pointer-events:none';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.addEventListener('webglcontextlost', this.clear);
    host.append(canvas);
    this.camera.position.z = 2;
    this.coins.frustumCulled = false;
    this.coins.instanceMatrix.setUsage(DynamicDrawUsage);
    this.scene.add(this.coins);
    this.sizeObserver = new ResizeObserver(this.resize);
  }

  private resize = () => {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h || !this.particles.length) return;
    const dpr = Math.min(devicePixelRatio, 1.6, Math.sqrt(1_650_000 / (w * h)));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const width = Math.round(w * dpr),
      height = Math.round(h * dpr);
    const canvas = this.renderer.domElement;
    if (canvas.width !== width || canvas.height !== height) this.renderer.setSize(width, height, false);
  };

  burst(cue: Cue) {
    if (
      this.dead ||
      this.renderer.getContext().isContextLost() ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    this.clear();
    this.particles = Array.from({ length: jets[cue] }, (_, i) => toss(i, cue));
    this.resize();
    this.sizeObserver.observe(this.host);
    this.renderer.domElement.style.display = 'block';
    this.start = performance.now();
    this.frame = requestAnimationFrame(this.draw);
  }

  private draw = (now: number) => {
    // Rigid-body ballistic arcs sampled from elapsed time rather than integrated
    // by frames. One world unit spans the viewport height at the emitter plane.
    const elapsed = (now - this.start) / 1000;
    const w = Math.min(1.65, this.camera.aspect);
    let count = 0,
      pending = false;
    for (const coin of this.particles) {
      const t = elapsed - coin.delay;
      if (t < 0) {
        pending = true;
        continue;
      }
      const y = -0.65 + t * (coin.speed - 2.04 * t);
      if (y < -0.76) continue;
      this.pose.position.set((coin.x + coin.dx * t) * w, y, coin.z + coin.dz * t);
      // Free tumble around a fixed angular momentum axis, then intrinsic spin.
      this.pose.rotation.set(coin.spin * t + coin.phase, coin.tilt, coin.axis, 'ZXY');
      this.pose.rotateZ(coin.spin * t * coin.spinRatio);
      this.pose.scale.setScalar(coin.radius * Math.min(1, w * 1.8));
      this.pose.updateMatrix();
      this.coins.setMatrixAt(count++, this.pose.matrix);
    }
    if (!count && !pending) return this.clear();
    this.coins.count = count;
    this.coins.instanceMatrix.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.draw);
  };

  clear = () => {
    cancelAnimationFrame(this.frame);
    this.sizeObserver.disconnect();
    this.particles = [];
    this.renderer.domElement.style.display = 'none';
  };

  destroy() {
    if (this.dead) return;
    this.dead = true;
    this.clear();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.clear);
    canvas.remove();
    this.coins.material.uniforms.face.value.dispose();
    this.coins.material.dispose();
    this.coins.geometry.dispose();
    this.coins.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
