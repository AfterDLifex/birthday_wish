import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface WorldTexturePack {
  grass: PbrTextureSet;
  rock: PbrTextureSet;
  snow: PbrTextureSet;
  cobble: PbrTextureSet;
  castleStone: PbrTextureSet;
  castleRoof: PbrTextureSet;
  wood: PbrTextureSet;
  bark: PbrTextureSet;
  petal: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture };
  sunflowerDisc: THREE.CanvasTexture;
  silk: { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  foliageLeaf: THREE.CanvasTexture;
  pineNeedle: THREE.CanvasTexture;
  butterflyWing: THREE.CanvasTexture;
  waterNormals: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  petalParticle: THREE.CanvasTexture;
}

/** Tracks shared textures so WorldEngine.unloadWorld does not dispose cached textures. */
export const SHARED_TEXTURES = new WeakSet<THREE.Texture>();

let cachedPack: WorldTexturePack | null = null;

function registerTex<T extends THREE.Texture>(tex: T, srgb: boolean, repeat = 1): T {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (repeat !== 1) tex.repeat.set(repeat, repeat);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  SHARED_TEXTURES.add(tex);
  return tex;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

/* ---------------------------- seamless periodic noise ---------------------------- */

function hashInt(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Tileable periodic 2D value noise over period `p` in [0, 1]. */
function periodicNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hashInt(x0, y0, seed);
  const b = hashInt(x1, y0, seed);
  const c = hashInt(x0, y1, seed);
  const d = hashInt(x1, y1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

function periodicFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += periodicNoise(u, v, p, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

/* ----------------------------- height -> PBR maps ----------------------------- */

function heightToNormal(heights: Float32Array, size: number, strength: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const at = (x: number, y: number) => heights[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return registerTex(new THREE.CanvasTexture(c), false);
}

function arrayToGray(values: Float32Array, size: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    d[i * 4] = v;
    d[i * 4 + 1] = v;
    d[i * 4 + 2] = v;
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return registerTex(new THREE.CanvasTexture(c), false);
}

/* ------------------------------ texture builders ------------------------------ */

function buildGrassPbr(size = 256): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const broad = periodicFbm(u, v, 4, 4, 101);
      const blades = periodicFbm(u * 1.4, v * 2.4, 16, 3, 202);
      const micro = periodicNoise(u, v, 64, 303);
      const h = blades * 0.65 + micro * 0.25 + broad * 0.1;
      const i = y * size + x;
      heights[i] = h;
      rough[i] = 0.78 + (1 - blades) * 0.18;

      const idx = i * 4;
      const lush = 0.8 + broad * 0.35;
      img.data[idx] = Math.round((78 + blades * 34 + micro * 14) * lush);
      img.data[idx + 1] = Math.round((132 + blades * 44 + broad * 22) * lush);
      img.data[idx + 2] = Math.round((62 + blades * 22 + micro * 10) * lush);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: registerTex(new THREE.CanvasTexture(c), true),
    normalMap: heightToNormal(heights, size, 2.2),
    roughnessMap: arrayToGray(rough, size),
  };
}

function buildRockPbr(size = 256): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const strata = periodicFbm(u, v * 2.2, 6, 4, 411);
      const crack = Math.abs(periodicFbm(u + strata * 0.12, v + strata * 0.08, 8, 3, 419) - 0.5) * 2;
      const grit = periodicNoise(u, v, 64, 433);
      const ridge = Math.pow(crack, 0.55);
      const h = ridge * 0.7 + strata * 0.2 + grit * 0.1;
      const i = y * size + x;
      heights[i] = h;
      rough[i] = 0.72 + (1 - ridge) * 0.24;

      const idx = i * 4;
      const base = 108 + ridge * 46 + grit * 22 - (1 - strata) * 18;
      // subtle warm alpine mineral & moss hints
      img.data[idx] = Math.max(0, Math.min(255, Math.round(base * 0.98)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round(base * 0.97 + (strata > 0.62 ? 6 : 0))));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round(base * 1.03)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: registerTex(new THREE.CanvasTexture(c), true),
    normalMap: heightToNormal(heights, size, 3.6),
    roughnessMap: arrayToGray(rough, size),
  };
}

function buildSnowPbr(size = 256): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const drift = periodicFbm(u * 0.5, v, 4, 3, 501);
      const sparkle = periodicNoise(u, v, 64, 509);
      const h = drift * 0.8 + sparkle * 0.2;
      const i = y * size + x;
      heights[i] = h;
      rough[i] = sparkle > 0.93 ? 0.22 : 0.68 + drift * 0.16;

      const idx = i * 4;
      const shade = 232 + drift * 18 + (sparkle > 0.93 ? 10 : 0);
      img.data[idx] = Math.min(255, Math.round(shade * 0.96));
      img.data[idx + 1] = Math.min(255, Math.round(shade * 0.985));
      img.data[idx + 2] = Math.min(255, Math.round(shade));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: registerTex(new THREE.CanvasTexture(c), true),
    normalMap: heightToNormal(heights, size, 1.4),
    roughnessMap: arrayToGray(rough, size),
  };
}

