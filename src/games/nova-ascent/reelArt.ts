import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  Object3D,
  Path,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
  Vector2,
  Vector4,
  type Texture,
} from 'three';
import { ROCKET_ALL_SYMBOLS, type HoldAndWinState, type RocketSymbolId } from '../triple-rocket/math';

// Silhouettes traced in native artwork pixels. The jewel faces keep the original
// painted facets, while their bevel, edge and thickness turn with the drum.
type Cut = { outline: number[]; hole?: number[]; width: number };
const crystal = {
  outline: [
    811, 968, 820, 961, 817, 948, 828, 946, 814, 927, 816, 909, 837, 917, 832, 896, 840, 878, 859, 887, 869,
    908, 881, 862, 930, 834, 943, 877, 936, 904, 937, 914, 951, 905, 964, 903, 962, 920, 950, 940, 959, 938,
    958, 950, 966, 963, 948, 970, 933, 973, 929, 980, 908, 981, 877, 983, 850, 980, 846, 977, 815, 972,
  ],
  width: 0.85,
};
const cuts: Record<Exclude<RocketSymbolId, 'WHEEL'>, Cut> = {
  ROCKET_GREEN: crystal,
  ROCKET_RED: crystal,
  ROCKET_PURPLE: crystal,
  A: {
    outline: [
      67, 798, 82, 789, 87, 782, 124, 698, 151, 685, 188, 778, 194, 788, 210, 798, 210, 804, 146, 804, 146,
      799, 161, 790, 151, 769, 111, 769, 102, 789, 117, 798, 117, 804, 67, 804,
    ],
    hole: [133, 718, 117, 752, 146, 752],
    width: 0.76,
  },
  Q: {
    outline: [
      69, 1075, 71, 1062, 79, 1045, 89, 1034, 106, 1022, 123, 1017, 138, 1016, 155, 1018, 170, 1025, 186,
      1038, 195, 1053, 200, 1072, 199, 1086, 195, 1099, 185, 1112, 174, 1121, 184, 1129, 193, 1132, 203, 1128,
      211, 1120, 208, 1136, 196, 1146, 177, 1151, 165, 1147, 152, 1140, 130, 1141, 113, 1138, 98, 1132, 85,
      1120, 75, 1105, 70, 1089,
    ],
    hole: [
      146, 1124, 132, 1112, 117, 1109, 120, 1102, 137, 1099, 156, 1106, 163, 1087, 163, 1069, 159, 1049, 152,
      1036, 142, 1028, 130, 1027, 120, 1031, 114, 1038, 108, 1050, 105, 1067, 105, 1090, 110, 1109, 118, 1120,
      128, 1125,
    ],
    width: 0.76,
  },
  J: {
    outline: [
      501, 1018, 564, 1018, 564, 1025, 552, 1034, 551, 1112, 544, 1129, 530, 1140, 515, 1146, 493, 1147, 475,
      1142, 463, 1135, 457, 1124, 456, 1109, 460, 1099, 473, 1092, 494, 1089, 490, 1101, 494, 1112, 482, 1119,
      489, 1128, 501, 1131, 510, 1128, 516, 1118, 516, 1035, 501, 1025,
    ],
    width: 0.6,
  },
  K: {
    outline: [
      638, 691, 696, 691, 696, 698, 683, 705, 683, 743, 729, 706, 714, 697, 714, 691, 762, 691, 762, 697, 746,
      705, 708, 733, 757, 790, 773, 798, 773, 804, 724, 804, 687, 756, 682, 760, 682, 790, 696, 798, 696, 804,
      638, 804, 638, 798, 652, 790, 652, 706, 638, 698,
    ],
    width: 0.76,
  },
  DRUM: {
    outline: [
      245, 734, 251, 724, 261, 720, 269, 712, 284, 706, 295, 707, 313, 712, 321, 704, 310, 697, 309, 689, 318,
      687, 328, 672, 337, 686, 345, 688, 346, 695, 335, 705, 342, 713, 361, 707, 373, 706, 391, 715, 394, 721,
      405, 725, 410, 739, 406, 750, 391, 768, 384, 784, 387, 792, 385, 804, 353, 812, 305, 812, 272, 806, 267,
      802, 268, 791, 264, 778, 253, 758, 245, 747,
    ],
    width: 0.88,
  },
  FROG: {
    outline: [
      326, 830, 341, 844, 356, 850, 372, 860, 385, 875, 393, 894, 408, 907, 396, 920, 388, 936, 379, 951, 362,
      966, 342, 974, 326, 988, 311, 975, 291, 968, 275, 956, 261, 937, 256, 923, 244, 907, 258, 893, 264, 877,
      279, 860, 297, 849, 313, 844,
    ],
    width: 0.87,
  },
  FAN: {
    outline: [
      829, 690, 841, 681, 868, 676, 881, 675, 888, 669, 895, 675, 916, 677, 933, 682, 942, 691, 938, 705, 930,
      713, 929, 779, 937, 790, 941, 804, 919, 813, 897, 815, 888, 820, 878, 815, 845, 813, 830, 805, 832, 788,
      840, 778, 840, 714, 833, 706,
    ],
    width: 0.615,
  },
  ENVELOPE: {
    outline: [
      432, 768, 434, 755, 445, 741, 456, 732, 468, 711, 482, 699, 497, 692, 517, 687, 535, 689, 550, 695, 573,
      695, 586, 700, 592, 708, 591, 720, 581, 734, 580, 748, 574, 768, 562, 785, 549, 796, 529, 805, 506, 805,
      484, 798, 468, 785, 460, 782, 443, 781, 435, 777,
    ],
    width: 0.89,
  },
  WILD: {
    outline: [
      418, 941, 429, 928, 452, 928, 449, 908, 452, 885, 462, 869, 477, 854, 496, 846, 515, 842, 535, 847, 551,
      855, 567, 871, 575, 891, 578, 909, 575, 926, 596, 928, 607, 942, 599, 950, 604, 958, 582, 970, 567, 979,
      548, 976, 529, 980, 513, 994, 496, 981, 478, 977, 458, 979, 440, 973, 425, 963, 429, 954,
    ],
    width: 0.965,
  },
};

