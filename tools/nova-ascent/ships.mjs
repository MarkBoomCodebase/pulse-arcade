/**
 * NOVA ASCENT • studio fleet. Rebuild with Node 22.15+ from the checkout:
 * node tools/nova-ascent/ships.mjs
 *
 * All profiles and material studies are original, based on the three Nova
 * Ascent concept plates. Authoring in metres, local +Y up and +Z forward.
 * Each moving assembly is baked to a single PBR draw. No runtime modelling,
 * raster dependencies, external textures, mesh decoders or network calls.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import {
  Group,
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Scene,
  Vector3,
  DoubleSide,
} from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const { sin, cos, PI, pow, sqrt, abs, max, min, exp } = Math,
  tau = PI * 2;
const point = (x, y, z) => new Vector3(x, y, z);
const polar = (r, a, h) => point(r * sin(a), h, r * cos(a));
const mix = (a, b, t) => a + (b - a) * t;
const saturate = (x) => max(0, min(1, x));
const gaussian = (x, center, sigma) => exp(-(((x - center) / sigma) ** 2));
const scene = new Scene();
const material = new MeshStandardMaterial({
  name: 'CrownEnamel',
  side: DoubleSide,
  metalness: 1,
  roughness: 1,
});
const ships = ['purple', 'red', 'green'];

// Per-channel livery atlas, with generous gutters for minification on phones.
// Finish, darkest shade, midtone, caustic highlight, roughness, metalness, radiance.
const paint = {
  gold: ['metal', '422113', 'e69638', 'fff4cc', 0.18, 0.79, 0.04],
  edge: ['metal', '8a4f1f', 'f7bc4c', 'fffbee', 0.14, 0.82, 0.08],
  brass: ['metal', '492509', 'a26430', 'eea041', 0.24, 0.72, 0.03],
  pearl: ['alloy', '4c577f', 'dee0fa', 'fffbec', 0.185, 0.51, 0.06],
  ink: ['glass', '05081b', '061431', '5288ac', 0.1, 0.41, 0.04],
  titanium: ['alloy', '121729', '364361', '7993b4', 0.23, 0.78, 0.05],
  purple: ['jewel', '250249', '7011d4', 'e1b5ff', 0.19, 0.44, 0.21],
  red: ['jewel', '2f0111', 'ca0324', 'ff5339', 0.17, 0.48, 0.14],
  green: ['jewel', '002529', '009f70', '5bfce7', 0.185, 0.44, 0.17],
  purpleFire: ['light', '8524ea', 'c966ff', 'ffdcff', 0.15, 0.2, 1.25],
  redFire: ['light', 'd70006', 'ff3020', 'ffdf88', 0.15, 0.2, 1.25],
  greenFire: ['light', '039a64', '03fcc3', 'deffdb', 0.15, 0.2, 1.25],
  sun: ['light', 'f6831e', 'ffdc74', 'fff9ec', 0.19, 0.4, 1.2],
  ice: ['light', '198fec', '8aeafe', 'e2ffff', 0.15, 0.2, 1.35],
};
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const tile = 128,
  size = tile * 4,
  pad = 12;
const maps = Array.from({ length: 3 }, () => Buffer.alloc(3 * size * size));
const layout = Object.keys(paint);
function glaze([kind, base, body, light, r, m, e], slot) {
  const [a, b, c] = [base, body, light].map(rgb);
  for (let y = 0; y < tile; y++)
    for (let x = 0; x < tile; x++) {
      const u = saturate((x - pad) / (tile - 2 * pad)),
        v = saturate((y - pad) / (tile - 2 * pad));
      const s = u + 0.036 * sin(v * 5),
        f = sin(v * 8 - u * 9);
      let g;
      if (kind === 'metal')
        g =
          0.04 +
          0.78 * gaussian(s, 0.18, 0.12) +
          0.91 * gaussian(s, 0.56, 0.055) +
          0.91 * gaussian(s, 0.89, 0.14) +
          0.06 * f;
      if (kind === 'alloy')
        g = 0.29 + 0.65 * gaussian(s, 0.32, 0.41) + 0.32 * gaussian(s, 0.94, 0.21) + 0.05 * f;
      if (kind === 'glass')
        g = 0.09 + 0.63 * gaussian(s, 0.18, 0.13) + 0.8 * gaussian(s, 0.83, 0.04) + 0.16 * f;
      if (kind === 'light') g = 0.2 + 0.83 * gaussian(u, 0.5, 0.4);
      if (kind === 'jewel') {
        // Brilliant-cut facets. The diagonal seams alternate on each row.
        const cx = 4 * s,
          cy = v * 7 + u * 1.9;
        const ix = Math.floor(cx),
          iy = Math.floor(cy);
        const facet = cx - ix + cy - iy > 1 ? 1 : 0;
        g =
          0.26 +
          0.19 * f +
          0.11 * sin(cy * 2) +
          0.28 * sin(79 * ix + 39 * iy + facet * 30) +
          0.44 * gaussian(s - 0.7 * v, -0.26, 0.023) +
          0.34 * gaussian(s + 0.8 * v, 1.29, 0.035) +
          0.3 * gaussian(s, 0.16, 0.09) +
          0.29 * gaussian(s, 0.67, 0.18) +
          0.28 * gaussian(s, 0.94, 0.04);
      }
      const idx = 3 * ((y + tile * (slot >> 2)) * size + x + tile * (slot % 4));
      g = saturate(g);
      for (let ch = 0; ch < 3; ch++) {
        const val = g < 0.5 ? mix(a[ch], b[ch], 2 * g) : mix(b[ch], c[ch], 2 * g - 1);
        maps[0][idx + ch] = Math.round(val);
        maps[2][idx + ch] = Math.round(min(255, val * sqrt(e) * (0.66 + 0.34 * g)));
      }
      maps[1][idx] = 255;
      maps[1][idx + 1] = Math.round(255 * r);
      maps[1][idx + 2] = Math.round(255 * m);
    }
}
Object.values(paint).forEach(glaze);

// A mould is a set of sampled parametric surfaces, baked into one indexed mesh.
class Mould {
  positions = [];
  uv = [];
  indices = [];
  surface(finish, columns, rows, sample, facets = false) {
    const slot = layout.indexOf(finish);
    if (slot < 0) throw Error('Unknown livery ' + finish);
    const offset = this.positions.length / 3;
    const stride = columns + 1;
    const vert = (i, j) => {
      const u = i / columns,
        v = j / rows;
      const p = sample(u, v);
      this.positions.push(p.x, p.y, p.z);
      this.uv.push(
        (tile * (slot % 4) + pad + u * (tile - 2 * pad)) / size,
        (tile * (slot >> 2) + pad + v * (tile - 2 * pad)) / size,
      );
    };
    if (!facets) for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) vert(i, j);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < columns; i++) {
        const n = offset + j * stride + i;
        if (!facets) this.indices.push(n, n + 1, n + stride, n + stride, n + 1, n + stride + 1);
        else {
          const m = this.positions.length / 3;
          if ((i + j) % 2 === 0) {
            vert(i, j);
            vert(i + 1, j);
            vert(i, j + 1);
            vert(i, j + 1);
            vert(i + 1, j);
            vert(i + 1, j + 1);
          } else {
            vert(i, j);
            vert(i + 1, j);
            vert(i + 1, j + 1);
            vert(i, j);
            vert(i + 1, j + 1);
            vert(i, j + 1);
          }
          this.indices.push(m, m + 1, m + 2, m + 3, m + 4, m + 5);
        }
      }
  }
  // Precision-turned bezel profile. Pairs are radius and height, bottom first.
  turn(finish, profile, sections = 40) {
    this.surface(finish, sections, profile.length - 1, (u, v) => {
      const [r, h] = profile[Math.round(v * (profile.length - 1))];
      return polar(r, u * tau, h);
    });
  }
  // Sweep a rounded metal inlay along a curve, orthogonal to its tangent.
  wire(finish, path, radius, steps = 15, sides = 5) {
    const pts = Array.from({ length: steps + 1 }, (_, i) => path(i / steps));
    const frames = [];
    let ref = point(0, 0, 1);
    for (let i = 0; i <= steps; i++) {
      const tangent = pts[min(steps, i + 1)]
        .clone()
        .sub(pts[max(0, i - 1)])
        .normalize();
      if (abs(ref.dot(tangent)) > 0.98) ref = point(0, 1, 0);
      const right = ref.clone().cross(tangent).normalize();
      ref = tangent.clone().cross(right);
      frames.push([right, ref]);
    }
    this.surface(finish, sides, steps, (u, v) => {
      const i = Math.round(v * steps);
      const [right, up] = frames[i];
      const r = typeof radius === 'number' ? radius : radius(v);
      return pts[i]
        .clone()
        .addScaledVector(right, r * cos(tau * u))
        .addScaledVector(up, r * sin(tau * u));
    });
  }
  // The emitter and the jewel buckles are set in polished two-stage bezels.
  stone(id, pos, rx, ry, rz) {
    const rim = (u, v) =>
      point(
        rx * (1 - 0.98 * v) * sin(tau * u),
        ry * (1 - 0.98 * v) * cos(tau * u),
        rz * (0.1 + v * 0.55),
      ).add(pos);
    this.surface('gold', 4, 1, rim);
    this.wire('edge', (u) => rim(u, 0.06), 0.0055, 4, 6);
    this.surface(
      id,
      4,
      3,
      (u, v) => {
        const angle = tau * u + v * 0.12;
        const r = 0.91 - 0.76 * v;
        return point(rx * sin(angle) * r, ry * cos(angle) * r, rz * (0.18 + 1.18 * v)).add(pos);
      },
      true,
    );
    this.surface(id + 'Fire', 4, 1, (u, v) =>
      point(
        rx * sin(tau * u + 0.12) * 0.16 * (1 - v * 0.99),
        ry * cos(tau * u + 0.12) * 0.16 * (1 - v * 0.99),
        1.36 * rz,
      ).add(pos),
    );
  }
  bake(name, parent = scene) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    g.setAttribute(
      'uv',
      new Uint16BufferAttribute(
        this.uv.map((n) => Math.round(n * 65535)),
        2,
        true,
      ),
    );
    g.setIndex(this.indices);
    g.computeVertexNormals();
    const mesh = new Mesh(g, material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  }
}

// Piecewise cubic interpolation in (height, radius, tangent) stations.
const stations = [
  [-0.403, 0.057, 0.35],
  [-0.325, 0.082, 0.21],
  [-0.13, 0.11, 0.07],
  [0.055, 0.112, -0.036],
  [0.247, 0.093, -0.14],
  [0.382, 0.05, -0.42],
  [0.5, 0.0006, -0.38],
];
function radius(y) {
  const index = stations.findIndex((s) => s[0] >= y);
  if (index === 0) return stations[0][1];
  if (index < 0) return stations[stations.length - 1][1];
  const [y0, r0, m0] = stations[index - 1],
    [y1, r1, m1] = stations[index];
  const h = y1 - y0,
    t = (y - y0) / h;
  return mix(r0, r1, t * t * (3 - 2 * t)) + t * (1 - t) * h * ((1 - t) * m0 - t * m1);
}
function hull(id, parent) {
  const m = new Mould();
  const heavy = id === 'red';
  const width = heavy ? 1.19 : 1;
  const shell = (angle, y, offset = 0) => polar(radius(y) * width + offset, angle, y);
  m.surface('pearl', 32, 25, (u, v) => shell((u - 0.5) * tau, mix(-0.402, 0.5, v)));
  const cap = (u) => 0.328 + 0.042 * cos(4 * PI * u);
  m.surface(id, 40, 8, (u, v) => shell(u * tau, mix(cap(u), 0.5, v), 0.0014 * (1 - v)));
  m.wire('edge', (u) => shell(u * tau, cap(u), 0.0015), 0.004, 40);
  for (const sign of [-1, 1]) {
    const sweep = (u, v) => {
      const breadth = 0.021 + pow(sin(PI * v), 1.1);
      const angle =
        sign * (1.36 + 0.28 * cos(v * PI * 1.25) - 0.01 * sin(v * PI) + (u - 0.5) * breadth * 0.97);
      return shell(angle, mix(-0.387, 0.35, v), 0.003 + 0.006 * sin(u * PI) * breadth);
    };
    m.surface(id, 8, 19, sweep);
    for (const u of [0, 1]) m.wire('gold', (v) => sweep(u, v), 0.005);
    m.wire('edge', (v) => shell(sign * (0.28 + 1.15 * v), mix(0.494, 0.286, v), 0.002), 0.0025, 8, 4);
  }
  // Raised breastplate, cut around a twin champagne-gold meridian.
  for (const offset of [0, PI]) {
    const keel = (u, v) => {
      const w = 0.009 + pow(abs(sin(v * PI)), 1.4) * 0.66;
      return shell(offset + w * (u - 0.5) * 1.3, mix(-0.383, 0.176, v), 0.003 + 0.012 * sin(u * PI) * w);
    };
    m.surface(offset === 0 ? 'gold' : 'pearl', 8, 16, keel);
    for (const u of [0, 1]) m.wire('edge', (v) => keel(u, v), 0.006);
    if (offset === 0) m.stone(id, point(0, -0.064, 0.122 * width), 0.054, 0.096, 0.041);
    m.wire('edge', (v) => shell(offset, mix(-0.356, -0.165, v), 0.014), 0.0032, 8, 4);
  }
  // Sapphire canopy rising from an oval bezel. Radial half-elliptic sections
  // follow the changing body radius, tapering into the nose.
  const dome = (u, v) => {
    const t = PI * (v - 0.5);
    const y = 0.235 + 0.124 * sin(t);
    const a = (u - 0.5) * 1.19 * max(0.002, cos(t)) * (1 - 0.125 * sin(t));
    return shell(a, y, 0.005 + 0.038 * sin(u * PI) * cos(t));
  };
  m.surface('ink', 16, 16, dome);
  for (const side of [0, 1]) {
    m.wire('brass', (v) => dome(side, v), 0.013, 18, 6);
    m.wire('edge', (v) => dome(side, v).add(point(0, 0, 0.008)), 0.007, 18, 6);
    m.wire(
      'gold',
      (v) =>
        shell(
          (side === 0 ? -1 : 1) * (0.44 + v * 0.61 - 0.12 * sin(PI * v)),
          mix(0.188, -0.018, v),
          0.002,
        ),
      0.0039,
      10,
    );
  }
  // Fine reflected skylight inside the curved glass.
  m.wire(
    'ice',
    (v) => dome(0.135 + 0.02 * sin(v * PI), 0.34 + 0.45 * v),
    (v) => 0.0014 * (0.1 + sin(v * PI)),
    12,
    4,
  );
  m.stone(id, point(0, -0.302, 0.09 * width), 0.026, 0.049, 0.02);
  m.turn(
    'gold',
    [
      [0.066, -0.414],
      [0.068, -0.395],
      [0.082, -0.381],
      [0.079, -0.372],
      [0.071, -0.37],
    ],
    32,
  );
  m.turn(
    'ink',
    [
      [0.072, -0.49],
      [0.071, -0.472],
      [0.056, -0.435],
      [0.058, -0.418],
      [0.069, -0.407],
      [0.069, -0.399],
    ],
    28,
  );
  m.turn(
    'gold',
    [
      [0.02, -0.5],
      [0.074, -0.5],
      [0.077, -0.494],
      [0.076, -0.483],
      [0.071, -0.48],
    ],
    30,
  );
  m.turn(
    'brass',
    [
      [0.068, -0.478],
      [0.073, -0.477],
      [0.074, -0.47],
      [0.07, -0.466],
    ],
    28,
  );
  m.turn(
    'sun',
    [
      [0.0004, -0.501],
      [0.056, -0.501],
      [0.062, -0.5],
    ],
    24,
  );
  m.turn(
    id + 'Fire',
    [
      [0.057, -0.437],
      [0.059, -0.431],
      [0.056, -0.427],
    ],
    24,
  );
  for (let i = 0; i < 16; i++) {
    m.wire(
      'edge',
      (v) => polar(0.056 + 0.016 * v ** 1.6, (tau * i) / 16, -0.437 - 0.046 * v),
      0.0028,
      3,
      4,
    );
  }
  m.bake(id + 'Hull', parent);
}

function bezier(a, b, c, d, t) {
  const m = 1 - t;
  return a * m * m * m + 3 * b * t * m * m + 3 * c * m * t * t + d * t * t * t;
}
// Each blade is a closed, twisted double foil. Separate facets express the
// split amethyst and emerald crystals. An ivory spine creeps into each root.
function plumes(id, parent) {
  const m = new Mould();
  const data =
    id === 'red'
      ? [
          [[0.104, 0.189, 0.282, 0.288], [0.064, 0.0, -0.218, -0.462], 0.122, 0.058, -0.095],
          [[0.1, 0.14, 0.22, 0.236], [-0.098, -0.207, -0.29, -0.382], 0.073, 0.035, 0.06],
        ]
      : id === 'purple'
        ? [
            [[0.084, 0.16, 0.316, 0.375], [0.086, -0.051, -0.132, -0.353], 0.161, 0.052, -0.048],
            [[0.083, 0.152, 0.227, 0.265], [0.045, -0.072, -0.228, -0.48], 0.11, 0.045, 0.016],
            [[0.089, 0.122, 0.15, 0.175], [-0.103, -0.18, -0.29, -0.385], 0.055, 0.021, 0.069],
          ]
        : [
            [[0.09, 0.169, 0.283, 0.356], [0.079, -0.026, -0.107, -0.274], 0.139, 0.052, -0.017],
            [[0.09, 0.124, 0.212, 0.251], [0.053, -0.04, -0.196, -0.429], 0.11, 0.052, 0.033],
            [[0.092, 0.141, 0.154, 0.161], [-0.128, -0.189, -0.259, -0.334], 0.05, 0.022, 0.074],
          ];
  data.forEach(([xs, ys, breadth, depth, slant], index) => {
    const leaf = (u, v, front = 1) => {
      const x = bezier(...xs, v),
        y = bezier(...ys, v);
      const width = 0.022 + pow(sin(PI * v), 1.12) + 0.14 * (1 - v);
      const spread = (u - 0.5) * breadth * width;
      return point(
        x + spread,
        y + 0.55 * spread * (1 - v),
        slant * (0.7 + 0.4 * v) + width * depth * (front * sin(u * PI) + 0.47 * (u - 0.5)),
      );
    };
    for (const direction of [1, -1]) {
      const color = index === 2 ? 'pearl' : id;
      m.surface(color, 5, 10, (u, v) => leaf(u, v, direction), id !== 'red' && index !== 2);
    }
    for (const u of [0, 1]) {
      m.wire(
        'gold',
        (v) => leaf(u, v),
        (v) => 0.002 + 0.004 * (1 - v),
        18,
        5,
      );
    }
    const leading = index === 0 ? 0.75 : 0.42;
    m.wire(
      'edge',
      (v) => leaf(leading + 0.07 * sin(PI * v), v),
      (v) => 0.0015 + 0.0043 * (1 - v) ** 2,
      16,
      5,
    );
    if (index < 2) {
      m.wire(
        id + 'Fire',
        (v) => leaf(0.34, 0.13 + v * 0.74),
        (v) => 0.0007 + 0.0016 * sin(PI * v),
        12,
        4,
      );
      m.surface('pearl', 5, 8, (u, v) => {
        const h = leaf(0.32 + 0.65 * u * (1 - 0.995 * v), v * 0.42);
        h.z += 0.003;
        return h;
      });
    }
  });
  const mesh = m.bake(id + 'Starboard', parent);
  // Root the shoulder at the hinge, mirror the opposite sweep.
  mesh.geometry.translate(-0.085, -0.06, 0);
  mesh.position.set(0.085, 0.06, 0);
  const port = mesh.clone();
  port.position.x = -0.085;
  port.scale.x = -1;
  port.name = id + 'Port';
  parent.add(port);
}

// Ruby armillary hoops. Two independently articulated, bevelled orbits
// incorporating a ring of warm incandescent stones and hairline gold edges.
function orbits(parent) {
  for (const index of [0, 1]) {
    const m = new Mould();
    const r = index === 0 ? 0.347 : 0.333;
    m.turn(
      'red',
      [
        [r - 0.014, -0.012],
        [r + 0.008, -0.012],
        [r + 0.014, -0.007],
        [r + 0.014, 0.007],
        [r + 0.008, 0.012],
        [r - 0.014, 0.012],
        [r - 0.014, -0.012],
      ],
      64,
    );
    for (const y of [-0.011, 0.011]) {
      m.turn(
        'edge',
        [
          [r - 0.013, y],
          [r + 0.01, y],
          [r + 0.012, y + 0.0024],
          [r + 0.012, y - 0.0024],
        ],
        64,
      );
    }
    for (let j = 0; j < 28; j++) {
      m.surface('sun', 3, 2, (u, v) =>
        polar(r + 0.0144, (tau * j) / 28 + (u - 0.5) * 0.041, 0.011 * (v - 0.5)),
      );
    }
    const ring = m.bake('VortexRing' + index, parent);
    ring.rotation.set(0.22, 0, index === 0 ? 0.22 : -0.22, 'ZXY');
    ring.position.y = index === 0 ? 0.06 : -0.16;
  }
}

// At the second charge the rear shoulder crests rise from beneath the
// main foils. This pair has its own hinge so the pilot window stays clear.
function crests(id, parent) {
  const m = new Mould();
  const high = id === 'purple';
  for (const side of [-1, 1]) {
    const foil = (u, v, face = 1) => {
      const w = 0.006 + 0.96 * pow(sin(PI * v), 1.34);
      const x = bezier(0.064, 0.134, high ? 0.193 : 0.253, high ? 0.242 : 0.298, v);
      const y = bezier(-0.063, 0.074, 0.086, high ? 0.274 : 0.196, v);
      return point(
        side * (x + w * (u - 0.5) * 0.096),
        y - w * (u - 0.5) * 0.076,
        -0.039 - 0.06 * sin(v * PI) + face * 0.042 * w * sin(PI * u),
      );
    };
    for (const direction of [-1, 1]) m.surface(id, 4, 6, (u, v) => foil(u, v, direction), true);
    for (const u of [0, 1]) m.wire('edge', (v) => foil(u, v), 0.0048, 14, 5);
    m.wire(id + 'Fire', (v) => foil(0.52, v), 0.0033, 10, 4);
  }
  m.bake(id + 'Crests', parent);
}

function launchPad() {
  const m = new Mould();
  m.turn(
    'gold',
    [
      [0.26, -0.045],
      [0.361, -0.045],
      [0.38, -0.04],
      [0.38, -0.031],
      [0.36, -0.022],
      [0.336, -0.018],
      [0.332, -0.018],
    ],
    64,
  );
  m.turn(
    'ink',
    [
      [0.36, -0.029],
      [0.35, -0.019],
      [0.345, 0.024],
      [0.348, 0.029],
      [0.36, 0.03],
    ],
    64,
  );
  m.turn(
    'gold',
    [
      [0.329, 0.013],
      [0.346, 0.015],
      [0.369, 0.03],
      [0.367, 0.039],
      [0.341, 0.045],
      [0.303, 0.039],
    ],
    64,
  );
  m.turn(
    'ink',
    [
      [0.329, 0.038],
      [0.29, 0.038],
      [0.26, 0.04],
      [0.13, 0.04],
      [0.098, 0.03],
      [0.0005, 0.026],
    ],
    64,
  );
  m.turn(
    'ice',
    [
      [0.345, 0.007],
      [0.352, 0.008],
      [0.352, 0.016],
      [0.346, 0.019],
    ],
    64,
  );
  m.turn(
    'sun',
    [
      [0.322, 0.042],
      [0.315, 0.044],
      [0.307, 0.043],
    ],
    64,
  );
  m.turn(
    'gold',
    [
      [0.21, 0.0401],
      [0.194, 0.041],
      [0.189, 0.0412],
      [0.175, 0.0399],
    ],
    56,
  );
  m.turn(
    'ice',
    [
      [0.13, 0.041],
      [0.128, 0.041],
      [0.122, 0.04],
    ],
    36,
  );
  for (let j = 0; j < 20; j++) {
    const a = (j * tau) / 20;
    m.surface('gold', 5, 3, (u, v) =>
      polar(0.351 + 0.014 * sin(u * PI), a + (u - 0.5) * 0.135, 0.036 * (v - 0.6)),
    );
    m.surface('gold', 3, 2, (u, v) =>
      polar(0.22 + 0.07 * v, a + (u - 0.5) * (0.012 + 0.039 * v), 0.0415),
    );
  }
  m.bake('LaunchPad');
}

for (const id of ships) {
  const body = new Group();
  body.name = id;
  scene.add(body);
  hull(id, body);
  plumes(id, body);
  if (id === 'red') orbits(body);
  else crests(id, body);
}
launchPad();

// Pack generated channels into the GLB directly, keeping the build browser-free.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
function encodePNG(raw) {
  function word(value) {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(value);
    return b;
  }
  function chunk(type, bytes) {
    const data = Buffer.concat([Buffer.from(type), bytes]);
    return Buffer.concat([word(bytes.length), data, word(crc32(data))]);
  }
  const lines = Buffer.alloc((size * 3 + 1) * size);
  for (let i = 0; i < size; i++)
    raw.copy(lines, i * (size * 3 + 1) + 1, i * size * 3, (i + 1) * size * 3);
  return new Blob(
    [
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', Buffer.concat([word(size), word(size), Buffer.from([8, 2, 0, 0, 0])])),
      chunk('IDAT', deflateSync(lines, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ],
    { type: 'image/png' },
  );
}
const exporter = new GLTFExporter();
exporter.register((writer) => ({
  async writeMaterialAsync(_source, target) {
    const doc = writer.json;
    doc.images = [];
    doc.textures = [];
    for (const map of maps) {
      const bufferView = await writer.processBufferViewImage(encodePNG(map));
      doc.textures.push({ source: doc.images.length });
      doc.images.push({ bufferView, mimeType: 'image/png' });
    }
    target.pbrMetallicRoughness.baseColorTexture = { index: 0 };
    target.pbrMetallicRoughness.metallicRoughnessTexture = { index: 1 };
    target.emissiveTexture = { index: 2 };
    target.emissiveFactor = [1, 1, 1];
  },
}));
const glb = await exporter.parseAsync(scene, { binary: true, trs: true });
const dir = new URL('../../public/assets/nova-ascent/ships/', import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL('fleet.glb', dir), new Uint8Array(glb));
console.log('NOVA ASCENT fleet.glb', glb.byteLength, 'bytes');