function buildCobblePbr(size = 256): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const cells = 6;
  // deterministic jittered Voronoi cell centers (tiled)
  const pts: { x: number; y: number; tone: number }[] = [];
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      pts.push({
        x: cx + 0.2 + hashInt(cx, cy, 601) * 0.6,
        y: cy + 0.2 + hashInt(cx, cy, 607) * 0.6,
        tone: hashInt(cx, cy, 613),
      });
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells;
      const v = (y / size) * cells;
      let d1 = 99;
      let d2 = 99;
      let tone = 0.5;
      const bxi = Math.floor(u);
      const byi = Math.floor(v);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const cx = ((bxi + ox) % cells + cells) % cells;
          const cy = ((byi + oy) % cells + cells) % cells;
          const p = pts[cy * cells + cx];
          const px = p.x + Math.floor((bxi + ox) / cells) * cells;
          const py = p.y + Math.floor((byi + oy) / cells) * cells;
          const dist = Math.hypot(u - px, v - py);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
            tone = p.tone;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
      }
      const edge = Math.min(1, Math.max(0, (d2 - d1) * 3.4));
      const grit = periodicNoise(x / size, y / size, 32, 631);
      const h = edge * (0.72 + grit * 0.16);
      const i = y * size + x;
      heights[i] = h;
      rough[i] = edge > 0.2 ? 0.68 + grit * 0.18 : 0.94;

      const idx = i * 4;
      if (edge < 0.18) {
        // earthy mortar between stones
        img.data[idx] = Math.round(92 + grit * 20);
        img.data[idx + 1] = Math.round(80 + grit * 16);
        img.data[idx + 2] = Math.round(64 + grit * 12);
      } else {
        const s = 148 + tone * 42 + grit * 18;
        img.data[idx] = Math.min(255, Math.round(s * 1.05));
        img.data[idx + 1] = Math.min(255, Math.round(s * 0.94));
        img.data[idx + 2] = Math.min(255, Math.round(s * 0.78));
      }
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: registerTex(new THREE.CanvasTexture(c), true),
    normalMap: heightToNormal(heights, size, 3.2),
    roughnessMap: arrayToGray(rough, size),
  };
}

function buildCastleStonePbr(size = 256): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const rows = 8;
  const cols = 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const row = Math.floor(v * rows);
      const rowFrac = v * rows - row;
      const offset = (row % 2) * 0.5;
      const colRaw = u * cols + offset;
      const col = Math.floor(colRaw) % cols;
      const colFrac = colRaw - Math.floor(colRaw);

      const mortar = Math.min(
        Math.min(rowFrac, 1 - rowFrac) * 10,
        Math.min(colFrac, 1 - colFrac) * 18,
      );
      const bevel = Math.min(1, Math.max(0, mortar));
      const blockVar = hashInt(col, row, 701);
      const weathering = periodicFbm(u, v, 8, 3, 709);
      const grit = periodicNoise(u, v, 48, 719);

      const h = bevel * (0.65 + weathering * 0.25 + grit * 0.1);
      const i = y * size + x;
      heights[i] = h;
      rough[i] = bevel < 0.35 ? 0.95 : 0.72 + (1 - weathering) * 0.2;

      const idx = i * 4;
      if (bevel < 0.26) {
        const m = 132 + grit * 18;
        img.data[idx] = Math.round(m * 0.96);
        img.data[idx + 1] = Math.round(m * 0.92);
        img.data[idx + 2] = Math.round(m * 0.85);
      } else {
        const base = 198 + blockVar * 26 + weathering * 18 + grit * 10;
        img.data[idx] = Math.min(255, Math.round(base * 1.02));
        img.data[idx + 1] = Math.min(255, Math.round(base * 0.97));
        img.data[idx + 2] = Math.min(255, Math.round(base * 0.89));
      }
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: registerTex(new THREE.CanvasTexture(c), true),
    normalMap: heightToNormal(heights, size, 2.8),
    roughnessMap: arrayToGray(rough, size),
  };
}

