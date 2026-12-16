import * as T from 'three';

// Concentric facets of the tourmaline, the gold retaining lip, and its four
// raised compass points. The DOM button above this assembly owns input.
export function makeIgnition(deck: T.Texture) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  const profile = [
    [0, 0.11],
    [0.39, 0.12],
    [0.58, 0.086],
    [0.674, 0.043],
    [0.69, 0.064],
    [0.72, 0.128],
    [0.748, 0.086],
    [0.8, 0.12],
    [0.85, 0.074],
    [0.91, 0.045],
    [0.971, 0.01],
    [1, 0],
  ];
  for (let ring = 0; ring < profile.length; ring++)
    for (let i = 0; i <= 80; i++) {
      const [r, level] = profile[ring],
        t = (Math.PI * i) / 40,
        x = r * Math.cos(t),
        y = r * Math.sin(t);
      const relief = r < 0.68 ? 0.012 * Math.sin(i * Math.PI * 0.125) : 0.065 * Math.pow(Math.cos(2 * t), 50);
      pos.push(x, y, level + r * relief);
      uv.push((627 + x * 297) / 1254, 1 - (300 - y * 297) / 1254);
      const k = ring * 81 + i;
      if (i && ring) idx.push(k - 82, k - 1, k, k - 82, k, k - 81);
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    map: deck,
    alphaTest: 0.42,
    emissiveMap: deck,
    emissive: 0xffffff,
    emissiveIntensity: 0.51,
    metalness: 0.42,
    roughness: 0.27,
  });
  const mesh = new T.Mesh(geometry, material);
  let angle = 0,
    speed = 0,
    pressed = 0;
  function update(t: number, dt: number, cab: number, busy: boolean, down: boolean, still: boolean) {
    const radius = Math.min(cab * 0.144, 0.795);
    speed = T.MathUtils.damp(speed, busy && !still ? 4 : 0, 7, dt);
    pressed = T.MathUtils.damp(pressed, down && !still ? 1 : 0, 25, dt);
    angle -= dt * speed;
    mesh.rotation.set(0.17 + 0.05 * Math.sin(t * 1.6), 0.085 * Math.sin(t * 1.91), angle, 'YXZ');
    mesh.scale.setScalar(radius * (1 - 0.038 * pressed));
    mesh.position.set(0, -3.746, -0.113 * pressed);
    material.emissiveIntensity = 0.46 + 0.095 * Math.sin(t * 2.7) + speed * 0.035;
  }
  return {
    mesh,
    update,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
