import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Creature, CreatureContext } from './world.models';

/* ---------------------------------- random ---------------------------------- */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------- value noise -------------------------------- */

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Smooth 2D value noise in roughly [-1, 1]. */
export function makeNoise2D(seed = 1): (x: number, y: number) => number {
  const ox = seed * 17.31;
  const oy = seed * 91.7;
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = smooth(xf);
    const v = smooth(yf);
    const a = hash2(xi + ox, yi + oy);
    const b = hash2(xi + 1 + ox, yi + oy);
    const c = hash2(xi + ox, yi + 1 + oy);
    const d = hash2(xi + 1 + ox, yi + 1 + oy);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  };
}

/** Fractal brownian motion — layered noise for natural terrain. */
export function makeFbm(seed = 1, octaves = 4): (x: number, y: number) => number {
  const n = makeNoise2D(seed);
  return (x, y) => {
    let amp = 1;
    let freq = 1;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += n(x * freq, y * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  };
}

/* --------------------------------- terrain ---------------------------------- */

export interface TerrainOptions {
  size: number;
  segments: number;
  heightAt: (x: number, z: number) => number;
  /** Low-altitude ground color. */
  lowColor: THREE.ColorRepresentation;
  /** High-altitude (rock/snow) color. */
  highColor: THREE.ColorRepresentation;
  /** Altitude where rock color begins. */
  rockStart?: number;
  /** Altitude where snow begins. */
  snowStart?: number;
  meadowNoise?: (x: number, z: number) => number;
}

/** Builds a heightfield mesh with vertex colors (meadow → rock → snow). */
export function buildTerrain(opts: TerrainOptions): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(opts.size, opts.size, opts.segments, opts.segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes['position'] as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color(opts.lowColor);
  const cHigh = new THREE.Color(opts.highColor);
  const cRock = cLow.clone().lerp(cHigh, 0.45);
  const cSnow = new THREE.Color('#eef3f8');
  const rockStart = opts.rockStart ?? 14;
  const snowStart = opts.snowStart ?? 42;
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = opts.heightAt(x, z);
    pos.setY(i, h);
    const t = Math.min(Math.max((h - rockStart) / (snowStart - rockStart), 0), 1);
    if (h < rockStart) tmp.copy(cLow);
    else if (h < snowStart) tmp.copy(cRock).lerp(cHigh, t * 0.6);
    else tmp.copy(cHigh).lerp(cSnow, Math.min((h - snowStart) / 18, 1));
    if (opts.meadowNoise) {
      const m = opts.meadowNoise(x * 0.05, z * 0.05);
      tmp.offsetHSL(0, 0, m * 0.035);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/** A flat ribbon of water following a polyline (streams, ponds, moats…). */
export function buildWaterRibbon(
  points: readonly { x: number; z: number }[],
  y: number,
  width: number,
  color: THREE.ColorRepresentation = '#3f9fd8',
): THREE.Mesh {
  const verts: number[] = [];
  const idx: number[] = [];
  const half = width / 2;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[Math.min(i + 1, points.length - 1)];
    const o = points[Math.max(i - 1, 0)];
    let dx = q.x - o.x;
    let dz = q.z - o.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    // perpendicular
    const px = -dz;
    const pz = dx;
    verts.push(p.x + px * half, y, p.z + pz * half, p.x - px * half, y, p.z - pz * half);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color,
    transparent: true,
    opacity: 0.78,
    roughness: 0.15,
    metalness: 0.1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/* --------------------------------- flowers ---------------------------------- */

export type FlowerStyle = 'ring' | 'cup' | 'spike' | 'disc';

export interface FlowerType {
  id: string;
  style: FlowerStyle;
  /** Petal colors — one picked per flower for variety. */
  petalColors: string[];
  centerColor: string;
  petalCount: number;
  petalLength: number;
  petalWidth: number;
  headSize: number;
  stemHeight: [number, number];
  stemColor?: string;
}

export const FLOWER_TYPES: FlowerType[] = [
  { id: 'rose', style: 'cup', petalColors: ['#d6336c', '#c2255c', '#e85d9e', '#a61e4d'], centerColor: '#8a5a2b', petalCount: 9, petalLength: 0.2, petalWidth: 0.13, headSize: 0.18, stemHeight: [0.55, 0.85] },
  { id: 'daisy', style: 'ring', petalColors: ['#ffffff', '#fff8ec', '#ffeef4'], centerColor: '#f5a623', petalCount: 16, petalLength: 0.24, petalWidth: 0.055, headSize: 0.11, stemHeight: [0.4, 0.65] },
  { id: 'lavender', style: 'spike', petalColors: ['#7c5cbf', '#8a63d2', '#6a4bb0', '#9b7ede'], centerColor: '#4e7a3a', petalCount: 0, petalLength: 0, petalWidth: 0, headSize: 0.16, stemHeight: [0.6, 0.95] },
  { id: 'tulip', style: 'cup', petalColors: ['#ff7a59', '#ff9e6d', '#e85d9e', '#ffd166', '#ff5d8f'], centerColor: '#fff3d6', petalCount: 6, petalLength: 0.19, petalWidth: 0.13, headSize: 0.16, stemHeight: [0.45, 0.7] },
  { id: 'sunflower', style: 'disc', petalColors: ['#ffcf3f', '#ffc93c', '#ffb52e'], centerColor: '#5d3a1e', petalCount: 18, petalLength: 0.3, petalWidth: 0.05, headSize: 0.17, stemHeight: [1.1, 1.7] },
];

/**
 * Builds the petal/head geometry for a flower type.
 * Returns null petals for styles that don't need them (none currently —
 * every style produces a head mesh; spike uses an ellipsoid).
 */
/**
 * A single realistic petal: tapered toward the tip, cupped across its width,
 * gently arched along its length. Vertex colors bake a root→tip lightening
 * gradient so instance tinting still works on top.
 */
function petalGeometry(len: number, wid: number, curl: number): THREE.BufferGeometry {
  const NU = 8;
  const NV = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (let iu = 0; iu <= NU; iu++) {
    const u = iu / NU;
    // width profile: fat middle, pointed tip, narrower base
    const halfW = wid * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(u * 1.12, 1))), 0.72) * (1 - u * 0.12);
    for (let iv = 0; iv <= NV; iv++) {
      const v = (iv / NV) * 2 - 1; // -1..1 across the petal
      const x = v * halfW;
      const y = u * len;
      // cup: edges curl toward the viewer, midrib stays flat; arch along length
      const z = curl * len * (v * v * 0.55 + Math.sin(u * Math.PI) * 0.18) + u * u * len * curl * 0.35;
      positions.push(x, y, z);
      uvs.push(iv / NV, u);
      // gradient: deeper at the root, lighter toward the tip
      const shade = 0.68 + u * 0.42;
      colors.push(shade, shade, shade * 1.02);
    }
  }
  for (let iu = 0; iu < NU; iu++) {
    for (let iv = 0; iv < NV; iv++) {
      const a = iu * (NV + 1) + iv;
      const b = a + NV + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** Fills a geometry's color attribute with a single color (for merged parts). */
function paintGeometry(geo: THREE.BufferGeometry, color: THREE.Color): void {
  const n = geo.attributes['position'].count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = color.r;
    arr[i * 3 + 1] = color.g;
    arr[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}

function flowerHeadParts(type: FlowerType, rand: () => number): { petals: THREE.BufferGeometry; center: THREE.BufferGeometry } {
  const R = type.headSize;
  const parts: THREE.BufferGeometry[] = [];

  const addPetal = (angle: number, tilt: number, ringR: number, len: number, wid: number, curl: number, yBase = 0) => {
    const petal = petalGeometry(len, wid, curl);
    // organic jitter — no two petals sit at a perfect angle
    const ja = angle + (rand() - 0.5) * 0.14;
    const jt = tilt + (rand() - 0.5) * 0.18;
    petal.rotateX(-Math.PI / 2 + jt);
    petal.rotateY(ja);
    petal.translate(Math.cos(ja) * ringR, yBase + len * 0.35, Math.sin(ja) * ringR);
    parts.push(petal);
  };

  if (type.style === 'spike') {
    // lavender: an upright ellipsoid spike of florets
    const spike = new THREE.SphereGeometry(1, 8, 10);
    spike.scale(R * 0.62, R * 1.9, R * 0.62);
    spike.translate(0, R * 1.15, 0);
    paintGeometry(spike, new THREE.Color('#ffffff'));
    parts.push(spike);
    const tip = new THREE.SphereGeometry(R * 0.5, 7, 6);
    tip.scale(1, 1.5, 1);
    tip.translate(0, R * 2.1, 0);
    paintGeometry(tip, new THREE.Color('#ffffff'));
    parts.push(tip);
  } else {
    const ringR = R * 0.5;
    if (type.style === 'ring') {
      // daisy: single airy ring of thin petals, slightly lifted
      for (let i = 0; i < type.petalCount; i++) {
        const a = (i / type.petalCount) * Math.PI * 2;
        addPetal(a, 1.12, ringR * 0.4, type.petalLength, type.petalWidth * 0.55, 0.5);
      }
    } else if (type.style === 'cup') {
      // rose/tulip: outer ring flaring out + inner ring cupping upward
      for (let i = 0; i < type.petalCount; i++) {
        const a = (i / type.petalCount) * Math.PI * 2;
        addPetal(a, 0.62, ringR * 0.5, type.petalLength, type.petalWidth, 0.9);
      }
      const inner = Math.max(5, Math.round(type.petalCount * 0.66));
      for (let i = 0; i < inner; i++) {
        const a = ((i + 0.5) / inner) * Math.PI * 2;
        addPetal(a, 0.3, ringR * 0.3, type.petalLength * 0.6, type.petalWidth * 0.85, 1.1);
      }
    } else {
      // disc (sunflower): many narrow petals around a big center
      for (let i = 0; i < type.petalCount; i++) {
        const a = (i / type.petalCount) * Math.PI * 2;
        addPetal(a, 1.18, ringR * 0.45, type.petalLength, type.petalWidth * 0.55, 0.45);
      }
    }
  }

  const petals = mergeAll(parts);

  // center / disc — baked colors so sepals can be green while the heart keeps centerColor
  const centerParts: THREE.BufferGeometry[] = [];
  let heart: THREE.BufferGeometry;
  if (type.style === 'disc') {
    heart = new THREE.CylinderGeometry(R * 0.62, R * 0.66, R * 0.22, 12);
    heart.translate(0, R * 0.35, 0);
  } else if (type.style === 'spike') {
    heart = new THREE.SphereGeometry(R * 0.42, 8, 6);
    heart.scale(1, 0.7, 1);
    heart.translate(0, R * 0.18, 0);
  } else {
    heart = new THREE.SphereGeometry(R * 0.55, 9, 7);
    heart.scale(1, 0.55, 1);
    heart.translate(0, R * 0.3, 0);
  }
  paintGeometry(heart, new THREE.Color(type.centerColor));
  centerParts.push(heart);

  // green sepal star cupping the head — the detail that sells "real flower"
  const sepalColor = new THREE.Color('#3f8f4f');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const sepal = new THREE.ConeGeometry(R * 0.16, R * 0.55, 5);
    sepal.rotateX(Math.PI * 0.62);
    sepal.rotateY(a);
    sepal.translate(Math.cos(a) * R * 0.3, -R * 0.12, Math.sin(a) * R * 0.3);
    paintGeometry(sepal, sepalColor);
    centerParts.push(sepal);
  }

  const center = mergeAll(centerParts);
  return { petals, center };
}

export interface ScatterResult {
  /** World-space positions of flower heads — creature anchors. */
  headPositions: THREE.Vector3[];
  count: number;
}

export interface ScatterFlowersOptions {
  type: FlowerType;
  count: number;
  rand: () => number;
  /** Position sampler — return false to skip a candidate spot. */
  place: () => { x: number; z: number } | null;
  groundAt: (x: number, z: number) => number;
  /** Extra scale multiplier range. */
  scale?: [number, number];
}

/** Instanced flowers of one type — stem + petals + center as separate meshes. */
export function scatterFlowers(scene: THREE.Scene, opts: ScatterFlowersOptions): ScatterResult {
  const { petals: petalGeo, center: centerGeo } = flowerHeadParts(opts.type, opts.rand);
  const stemGeo = new THREE.CylinderGeometry(0.022, 0.042, 1, 5);
  stemGeo.translate(0, 0.5, 0);
  // a small leaf partway up the stem
  const leafGeo = new THREE.SphereGeometry(0.09, 6, 5);
  leafGeo.scale(1.8, 0.25, 0.7);

  const petalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0 });
  const centerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  const stemMat = new THREE.MeshStandardMaterial({
    color: opts.type.stemColor ?? '#3e8e4e',
    roughness: 1,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4c9e4f', roughness: 1 });

  const heads = new THREE.InstancedMesh(petalGeo, petalMat, opts.count);
  const centers = new THREE.InstancedMesh(centerGeo, centerMat, opts.count);
  const stems = new THREE.InstancedMesh(stemGeo, stemMat, opts.count);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, opts.count);
  heads.castShadow = true;

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  const headPositions: THREE.Vector3[] = [];
  const [sMin, sMax] = opts.scale ?? [0.8, 1.35];

  let placed = 0;
  let attempts = 0;
  while (placed < opts.count && attempts < opts.count * 30) {
    attempts++;
    const spot = opts.place();
    if (!spot) continue;
    const h = opts.type.stemHeight[0] + opts.rand() * (opts.type.stemHeight[1] - opts.type.stemHeight[0]);
    const sc = sMin + opts.rand() * (sMax - sMin);
    const gy = opts.groundAt(spot.x, spot.z);
    const yaw = opts.rand() * Math.PI * 2;
    const lean = (opts.rand() - 0.5) * 0.14;

    e.set(lean, yaw, lean * 0.7);
    q.setFromEuler(e);

    // stem (unit-height cylinder, base at origin)
    s.set(sc, h * sc, sc);
    p.set(spot.x, gy - 0.02, spot.z);
    m.compose(p, q, s);
    stems.setMatrixAt(placed, m);

    // leaf partway up
    const leafY = gy + h * sc * (0.35 + opts.rand() * 0.3);
    const leafA = yaw + Math.PI / 2 + (opts.rand() - 0.5);
    e.set(0.3, leafA, 0);
    q.setFromEuler(e);
    s.set(sc * 1.4, sc, sc * 1.4);
    p.set(spot.x + Math.cos(leafA) * 0.06 * sc, leafY, spot.z + Math.sin(leafA) * 0.06 * sc);
    m.compose(p, q, s);
    leaves.setMatrixAt(placed, m);

    // head (petals + center share the same transform) at stem top
    e.set(lean, yaw, lean * 0.7);
    q.setFromEuler(e);
    const headScale = sc * (0.85 + opts.rand() * 0.4);
    s.set(headScale, headScale, headScale);
    const hx = spot.x + Math.sin(lean) * h * sc * 0.5;
    const hz = spot.z + Math.cos(lean * 0.7) * h * sc * 0.5;
    const hy = gy + h * sc;
    p.set(hx, hy, hz);
    m.compose(p, q, s);
    heads.setMatrixAt(placed, m);
    centers.setMatrixAt(placed, m);

    const petal = opts.type.petalColors[Math.floor(opts.rand() * opts.type.petalColors.length)];
    col.set(petal);
    col.offsetHSL(0, (opts.rand() - 0.5) * 0.08, (opts.rand() - 0.5) * 0.07);
    heads.setColorAt(placed, col);

    // center colors are baked into the geometry — instance color is only a subtle tint
    col.setScalar(0.85 + opts.rand() * 0.3);
    centers.setColorAt(placed, col);

    headPositions.push(new THREE.Vector3(hx, hy + opts.type.headSize * headScale * 1.4, hz));
    placed++;
  }

  for (const mesh of [stems, heads, centers, leaves]) {
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  scene.add(stems, heads, centers, leaves);
  return { headPositions, count: placed };
}

/* ------------------------------ grass & ground ------------------------------- */

/** Instanced grass tufts — cheap, sways via a shared time uniform is overkill; static is fine at this scale. */
export function scatterGrass(
  scene: THREE.Scene,
  opts: {
    count: number;
    rand: () => number;
    place: () => { x: number; z: number } | null;
    groundAt: (x: number, z: number) => number;
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  },
): void {
  const geo = new THREE.ConeGeometry(0.06, 0.55, 4);
  geo.translate(0, 0.27, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: 1 });
  const mesh = new THREE.InstancedMesh(geo, mat, opts.count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();
  let placed = 0;
  let attempts = 0;
  const greens = ['#4f9e4a', '#5cb35a', '#74c465', '#3f8f52', '#8fd07a'];
  while (placed < opts.count && attempts < opts.count * 20) {
    attempts++;
    const spot = opts.place();
    if (!spot) continue;
    const sc = 0.7 + opts.rand() * 1.1;
    q.setFromEuler(new THREE.Euler((opts.rand() - 0.5) * 0.3, opts.rand() * Math.PI, (opts.rand() - 0.5) * 0.3));
    s.set(sc, sc * (0.8 + opts.rand() * 0.6), sc);
    p.set(spot.x, opts.groundAt(spot.x, spot.z) - 0.02, spot.z);
    m.compose(p, q, s);
    mesh.setMatrixAt(placed, m);
    col.set(greens[Math.floor(opts.rand() * greens.length)]);
    col.offsetHSL(0, 0, (opts.rand() - 0.5) * 0.05);
    mesh.setColorAt(placed, col);
    placed++;
  }
  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
}

/* ---------------------------------- trees ----------------------------------- */

function mergeAll(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // mergeGeometries requires consistent index-ness — normalize to non-indexed
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  geos.forEach((g) => g.dispose());
  return merged!;
}

function broadleafGeometry(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.16, 0.3, 1.6, 6);
  trunk.translate(0, 0.8, 0);
  const crown = new THREE.IcosahedronGeometry(1.25, 1);
  crown.scale(1, 0.85, 1);
  crown.translate(0, 2.3, 0);
  const crown2 = new THREE.IcosahedronGeometry(0.8, 1);
  crown2.translate(0.55, 2.9, 0.2);
  return mergeAll([trunk, crown, crown2]);
}

function pineGeometry(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.12, 0.22, 1.2, 6);
  trunk.translate(0, 0.6, 0);
  const c1 = new THREE.ConeGeometry(1.1, 1.6, 8);
  c1.translate(0, 1.9, 0);
  const c2 = new THREE.ConeGeometry(0.8, 1.3, 8);
  c2.translate(0, 2.9, 0);
  const c3 = new THREE.ConeGeometry(0.5, 1.1, 8);
  c3.translate(0, 3.8, 0);
  return mergeAll([trunk, c1, c2, c3]);
}

export interface ScatterTreesOptions {
  rand: () => number;
  place: () => { x: number; z: number } | null;
  groundAt: (x: number, z: number) => number;
  /** Minimum spacing enforced crudely via attempts. */
  minDist?: number;
  placed: { x: number; z: number }[];
  scale?: [number, number];
}

/** Broadleaf trees — trunk brown, foliage greens via instance color. */
export function scatterBroadleaf(scene: THREE.Scene, opts: ScatterTreesOptions & { count: number }): void {
  const geo = broadleafGeometry();
  // two materials would need groups — use vertex colors instead
  const posCount = geo.attributes['position'].count;
  const colors = new Float32Array(posCount * 3);
  const trunkC = new THREE.Color('#6b4a2f');
  const leafC = new THREE.Color('#3f8f4f');
  // crude split: lower vertices = trunk
  const pos = geo.attributes['position'] as THREE.BufferAttribute;
  for (let i = 0; i < posCount; i++) {
    const c = pos.getY(i) < 1.7 ? trunkC : leafC;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const mesh = new THREE.InstancedMesh(geo, mat, opts.count);
  mesh.castShadow = true;
  instanceScatter(mesh, opts, [0x3f8f4f, 0x4da35c, 0x2f7d46, 0x66b85c].map((c) => new THREE.Color(c)), (c, r) => c.lerp(new THREE.Color('#8fce6a'), r() * 0.4));
  scene.add(mesh);
}

export function scatterPines(scene: THREE.Scene, opts: ScatterTreesOptions & { count: number }): void {
  const geo = pineGeometry();
  const posCount = geo.attributes['position'].count;
  const colors = new Float32Array(posCount * 3);
  const trunkC = new THREE.Color('#5d4030');
  const leafC = new THREE.Color('#2e6b46');
  const pos = geo.attributes['position'] as THREE.BufferAttribute;
  for (let i = 0; i < posCount; i++) {
    const c = pos.getY(i) < 1.3 ? trunkC : leafC;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const mesh = new THREE.InstancedMesh(geo, mat, opts.count);
  mesh.castShadow = true;
  instanceScatter(mesh, opts, [0x2e6b46, 0x3a7d4f, 0x27573d].map((c) => new THREE.Color(c)), (c, r) => c.lerp(new THREE.Color('#5d9e68'), r() * 0.35));
  scene.add(mesh);
}

function instanceScatter(
  mesh: THREE.InstancedMesh,
  opts: ScatterTreesOptions & { count: number },
  palette: THREE.Color[],
  tint: (c: THREE.Color, r: () => number) => void,
): void {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();
  const [sMin, sMax] = opts.scale ?? [0.8, 1.8];
  const minDist = opts.minDist ?? 0;
  let placed = 0;
  let attempts = 0;
  while (placed < opts.count && attempts < opts.count * 40) {
    attempts++;
    const spot = opts.place();
    if (!spot) continue;
    if (minDist > 0) {
      let ok = true;
      for (const q2 of opts.placed) {
        const dx = q2.x - spot.x;
        const dz = q2.z - spot.z;
        if (dx * dx + dz * dz < minDist * minDist) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
    }
    const sc = sMin + opts.rand() * (sMax - sMin);
    q.setFromEuler(new THREE.Euler(0, opts.rand() * Math.PI * 2, (opts.rand() - 0.5) * 0.08));
    s.set(sc * (0.85 + opts.rand() * 0.3), sc, sc * (0.85 + opts.rand() * 0.3));
    p.set(spot.x, opts.groundAt(spot.x, spot.z) - 0.05, spot.z);
    m.compose(p, q, s);
    mesh.setMatrixAt(placed, m);
    col.copy(palette[Math.floor(opts.rand() * palette.length)]);
    tint(col, opts.rand);
    mesh.setColorAt(placed, col);
    opts.placed.push({ x: spot.x, z: spot.z });
    placed++;
  }
  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

export function scatterRocks(
  scene: THREE.Scene,
  opts: { count: number; rand: () => number; place: () => { x: number; z: number } | null; groundAt: (x: number, z: number) => number; scale?: [number, number] },
): void {
  const geo = new THREE.IcosahedronGeometry(0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: '#9aa0a8', roughness: 0.95, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, opts.count);
  mesh.castShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();
  const [sMin, sMax] = opts.scale ?? [0.4, 1.6];
  let placed = 0;
  let attempts = 0;
  while (placed < opts.count && attempts < opts.count * 25) {
    attempts++;
    const spot = opts.place();
    if (!spot) continue;
    const sc = sMin + opts.rand() * (sMax - sMin);
    q.setFromEuler(new THREE.Euler(opts.rand() * 0.6, opts.rand() * Math.PI * 2, opts.rand() * 0.6));
    s.set(sc * (0.8 + opts.rand() * 0.5), sc * (0.6 + opts.rand() * 0.5), sc * (0.8 + opts.rand() * 0.5));
    p.set(spot.x, opts.groundAt(spot.x, spot.z) + sc * 0.1, spot.z);
    m.compose(p, q, s);
    mesh.setMatrixAt(placed, m);
    col.set('#9aa0a8').offsetHSL(0, 0, (opts.rand() - 0.5) * 0.08);
    mesh.setColorAt(placed, col);
    placed++;
  }
  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
}

/* --------------------------------- sky bits ---------------------------------- */

export function makeCloud(rand: () => number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.92 });
  const n = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const r = 2 + rand() * 3.5;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
    puff.position.set((i - n / 2) * r * 1.1 + rand() * 2, rand() * 1.2, (rand() - 0.5) * 3);
    puff.scale.y = 0.55;
    g.add(puff);
  }
  return g;
}

export function makeSunGlow(): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,244,200,1)');
  grad.addColorStop(0.35, 'rgba(255,220,140,0.55)');
  grad.addColorStop(1, 'rgba(255,210,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.setScalar(90);
  return sprite;
}

export interface PollenOptions {
  count: number;
  area: number;
  color?: string;
  size?: number;
  opacity?: number;
  /** When true, motes drift downward (petals) instead of floating up. */
  fall?: boolean;
}

/** Drifting pollen / petals / dust motes — cheap ambient life. */
export function makePollen(rand: () => number, opts: PollenOptions): { points: THREE.Points; tick: (t: number, dt?: number) => void } {
  const { count, area } = opts;
  const pos = new Float32Array(count * 3);
  const seedArr = new Float32Array(count);
  const top = opts.fall ? 9 : 7;
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rand() - 0.5) * area;
    pos[i * 3 + 1] = rand() * top + 0.3;
    pos[i * 3 + 2] = (rand() - 0.5) * area;
    seedArr[i] = rand() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: opts.color ?? '#fff3c4',
    size: opts.size ?? 0.14,
    transparent: true,
    opacity: opts.opacity ?? 0.7,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  const tick = (t: number, dt = 0.016) => {
    const p = geo.attributes['position'] as THREE.BufferAttribute;
    const fallSpeed = opts.fall ? 0.35 : 0;
    for (let i = 0; i < count; i++) {
      const s = seedArr[i];
      p.setX(i, p.getX(i) + Math.sin(t * 0.6 + s) * 0.006 * dt * 60);
      p.setZ(i, p.getZ(i) + Math.cos(t * 0.5 + s * 0.6) * 0.006 * dt * 60);
      const vy = opts.fall ? -fallSpeed * (0.6 + 0.4 * Math.sin(s)) : 0.12 + Math.cos(t * 0.4 + s * 1.7) * 0.05;
      p.setY(i, p.getY(i) + vy * dt);
      if (opts.fall ? p.getY(i) < 0.15 : p.getY(i) > top + 1) p.setY(i, opts.fall ? top : 0.4);
    }
    p.needsUpdate = true;
  };
  return { points, tick };
}

/* --------------------------------- creatures --------------------------------- */

/** The player character — a storybook princess in a ball gown (or a wanderer with a sun hat). */
export function makeWanderer(opts?: { princess?: boolean }): THREE.Group {
  const princess = opts?.princess ?? false;
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#ffd9b8', roughness: 0.8 });
  const dress = new THREE.MeshStandardMaterial({ color: princess ? '#ff8fb8' : '#e86a92', roughness: 0.75 });
  const dressDark = new THREE.MeshStandardMaterial({ color: princess ? '#f27ba6' : '#d14e7c', roughness: 0.8 });
  const hatMat = new THREE.MeshStandardMaterial({ color: princess ? '#ffd166' : '#f2c66d', roughness: 0.9 });

  // ball gown: flared cone skirt + fitted bodice
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.85, 14), dress);
  skirt.position.y = 0.42;
  skirt.castShadow = true;
  const bodice = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), dressDark);
  bodice.scale.set(1, 1.15, 0.85);
  bodice.position.y = 0.92;
  bodice.castShadow = true;
  // skirt hem trim
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 8, 18), new THREE.MeshStandardMaterial({ color: '#fff0f5', roughness: 0.7 }));
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.06;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), skin);
  head.position.y = 1.28;
  head.castShadow = true;
  // eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#3a2a20' });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), eyeMat);
  eyeL.position.set(-0.085, 1.3, 0.2);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.085;

  const extras: THREE.Object3D[] = [skirt, bodice, hem, head, eyeL, eyeR];
  if (princess) {
    // long hair falling behind the shoulders
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.9 }));
    hair.position.set(0, 1.24, -0.1);
    hair.scale.set(1, 1.05, 0.95);
    const hairTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.4, 4, 8), hair.material);
    hairTail.position.set(0, 0.95, -0.24);
    hairTail.rotation.x = 0.25;
    // tiny golden tiara with a gem
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.05, 10, 1, true), hatMat);
    band.position.y = 1.5;
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ color: '#ff8fb8', roughness: 0.2, metalness: 0.4, emissive: '#ff8fb8', emissiveIntensity: 0.4 }));
    gem.position.y = 1.54;
    extras.push(hair, hairTail, band, gem);
  } else {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.05, 14), hatMat);
    brim.position.y = 1.44;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hatMat);
    dome.position.y = 1.45;
    dome.scale.y = 0.75;
    extras.push(brim, dome);
  }

  // arms on shoulder pivots so the engine can swing them while walking
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.3, 1.02, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.26, 4, 8), skin);
    arm.position.y = -0.16;
    arm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), skin);
    hand.position.y = -0.32;
    pivot.add(arm, hand);
    extras.push(pivot);
    arms.push(pivot);
  }

  // soft blob shadow so the character feels grounded without shadow maps
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshBasicMaterial({ color: '#1d3a1a', transparent: true, opacity: 0.22, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.03;

  g.add(blob, ...extras);
  g.userData['height'] = 1.5;
  g.userData['arms'] = arms;
  g.userData['bob'] = skirt;
  return g;
}

/* ------------------------------- insects ------------------------------------- */

function wingMesh(w: number, l: number, color: string, opacity = 0.85): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, l);
  geo.rotateX(-Math.PI / 2);
  geo.translate(w / 2, 0, 0);
  const mat = new THREE.MeshStandardMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    roughness: 0.4,
  });
  return new THREE.Mesh(geo, mat);
}

