import * as T from 'three';
import { colors, smooth, type Director } from './director';
import { ROCKET_IDS } from '../triple-rocket/math';

// Two concentric, tapered plumes, animated in ship space.
export function exhaust(index: number) {
  const geometry = new T.BufferGeometry(),
    v = [],
    uv = [],
    faces = [];
  for (let j = 0; j <= 18; j++) {
    const t = j / 18;
    for (let i = 0; i <= 12; i++) {
      const a = (i * Math.PI) / 6,
        r = (0.046 + 0.032 * Math.sin(t * 3.1)) * (1 - t * 0.66);
      v.push(Math.cos(a) * r, -t, r * Math.sin(a));
      uv.push(i / 12, t);
      const p = j * 13 + i;
      if (j && i) faces.push(p - 14, p - 13, p, p - 14, p, p - 1);
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  const m = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    depthWrite: false,
    uniforms: { hue: { value: new T.Color(colors[index]) }, time: { value: 0 } },
    vertexShader: `varying vec2 v; uniform float time;
   void main(){v=uv;vec3 p=position;
   p.xz*=1.+.18*sin(time*34.+uv.y*24.)*uv.y;
   p.x+=.02*uv.y*sin(uv.y*13.+time*6.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 v;uniform vec3 hue;uniform float time;
   void main(){
    float jet=(1.-smoothstep(.0,1.,v.y));
    vec3 light=mix(hue,vec3(1.),pow(jet,13.));
    float streak=.76+.24*sin(v.x*42.+sin(v.y*7.-time*4.)*2.);
    gl_FragColor=vec4(light,streak*jet*.48);
    #include <colorspace_fragment>
   }`,
  });
  m.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, m);
  mesh.position.y = -0.476;
  mesh.renderOrder = 3;
  return {
    mesh,
    update(t: number, power: number, lift: number) {
      m.uniforms.time.value = t;
      mesh.scale.set(1 + power * 0.42, 0.13 + power * 2.1 + lift * 0.12, 1 + power * 0.42);
    },
    dispose() {
      geometry.dispose();
      m.dispose();
    },
  };
}

// A single point batch for the stardust, charging arcs, launch spray and bursts.
export function makeSparks() {
  const cap = 1600;
  const position = new T.BufferAttribute(new Float32Array(cap * 3), 3).setUsage(T.DynamicDrawUsage);
  const data = new T.BufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage);
  const g = new T.BufferGeometry();
  g.setAttribute('position', position);
  g.setAttribute('spark', data);
  const m = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    uniforms: { px: { value: 1 } },
    vertexShader: `attribute vec4 spark; varying vec3 light;uniform float px;
    void main(){light=spark.rgb;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    gl_PointSize=clamp(spark.a*px,1.,148.);}`,
    fragmentShader: `varying vec3 light;
   void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);
   if(r>1.)discard;
   float glare=pow(1.-r,3.)+.21*exp(-66.*abs(p.x*p.y))*(1.-r);
   gl_FragColor=vec4(light,glare);
   }`,
  });
  const mesh = new T.Points(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 15;
  const dyes = colors.map((c) => new T.Color(c));
  const gold = new T.Color(1, 0.69, 0.25),
    ice = new T.Color(0.35, 0.85, 1),
    white = new T.Color(1, 0.96, 0.83);
  const rnd = Array.from({ length: cap }, (_, i) => {
    const r = Math.sin(i * 91.613) * 451.25;
    return r - Math.floor(r);
  });
  let n = 0;
  function spark(x: number, y: number, c: T.Color, s: number, l: number) {
    if (n === cap || l <= 0) return;
    position.setXYZ(n, x, y, 0.12);
    data.setXYZW(n++, c.r * l, c.g * l, c.b * l, s);
  }
  function update(
    t: number,
    dir: Director,
    width: number,
    screen: number,
    pixels: number,
    ships: T.Group[],
    flight: number,
    still: boolean,
  ) {
    n = 0;
    m.uniforms.px.value = pixels / 1000;
    const time = still ? 0 : t;
    for (let i = 0; i < 156; i++) {
      const x = (((i * 0.61803) % 1) - 0.5) * screen + 0.15 * Math.sin(time * 0.52 + i);
      const y = ((rnd[i] * 10 + time * 0.14) % 10) - 5;
      spark(x, y, i % 4 ? white : ice, i % 13 ? 5 : 16, 0.48 + 0.34 * Math.sin(i + time * 1.8));
    }
    if (!still) {
      for (const { event, start, duration } of dir.trails) {
        const ix = ROCKET_IDS.indexOf(event.id);
        const u = (t - start) / duration;
        const x0 = (event.col - 2) * width * 0.189,
          y0 = -0.97 + (1 - event.row) * 1.04;
        for (let j = 0; j < 34; j++) {
          const p = u - j * 0.009;
          if (p < 0 || p > 1) continue;
          const f = p * p * (3 - 2 * p);
          const x = x0 + (ships[ix].position.x - x0) * f + Math.sin(p * Math.PI) * 0.45 * (ix === 2 ? -1 : 1);
          const y = y0 + (ships[ix].position.y - y0) * p + 0.48 * Math.sin(p * Math.PI);
          spark(x, y, dyes[ix], (1 - j / 36) * (j === 0 ? 138 : 71), 1.32 - j / 34);
          if (j < 9) spark(x, y, white, 30 - j * 2, 1.2);
        }
      }
      for (let i = 0; i < 3; i++) {
        const h = t - dir.hit[i],
          ship = ships[i];
        if (!ship.visible) continue;
        if (h >= 0 && h < 0.45) {
          spark(ship.position.x, ship.position.y, white, 180, 1 - h / 0.45);
          for (let j = 0; j < 47; j++) {
            const d = (0.2 + rnd[j]) * (1 - Math.exp(-7 * h));
            spark(
              ship.position.x + d * Math.cos(j * 3.3),
              ship.position.y + d * Math.sin(j * 3.3) - 0.7 * h * h,
              dyes[i],
              17,
              1 - h / 0.45,
            );
          }
        }
        if (!dir.flight && !dir.award) {
          const y = ship.position.y - ship.scale.y * 0.49;
          spark(ship.position.x, y, dyes[i], 155, 0.84);
          spark(ship.position.x, y, white, 46, 1.16);
          for (let j = 0; j < 21; j++) {
            const a = j * 5.72 + time;
            const f = (rnd[i * 22 + j] + time * 0.63) % 1;
            spark(
              ship.position.x + Math.cos(a) * f * 0.62,
              y - 0.12 + f * 0.38,
              white,
              30 * (1 - f),
              0.54 * (1 - f),
            );
          }
        }
      }
      const splash = (flight - 0.38) / 0.4;
      if (splash > 0 && splash < 1) {
        for (let i = 0; i < 440; i++) {
          const a = i * 2.39996,
            d = (0.65 + rnd[i] * 5.5) * splash;
          spark(
            d * Math.cos(a),
            2.45 + d * Math.sin(a) - splash * splash * 4.8,
            i % 3 ? ice : white,
            3 + rnd[i + 50] * 12,
            1 - splash,
          );
        }
      }
      const et = t - dir.storm;
      if (et >= 0 && et < 7)
        for (let i = 0; i < 580; i++) {
          const b = i % 7;
          const life = et - b * 0.295;
          if (life < 0 || life > 2.1) continue;
          const r = (0.35 + rnd[i + 6]) * 1.8 * (1 - Math.exp(-2.2 * life));
          const a = i * 2.39996;
          const x = width * 0.46 * Math.sin(b * 4.7) + r * Math.cos(a);
          const y = 2.1 + 1.2 * Math.cos(b * 6.9) + r * Math.sin(a) - 1.15 * life * life;
          spark(x, y, i % 3 ? gold : white, 5 + rnd[i + 83] * 15, 1 - smooth(0.33, 2.1, life));
        }
    }
    g.setDrawRange(0, n);
    position.needsUpdate = data.needsUpdate = true;
  }
  return {
    mesh,
    update,
    dispose() {
      g.dispose();
      m.dispose();
    },
  };
}