function buildCastleRoofPbr(size = 256): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const rows = 10;
  const cols = 8;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const row = Math.floor(v * rows);
      const ry = v * rows - row;
      const shift = (row % 2) * 0.5;
      const cxRaw = u * cols + shift;
      const col = Math.floor(cxRaw) % cols;
      const rx = cxRaw - Math.floor(cxRaw);

      // scalloped shingle lower arc
      const arc = 0.85 + Math.sin(rx * Math.PI) * 0.15;
      const gap = Math.min(Math.min(rx, 1 - rx) * 14, (arc - ry) * 8);
      const tileMask = Math.min(1, Math.max(0, gap));
      const tileTone = hashInt(col, row, 809);
      const grain = periodicNoise(u, v * 2, 32, 821);

      const h = (1 - ry) * 0.4 * tileMask + tileMask * 0.5 + grain * 0.1;
      const i = y * size + x;
      heights[i] = h;
      rough[i] = 0.48 + tileTone * 0.22 + (1 - tileMask) * 0.25;

      const idx = i * 4;
      const shade = (165 + tileTone * 55 + grain * 18) * (0.45 + 0.55 * tileMask);
      img.data[idx] = Math.min(255, Math.round(shade));
      img.data[idx + 1] = Math.min(255, Math.round(shade));
      img.data[idx + 2] = Math.min(255, Math.round(shade));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: registerTex(new THREE.CanvasTexture(c), true),
    normalMap: heightToNormal(heights, size, 2.8),
    roughnessMap: arrayToGray(rough, size),
  };
}

function buildWoodPbr(size = 256): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const planks = 5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const plank = Math.floor(u * planks);
      const px = u * planks - plank;
      const seam = Math.min(1, Math.min(px, 1 - px) * 22);
      const warp = periodicFbm(u * 2, v * 0.5, 4, 3, 907);
      const rings = Math.sin((u * 24 + warp * 5) * Math.PI * 2) * 0.5 + 0.5;
      const fine = periodicNoise(u * 4, v, 32, 919);

      const h = seam * (0.65 + rings * 0.25 + fine * 0.1);
      const i = y * size + x;
      heights[i] = h;
      rough[i] = 0.62 + (1 - rings) * 0.22;

      const idx = i * 4;
      const tone = (0.72 + hashInt(plank, 0, 929) * 0.28) * (0.4 + 0.6 * seam);
      const g = 0.78 + rings * 0.28;
      img.data[idx] = Math.min(255, Math.round(132 * tone * g));
      img.data[idx + 1] = Math.min(255, Math.round(86 * tone * g));
      img.data[idx + 2] = Math.min(255, Math.round(52 * tone * g));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: registerTex(new THREE.CanvasTexture(c), true),
    normalMap: heightToNormal(heights, size, 2.2),
    roughnessMap: arrayToGray(rough, size),
  };
}

function buildBarkPbr(size = 256): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const furrow = periodicFbm(u * 3, v * 0.5, 8, 4, 1009);
      const ridge = Math.pow(Math.abs(furrow - 0.5) * 2, 0.7);
      const grit = periodicNoise(u * 2, v, 32, 1019);
      const h = ridge * 0.8 + grit * 0.2;
      const i = y * size + x;
      heights[i] = h;
      rough[i] = 0.85 + (1 - ridge) * 0.14;

      const idx = i * 4;
      const s = 0.55 + ridge * 0.55 + grit * 0.12;
      img.data[idx] = Math.min(255, Math.round(98 * s));
      img.data[idx + 1] = Math.min(255, Math.round(74 * s));
      img.data[idx + 2] = Math.min(255, Math.round(54 * s));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: registerTex(new THREE.CanvasTexture(c), true),
    normalMap: heightToNormal(heights, size, 3.4),
    roughnessMap: arrayToGray(rough, size),
  };
}