/** Butterfly — flaps wings, drifts around flower anchors in lissajous paths. */
export function makeButterfly(rand: () => number, palette: string[]): Creature {
  const color = palette[Math.floor(rand() * palette.length)];
  const accent = palette[Math.floor(rand() * palette.length)];
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.03, 0.16, 3, 6),
    new THREE.MeshStandardMaterial({ color: '#3a2a20', roughness: 0.7 }),
  );
  body.rotation.x = Math.PI / 2;
  const wl = wingMesh(0.22, 0.16, color);
  const wr = wingMesh(0.22, 0.16, accent);
  wr.rotation.y = Math.PI;
  const wl2 = wingMesh(0.14, 0.1, color, 0.7);
  wl2.position.set(0, 0.02, 0.08);
  const wr2 = wingMesh(0.14, 0.1, accent, 0.7);
  wr2.position.set(0, 0.02, 0.08);
  wr2.rotation.y = Math.PI;
  g.add(body, wl, wr, wl2, wr2);

  const phase = rand() * Math.PI * 2;
  const speed = 0.5 + rand() * 0.5;
  const amp = 1.2 + rand() * 1.6;
  const anchor = new THREE.Vector3();
  let retarget = 0;
  const current = new THREE.Vector3();

  return {
    object: g,
    tick: (t, _dt, ctx) => {
      retarget -= _dt;
      if (retarget <= 0) {
        retarget = 4 + rand() * 6;
        if (ctx.flowerSpots.length && rand() < 0.85) {
          anchor.copy(ctx.pick(ctx.flowerSpots));
          anchor.y += 0.7 + rand() * 1.3;
        } else {
          anchor.set(ctx.bounds.minX + rand() * (ctx.bounds.maxX - ctx.bounds.minX), 0, ctx.bounds.minZ + rand() * (ctx.bounds.maxZ - ctx.bounds.minZ));
          anchor.y = ctx.groundAt(anchor.x, anchor.z) + 1.4 + rand() * 2.4;
        }
      }
      const tt = t * speed + phase;
      const px = anchor.x + Math.sin(tt * 1.7) * amp;
      const pz = anchor.z + Math.cos(tt * 1.3) * amp * 0.8;
      const py = anchor.y + Math.sin(tt * 2.3) * 0.5;
      current.set(px, py, pz);
      g.position.lerp(current, 0.06);
      // face direction of travel
      const vx = Math.cos(tt * 1.7) * 1.7;
      const vz = -Math.sin(tt * 1.3) * 1.3;
      if (Math.abs(vx) + Math.abs(vz) > 0.01) {
        g.rotation.y = Math.atan2(vx, vz);
        g.rotation.z = Math.sin(tt * 2.3) * 0.25;
      }
      const flap = Math.sin(t * 22 + phase) * 0.9;
      wl.rotation.z = flap;
      wr.rotation.z = -flap;
      wl2.rotation.z = flap * 0.8;
      wr2.rotation.z = -flap * 0.8;
    },
  };
}