export function makeShower(atlas: T.Texture) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  // Revolved reeded edge with two distinct engraved faces using the compass motif.
  const profile = [
    [0, 0.077],
    [0.86, 0.077],
    [0.9, 0.111],
    [0.974, 0.111],
    [1, 0.082],
    [1, -0.082],
    [0.974, -0.111],
    [0.9, -0.111],
    [0.86, -0.077],
    [0, -0.077],
  ];
  for (let j = 0; j < profile.length; j++)
    for (let i = 0; i <= 56; i++) {
      const [r, z] = profile[j],
        a = (i * Math.PI) / 28,
        x = r * Math.cos(a),
        y = r * Math.sin(a);
      pos.push(x, y, z);
      uv.push((225 + x * 56) / 1024, 1 - (1052 - y * 56) / 1536);
      const k = j * 57 + i;
      if (i && j) idx.push(k - 58, k - 1, k, k - 58, k, k - 57);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({
    map: atlas,
    metalness: 0.56,
    roughness: 0.26,
    emissive: 0x4a2d0f,
    emissiveMap: atlas,
    side: T.DoubleSide,
  });
  const mesh = new T.InstancedMesh(g, m, 60);
  mesh.frustumCulled = false;
  const tmp = new T.Object3D();
  function update(elapsed: number, width: number, grand: boolean) {
    const duration = grand ? 5.2 : 2.6;
    mesh.visible = elapsed < duration && elapsed >= 0;
    if (!mesh.visible) return;
    mesh.count = grand ? 60 : 30;
    for (let i = 0; i < mesh.count; i++) {
      const p = elapsed - (i / mesh.count) * (duration - 2.14);
      const a = Math.sin(i * 683.2),
        b = Math.cos(i * 31.337);
      tmp.position.set(
        (i % 2 ? 1 : -1) * (width * (0.42 - 0.13 * Math.sin(p * 2.3)) + 0.44 * a + 0.52 * p * b),
        -5 + (14 + 1.5 * a) * p - 7.8 * p * p,
        1 + 0.49 * b + 1.25 * p,
      );
      tmp.rotation.set(i + 5 * p, 2 * i + 4 * p * (a + 0.8), p * 3 + i);
      tmp.scale.setScalar(p < 0 ? 0 : (0.145 + 0.06 * a) * smooth(0, 0.18, p));
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    mesh,
    update,
    dispose() {
      mesh.dispose();
      g.dispose();
      m.dispose();
    },
  };
}