function cutGem({ outline, hole, width }: Cut) {
  const points = (a: number[]) =>
    Array.from({ length: a.length / 2 }, (_, i) => new Vector2(a[2 * i], -a[2 * i + 1]));
  const face = new Shape(points(outline));
  if (hole) face.holes.push(new Path(points(hole)));
  const gem = new ExtrudeGeometry(face, {
    depth: 10,
    bevelThickness: 2.5,
    bevelSegments: 2,
    bevelSize: 0.85,
    steps: 1,
  });
  const pos = gem.getAttribute('position'),
    uv = gem.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / 1024, 1 + pos.getY(i) / 1536);
  }
  gem.center();
  const box = gem.boundingBox!;
  const scale = width / (box.max.x - box.min.x);
  return gem.scale(scale, scale, 0.0065);
}

// Turn a stepped, reeded rim around the compass-rose die in the finale art.
function medallion() {
  const geo = new BufferGeometry(),
    vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const segments = 96;
  const profile = [
    [0, 0.051],
    [0.34, 0.04],
    [0.362, 0.047],
    [0.386, 0.058],
    [0.429, 0.055],
    [0.444, 0.04],
    [0.444, -0.04],
    [0.429, -0.055],
    [0.386, -0.058],
    [0.34, -0.04],
    [0, -0.051],
  ];
  for (const [ring, [radius, z]] of profile.entries()) {
    for (let i = 0; i < segments; i++) {
      const a = (i * Math.PI * 2) / segments,
        r = radius - (radius === 0.444 && i % 2 ? 0.005 : 0);
      const x = r * Math.cos(a),
        y = r * Math.sin(a);
      vertices.push(x, y, z);
      uv.push((226 + x * 128) / 1024, 1 - (1051 - y * 120) / 1536);
      if (!ring) continue;
      const l = ring * segments + i,
        h = ring * segments + ((i + 1) % segments);
      indices.push(l - segments, l, h, h, h - segments, l - segments);
    }
  }
  geo.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Only the variable per-round numerals are rasterised, then projected in
// local coordinates onto the actual 3D coin faces with the same shader.
export class CoinLabels {
  private ctx: CanvasRenderingContext2D;
  readonly map: CanvasTexture;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 576;
    this.ctx = canvas.getContext('2d')!;
    this.map = new CanvasTexture(canvas);
    this.map.colorSpace = SRGBColorSpace;
  }

  set(h: HoldAndWinState, previous?: HoldAndWinState) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, 960, 576);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    const label = (s: string, x: number, y: number, size: number, width: number, color: string) => {
      ctx.font = '900 ' + size + 'px "Arial Black", Arial, sans-serif';
      ctx.strokeStyle = '#100815';
      ctx.lineWidth = 7;
      ctx.strokeText(s, x, y, width);
      ctx.fillStyle = color;
      ctx.fillText(s, x, y, width);
    };
    h.cells.forEach((column, c) =>
      column.forEach((cell, r) => {
        if (!cell) return;
        const { kind, mult, boosted } = previous?.cells[c][r] ?? cell;
        const x = c * 192 + 96,
          y = r * 192 + 96;
        const badge =
          kind === 'collector' ? 'COLLECT' : kind === 'cash' ? (boosted ? 'BOOST' : '') : kind.toUpperCase();
        if (badge)
          label(
            badge,
            x,
            y - 23,
            27,
            117,
            kind === 'collector' ? '#ffb886' : boosted ? '#efb7ff' : '#ffdf76',
          );
        const value = (mult * h.bet).toLocaleString('en-US', { maximumFractionDigits: 2 });
        label(value, x, y + (badge ? 14 : 3), badge ? 46 : 53, 127, '#fff9df');
      }),
    );
    this.map.needsUpdate = true;
  }
}