/** Bee — hovers at flowers, then buzzes to the next one. */
export function makeBee(rand: () => number): Creature {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#f4c531', roughness: 0.6 }),
  );
  body.scale.set(1, 0.9, 1.35);
  const stripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.028, 6, 14),
    new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.7 }),
  );
  stripe.rotation.x = Math.PI / 2;
  stripe.position.z = -0.03;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: '#2b2b2b' }));
  head.position.z = 0.15;
  const wingGeo = new THREE.PlaneGeometry(0.16, 0.1);
  wingGeo.rotateX(-Math.PI / 2);
  const wingMat = new THREE.MeshStandardMaterial({ color: '#dff1ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const w1 = new THREE.Mesh(wingGeo, wingMat);
  w1.position.set(0.08, 0.09, 0);
  const w2 = new THREE.Mesh(wingGeo, wingMat);
  w2.position.set(-0.08, 0.09, 0);
  const sting = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 6), new THREE.MeshStandardMaterial({ color: '#2b2b2b' }));
  sting.rotation.x = -Math.PI / 2;
  sting.position.z = -0.18;
  g.add(body, stripe, head, w1, w2, sting);

  const pos = new THREE.Vector3((rand() - 0.5) * 80, 2, (rand() - 0.5) * 80);
  g.position.copy(pos);
  const target = pos.clone();
  let hover = 0;
  const phase = rand() * 10;

  const retarget = (ctx: CreatureContext) => {
    if (ctx.flowerSpots.length) {
      target.copy(ctx.pick(ctx.flowerSpots));
      target.x += (rand() - 0.5) * 0.8;
      target.z += (rand() - 0.5) * 0.8;
      target.y += 0.25;
    } else {
      target.set((rand() - 0.5) * 80, ctx.groundAt(0, 0) + 1, (rand() - 0.5) * 80);
    }
    hover = 1.5 + rand() * 2.5;
  };

  return {
    object: g,
    tick: (t, dt, ctx) => {
      hover -= dt;
      if (hover <= 0) retarget(ctx);
      const d = target.clone().sub(pos);
      const dist = d.length();
      if (dist > 0.15) {
        d.normalize();
        const speed = Math.min(7, dist * 2.2);
        pos.addScaledVector(d, speed * dt);
      }
      const buzz = Math.sin(t * 40 + phase) * 0.03;
      g.position.set(pos.x, pos.y + 0.35 + buzz, pos.z);
      if (dist > 0.2) {
        g.rotation.y = Math.atan2(d.x, d.z);
        g.rotation.z = Math.sin(t * 30 + phase) * 0.08;
      }
      const flap = Math.sin(t * 60 + phase) * 0.7;
      w1.rotation.z = 0.3 + flap;
      w2.rotation.z = -0.3 - flap;
    },
  };
}

