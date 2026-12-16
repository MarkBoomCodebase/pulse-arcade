import * as T from 'three';
import { GRAND_WHEEL_WEDGES as prizes } from '../triple-rocket/math';

const tau = Math.PI * 2;
const step = tau / prizes.length;
const s = Math.sin,
  c = Math.cos;

// UVs address the two studio plates in their original pixel coordinates.
// Every similarly textured part of the moving dial shares one geometry.
type Vertex = [number, number, number, number, number];
class Relief {
  private positions: number[] = [];
  private uvs: number[] = [];
  private indices: number[] = [];
  draw(cols: number, rows: number, sample: (u: number, v: number) => Vertex) {
    const start = this.positions.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const [x, y, z, u, v] = sample(i / cols, j / rows);
        this.positions.push(x, y, z);
        this.uvs.push(u, v);
        if (i < cols && j < rows) {
          const n = start + (cols + 1) * j + i;
          this.indices.push(n, n + 1, n + cols + 1, n + cols + 1, n + 1, n + cols + 2);
        }
      }
  }
  geometry() {
    const mesh = new T.BufferGeometry();
    mesh.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    mesh.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2));
    mesh.setIndex(this.indices);
    mesh.computeVertexNormals();
    return mesh;
  }
}

// Inset ink only. Curved lapis panels, railings and the hub are 3D.
function inscriptions() {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  function engrave(label: string, y: number, size: number, w: number, gold: boolean) {
    ctx.font = '900 ' + size + 'px Georgia, "Times New Roman", serif';
    const fill = ctx.createLinearGradient(0, y - size * 0.45, 0, y + size * 0.45);
    fill.addColorStop(0, '#fff7dd');
    fill.addColorStop(0.35, gold ? '#ffdb7c' : '#fff');
    fill.addColorStop(0.58, gold ? '#ffbf41' : '#d6f4ff');
    fill.addColorStop(0.86, '#fffbe9');
    fill.addColorStop(1, gold ? '#ef9e32' : '#bde1ff');
    ctx.strokeStyle = '#0b090f';
    ctx.lineWidth = 6;
    ctx.strokeText(label, 128, y + 1, w);
    ctx.fillStyle = fill;
    ctx.fillText(label, 128, y, w);
  }
  prizes.forEach((p, i) => {
    ctx.save();
    ctx.translate((i % 5) * 256, Math.floor(i / 5) * 256);
    const tier = p.tier ?? (p.kind === 'upgrade_all' ? 'BOOST' : 'BET');
    engrave(tier, 77, 54, 168, p.kind !== 'cash');
    engrave(p.mult + '×', 137, 61, 129, false);
    ctx.restore();
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function makeFaces() {
  const panels = new Relief();
  const tint: number[] = [];
  const sectors: number[] = [];
  prizes.forEach((wedge, i) => {
    const color = new T.Color(wedge.kind === 'cash' ? '#1768a9' : wedge.color);
    panels.draw(12, 4, (u, v) => {
      const a = (u - 0.5) * step;
      const radius = 0.218 + 0.62 * v;
      tint.push(color.r, color.g, color.b);
      sectors.push(i);
      return [s(i * step + a) * radius, c(i * step + a) * radius, 0.027 + 0.012 * s(v * Math.PI), u, v];
    });
  });
  const geometry = panels.geometry();
  geometry.setAttribute('pigment', new T.Float32BufferAttribute(tint, 3));
  geometry.setAttribute('sector', new T.Float32BufferAttribute(sectors, 1));
  const labels = inscriptions();
  const material = new T.ShaderMaterial({
    uniforms: {
      labels: { value: labels },
      phase: { value: 0 },
      winner: { value: -1 },
      arc: { value: step },
    },
    vertexShader: `
     attribute vec3 pigment;
     attribute float sector;
     varying vec4 enamel;
     varying vec2 st;
     void main(){
       enamel=vec4(pigment,sector);
       st=uv;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
     uniform sampler2D labels;
     uniform float phase,winner,arc;
     varying vec4 enamel;
     varying vec2 st;
     void main(){
       float a=(st.x-.5)*arc;
       float r=.218+.62*st.y;
       float bright=1.-step(.25,abs(winner-enamel.w));
       float selected=step(-.5,winner);
       float inc=phase+a+arc*enamel.w;
       float sheen=pow(.5+.5*cos(inc*3.+r*2.),8.);
       float border=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
       float cut=1.-smoothstep(.0,.045,border);
       float line=1.-smoothstep(.002,.008,abs(border-.058));
       vec3 base=mix(enamel.rgb,vec3(.015,.035,.08),.12);
       vec3 col=base*(.26+.5*st.y+.16*sheen)*smoothstep(.0,.19,st.y);
       col+=.04*sheen*(1.-cut);
       vec2 opal=vec2(st.x,st.y*1.78);
       vec2 lattice=fract(opal*vec2(4.,6.));
       float crystal=abs(lattice.x-.5)+abs(lattice.y-.5);
       col+=base*(.07*step(.5,crystal)+.15*pow(max(0.,1.-crystal),8.))*(1.-cut);
       col+=vec3(.052,.061,.09)*pow(max(0.,1.-abs(a)*3.5),8.);
       col=mix(col,vec3(.015,.009,.003),cut);
       col+=.22*line*(base+.17);
       col+=bright*vec3(1.,.44,.035)*(.15+.74*line+.51*cut+.17*sheen);
       // Cartesian coordinates in the sector preserve the lettering's aspect.
       vec2 local=(vec2(r*sin(a),r*cos(a)-.598)/.52)+.5;
       float slot=floor(enamel.w+.5);
       vec2 cell=vec2(mod(slot,5.),1.-floor(slot/5.));
       vec4 ink=texture2D(labels,(cell+clamp(local,.01,.99))/vec2(5.,2.));
       col=mix(col,ink.rgb*1.16,ink.a);
       col*=1.-.63*selected*(1.-bright);
       gl_FragColor=vec4(col,1.);
       #include <colorspace_fragment>
     }`,
  });
  return { mesh: new T.Mesh(geometry, material), labels };
}

function gilt(dial: Relief, profile: number[][]) {
  dial.draw(100, profile.length - 1, (u, v) => {
    const [radius, z, texel] = profile[Math.round((profile.length - 1) * v)];
    const x = s(tau * u),
      y = c(tau * u);
    return [x * radius, y * radius, z, (627 + texel * x) / 1254, 1 - (300 - texel * y) / 1254];
  });
}

// Raised sapphire keystones, cut through the bevels of the studio artwork.
function sapphire(dial: Relief, a: number, r: number, size: number, z: number) {
  const corners = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
    [0, 1],
  ];
  dial.draw(4, 4, (u, v) => {
    const [x, y] = corners[Math.round(u * 4)];
    const b = [1, 0.88, 0.7, 0.33, 0.002][Math.round(v * 4)];
    const dx = x * b * size * 0.73,
      dy = y * b * size + r;
    return [
      dx * c(a) + dy * s(a),
      dy * c(a) - dx * s(a),
      z + size * v * 0.56,
      (948 + 100 * x * b) / 1254,
      1 - (1029 - 153 * y * b) / 1254,
    ];
  });
}

export function makeWheel(deck: T.Texture, grand: T.Texture) {
  const group = new T.Group();
  const disc = new T.Group();
  const latch = new T.Group();
  const enamel = makeFaces();
  const bezel = new Relief();
  gilt(bezel, [
    [0.208, -0.057, 216],
    [0.961, -0.057, 218],
    [0.993, -0.02, 244],
    [1, 0.035, 264],
    [0.98, 0.065, 248],
    [0.956, 0.072, 218],
    [0.946, 0.068, 212],
    [0.936, 0.048, 254],
    [0.878, 0.049, 263],
    [0.866, 0.08, 255],
    [0.844, 0.092, 241],
    [0.826, 0.062, 214],
    [0.817, 0.036, 220],
    [0.814, 0.005, 267],
  ]);
  gilt(bezel, [
    [0.26, 0.0, 252],
    [0.25, 0.057, 241],
    [0.234, 0.076, 212],
    [0.21, 0.084, 226],
    [0.188, 0.096, 270],
    [0.185, 0.03, 218],
  ]);
  prizes.forEach((_, i) => {
    const a = (i - 0.5) * step;
    // Tapered spokes pierce the rim. Each has a faceted jewel above the flipper track.
    bezel.draw(4, 2, (u, v) => {
      const w = (u - 0.5) * (0.014 + v * 0.018);
      const y = 0.225 + v * 0.62;
      return [
        c(a) * w + y * s(a),
        -s(a) * w + y * c(a),
        0.046 + 0.021 * s(Math.PI * u),
        (832 + 52 * u) / 1254,
        1 - (259 + 104 * v) / 1254,
      ];
    });
    sapphire(bezel, a, 0.912, 0.084, 0.07);
    sapphire(bezel, i * step, 0.372, 0.073, 0.048);
    for (const offset of [-0.2, 0, 0.2]) {
      const angle = a + step * (0.5 + offset);
      bezel.draw(10, 3, (u, v) => {
        const radius = 0.0165 * (1 - v * 0.98);
        const x = s(tau * u) * radius,
          y = c(tau * u) * radius;
        return [
          0.911 * s(angle) + x,
          0.911 * c(angle) + y,
          0.069 + 0.018 * v,
          (859 + x * 1290) / 1254,
          1 - (290 - y * 1290) / 1254,
        ];
      });
    }
  });
  const gold = new T.MeshStandardMaterial({
    map: deck,
    emissiveMap: deck,
    emissive: 0xffffff,
    emissiveIntensity: 0.48,
    metalness: 0.5,
    roughness: 0.27,
    side: T.DoubleSide,
    alphaTest: 0.35,
    toneMapped: false,
  });
  disc.add(new T.Mesh(bezel.geometry(), gold), enamel.mesh);
  const hub = new Relief();
  hub.draw(64, 6, (u, v) => {
    const x = s(tau * u) * v,
      y = c(tau * u) * v;
    return [0.199 * x, 0.199 * y, 0.139 - 0.049 * v * v, (225 + 54 * x) / 1024, 1 - (1052 - 54 * y) / 1536];
  });
  const seal = new T.MeshBasicMaterial({ map: grand, side: T.DoubleSide, toneMapped: false });
  const medallion = new T.Mesh(hub.geometry(), seal);

  const hand = new Relief();
  sapphire(hand, 0, -0.03, 0.124, 0.179);
  hand.draw(6, 2, (u, v) => {
    const width = 0.004 + v * 0.127;
    return [
      (u - 0.5) * width,
      -0.21 + 0.193 * v,
      0.17 + 0.022 * s(u * Math.PI),
      (834 + 51 * u) / 1254,
      1 - (234 + 120 * v) / 1254,
    ];
  });
  // Keep the top bearing and its sculpted wings still as the lever deflects.
  const mount = new Relief();
  mount.draw(28, 8, (u, v) => [
    (u - 0.5) * 0.632,
    0.917 + v * 0.203,
    0.182 + 0.012 * s(u * Math.PI),
    (19 + 720 * u) / 1254,
    1 - (1179 - 252 * v) / 1254,
  ]);
  const cap = new T.Mesh(mount.geometry(), gold);
  latch.position.y = 1.008;
  latch.add(new T.Mesh(hand.geometry(), gold));
  group.add(disc, medallion, latch, cap);
  function update(time: number, angle: number, deflection: number, wonIndex: number) {
    const spin = (angle * Math.PI) / 180;
    disc.rotation.z = -spin;
    latch.rotation.z = deflection * 0.44;
    enamel.mesh.material.uniforms.phase.value = spin + time * 0.46;
    enamel.mesh.material.uniforms.winner.value = wonIndex;
    seal.color.setScalar(1 + (wonIndex >= 0 ? 0.23 : 0.08) * s(time * 6));
  }
  function dispose() {
    group.traverse((obj) => {
      if (obj instanceof T.Mesh) obj.geometry.dispose();
    });
    gold.dispose();
    seal.dispose();
    enamel.mesh.material.dispose();
    enamel.labels.dispose();
  }
  return { group, update, dispose };
}
