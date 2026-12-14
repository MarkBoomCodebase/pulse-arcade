import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
export function owl(canvas) {
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  r.setSize(960, 468, false);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 1.95, -1.95, 0.1, 50);
  camera.position.z = 10;
  const env = new RoomEnvironment(),
    pm = new T.PMREMGenerator(r);
  const reflections = pm.fromScene(env);
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.58;
  pm.dispose();
  env.dispose();
  const mat = (color, metalness = 0.45, roughness = 0.34) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const gold = mat(0xffbf58, 0.75, 0.26),
    ivory = mat(0xffeacc, 0.23, 0.47),
    dark = mat(0x131031, 0.38),
    teal = mat(0x006779, 0.56),
    black = mat(0x08071a, 0.2, 0.16);
  const glow = new T.MeshBasicMaterial({ color: 0x8bfff9 }),
    white = new T.MeshBasicMaterial({ color: 0xffffff });
  const add = (p, o, x = 0, y = 0, z = 0) => {
    p.add(o);
    o.position.set(x, y, z);
    return o;
  };
  const group = (p, ...xyz) => add(p, new T.Group(), ...xyz);
  const sphere = new T.SphereGeometry(1, 32, 22);
  function oval(p, m, x, y, z, a, b, c, angle = 0) {
    const o = add(p, new T.Mesh(sphere, m), x, y, z);
    o.scale.set(a, b, c);
    o.rotation.z = angle;
    return o;
  }
  function ring(p, m, x, y, z, r, w) {
    return add(p, new T.Mesh(new T.TorusGeometry(r, w, 10, 72), m), x, y, z);
  }
  function gem(p, m, x, y, z, w, h, d, angle = 0) {
    const g = add(p, new T.Mesh(new T.OctahedronGeometry(), m), x, y, z);
    g.scale.set(w, h, d);
    g.rotation.z = angle;
    return g;
  }
  const rig = group(scene),
    head = group(rig, 0, 0.12),
    wings = [],
    eyes = [];
  oval(rig, dark, 0, -1, 0, 0.91, 1.1, 0.74);
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    oval(rig, i % 2 ? teal : gold, 0, -1.58 + 0.18 * i, 0.52, 0.5 + t * 0.43, 0.39, 0.19);
  }
  for (const s of [-1, 1]) {
    const wing = group(rig, 0.72 * s, -0.49, -0.16);
    wings.push({ wing, s });
    for (let i = 0; i < 7; i++) {
      const k = i / 6;
      const feather = group(wing, 0.18 * s, -0.1, 0);
      feather.rotation.z = s * (0.7 + k * 0.77);
      const len = 1.31 + 1.64 * k;
      oval(feather, gold, 0, -len * 0.5, i * 0.026, 0.224, len * 0.54, 0.14);
      oval(
        feather,
        i % 2 ? teal : dark,
        0,
        -len * 0.47,
        0.065 + i * 0.026,
        0.203,
        len * 0.49,
        0.14,
      );
      gem(feather, gold, 0, -len * 0.76, 0.187 + i * 0.026, 0.085, 0.24, 0.035);
      gem(feather, glow, 0, -len * 0.758, 0.224 + i * 0.026, 0.035, 0.115, 0.019);
      oval(feather, gold, 0, -len * 0.46, 0.197 + i * 0.026, 0.011, len * 0.23, 0.02);
    }
    for (let j = 0; j < 4; j++)
      oval(
        wing,
        j % 2 ? teal : gold,
        s * (0.23 + 0.18 * j),
        -0.21 + j * 0.1,
        0.33,
        0.22,
        0.56,
        0.16,
        -s * (0.1 + 0.24 * j),
      );
  }
  oval(head, dark, 0, 0.1, 0, 1.17, 1.03, 0.89);
  for (const s of [-1, 1]) {
    gem(head, gold, s * 0.9, 0.68, 0.05, 0.36, 0.86, 0.34, -s * 0.58);
    gem(head, teal, s * 0.91, 0.71, 0.15, 0.24, 0.68, 0.33, -s * 0.58);
    gem(head, gold, s * 0.615, 0.926, 0.19, 0.149, 0.475, 0.21, -s * 0.33);
    gem(head, glow, s * 0.635, 0.936, 0.26, 0.084, 0.335, 0.16, -s * 0.33);
    for (let j = 0; j < 3; j++) {
      const x = 0.93 + j * 0.105,
        y = 0.008 - j * 0.151;
      gem(head, gold, x * s, y, 0.31, 0.16, 0.35, 0.132, -s * 1.16);
      gem(head, teal, x * s, y, 0.35, 0.122, 0.266, 0.117, -s * 1.16);
    }
    oval(head, ivory, s * 0.425, -0.035, 0.47, 0.66, 0.76, 0.4, -s * 0.4);
    const eye = group(head, s * 0.473, 0.07, 0.81);
    eyes.push(eye);
    oval(eye, dark, 0, 0, 0, 0.405, 0.41, 0.15);
    ring(eye, gold, 0, 0, 0.07, 0.38, 0.046);
    ring(eye, teal, 0, 0, 0.118, 0.314, 0.014);
    ring(eye, gold, 0, 0, 0.13, 0.268, 0.012);
    oval(eye, glow, 0, 0, 0.133, 0.257, 0.265, 0.082);
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * i) / 8;
      gem(eye, teal, Math.sin(a) * 0.219, Math.cos(a) * 0.221, 0.182, 0.009, 0.04, 0.012, -a);
    }
    oval(eye, black, -s * 0.017, 0.021, 0.178, 0.172, 0.201, 0.075);
    oval(eye, white, -0.073, 0.116, 0.247, 0.057, 0.06, 0.023);
    oval(eye, white, 0.075, -0.067, 0.252, 0.023, 0.025, 0.013);
    oval(head, gold, s * 0.521, 0.52, 0.74, 0.65, 0.123, 0.11, s * 0.36);
    oval(head, ivory, s * 0.512, 0.59, 0.74, 0.73, 0.115, 0.14, s * 0.43);
    for (let j = 0; j < 3; j++)
      gem(head, ivory, s * (0.72 + 0.15 * j), -0.45 + 0.11 * j, 0.4, 0.179, 0.326, 0.22, s * 0.48);
  }
  gem(head, gold, 0, -0.226, 0.967, 0.153, 0.272, 0.165);
  gem(head, gold, 0, 0.775, 0.767, 0.296, 0.442, 0.19);
  gem(head, teal, 0, 0.775, 0.853, 0.21, 0.323, 0.17);
  gem(head, glow, 0, 0.78, 1.019, 0.08, 0.16, 0.062);
  ring(rig, gold, 0, -1.076, 0.79, 0.212, 0.045);
  gem(rig, glow, 0, -1.076, 0.8, 0.154, 0.191, 0.115);
  const flash = add(scene, new T.PointLight(0xffba45, 0, 8), 0, -1.4, 2.4);
  add(scene, new T.DirectionalLight(0xffdeb0, 2.22), -4, 5, 4);
  add(scene, new T.DirectionalLight(0x7aeaff, 4.7), 4, 2, -2);
  add(scene, new T.HemisphereLight(0xffefdb, 0x665497, 0.87));
  let last = 0,
    kind = 'rest',
    start = -2000,
    dir = 0;

  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let handle;
  function frame(now) {
    handle = requestAnimationFrame(frame);
    if (!canvas.isConnected) {
      cancelAnimationFrame(handle);
      return;
    }
    if (document.hidden || now - last < 32) return;
    last = now;
    const t = reduce ? 0 : now / 1000,
      a = (now - start) / 1000;
    const duration = kind === 'eclipse' ? 2.2 : kind === 'mega' ? 1.8 : kind === 'turn' ? 0.72 : 1;
    const u = Math.min(1, a / duration);
    const f = reduce ? 0 : Math.sin(Math.PI * u) ** 2;
    const fly = kind === 'eclipse',
      mega = kind === 'mega',
      big = kind === 'combo' || mega,
      turn = kind === 'turn';
    const beat = mega
      ? Math.sin(6 * Math.PI * u)
      : fly
        ? Math.sin(4 * Math.PI * u)
        : Math.sin(2 * Math.PI * u);
    const power = kind === 'match' ? 1 : fly ? 3.5 : mega ? 3 : big ? 2.1 : 0;
    flash.intensity = f * power * 3;
    flash.color.setHex(fly ? 0x9af7ff : mega ? 0xff6daf : big ? 0xffb243 : 0xffd591);
    rig.position.y =
      -0.09 +
      0.042 * Math.sin(t * 2.8) +
      f * (fly ? 0.243 : mega ? 0.18 + 0.09 * beat : big ? 0.16 : -0.1);
    rig.rotation.z = f * beat * (big ? 0.13 : 0.045);
    rig.rotation.y = 0.07 * Math.sin(1.3 * t) + dir * 0.16 * f;
    rig.scale.setScalar(0.938 + f * (fly ? 0.043 : 0));
    head.rotation.y = 0.156 * Math.sin(t * 1.32) + dir * 0.48 * f;
    head.rotation.z = 0.045 * Math.sin(2 * t) - dir * 0.28 * f;
    head.rotation.x = 0.09 + f * (turn ? 0.22 : big ? -0.23 : 0.21);
    for (const eye of eyes) eye.scale.y = 1 - 0.92 * Math.max(0, Math.cos(t * 1.7 + 1)) ** 180;
    for (const { wing, s } of wings) {
      const raise = mega
        ? 0.46 + 0.29 * beat
        : fly
          ? 0.57 + 0.19 * beat
          : big
            ? 0.43 + 0.17 * beat
            : turn && dir === s
              ? 0.37
              : 0.14;
      wing.rotation.z = s * (-0.081 + 0.051 * Math.sin(t * 3) + f * raise);
      wing.rotation.y = s * (0.16 + 0.07 * Math.sin(2 * t) + f * 0.22 * beat);
    }
    r.render(scene, camera);
  }
  handle = requestAnimationFrame(frame);
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    cancelAnimationFrame(handle);
    const geometries = new Set(),
      materials = new Set();
    scene.traverse((obj) => {
      if (obj.isMesh) {
        geometries.add(obj.geometry);
        materials.add(obj.material);
      }
    });
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    reflections.dispose();
    r.dispose();
  });
  return (pose, d = 0) => {
    kind = pose;
    dir = d;
    start = performance.now();
  };
}