function buildPetalTextures(size = 128): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      // fine longitudinal botanical veins fanning from base
      const fan = (u - 0.5) * (1.2 - v * 0.35);
      const veins = Math.sin(fan * 58) * 0.5 + 0.5;
      const velvet = periodicNoise(u, v, 32, 1103);
      const h = veins * 0.35 + velvet * 0.25 + Math.sin(v * Math.PI) * 0.25;
      const i = y * size + x;
      heights[i] = h;

      // neutral-white albedo modulated by subtle veining so instanceColor tints richly
      const lum = 232 + veins * 16 + velvet * 7;
      const idx = i * 4;
      img.data[idx] = Math.min(255, Math.round(lum));
      img.data[idx + 1] = Math.min(255, Math.round(lum));
      img.data[idx + 2] = Math.min(255, Math.round(lum));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: registerTex(new THREE.CanvasTexture(c), true),
    normalMap: heightToNormal(heights, size, 1.3),
  };
}

function buildSunflowerDisc(size = 128): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#3d2410';
  ctx.fillRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const total = 240;
  for (let i = 0; i < total; i++) {
    const r = Math.sqrt(i / total) * (size * 0.46);
    const theta = i * goldenAngle;
    const px = cx + Math.cos(theta) * r;
    const py = cy + Math.sin(theta) * r;
    const rad = 1.6 + (i / total) * 1.4;
    const ring = i / total;
    ctx.fillStyle = ring > 0.78 ? '#7a4d1e' : ring > 0.35 ? '#4f3015' : '#351f0d';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  SHARED_TEXTURES.add(tex);
  return tex;
}

function buildSilkPbr(size = 128): { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const heights = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const weave = Math.sin(u * Math.PI * 64) * Math.sin(v * Math.PI * 64) * 0.5 + 0.5;
      const sheenFold = Math.sin(u * Math.PI * 8 + periodicNoise(u, v, 4, 1201) * 1.5) * 0.5 + 0.5;
      const i = y * size + x;
      heights[i] = weave * 0.4 + sheenFold * 0.6;
      rough[i] = 0.28 + weave * 0.16;
    }
  }
  return {
    normalMap: heightToNormal(heights, size, 1.1),
    roughnessMap: arrayToGray(rough, size),
  };
}

