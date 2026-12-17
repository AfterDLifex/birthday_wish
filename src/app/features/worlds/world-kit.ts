import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { Water } from 'three/addons/objects/Water.js';
import type { Creature, CreatureContext } from './world.models';
import { getWorldTextures, SHARED_TEXTURES } from './world-textures';

export {
  makeCastle,
  tickCastle,
  makeStoneBridge,
  makePortal,
  makeWanderer,
  makeCloud,
  makeSunGlow,
} from './world-landmarks';

export interface WorldEnvUniforms {
  time: { value: number };
  playerPos: { value: THREE.Vector3 };
}

export function createEnvUniforms(): WorldEnvUniforms {
  return {
    time: { value: 0 },
    playerPos: { value: new THREE.Vector3(0, 0, 12) },
  };
}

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

/* ------------------------------- simplex noise ------------------------------- */

/** Smooth 2D simplex noise in [-1, 1]. */
export function makeNoise2D(seed = 1): (x: number, y: number) => number {
  const rand = mulberry32(seed * 48271 + 17);
  const simplex = new SimplexNoise({ random: rand });
  return (x, y) => simplex.noise(x, y);
}

/** Fractal brownian motion — layered simplex noise for natural terrain. */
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

/** Ridged multifractal noise in [0, 1] — sharp alpine peaks & granite ridges. */
export function makeRidgedFbm(seed = 1, octaves = 5): (x: number, y: number) => number {
  const n = makeNoise2D(seed);
  return (x, y) => {
    let amp = 0.5;
    let freq = 1;
    let sum = 0;
    let weight = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      let signal = 1 - Math.abs(n(x * freq, y * freq));
      signal = signal * signal * weight;
      weight = Math.max(0, Math.min(1, signal * 1.8));
      sum += signal * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.12;
    }
    return sum / (norm || 1);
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

/**
 * Builds a photorealistic heightfield mesh with slope-aware biome vertex coloring
 * and world-space multi-scale PBR grass / granite rock / alpine snow splatting.
 */
export function buildTerrain(opts: TerrainOptions): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(opts.size, opts.size, opts.segments, opts.segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes['position'] as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, opts.heightAt(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();

  // Tile terrain UV every ~6m so grass/earth normal map stays crisp at human scale
  const uv = geo.attributes['uv'] as THREE.BufferAttribute;
  const uvScale = opts.size / 6;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale);
  }

  const norm = geo.attributes['normal'] as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color(opts.lowColor);
  const cDry = new THREE.Color('#7c9a55');
  const cHigh = new THREE.Color(opts.highColor);
  const cRock = new THREE.Color('#6f747d');
  const cSnow = new THREE.Color('#f4f7fb');
  const rockStart = opts.rockStart ?? 15;
  const snowStart = opts.snowStart ?? 40;
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const slopeY = norm.getY(i); // 1 = flat, 0 = vertical cliff
    const nVal = opts.meadowNoise ? opts.meadowNoise(x * 0.04, z * 0.04) : 0;

    // cliff exposure on steep slopes even at mid elevation
    const cliffBlend = THREE.MathUtils.smoothstep(0.84 - slopeY, 0.02, 0.24);
    const altRock = THREE.MathUtils.smoothstep(y + nVal * 3.5, rockStart - 2, rockStart + 12);
    const snowCap = THREE.MathUtils.smoothstep(y + nVal * 4, snowStart - 4, snowStart + 16) * THREE.MathUtils.smoothstep(slopeY, 0.45, 0.78);

    tmp.copy(cLow).lerp(cDry, Math.max(0, nVal * 0.55 + 0.2));
    tmp.lerp(cRock, Math.max(cliffBlend * 0.9, altRock * 0.85));
    tmp.lerp(cHigh, altRock * 0.35 * (1 - snowCap));
    tmp.lerp(cSnow, snowCap);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const tex = getWorldTextures();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0,
    normalMap: tex.grass.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms['uGrassMap'] = { value: tex.grass.map };
    shader.uniforms['uRockMap'] = { value: tex.rock.map };
    shader.uniforms['uSnowMap'] = { value: tex.snow.map };
    shader.uniforms['uRockStart'] = { value: rockStart };
    shader.uniforms['uSnowStart'] = { value: snowStart };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uGrassMap;
        uniform sampler2D uRockMap;
        uniform sampler2D uSnowMap;
        uniform float uRockStart;
        uniform float uSnowStart;
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 uvMicro = vTerrainWorldPos.xz * 0.16;
        vec2 uvMacro = vTerrainWorldPos.xz * 0.037;
        vec3 gTex = mix(texture2D(uGrassMap, uvMicro).rgb, texture2D(uGrassMap, uvMacro).rgb, 0.4);
        vec3 rTex = mix(texture2D(uRockMap, uvMicro * 0.8).rgb, texture2D(uRockMap, uvMacro * 0.9).rgb, 0.45);
        vec3 sTex = texture2D(uSnowMap, uvMicro * 0.7).rgb;

        float slopeRock = smoothstep(0.84, 0.62, vTerrainWorldNormal.y);
        float altRock = smoothstep(uRockStart - 2.0, uRockStart + 12.0, vTerrainWorldPos.y);
        float rockMask = clamp(max(slopeRock, altRock), 0.0, 1.0);
        float snowMask = smoothstep(uSnowStart - 4.0, uSnowStart + 14.0, vTerrainWorldPos.y) * smoothstep(0.45, 0.78, vTerrainWorldNormal.y);

        vec3 detail = mix(gTex * 1.15, rTex * 1.12, rockMask);
        detail = mix(detail, sTex * 1.05, snowMask);
        diffuseColor.rgb *= mix(vec3(1.0), detail, 0.58);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float snowRough = smoothstep(uSnowStart, uSnowStart + 14.0, vTerrainWorldPos.y) * smoothstep(0.5, 0.8, vTerrainWorldNormal.y);
        roughnessFactor = mix(roughnessFactor, 0.58, snowRough);`,
      );
  };
  mat.customProgramCacheKey = () => 'terrain-triband-v1';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function buildRibbonGeometry(points: readonly { x: number; z: number }[], y: number, width: number): THREE.BufferGeometry {
  const verts: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const half = width / 2;
  let distAcc = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (i > 0) distAcc += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
    const q = points[Math.min(i + 1, points.length - 1)];
    const o = points[Math.max(i - 1, 0)];
    let dx = q.x - o.x;
    let dz = q.z - o.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const px = -dz;
    const pz = dx;
    verts.push(p.x + px * half, y, p.z + pz * half, p.x - px * half, y, p.z - pz * half);
    uvs.push(0, distAcc * 0.25, 1, distAcc * 0.25);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** A contoured terrain-following ribbon (stone/cobble paths or fallback water). */
export function buildWaterRibbon(
  points: readonly { x: number; z: number }[],
  y: number,
  width: number,
  color: THREE.ColorRepresentation = '#3f9fd8',
): THREE.Mesh {
  const geo = buildRibbonGeometry(points, y, width);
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

/** Builds a cobble/flagstone garden path mesh draped seamlessly over terrain. */
export function buildCobblePath(
  points: readonly { x: number; z: number }[],
  width: number,
  groundAt: (x: number, z: number) => number,
): THREE.Mesh {
  const tex = getWorldTextures();
  const geo = buildRibbonGeometry(points, 0, width);
  const pos = geo.attributes['position'] as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, groundAt(pos.getX(i), pos.getZ(i)) + 0.055);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: '#e6d8c3',
    map: tex.cobble.map,
    normalMap: tex.cobble.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: tex.cobble.roughnessMap,
    roughness: 0.88,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Real-time planar-reflective, normal-mapped Water surface for the mountain brook.
 * Rotates geometry into XY so Water.js's (0,0,1) mirror plane aligns with world +Y.
 */
export function buildRealisticWater(
  points: readonly { x: number; z: number }[],
  y: number,
  width: number,
  sunDirection: THREE.Vector3,
  res = 512,
): Water {
  const geo = buildRibbonGeometry(points, 0, width);
  geo.rotateX(Math.PI / 2);
  const tex = getWorldTextures();
  const water = new Water(geo, {
    textureWidth: res,
    textureHeight: res,
    waterNormals: tex.waterNormals,
    sunDirection: sunDirection.clone().normalize(),
    sunColor: 0xfff0cc,
    waterColor: 0x2e8fd0,
    distortionScale: 2.2,
    fog: true,
    alpha: 1.0,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.y = y;
  return water;
}

/* --------------------------------- flowers ---------------------------------- */

export type FlowerStyle = 'ring' | 'cup' | 'spike' | 'disc';

export interface FlowerType {
  id: string;
  style: FlowerStyle;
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
  { id: 'rose', style: 'cup', petalColors: ['#d6336c', '#c2255c', '#e85d9e', '#a61e4d', '#f284b6'], centerColor: '#8a5a2b', petalCount: 9, petalLength: 0.21, petalWidth: 0.145, headSize: 0.18, stemHeight: [0.55, 0.88] },
  { id: 'daisy', style: 'ring', petalColors: ['#ffffff', '#fff8ec', '#ffeef4'], centerColor: '#f5a623', petalCount: 18, petalLength: 0.24, petalWidth: 0.052, headSize: 0.11, stemHeight: [0.38, 0.65] },
  { id: 'lavender', style: 'spike', petalColors: ['#7c5cbf', '#8a63d2', '#6a4bb0', '#9b7ede'], centerColor: '#4e7a3a', petalCount: 22, petalLength: 0.06, petalWidth: 0.045, headSize: 0.16, stemHeight: [0.58, 0.95] },
  { id: 'tulip', style: 'cup', petalColors: ['#ff7a59', '#ff9e6d', '#e85d9e', '#ffd166', '#ff5d8f'], centerColor: '#fff3d6', petalCount: 6, petalLength: 0.21, petalWidth: 0.14, headSize: 0.16, stemHeight: [0.45, 0.72] },
  { id: 'sunflower', style: 'disc', petalColors: ['#ffcf3f', '#ffc93c', '#ffb52e'], centerColor: '#4a2b13', petalCount: 22, petalLength: 0.31, petalWidth: 0.055, headSize: 0.18, stemHeight: [1.1, 1.75] },
];

/**
 * Single sculpted botanical petal: tapered tip, cupped cross-section, gentle midrib arch,
 * and baked root-to-tip gradient so instance tinting preserves natural shading.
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
    const halfW = wid * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(u * 1.12, 1))), 0.72) * (1 - u * 0.12);
    for (let iv = 0; iv <= NV; iv++) {
      const v = (iv / NV) * 2 - 1;
      const x = v * halfW;
      const y = u * len;
      const z = curl * len * (v * v * 0.55 + Math.sin(u * Math.PI) * 0.18) + u * u * len * curl * 0.35;
      positions.push(x, y, z);
      uvs.push(iv / NV, u);
      const shade = 0.65 + u * 0.45;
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

function mergeAll(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  geos.forEach((g) => g.dispose());
  return merged!;
}

function flowerHeadParts(type: FlowerType, rand: () => number): { petals: THREE.BufferGeometry; center: THREE.BufferGeometry } {
  const R = type.headSize;
  const parts: THREE.BufferGeometry[] = [];

  const addPetal = (angle: number, tilt: number, ringR: number, len: number, wid: number, curl: number, yBase = 0) => {
    const petal = petalGeometry(len, wid, curl);
    const ja = angle + (rand() - 0.5) * 0.14;
    const jt = tilt + (rand() - 0.5) * 0.16;
    petal.rotateX(-Math.PI / 2 + jt);
    petal.rotateY(ja);
    petal.translate(Math.cos(ja) * ringR, yBase + len * 0.35, Math.sin(ja) * ringR);
    parts.push(petal);
  };

  if (type.style === 'spike') {
    // True whorled lavender spike: 22 clustered florets spiraling up the stem
    const count = 22;
    const golden = 2.39996;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const ang = i * golden;
      const rad = R * (0.34 - t * 0.16);
      const floret = new THREE.SphereGeometry(R * (0.24 - t * 0.08), 6, 5);
      floret.scale(0.8, 1.35, 0.8);
      floret.rotateZ(0.35);
      floret.rotateY(ang);
      floret.translate(Math.cos(ang) * rad, R * 0.25 + t * R * 2.1, Math.sin(ang) * rad);
      const shade = 0.78 + t * 0.28;
      paintGeometry(floret, new THREE.Color(shade, shade, shade));
      parts.push(floret);
    }
  } else {
    const ringR = R * 0.5;
    if (type.style === 'ring') {
      for (let i = 0; i < type.petalCount; i++) {
        const a = (i / type.petalCount) * Math.PI * 2;
        addPetal(a, 1.12, ringR * 0.4, type.petalLength, type.petalWidth * 0.56, 0.48);
      }
    } else if (type.style === 'cup') {
      // Three lush concentric whorls for roses/tulips
      for (let i = 0; i < type.petalCount; i++) {
        const a = (i / type.petalCount) * Math.PI * 2;
        addPetal(a, 0.68, ringR * 0.52, type.petalLength, type.petalWidth, 0.88);
      }
      const mid = Math.max(5, Math.round(type.petalCount * 0.72));
      for (let i = 0; i < mid; i++) {
        const a = ((i + 0.5) / mid) * Math.PI * 2;
        addPetal(a, 0.36, ringR * 0.34, type.petalLength * 0.74, type.petalWidth * 0.88, 1.05, 0.015);
      }
      if (type.id === 'rose') {
        for (let i = 0; i < 4; i++) {
          const a = ((i + 0.25) / 4) * Math.PI * 2;
          addPetal(a, 0.14, ringR * 0.16, type.petalLength * 0.5, type.petalWidth * 0.75, 1.25, 0.03);
        }
      }
    } else {
      // Sunflower: double overlapping ring of ray petals
      for (let i = 0; i < type.petalCount; i++) {
        const a = (i / type.petalCount) * Math.PI * 2;
        addPetal(a, 1.18, ringR * 0.5, type.petalLength, type.petalWidth * 0.58, 0.4);
      }
      for (let i = 0; i < type.petalCount; i++) {
        const a = ((i + 0.5) / type.petalCount) * Math.PI * 2;
        addPetal(a, 1.08, ringR * 0.46, type.petalLength * 0.9, type.petalWidth * 0.52, 0.48, 0.012);
      }
    }
  }

  const petals = mergeAll(parts);

  // center / disc + calyx sepals
  const centerParts: THREE.BufferGeometry[] = [];
  let heart: THREE.BufferGeometry;
  if (type.style === 'disc') {
    heart = new THREE.CylinderGeometry(R * 0.65, R * 0.68, R * 0.22, 16);
    heart.translate(0, R * 0.35, 0);
  } else if (type.style === 'spike') {
    heart = new THREE.SphereGeometry(R * 0.25, 8, 6);
    heart.translate(0, R * 0.16, 0);
  } else {
    heart = new THREE.SphereGeometry(R * 0.55, 10, 8);
    heart.scale(1, 0.55, 1);
    heart.translate(0, R * 0.3, 0);
  }
  paintGeometry(heart, new THREE.Color(type.centerColor));
  centerParts.push(heart);

  const sepalColor = new THREE.Color('#3b8648');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const sepal = new THREE.ConeGeometry(R * 0.16, R * 0.55, 5);
    sepal.rotateX(Math.PI * 0.62);
    sepal.rotateY(a);
    sepal.translate(Math.cos(a) * R * 0.3, -R * 0.1, Math.sin(a) * R * 0.3);
    paintGeometry(sepal, sepalColor);
    centerParts.push(sepal);
  }

  const center = mergeAll(centerParts);
  return { petals, center };
}

/** Injects GPU wind sway + interactive proximity blooming into flower & grass materials. */
function injectWindAndBloom(mat: THREE.Material, env: WorldEnvUniforms, mode: 'flowerHead' | 'stem' | 'grass'): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms['uTime'] = env.time;
    shader.uniforms['uPlayerPos'] = env.playerPos;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec3 uPlayerPos;
        varying float vBloomGlow;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 instPos = vec3(0.0);
        #ifdef USE_INSTANCING
          instPos = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        float distP = length(instPos.xz - uPlayerPos.xz);
        float nearBloom = 1.0 - smoothstep(1.5, 6.8, distP);
        vBloomGlow = nearBloom;
        float phase = instPos.x * 0.37 + instPos.z * 0.53;
        float gust = sin(uTime * 1.65 + phase) + 0.45 * sin(uTime * 2.9 + instPos.x * 0.8);
        ${
          mode === 'flowerHead'
            ? `
            float breathe = 1.0 + 0.06 * sin(uTime * 1.35 + phase) + nearBloom * 0.22;
            transformed.xz *= breathe;
            transformed.y += nearBloom * 0.045;
            transformed.x += gust * 0.025;
            transformed.z += cos(uTime * 1.4 + phase) * 0.02;
            `
            : mode === 'stem'
            ? `
            float hFactor = clamp(position.y, 0.0, 1.0);
            transformed.x += gust * 0.032 * hFactor * hFactor;
            transformed.z += cos(uTime * 1.4 + phase) * 0.022 * hFactor * hFactor;
            `
            : `
            float bend = clamp(position.y / 0.55, 0.0, 1.0);
            transformed.x += gust * 0.095 * bend * bend;
            transformed.z += cos(uTime * 1.45 + phase * 1.2) * 0.055 * bend * bend;
            `
        }`,
      );

    if (mode === 'flowerHead') {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vBloomGlow;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * (0.12 + vBloomGlow * 0.32);`,
        );
    }
  };
  mat.customProgramCacheKey = () => `wind-bloom-${mode}-v1`;
}

export interface ScatterResult {
  headPositions: THREE.Vector3[];
  count: number;
}

export interface ScatterFlowersOptions {
  type: FlowerType;
  count: number;
  rand: () => number;
  place: () => { x: number; z: number } | null;
  groundAt: (x: number, z: number) => number;
  scale?: [number, number];
  envUniforms?: WorldEnvUniforms;
}

/** Instanced botanical flowers with petal veining, velvet sheen, wind sway, and blooming. */
export function scatterFlowers(scene: THREE.Scene, opts: ScatterFlowersOptions): ScatterResult {
  const tex = getWorldTextures();
  const { petals: petalGeo, center: centerGeo } = flowerHeadParts(opts.type, opts.rand);
  const stemGeo = new THREE.CylinderGeometry(0.02, 0.042, 1, 6);
  stemGeo.translate(0, 0.5, 0);
  const leafGeo = new THREE.SphereGeometry(0.095, 7, 5);
  leafGeo.scale(1.85, 0.22, 0.75);

  const petalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    map: opts.type.style === 'spike' ? undefined : tex.petal.map,
    normalMap: opts.type.style === 'spike' ? undefined : tex.petal.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.58,
    metalness: 0,
    sheen: 0.85,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#fff4f8'),
    side: THREE.DoubleSide,
  });

  const centerMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: opts.type.style === 'disc' ? tex.sunflowerDisc : undefined,
    roughness: 0.82,
    metalness: 0,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: opts.type.stemColor ?? '#3b8848',
    roughness: 0.9,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#46974b',
    normalMap: tex.petal.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.82,
  });

  if (opts.envUniforms) {
    injectWindAndBloom(petalMat, opts.envUniforms, 'flowerHead');
    injectWindAndBloom(centerMat, opts.envUniforms, 'flowerHead');
    injectWindAndBloom(stemMat, opts.envUniforms, 'stem');
  }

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
  const [sMin, sMax] = opts.scale ?? [0.85, 1.45];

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

    s.set(sc, h * sc, sc);
    p.set(spot.x, gy - 0.02, spot.z);
    m.compose(p, q, s);
    stems.setMatrixAt(placed, m);

    const leafY = gy + h * sc * (0.35 + opts.rand() * 0.3);
    const leafA = yaw + Math.PI / 2 + (opts.rand() - 0.5);
    e.set(0.3, leafA, 0);
    q.setFromEuler(e);
    s.set(sc * 1.4, sc, sc * 1.4);
    p.set(spot.x + Math.cos(leafA) * 0.06 * sc, leafY, spot.z + Math.sin(leafA) * 0.06 * sc);
    m.compose(p, q, s);
    leaves.setMatrixAt(placed, m);

    e.set(lean, yaw, lean * 0.7);
    q.setFromEuler(e);
    const headScale = sc * (0.85 + opts.rand() * 0.4);
    s.set(headScale, headScale, headScale);
    // track the leaning stem tip and sink the head into it so they connect
    const hx = spot.x + Math.sin(lean) * h * sc * 0.85;
    const hz = spot.z + Math.sin(lean * 0.7) * h * sc * 0.85;
    const hy = gy + h * sc - opts.type.headSize * headScale * 0.9;
    p.set(hx, hy, hz);
    m.compose(p, q, s);
    heads.setMatrixAt(placed, m);
    centers.setMatrixAt(placed, m);

    const petal = opts.type.petalColors[Math.floor(opts.rand() * opts.type.petalColors.length)];
    col.set(petal);
    col.offsetHSL(0, (opts.rand() - 0.5) * 0.08, (opts.rand() - 0.5) * 0.07);
    heads.setColorAt(placed, col);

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

function makeGrassTuftGeometry(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const blade = new THREE.ConeGeometry(0.032, 0.58, 3);
    blade.scale(1.6, 1, 0.35);
    blade.translate(0, 0.28, 0);
    blade.rotateZ(0.12);
    blade.rotateY(a);
    blade.translate(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04);
    blades.push(blade);
  }
  return mergeAll(blades);
}

/** Instanced curved grass blade tufts swaying in real-time wind waves. */
export function scatterGrass(
  scene: THREE.Scene,
  opts: {
    count: number;
    rand: () => number;
    place: () => { x: number; z: number } | null;
    groundAt: (x: number, z: number) => number;
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
    envUniforms?: WorldEnvUniforms;
  },
): void {
  const geo = makeGrassTuftGeometry();
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0 });
  if (opts.envUniforms) injectWindAndBloom(mat, opts.envUniforms, 'grass');

  const mesh = new THREE.InstancedMesh(geo, mat, opts.count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();
  let placed = 0;
  let attempts = 0;
  const greens = ['#4b9946', '#58ad55', '#6ebd60', '#3d8b4e', '#86c670'];
  while (placed < opts.count && attempts < opts.count * 20) {
    attempts++;
    const spot = opts.place();
    if (!spot) continue;
    const sc = 0.72 + opts.rand() * 1.15;
    q.setFromEuler(new THREE.Euler((opts.rand() - 0.5) * 0.24, opts.rand() * Math.PI * 2, (opts.rand() - 0.5) * 0.24));
    s.set(sc, sc * (0.75 + opts.rand() * 0.65), sc);
    p.set(spot.x, opts.groundAt(spot.x, spot.z) - 0.03, spot.z);
    m.compose(p, q, s);
    mesh.setMatrixAt(placed, m);
    col.set(greens[Math.floor(opts.rand() * greens.length)]);
    col.offsetHSL(0, 0, (opts.rand() - 0.5) * 0.06);
    mesh.setColorAt(placed, col);
    placed++;
  }
  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
}

/* ---------------------------------- trees ----------------------------------- */

function makeBroadleafParts(): { trunk: THREE.BufferGeometry; foliage: THREE.BufferGeometry } {
  const trunk = new THREE.CylinderGeometry(0.14, 0.34, 2.0, 8);
  trunk.translate(0, 1.0, 0);
  const limbs: THREE.BufferGeometry[] = [trunk];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const b = new THREE.CylinderGeometry(0.06, 0.13, 1.35, 6);
    b.translate(0, 0.65, 0);
    b.rotateZ(0.58);
    b.rotateY(a);
    b.translate(0, 1.65, 0);
    limbs.push(b);
  }
  const trunkGeo = mergeAll(limbs);

  // layered crossed leaf-card clusters for airy dappled sunlight
  const cards: THREE.BufferGeometry[] = [];
  const centers: [number, number, number, number][] = [
    [0, 2.75, 0, 2.6],
    [-0.9, 2.35, 0.5, 1.9],
    [0.95, 2.45, -0.4, 2.0],
    [0.2, 3.35, 0.65, 1.8],
    [-0.45, 3.2, -0.75, 1.75],
  ];
  for (const [cx, cy, cz, sz] of centers) {
    for (let k = 0; k < 3; k++) {
      const card = new THREE.PlaneGeometry(sz, sz);
      card.rotateY((k / 3) * Math.PI);
      card.rotateX((k - 1) * 0.38);
      card.translate(cx, cy, cz);
      cards.push(card);
    }
  }
  return { trunk: trunkGeo, foliage: mergeAll(cards) };
}

function makePineParts(): { trunk: THREE.BufferGeometry; foliage: THREE.BufferGeometry } {
  const trunk = new THREE.CylinderGeometry(0.08, 0.24, 2.8, 7);
  trunk.translate(0, 1.4, 0);

  const boughs: THREE.BufferGeometry[] = [];
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1);
    const y = 1.45 + f * 2.55;
    const w = (1 - f * 0.65) * 2.4;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + t * 0.55;
      const card = new THREE.PlaneGeometry(w, w * 0.95);
      card.rotateX(-0.72);
      card.rotateY(a);
      card.translate(Math.cos(a) * w * 0.16, y, Math.sin(a) * w * 0.16);
      boughs.push(card);
    }
  }
  return { trunk, foliage: mergeAll(boughs) };
}

export interface ScatterTreesOptions {
  rand: () => number;
  place: () => { x: number; z: number } | null;
  groundAt: (x: number, z: number) => number;
  minDist?: number;
  placed: { x: number; z: number }[];
  scale?: [number, number];
}

/** Realistic broadleaf trees with bark PBR trunks + dappled alpha-cutout leaf canopies. */
export function scatterBroadleaf(scene: THREE.Scene, opts: ScatterTreesOptions & { count: number }): void {
  const tex = getWorldTextures();
  const { trunk, foliage } = makeBroadleafParts();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#7a5940',
    map: tex.bark.map,
    normalMap: tex.bark.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: tex.bark.roughnessMap,
    roughness: 0.95,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    map: tex.foliageLeaf,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });

  const trunks = new THREE.InstancedMesh(trunk, trunkMat, opts.count);
  const leaves = new THREE.InstancedMesh(foliage, leafMat, opts.count);
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  leaves.castShadow = true;
  leaves.receiveShadow = true;

  instancePairScatter(
    trunks,
    leaves,
    opts,
    [0x489852, 0x56ab5e, 0x3b864a, 0x6ab85b].map((c) => new THREE.Color(c)),
    (c, r) => c.lerp(new THREE.Color('#95cf6c'), r() * 0.35),
  );
  scene.add(trunks, leaves);
}

/** Realistic alpine pines with bark trunks + layered conifer needle branchlets. */
export function scatterPines(scene: THREE.Scene, opts: ScatterTreesOptions & { count: number }): void {
  const tex = getWorldTextures();
  const { trunk, foliage } = makePineParts();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#6b4d38',
    map: tex.bark.map,
    normalMap: tex.bark.normalMap,
    roughness: 0.95,
  });
  const needleMat = new THREE.MeshStandardMaterial({
    map: tex.pineNeedle,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    roughness: 0.88,
  });

  const trunks = new THREE.InstancedMesh(trunk, trunkMat, opts.count);
  const needles = new THREE.InstancedMesh(foliage, needleMat, opts.count);
  trunks.castShadow = true;
  needles.castShadow = true;
  needles.receiveShadow = true;

  instancePairScatter(
    trunks,
    needles,
    opts,
    [0x35754b, 0x3f8454, 0x2d6442].map((c) => new THREE.Color(c)),
    (c, r) => c.lerp(new THREE.Color('#5a9868'), r() * 0.3),
  );
  scene.add(trunks, needles);
}

function instancePairScatter(
  trunks: THREE.InstancedMesh,
  canopies: THREE.InstancedMesh,
  opts: ScatterTreesOptions & { count: number },
  palette: THREE.Color[],
  tint: (c: THREE.Color, r: () => number) => void,
): void {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();
  const [sMin, sMax] = opts.scale ?? [0.85, 1.9];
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
    q.setFromEuler(new THREE.Euler(0, opts.rand() * Math.PI * 2, (opts.rand() - 0.5) * 0.07));
    s.set(sc * (0.85 + opts.rand() * 0.3), sc, sc * (0.85 + opts.rand() * 0.3));
    p.set(spot.x, opts.groundAt(spot.x, spot.z) - 0.08, spot.z);
    m.compose(p, q, s);
    trunks.setMatrixAt(placed, m);
    canopies.setMatrixAt(placed, m);

    col.copy(palette[Math.floor(opts.rand() * palette.length)]);
    tint(col, opts.rand);
    canopies.setColorAt(placed, col);
    opts.placed.push({ x: spot.x, z: spot.z });
    placed++;
  }
  for (const mesh of [trunks, canopies]) {
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

/** Craggy displaced granite boulders with rock PBR albedo + normal + roughness. */
export function scatterRocks(
  scene: THREE.Scene,
  opts: { count: number; rand: () => number; place: () => { x: number; z: number } | null; groundAt: (x: number, z: number) => number; scale?: [number, number] },
): void {
  const tex = getWorldTextures();
  const geo = new THREE.IcosahedronGeometry(0.55, 2);
  const pos = geo.attributes['position'] as THREE.BufferAttribute;
  const n3 = makeNoise2D(77);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const d = 1 + n3(x * 2.4 + y, z * 2.4 - y) * 0.28;
    pos.setXYZ(i, x * d, y * d * 0.85, z * d);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: '#b4bac2',
    map: tex.rock.map,
    normalMap: tex.rock.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: tex.rock.roughnessMap,
    roughness: 0.9,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, opts.count);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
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
    s.set(sc * (0.8 + opts.rand() * 0.5), sc * (0.55 + opts.rand() * 0.45), sc * (0.8 + opts.rand() * 0.5));
    p.set(spot.x, opts.groundAt(spot.x, spot.z) + sc * 0.06, spot.z);
    m.compose(p, q, s);
    mesh.setMatrixAt(placed, m);
    col.set('#adb3bc').offsetHSL(0, 0, (opts.rand() - 0.5) * 0.12);
    mesh.setColorAt(placed, col);
    placed++;
  }
  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
}

/* ------------------------------- particles ---------------------------------- */

export interface PollenOptions {
  count: number;
  area: number;
  color?: string;
  size?: number;
  opacity?: number;
  fall?: boolean;
}

/** Soft textured pollen motes or drifting rose petals. */
export function makePollen(rand: () => number, opts: PollenOptions): { points: THREE.Points; tick: (t: number, dt?: number) => void } {
  const tex = getWorldTextures();
  const { count, area } = opts;
  const pos = new Float32Array(count * 3);
  const seedArr = new Float32Array(count);
  const top = opts.fall ? 9.5 : 7.5;
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rand() - 0.5) * area;
    pos[i * 3 + 1] = rand() * top + 0.3;
    pos[i * 3 + 2] = (rand() - 0.5) * area;
    seedArr[i] = rand() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: opts.fall ? tex.petalParticle : tex.softGlow,
    color: opts.color ?? '#fff3c4',
    size: opts.size ?? (opts.fall ? 0.24 : 0.18),
    transparent: true,
    opacity: opts.opacity ?? 0.78,
    alphaTest: 0.05,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  const tick = (t: number, dt = 0.016) => {
    const p = geo.attributes['position'] as THREE.BufferAttribute;
    const fallSpeed = opts.fall ? 0.38 : 0;
    for (let i = 0; i < count; i++) {
      const s = seedArr[i];
      p.setX(i, p.getX(i) + Math.sin(t * 0.65 + s) * 0.007 * dt * 60);
      p.setZ(i, p.getZ(i) + Math.cos(t * 0.55 + s * 0.6) * 0.007 * dt * 60);
      const vy = opts.fall ? -fallSpeed * (0.6 + 0.4 * Math.sin(s)) : 0.11 + Math.cos(t * 0.4 + s * 1.7) * 0.05;
      p.setY(i, p.getY(i) + vy * dt);
      if (opts.fall ? p.getY(i) < 0.15 : p.getY(i) > top + 1) p.setY(i, opts.fall ? top : 0.4);
    }
    p.needsUpdate = true;
  };
  return { points, tick };
}

/* ------------------------------- insects & birds ---------------------------- */

function butterflyWingMesh(w: number, l: number, color: string, opacity = 0.92): THREE.Mesh {
  const tex = getWorldTextures().butterflyWing;
  const geo = new THREE.PlaneGeometry(w, l);
  geo.rotateX(-Math.PI / 2);
  geo.translate(w / 2, 0, 0);
  const mat = new THREE.MeshPhysicalMaterial({
    map: tex,
    color,
    transparent: true,
    opacity,
    alphaTest: 0.18,
    side: THREE.DoubleSide,
    roughness: 0.35,
    iridescence: 0.65,
    iridescenceIOR: 1.35,
  });
  return new THREE.Mesh(geo, mat);
}

/** Realistic butterfly with veined iridescent wings & delicate antennae. */
export function makeButterfly(rand: () => number, palette: string[]): Creature {
  const color = palette[Math.floor(rand() * palette.length)];
  const accent = palette[Math.floor(rand() * palette.length)];
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#2b1f18', roughness: 0.65 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.16, 4, 8), bodyMat);
  body.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), bodyMat);
  head.position.z = 0.1;
  g.add(body, head);

  for (const side of [-1, 1]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.08, 4), bodyMat);
    ant.position.set(side * 0.02, 0.03, 0.13);
    ant.rotation.set(0.6, 0, -side * 0.35);
    g.add(ant);
  }

  const wl = butterflyWingMesh(0.24, 0.18, color);
  const wr = butterflyWingMesh(0.24, 0.18, accent);
  wr.rotation.y = Math.PI;
  const wl2 = butterflyWingMesh(0.15, 0.13, color, 0.88);
  wl2.position.set(0, 0.015, -0.05);
  const wr2 = butterflyWingMesh(0.15, 0.13, accent, 0.88);
  wr2.position.set(0, 0.015, -0.05);
  wr2.rotation.y = Math.PI;
  g.add(wl, wr, wl2, wr2);

  const phase = rand() * Math.PI * 2;
  const speed = 0.5 + rand() * 0.5;
  const amp = 1.2 + rand() * 1.6;
  const anchor = new THREE.Vector3();
  let retarget = 0;
  const current = new THREE.Vector3();

  return {
    object: g,
    tick: (t, dt, ctx) => {
      retarget -= dt;
      if (retarget <= 0) {
        retarget = 4 + rand() * 6;
        if (ctx.flowerSpots.length && rand() < 0.85) {
          anchor.copy(ctx.pick(ctx.flowerSpots));
          anchor.y += 0.65 + rand() * 1.3;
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
      const vx = Math.cos(tt * 1.7) * 1.7;
      const vz = -Math.sin(tt * 1.3) * 1.3;
      if (Math.abs(vx) + Math.abs(vz) > 0.01) {
        g.rotation.y = Math.atan2(vx, vz);
        g.rotation.z = Math.sin(tt * 2.3) * 0.25;
      }
      const flap = Math.sin(t * 22 + phase) * 0.92;
      wl.rotation.z = flap;
      wr.rotation.z = -flap;
      wl2.rotation.z = flap * 0.8;
      wr2.rotation.z = -flap * 0.8;
    },
  };
}

let cachedBeeTex: THREE.CanvasTexture | null = null;
function getBeeStripeTex(): THREE.CanvasTexture {
  if (cachedBeeTex) return cachedBeeTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2be29';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#241e18';
  for (const y of [10, 28, 46]) ctx.fillRect(0, y, 64, 10);
  cachedBeeTex = new THREE.CanvasTexture(c);
  cachedBeeTex.colorSpace = THREE.SRGBColorSpace;
  SHARED_TEXTURES.add(cachedBeeTex);
  return cachedBeeTex;
}

/** Fuzzy striped bumblebee visiting flowers. */
export function makeBee(rand: () => number): Creature {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 12, 10),
    new THREE.MeshPhysicalMaterial({ map: getBeeStripeTex(), roughness: 0.72, sheen: 0.5 }),
  );
  body.scale.set(1, 0.9, 1.38);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), new THREE.MeshStandardMaterial({ color: '#221c18', roughness: 0.6 }));
  head.position.z = 0.145;
  const wingGeo = new THREE.PlaneGeometry(0.18, 0.1);
  wingGeo.rotateX(-Math.PI / 2);
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: '#e8f5ff',
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    iridescence: 0.7,
  });
  const w1 = new THREE.Mesh(wingGeo, wingMat);
  w1.position.set(0.08, 0.09, 0);
  const w2 = new THREE.Mesh(wingGeo, wingMat);
  w2.position.set(-0.08, 0.09, 0);
  const sting = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.08, 6), new THREE.MeshStandardMaterial({ color: '#221c18' }));
  sting.rotation.x = -Math.PI / 2;
  sting.position.z = -0.175;
  g.add(body, head, w1, w2, sting);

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

/** Iridescent dragonfly skimming low over the brook. */
export function makeDragonfly(rand: () => number): Creature {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: '#20959a',
    roughness: 0.25,
    metalness: 0.45,
    iridescence: 0.9,
  });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.52, 4, 8), bodyMat);
  body.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), new THREE.MeshStandardMaterial({ color: '#146266', roughness: 0.25 }));
  head.position.z = 0.3;
  const wingGeo = new THREE.PlaneGeometry(0.56, 0.095);
  wingGeo.rotateX(-Math.PI / 2);
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: '#d8f4ff',
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    iridescence: 0.85,
  });
  const wings: THREE.Mesh[] = [];
  for (const [x, z] of [[0.14, 0.12], [-0.14, 0.12], [0.14, -0.12], [-0.14, -0.12]] as const) {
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

/** Glossy clearcoated ladybug resting and hopping between flower heads. */
export function makeLadybug(rand: () => number): Creature {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 12, 10),
    new THREE.MeshPhysicalMaterial({ color: '#d93226', roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.12 }),
  );
  shell.scale.set(1, 0.7, 1.2);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.4 }));
  head.position.set(0, 0.01, 0.11);
  const dotMat = new THREE.MeshStandardMaterial({ color: '#161616', roughness: 0.35 });
  for (let i = 0; i < 6; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), dotMat);
    dot.position.set((rand() - 0.5) * 0.1, 0.056, (rand() - 0.5) * 0.12);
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

/** Realistic soaring or low-gliding bird with sculpted head, beak, tail fan, and feather-contoured wings. */
export function makeBird(rand: () => number, color = '#4a4a55', low = false): Creature {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.72, sheen: 0.45, side: THREE.DoubleSide });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#ece6dc', roughness: 0.85 });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#d89b38', roughness: 0.45 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mat);
  body.scale.set(0.85, 0.85, 2.2);
  body.castShadow = true;
  const breast = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), bellyMat);
  breast.scale.set(0.82, 0.72, 1.8);
  breast.position.set(0, -0.025, 0.03);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 7), mat);
  head.position.set(0, 0.065, 0.23);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 5), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.058, 0.31);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 4), mat);
  tail.rotation.x = Math.PI / 2;
  tail.scale.set(1.3, 1, 0.12);
  tail.position.set(0, 0.02, -0.32);

  // Feather-contoured curved wings (inner + outer tip)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.08);
  wingShape.quadraticCurveTo(0.32, 0.16, 0.72, 0.04);
  wingShape.quadraticCurveTo(0.56, -0.14, 0.24, -0.14);
  wingShape.quadraticCurveTo(0.08, -0.12, 0, -0.08);
  wingShape.closePath();
  const wingGeoR = new THREE.ShapeGeometry(wingShape, 8);
  wingGeoR.rotateX(-Math.PI / 2);
  const wingGeoL = wingGeoR.clone();
  wingGeoL.scale(-1, 1, 1);

  const wr = new THREE.Mesh(wingGeoR, mat);
  const wl = new THREE.Mesh(wingGeoL, mat);
  wr.position.set(0.04, 0.04, 0.03);
  wl.position.set(-0.04, 0.04, 0.03);
  wr.castShadow = true;
  wl.castShadow = true;
  g.add(body, breast, head, beak, tail, wl, wr);
  if (low) g.scale.setScalar(0.85);

  const cx = (rand() - 0.5) * (low ? 75 : 125);
  const cz = (rand() - 0.5) * (low ? 75 : 125);
  const r = low ? 10 + rand() * 20 : 20 + rand() * 36;
  const baseH = low ? 4.5 + rand() * 5.5 : 26 + rand() * 24;
  const speed = (low ? 0.22 : 0.12) + rand() * 0.1;
  const phase = rand() * Math.PI * 2;
  const dir = rand() < 0.5 ? 1 : -1;

  return {
    object: g,
    tick: (t, _dt, ctx) => {
      const a = t * speed * dir + phase;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      const groundY = low ? ctx.groundAt(x, z) : 0;
      const y = groundY + baseH + Math.sin(t * 0.55 + phase) * (low ? 1.4 : 3.2);
      g.position.set(x, y, z);
      g.rotation.y = -a * dir + (dir > 0 ? 0 : Math.PI);
      g.rotation.z = dir * 0.24;
      // natural flap-and-glide cadence
      const glideGate = Math.max(0, Math.sin(t * 0.9 + phase) + 0.35);
      const flap = Math.sin(t * 10.5 + phase) * 0.62 * Math.min(1, glideGate);
      wl.rotation.z = -flap;
      wr.rotation.z = flap;
    },
  };
}

/** Realistic grazing & wandering meadow deer with articulated legs, neck, ears, and dappled coat. */
export function makeDeer(rand: () => number, fawn = false): Creature {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshPhysicalMaterial({
    color: fawn ? '#c68854' : '#a86b3e',
    roughness: 0.86,
    sheen: 0.4,
    sheenColor: new THREE.Color('#f2d0b0'),
  });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#ede0cf', roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e1916', roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.72, 6, 12), coatMat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 0.86;
  body.castShadow = true;
  body.receiveShadow = true;

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bellyMat);
  chest.scale.set(0.85, 0.8, 1.4);
  chest.position.set(0, 0.78, 0.05);

  // white cottontail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.2, 6), bellyMat);
  tail.rotation.x = -Math.PI * 0.35;
  tail.position.set(0, 0.95, -0.52);

  // dappled white spots on fawn/doe flanks
  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.025, 5, 4), bellyMat);
    spot.scale.set(0.3, 1, 1);
    spot.position.set(side * 0.22, 0.88 + (rand() - 0.5) * 0.14, (rand() - 0.5) * 0.55);
    g.add(spot);
  }

  // neck & head pivot (lowers down to graze!)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.96, 0.38);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.48, 8), coatMat);
  neck.position.set(0, 0.2, 0.08);
  neck.rotation.x = 0.35;
  neck.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), coatMat);
  head.scale.set(0.85, 0.88, 1.38);
  head.position.set(0, 0.42, 0.2);
  head.castShadow = true;

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), darkMat);
  nose.position.set(0, 0.4, 0.36);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 5), coatMat);
    ear.position.set(side * 0.09, 0.52, 0.12);
    ear.rotation.z = -side * 0.45;
    ear.rotation.x = -0.25;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), darkMat);
    eye.position.set(side * 0.075, 0.45, 0.26);
    neckPivot.add(ear, eye);
  }
  neckPivot.add(neck, head, nose);

  // 4 articulated slender legs
  const legs: THREE.Group[] = [];
  const legCoords: [number, number][] = [
    [-0.14, 0.34],
    [0.14, 0.34],
    [-0.14, -0.34],
    [0.14, -0.34],
  ];
  for (const [lx, lz] of legCoords) {
    const lp = new THREE.Group();
    lp.position.set(lx, 0.74, lz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.032, 0.72, 7), coatMat);
    leg.position.y = -0.36;
    leg.castShadow = true;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.06, 7), darkMat);
    hoof.position.y = -0.71;
    lp.add(leg, hoof);
    g.add(lp);
    legs.push(lp);
  }

  g.add(body, chest, tail, neckPivot);
  if (fawn) g.scale.setScalar(0.74);

  const pos = new THREE.Vector3((rand() - 0.5) * 90, 0, (rand() - 0.5) * 90);
  const target = pos.clone();
  let state: 'walk' | 'graze' = 'graze';
  let timer = 1 + rand() * 4;
  let yaw = rand() * Math.PI * 2;
  const phase = rand() * 10;

  const pickTarget = (ctx: CreatureContext) => {
    for (let k = 0; k < 10; k++) {
      const a = rand() * Math.PI * 2;
      const d = 8 + rand() * 24;
      const nx = THREE.MathUtils.clamp(pos.x + Math.cos(a) * d, ctx.bounds.minX + 10, ctx.bounds.maxX - 10);
      const nz = THREE.MathUtils.clamp(pos.z + Math.sin(a) * d, ctx.bounds.minZ + 10, ctx.bounds.maxZ - 10);
      if (ctx.groundAt(nx, nz) > 0.75 && ctx.groundAt(nx, nz) < 12) {
        target.set(nx, 0, nz);
        return;
      }
    }
  };

  let init = false;
  return {
    object: g,
    tick: (t, dt, ctx) => {
      if (!init) {
        init = true;
        pos.y = ctx.groundAt(pos.x, pos.z);
        g.position.copy(pos);
      }
      timer -= dt;
      if (state === 'graze') {
        neckPivot.rotation.x = THREE.MathUtils.lerp(neckPivot.rotation.x, 0.95 + Math.sin(t * 3 + phase) * 0.14, dt * 3);
        legs.forEach((l) => (l.rotation.x = THREE.MathUtils.lerp(l.rotation.x, 0, dt * 5)));
        if (timer <= 0) {
          pickTarget(ctx);
          state = 'walk';
          timer = 4 + rand() * 5;
        }
      } else {
        neckPivot.rotation.x = THREE.MathUtils.lerp(neckPivot.rotation.x, 0.05 + Math.sin(t * 4 + phase) * 0.05, dt * 4);
        const dx = target.x - pos.x;
        const dz = target.z - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.8 || timer <= 0) {
          state = 'graze';
          timer = 3 + rand() * 5;
        } else {
          const wantYaw = Math.atan2(dx, dz);
          let dy = wantYaw - yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          yaw += dy * Math.min(1, dt * 3.5);
          const spd = 2.4;
          pos.x += (dx / dist) * spd * dt;
          pos.z += (dz / dist) * spd * dt;
          const stride = Math.sin(t * 6.5 + phase) * 0.42;
          legs[0].rotation.x = stride;
          legs[1].rotation.x = -stride;
          legs[2].rotation.x = -stride;
          legs[3].rotation.x = stride;
        }
      }
      pos.y = ctx.groundAt(pos.x, pos.z);
      g.position.copy(pos);
      g.rotation.y = yaw;
    },
  };
}

/** Realistic fluffy meadow rabbit hopping among the wildflowers. */
export function makeRabbit(rand: () => number): Creature {
  const g = new THREE.Group();
  const furCol = ['#e6dcd0', '#cbb69e', '#f5f0e8', '#b5997d'][Math.floor(rand() * 4)];
  const furMat = new THREE.MeshPhysicalMaterial({ color: furCol, roughness: 0.9, sheen: 0.6 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: '#f2a2b0', roughness: 0.6 });
  const darkMat = new THREE.MeshBasicMaterial({ color: '#1a1412' });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), furMat);
  body.scale.set(0.85, 0.88, 1.3);
  body.position.y = 0.16;
  body.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), furMat);
  head.position.set(0, 0.27, 0.16);
  head.castShadow = true;

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), pinkMat);
  nose.position.set(0, 0.26, 0.27);

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 6), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }));
  tail.position.set(0, 0.18, -0.2);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.14, 4, 6), furMat);
    ear.position.set(side * 0.045, 0.4, 0.13);
    ear.rotation.z = -side * 0.2;
    ear.rotation.x = -0.2;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), darkMat);
    eye.position.set(side * 0.065, 0.29, 0.23);
    g.add(ear, eye);
  }
  g.add(body, head, nose, tail);

  const pos = new THREE.Vector3((rand() - 0.5) * 65, 0, (rand() - 0.5) * 65);
  const from = pos.clone();
  const target = pos.clone();
  let hop = 0;
  let hopping = false;
  let wait = 1 + rand() * 3.5;
  let yaw = rand() * Math.PI * 2;
  let init = false;

  const pickSpot = (ctx: CreatureContext) => {
    if (ctx.flowerSpots.length && rand() < 0.75) {
      const f = ctx.pick(ctx.flowerSpots);
      target.set(f.x + (rand() - 0.5) * 2, 0, f.z + (rand() - 0.5) * 2);
    } else {
      target.set(pos.x + (rand() - 0.5) * 8, 0, pos.z + (rand() - 0.5) * 8);
    }
    target.x = THREE.MathUtils.clamp(target.x, ctx.bounds.minX + 6, ctx.bounds.maxX - 6);
    target.z = THREE.MathUtils.clamp(target.z, ctx.bounds.minZ + 6, ctx.bounds.maxZ - 6);
    target.y = ctx.groundAt(target.x, target.z);
  };

  return {
    object: g,
    tick: (t, dt, ctx) => {
      if (!init) {
        init = true;
        pos.y = ctx.groundAt(pos.x, pos.z);
        g.position.copy(pos);
      }
      if (hopping) {
        hop = Math.min(1, hop + dt * 2.1);
        pos.lerpVectors(from, target, hop);
        const arc = Math.sin(hop * Math.PI) * 0.42;
        g.position.set(pos.x, ctx.groundAt(pos.x, pos.z) + arc, pos.z);
        g.rotation.x = Math.cos(hop * Math.PI) * -0.25;
        if (hop >= 1) {
          hopping = false;
          wait = 1.5 + rand() * 4;
          g.rotation.x = 0;
        }
      } else {
        wait -= dt;
        g.position.y = ctx.groundAt(pos.x, pos.z) + Math.abs(Math.sin(t * 5)) * 0.01;
        if (wait <= 0) {
          from.copy(pos);
          pickSpot(ctx);
          yaw = Math.atan2(target.x - from.x, target.z - from.z);
          g.rotation.y = yaw;
          hop = 0;
          hopping = true;
        }
      }
    },
  };
}

/** Graceful white swan gliding along the mountain brook. */
export function makeSwan(rand: () => number, waterPath: readonly { x: number; z: number }[], waterY: number): Creature {
  const g = new THREE.Group();
  const featherMat = new THREE.MeshPhysicalMaterial({ color: '#fbfaf7', roughness: 0.48, sheen: 0.65 });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#e67e22', roughness: 0.35 });
  const darkMat = new THREE.MeshBasicMaterial({ color: '#1b1715' });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), featherMat);
  body.scale.set(0.85, 0.72, 1.55);
  body.position.y = 0.12;
  body.castShadow = true;

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), featherMat);
    wing.scale.set(0.32, 0.58, 1.35);
    wing.position.set(side * 0.18, 0.22, -0.04);
    wing.rotation.z = side * 0.2;
    g.add(wing);
  }

  // Graceful S-curved neck
  const neck1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.34, 4, 8), featherMat);
  neck1.position.set(0, 0.38, 0.34);
  neck1.rotation.x = -0.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 7), featherMat);
  head.scale.set(0.85, 0.85, 1.25);
  head.position.set(0, 0.58, 0.38);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 5), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.565, 0.49);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 5, 4), darkMat);
    eye.position.set(side * 0.055, 0.59, 0.42);
    g.add(eye);
  }
  g.add(body, neck1, head, beak);

  let u = 0.2 + rand() * 0.6;
  let dir = rand() < 0.5 ? 1 : -1;
  const speed = 0.012 + rand() * 0.008;
  const phase = rand() * 10;

  return {
    object: g,
    tick: (t, dt) => {
      if (waterPath.length < 2) return;
      u += dir * speed * dt;
      if (u > 0.85) {
        u = 0.85;
        dir = -1;
      } else if (u < 0.15) {
        u = 0.15;
        dir = 1;
      }
      const fIdx = u * (waterPath.length - 1);
      const i0 = Math.floor(fIdx);
      const i1 = Math.min(waterPath.length - 1, i0 + 1);
      const frac = fIdx - i0;
      const p0 = waterPath[i0];
      const p1 = waterPath[i1];
      const px = THREE.MathUtils.lerp(p0.x, p1.x, frac);
      const pz = THREE.MathUtils.lerp(p0.z, p1.z, frac);
      g.position.set(px, waterY + Math.sin(t * 2.2 + phase) * 0.025, pz);
      const dx = (p1.x - p0.x) * dir;
      const dz = (p1.z - p0.z) * dir;
      if (Math.hypot(dx, dz) > 0.001) g.rotation.y = Math.atan2(dx, dz);
      g.rotation.z = Math.sin(t * 1.8 + phase) * 0.04;
    },
  };
}