const vertex = `
attribute vec4 pulse;
varying vec4 vPulse;
varying vec3 vPos, vNormal;
varying vec2 vBoard, vArt;
void main(){
  vPulse = pulse;
  // Preserve the native aspect ratio of each gem while allowing the reel wells
  // to fit a tall or wide display. In particular, coins must stay circular.
  vec2 cell = vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
  vec2 fit = min(cell.x,cell.y) / cell;
  vec4 p = instanceMatrix * vec4(position.xy * fit,position.z,1.);
  vBoard = p.xy;
  vNormal = mat3(instanceMatrix) * normal;
  vArt = uv;
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * p;
}`;

const fragment = `
uniform sampler2D art, numbers;
uniform float time;
uniform int shade;
varying vec4 vPulse;
varying vec3 vPos, vNormal;
varying vec2 vBoard, vArt;
void main(){
  if(abs(vBoard.x)>2.5 || abs(vBoard.y)>1.5) discard;
  vec3 n = normalize(vNormal);
  vec3 color = texture2D(art,vArt).rgb;
  if(vPulse.y>0.01) {
    vec2 dv = vec2(0.,.004*vPulse.y);
    color = .22*color + .18*(texture2D(art,vArt+dv).rgb+texture2D(art,vArt-dv).rgb)
      + .13*(texture2D(art,vArt+2.*dv).rgb+texture2D(art,vArt-2.*dv).rgb)
      + .08*(texture2D(art,vArt+3.*dv).rgb+texture2D(art,vArt-3.*dv).rgb);
  }
  // The crystal bases stay titanium. Only the amethyst facets shift hue.
  if(shade>0) {
    float value = max(color.r,color.b);
    float saturation = clamp((value-color.g)/(value+.001),0.,1.);
    vec3 tint = shade==1 ? vec3(1.,.017,.034) : vec3(.014,1.,.47);
    color=mix(color, mix(vec3(color.g),tint*value,saturation),smoothstep(.0,.045,color.b-color.g));
  }
  vec3 gold = vec3(1.,.56,.18);
  float edge = smoothstep(.0,.3,.95-abs(n.z));
  float gloss = pow(abs(dot(n,normalize(vec3(.22,-.85,.34)))),8.);
  color = mix(color, gold*(.09+.35*max(n.y,0.)+gloss),edge);
  if(vPulse.z>=0.){
    // Perspective interpolation can round an exact multiple of three down.
    float slot=floor(vPulse.z+.5);
    float col=floor(slot/3.);
    vec2 tile=vec2(col,2.-(slot-3.*col));
    vec4 digits=texture2D(numbers,(tile+vPos.xy+.5)/vec2(5.,3.));
    float rim=smoothstep(.285,.36,length(vPos.xy));
    color = mix(vec3(.008,.023,.07)+.085*color,color,rim);
    color=mix(color,digits.rgb,digits.a);
  }
  float sweep = fract(.177*time+.043*vBoard.x);
  float light = 1.-smoothstep(.0,.16,abs((sweep-.5)*5.-vPos.x-.46*vPos.y));
  color += (.56*light + vPulse.w*.56)*(.1+color)*vec3(1.,.945,.71);
  gl_FragColor = vec4(color*vPulse.x,1.);
  #include <colorspace_fragment>
}`;

// At most one draw per distinct symbol, including transient reel-strip slots.
export class GemBatch extends InstancedMesh<BufferGeometry, ShaderMaterial> {
  private pulse: InstancedBufferAttribute;
  private pose = new Object3D();