/** Dragonfly — zips low over the water. */
export function makeDragonfly(rand: () => number): Creature {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#2fa7a0', roughness: 0.5, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.5, 4, 8), bodyMat);
  body.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: '#1d7a75' }));
  head.position.z = 0.3;
  const wingGeo = new THREE.PlaneGeometry(0.55, 0.09);
  wingGeo.rotateX(-Math.PI / 2);
  const wingMat = new THREE.MeshStandardMaterial({ color: '#cdeeff', transparent: true, opacity: 0.4, side: THREE.DoubleSide });
  const wings: THREE.Mesh[] = [];
  for (const [x, z] of [[0.12, 0.12], [-0.12, 0.12], [0.12, -0.12], [-0.12, -0.12]] as const) {
    const w = new THREE.Mesh(wingGeo, wingMat);
    w.position.set(x, 0.05, z);
    wings.push(w);
    g.add(w);
  }
  g.add(body, head);

  const anchor = new THREE.Vector3();
  const phase = rand() * Math.PI * 2;
  let retarget = 0;

  return {
    object: g,
    tick: (t, dt, ctx) => {
      retarget -= dt;
      if (retarget <= 0) {
        retarget = 2 + rand() * 3;
        if (ctx.waterSpots.length && rand() < 0.8) {
          anchor.copy(ctx.pick(ctx.waterSpots));
        } else {
          anchor.set((rand() - 0.5) * 60, 0, (rand() - 0.5) * 60);
          anchor.y = ctx.groundAt(anchor.x, anchor.z) + 0.8;
        }
      }
      const tt = t * 2.2 + phase;
      const px = anchor.x + Math.sin(tt * 2.1) * 2.4;
      const pz = anchor.z + Math.cos(tt * 1.7) * 2.4;
      const py = anchor.y + 0.7 + Math.sin(tt * 3.1) * 0.35;
      g.position.set(px, py, pz);
      const vx = Math.cos(tt * 2.1) * 2.1;
      const vz = -Math.sin(tt * 1.7) * 1.7;
      g.rotation.y = Math.atan2(vx, vz);
      g.rotation.z = Math.cos(tt * 2.1) * 0.3;
      const blur = Math.sin(t * 70 + phase) * 0.5;
      wings.forEach((w, i) => (w.rotation.x = (i < 2 ? 0.15 : -0.15) + blur * (i % 2 ? 1 : -1)));
    },
  };
}