function buildFoliageLeaf(size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);
  const leafCount = 26;
  for (let i = 0; i < leafCount; i++) {
    const a = (i / leafCount) * Math.PI * 2 + hashInt(i, 1, 1301) * 0.4;
    const dist = (0.14 + hashInt(i, 2, 1303) * 0.28) * size;
    const lx = size * 0.5 + Math.cos(a) * dist;
    const ly = size * 0.5 + Math.sin(a) * dist;
    const rx = size * (0.11 + hashInt(i, 3, 1307) * 0.06);
    const ry = rx * 0.55;
    const tone = Math.round(190 + hashInt(i, 4, 1319) * 60);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a + (hashInt(i, 5, 1321) - 0.5) * 0.8);
    const grad = ctx.createLinearGradient(-rx, 0, rx, 0);
    grad.addColorStop(0, `rgb(${Math.round(tone * 0.65)},${Math.round(tone * 0.85)},${Math.round(tone * 0.6)})`);
    grad.addColorStop(1, `rgb(${Math.round(tone * 0.88)},${tone},${Math.round(tone * 0.75)})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,230,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.7, 0);
    ctx.lineTo(rx * 0.7, 0);
    ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  SHARED_TEXTURES.add(tex);
  return tex;
}

function buildPineNeedle(size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);
  // central twig
  ctx.strokeStyle = '#5a3d28';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.95);
  ctx.lineTo(size * 0.5, size * 0.1);
  ctx.stroke();

  for (let i = 0; i < 110; i++) {
    const t = i / 110;
    const y = size * (0.92 - t * 0.82);
    const spread = (1 - t * 0.55) * size * 0.42;
    const side = i % 2 === 0 ? -1 : 1;
    const len = spread * (0.55 + hashInt(i, 7, 1409) * 0.45);
    const angle = side * (0.5 + hashInt(i, 9, 1423) * 0.45);
    const lum = Math.round(165 + hashInt(i, 11, 1429) * 70);
    ctx.strokeStyle = `rgb(${Math.round(lum * 0.58)},${Math.round(lum * 0.92)},${Math.round(lum * 0.65)})`;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(size * 0.5, y);
    ctx.lineTo(size * 0.5 + Math.sin(angle) * len, y - Math.cos(angle) * len * 0.65);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  SHARED_TEXTURES.add(tex);
  return tex;
}

function buildButterflyWing(size = 128): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);
  // wing silhouette with graceful scalloped edge
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(4, size * 0.52);
  ctx.bezierCurveTo(size * 0.25, size * 0.04, size * 0.96, size * 0.06, size * 0.94, size * 0.42);
  ctx.bezierCurveTo(size * 0.92, size * 0.65, size * 0.72, size * 0.95, size * 0.42, size * 0.92);
  ctx.bezierCurveTo(size * 0.18, size * 0.88, size * 0.06, size * 0.68, 4, size * 0.52);
  ctx.closePath();
  ctx.fill();

  // delicate dark veins & wing border spots
  ctx.globalCompositeOperation = 'source-atop';
  ctx.strokeStyle = 'rgba(28, 18, 24, 0.78)';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const a = -0.7 + i * 0.28;
    ctx.beginPath();
    ctx.moveTo(8, size * 0.52);
    ctx.quadraticCurveTo(size * 0.45, size * (0.5 + a * 0.35), size * 0.9, size * (0.5 + a * 0.5));
    ctx.stroke();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  SHARED_TEXTURES.add(tex);
  return tex;
}

function buildWaterNormals(size = 256): THREE.CanvasTexture {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      // multi-directional periodic capillary + gravity ripples
      const w1 = Math.sin((u * 3 + v * 2) * Math.PI * 2) * 0.28;
      const w2 = Math.sin((u * -4 + v * 5) * Math.PI * 2) * 0.22;
      const w3 = periodicFbm(u, v, 8, 4, 1511) * 0.5;
      heights[y * size + x] = w1 + w2 + w3;
    }
  }
  return heightToNormal(heights, size, 2.2);
}

function buildSoftGlow(size = 64): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  SHARED_TEXTURES.add(tex);
  return tex;
}

function buildPetalParticle(size = 64): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-0.35);
  const grad = ctx.createRadialGradient(0, -size * 0.08, 2, 0, 0, size * 0.42);
  grad.addColorStop(0, 'rgba(255,255,255,0.98)');
  grad.addColorStop(0.7, 'rgba(255,235,242,0.88)');
  grad.addColorStop(1, 'rgba(255,220,235,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.36);
  ctx.bezierCurveTo(size * 0.28, -size * 0.22, size * 0.24, size * 0.26, 0, size * 0.36);
  ctx.bezierCurveTo(-size * 0.24, size * 0.26, -size * 0.28, -size * 0.22, 0, -size * 0.36);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  SHARED_TEXTURES.add(tex);
  return tex;
}

/** Lazily generates and caches all seamless PBR texture sets for the 3D world. */
export function getWorldTextures(): WorldTexturePack {
  if (cachedPack) return cachedPack;
  cachedPack = {
    grass: buildGrassPbr(256),
    rock: buildRockPbr(256),
    snow: buildSnowPbr(256),
    cobble: buildCobblePbr(256),
    castleStone: buildCastleStonePbr(256),
    castleRoof: buildCastleRoofPbr(256),
    wood: buildWoodPbr(256),
    bark: buildBarkPbr(256),
    petal: buildPetalTextures(128),
    sunflowerDisc: buildSunflowerDisc(128),
    silk: buildSilkPbr(128),
    foliageLeaf: buildFoliageLeaf(256),
    pineNeedle: buildPineNeedle(256),
    butterflyWing: buildButterflyWing(128),
    waterNormals: buildWaterNormals(256),
    softGlow: buildSoftGlow(64),
    petalParticle: buildPetalParticle(64),
  };
  return cachedPack;
}