  constructor(id: RocketSymbolId, atlas: Texture, grand: Texture, labels: Texture) {
    const wheel = id === 'WHEEL';
    const capacity = wheel ? 128 : 20;
    const geometry = wheel ? medallion() : cutGem(cuts[id]);
    const shade = id === 'ROCKET_RED' ? 1 : id === 'ROCKET_GREEN' ? 2 : 0;
    const mat = new ShaderMaterial({
      uniforms: {
        art: { value: wheel ? grand : atlas },
        numbers: { value: labels },
        shade: { value: shade },
        time: { value: 0 },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: DoubleSide,
      toneMapped: false,
    });
    super(geometry, mat, capacity);
    this.count = 0;
    this.frustumCulled = false;
    this.instanceMatrix.setUsage(DynamicDrawUsage);
    this.pulse = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.pulse.setUsage(DynamicDrawUsage);
    this.geometry.setAttribute('pulse', this.pulse);
    this.name = 'Nova · ' + id;
  }

  place(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    size: number,
    light: number,
    blur: number,
    label: number,
    flash: number,
  ) {
    const p = this.pose;
    p.position.set(x, y, z);
    p.rotation.set(rx, ry, 0);
    p.scale.setScalar(size);
    p.updateMatrix();
    this.setMatrixAt(this.count, p.matrix);
    this.pulse.setXYZW(this.count, light, blur, label, flash);
    this.count++;
  }

  commit(time: number) {
    this.visible = this.count > 0;
    if (!this.visible) return;
    this.material.uniforms.time.value = time;
    this.instanceMatrix.needsUpdate = true;
    this.pulse.needsUpdate = true;
  }
}

export function prepareGems(atlas: Texture, grand: Texture, labels: Texture) {
  return Object.fromEntries(
    ROCKET_ALL_SYMBOLS.map((id) => [id, new GemBatch(id, atlas, grand, labels)]),
  ) as Record<RocketSymbolId, GemBatch>;
}

// Lapidary rail glints, impact waves and the active line live on the inner
// surface of the well. Absolutely nothing overlays the faces or values.
export function reelWell() {
  const well = new Mesh(
    new PlaneGeometry(5.04, 3.03),
    new ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        light: { value: Array.from({ length: 15 }, () => new Vector4()) },
        payline: { value: new Float32Array(5).fill(-2) },
      },
      toneMapped: false,
      vertexShader: `
      varying vec2 v;
      void main(){
        v=position.xy+vec2(2.5,1.5);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 v;
      uniform vec4 light[15];
      uniform float payline[5];
      uniform float time;
      void main(){
        vec2 box=clamp(floor(v),vec2(0.),vec2(4.,2.));
        vec2 p=v-box-.5;
        vec4 fx=light[int(3.*box.x+2.-box.y)];
        vec3 ice=vec3(.22,.62,1.);
        vec3 gold=vec3(1.,.52,.075);
        vec3 tint=fx.y==1.?vec3(.64,.07,1.):fx.y==2.?vec3(1.,.04,.045):fx.y==3.?vec3(.04,.96,.62):gold;
        vec2 d=.5-abs(p);
        float r=length(p);
        float rail=exp(-max(d.x,.0)*53.);
        float line=exp(-max(d.y,.0)*63.);
        float point=exp(-length(max(d,vec2(.0)))*22.);
        float sparkle=.6+.32*sin(5.*time+v.x+v.y*6.);
        vec3 color=vec3(.002,.006,.019)+vec3(.003,.011,.026)*smoothstep(.12,.59,r);
        color+=vec3(.034,.24,.84)*(rail*.44+line*.036);
        color+=ice*point*(1.2+sparkle);
        float edge=exp(-abs(min(d.x,d.y)-.028)*94.);
        color+=tint*fx.x*(edge*.88+smoothstep(.28,.7,r)*.24);
        if (fx.y==4.) {
          float rays=pow(max(.0,cos(21.*atan(p.y,p.x))),6.);
          color+=gold*(1.2+1.6*rays)*exp(-abs(r-.306)*17.)*(1.-smoothstep(.395,.5,r));
        }
        if(fx.z>0.){
          color+=tint*fx.z*1.4*exp(-abs(r-.7*(1.-fx.z))*15.);
        }
        int col=int(clamp(floor(v.x-.5),0.,3.));
        float y0=payline[col],y1=payline[col+1];
        if(y0>=0. && y1>=0. && v.x>=.5 && v.x<=4.5) {
          float dy=abs(v.y-mix(y0,y1,clamp(v.x-.5-float(col),.0,1.)))/length(vec2(1.,y1-y0));
          color+=gold*(.65+sparkle)*exp(-dy*27.);
        }
        gl_FragColor=vec4(color*fx.w,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  well.position.z = -0.09;
  return well;
}