/** Ladybug — sits on a flower, then hops to another. */
export function makeLadybug(rand: () => number): Creature {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#d9382c', roughness: 0.35 }),
  );
  shell.scale.set(1, 0.7, 1.2);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ color: '#222' }));
  head.position.z = 0.11;
  head.position.y = 0.01;
  const dotMat = new THREE.MeshStandardMaterial({ color: '#1c1c1c' });
  for (let i = 0; i < 5; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), dotMat);
    dot.position.set((rand() - 0.5) * 0.1, 0.055, (rand() - 0.5) * 0.12);
    g.add(dot);
  }
  g.add(shell, head);

  const pos = new THREE.Vector3();
  const target = new THREE.Vector3();
  let state: 'sit' | 'hop' = 'sit';
  let timer = 2 + rand() * 5;
  const hopT = { v: 0 };
  const from = new THREE.Vector3();

  const pick = (ctx: CreatureContext) => {
    if (ctx.flowerSpots.length) {
      target.copy(ctx.pick(ctx.flowerSpots));
      target.y += 0.05;
    } else {
      target.set((rand() - 0.5) * 60, ctx.groundAt(0, 0) + 0.1, (rand() - 0.5) * 60);
    }
  };
  let initialized = false;

  return {
    object: g,
    tick: (_t, dt, ctx) => {
      if (!initialized) {
        initialized = true;
        pick(ctx);
        pos.copy(target);
        g.position.copy(pos);
      }
      timer -= dt;
      if (state === 'sit' && timer <= 0) {
        state = 'hop';
        hopT.v = 0;
        from.copy(pos);
        pick(ctx);
      } else if (state === 'hop') {
        hopT.v = Math.min(1, hopT.v + dt * 2.4);
        const e = hopT.v;
        pos.lerpVectors(from, target, e);
        pos.y += Math.sin(e * Math.PI) * 0.9;
        g.rotation.y = Math.atan2(target.x - from.x, target.z - from.z);
        if (e >= 1) {
          state = 'sit';
          timer = 3 + rand() * 6;
          pos.copy(target);
        }
      }
      g.position.copy(pos);
      g.rotation.x = state === 'hop' ? Math.sin(hopT.v * Math.PI) * 0.4 : 0;
    },
  };
}

/** Bird — simple circling silhouette with flapping wings. */
export function makeBird(rand: () => number, color = '#4a4a55'): Creature {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 6), mat);
  body.rotation.x = Math.PI / 2;
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.22), mat);
  wl.geometry.translate(0.35, 0, 0);
  const wr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.22), mat);
  wr.geometry.translate(-0.35, 0, 0);
  wl.position.y = 0.03;
  wr.position.y = 0.03;
  g.add(body, wl, wr);

  const cx = (rand() - 0.5) * 120;
  const cz = (rand() - 0.5) * 120;
  const r = 18 + rand() * 30;
  const h = 26 + rand() * 22;
  const speed = 0.12 + rand() * 0.1;
  const phase = rand() * Math.PI * 2;
  const dir = rand() < 0.5 ? 1 : -1;

  return {
    object: g,
    tick: (t) => {
      const a = t * speed * dir + phase;
      g.position.set(cx + Math.cos(a) * r, h + Math.sin(t * 0.4 + phase) * 3, cz + Math.sin(a) * r);
      g.rotation.y = -a * dir + (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      g.rotation.z = dir * 0.25;
      const flap = Math.sin(t * 9 + phase) * 0.7;
      wl.rotation.z = flap;
      wr.rotation.z = -flap;
    },
  };
}

/* ------------------------------ fairytale bits ------------------------------- */

/** A storybook castle — keep, four towers, conical roofs, flags and a glowing door. */
export function makeCastle(): THREE.Group {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#e8d9c4', roughness: 0.9 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: '#c9b89e', roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#b8574f', roughness: 0.8 });
  const roofMat2 = new THREE.MeshStandardMaterial({ color: '#8f6bb5', roughness: 0.8 });
  const wood = new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.9 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d4a853', roughness: 0.4, metalness: 0.5 });

  // keep — grand two-tier hall
  const keep = new THREE.Mesh(new THREE.BoxGeometry(9.5, 8, 8), stone);
  keep.position.y = 4;
  keep.castShadow = true;
  g.add(keep);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.4, 6), stoneDark);
  upper.position.y = 9.4;
  upper.castShadow = true;
  g.add(upper);
  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.6, 4), roofMat);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.position.y = 12.4;
  upperRoof.castShadow = true;
  g.add(upperRoof);

  // banners on the keep front
  const bannerCols = ['#ff8fb8', '#ffd166', '#8b95f0', '#5fe0c0'];
  bannerCols.forEach((c, i) => {
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.4), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide }));
    banner.position.set(-3 + i * 2, 6.4, 4.05);
    g.add(banner);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 5), wood);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(-3 + i * 2, 7.7, 4.05);
    g.add(rod);
  });

  // battlements along keep top
  for (let i = 0; i < 8; i++) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.5), stoneDark);
    merlon.position.set(-3.9 + i * 1.1, 8.4, 4.05);
    g.add(merlon);
    const merlon2 = merlon.clone();
    merlon2.position.z = -4.05;
    g.add(merlon2);
  }

  // corner towers — six around the walls
  const towerPos: [number, number][] = [[-6, -5.5], [6, -5.5], [-6, 5.5], [6, 5.5], [0, -6.8], [0, 6.8]];
  towerPos.forEach(([x, z], i) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 11, 10), stone);
    tower.position.set(x, 5.5, z);
    tower.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4, 10), i % 2 ? roofMat2 : roofMat);
    roof.position.set(x, 13, z);
    roof.castShadow = true;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), gold);
    finial.position.set(x, 15.3, z);
    g.add(tower, roof, finial);
    // flag on every tower
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 5), wood);
    pole.position.set(x, 16.4, z);
    const flag = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.3, 4), new THREE.MeshStandardMaterial({ color: bannerCols[i % 4], side: THREE.DoubleSide }));
    flag.rotation.z = -Math.PI / 2;
    flag.position.set(x + 0.65, 17.2, z);
    g.add(pole, flag);
  });

  // grand door (front, +z face)
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4, 0.35), wood);
  door.position.set(0, 2, 4.05);
  g.add(door);
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.35, 12, 1, false, 0, Math.PI), stoneDark);
  arch.rotation.z = Math.PI / 2;
  arch.rotation.y = Math.PI / 2;
  arch.position.set(0, 4.1, 4.05);
  g.add(arch);

  // glowing windows
  const winMat = new THREE.MeshBasicMaterial({ color: '#ffd98a' });
  [[-2.6, 5.6, 4.06], [2.6, 5.6, 4.06], [-3.4, 3, 4.06], [3.4, 3, 4.06], [-1.4, 7.2, 4.06], [1.4, 7.2, 4.06]].forEach(([x, y, z]) => {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), winMat);
    win.position.set(x, y, z);
    g.add(win);
  });
  // tower windows
  towerPos.forEach(([x, z]) => {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.7), winMat);
    const off = 2.15;
    win.position.set(x, 7, z + (z > 0 ? off : -off));
    if (z < 0) win.rotation.y = Math.PI;
    g.add(win);
  });

  // steps up to the door
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.6 - i * 0.5, 0.25, 1.2), stoneDark);
    step.position.set(0, 0.12 + i * 0.25, 5 + i * 1);
    g.add(step);
  }
  return g;
}

/** A glowing fairy portal — ring + shimmering disc + halo sprite. */
export function makePortal(accent = '#ffd166'): Creature {
  const g = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 1.6,
    roughness: 0.3,
    metalness: 0.6,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.14, 10, 28), ringMat);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.05, 8, 24), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 0.9 }));
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.58, 28),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
  );
  const glow = makeSunGlow();
  glow.scale.setScalar(9);
  glow.material.color = new THREE.Color(accent);
  glow.material.opacity = 0.5;
  // little stone feet
  const footMat = new THREE.MeshStandardMaterial({ color: '#9a8f80', roughness: 1 });
  const f1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 7), footMat);
  f1.position.set(-1.9, 0.25, 0);
  const f2 = f1.clone();
  f2.position.x = 1.9;
  g.add(ring, ring2, disc, glow, f1, f2);
  const phase = Math.random() * Math.PI * 2;
  return {
    object: g,
    tick: (t) => {
      ring.rotation.z = t * 0.8 + phase;
      ring2.rotation.z = -t * 1.1 + phase;
      const pulse = 1 + Math.sin(t * 2.4 + phase) * 0.05;
      disc.scale.setScalar(pulse);
      glow.material.opacity = 0.4 + Math.sin(t * 2.4 + phase) * 0.12;
    },
  };
}
