import * as THREE from 'three';
import type { WorldContext, WorldDefinition, WorldZone } from './world.models';
import * as kit from './world-kit';
import { FLOWER_TYPES } from './world-kit';

const WORLD_SIZE = 440;
const WATER_Y = 0.55;

function streamX(z: number): number {
  return 18 * Math.sin(z * 0.02) + 9 * Math.sin(z * 0.047 + 1.3);
}

function streamDxDz(z: number): number {
  return 18 * 0.02 * Math.cos(z * 0.02) + 9 * 0.047 * Math.cos(z * 0.047 + 1.3);
}

/* The brook: a smooth S-curve running north → south through the valley. */
function streamPoints(): { x: number; z: number }[] {
  const pts: { x: number; z: number }[] = [];
  for (let z = -215; z <= 215; z += 8) {
    pts.push({ x: streamX(z), z });
  }
  return pts;
}

function distToStream(x: number, z: number, pts: { x: number; z: number }[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const apx = x - a.x;
    const apz = z - a.z;
    const len2 = abx * abx + abz * abz;
    const t = Math.max(0, Math.min(1, (apx * abx + apz * abz) / len2));
    const dx = apx - abx * t;
    const dz = apz - abz * t;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

interface ZoneDef extends WorldZone {
  flowerMix: string[];
  density: number;
}

const ZONES: ZoneDef[] = [
  { id: 'meadow', name: 'Flower Crown Meadow', x: 0, z: 12, radius: 30, flowerMix: ['daisy', 'tulip', 'rose'], density: 720 },
  { id: 'roses', name: 'Rose Terrace', x: -62, z: 28, radius: 26, flowerMix: ['rose', 'rose', 'lavender', 'tulip'], density: 640 },
  { id: 'sunflowers', name: 'Sunflower Field', x: 66, z: -28, radius: 28, flowerMix: ['sunflower', 'sunflower', 'daisy'], density: 520 },
  { id: 'brook', name: 'Brookside Bridge', x: -12, z: -34, radius: 22, flowerMix: ['daisy', 'lavender', 'tulip'], density: 480 },
  { id: 'pines', name: 'Pine Grove', x: -8, z: 92, radius: 30, flowerMix: ['lavender', 'daisy', 'rose'], density: 440 },
  { id: 'castle', name: "Princess's Castle", x: 20, z: -102, radius: 32, flowerMix: ['rose', 'tulip'], density: 320 },
];

/* Glowing doorways — walk into one and press E (or tap) to visit that feature. */
const PORTALS: { x: number; z: number; label: string; target: string; accent: string }[] = [
  { x: 4, z: 26, label: 'The Little Universe', target: 'universe', accent: '#c58bf0' },
  { x: -52, z: 40, label: 'Poems Arbor', target: 'poems', accent: '#f0a3b8' },
  { x: 56, z: -16, label: 'Game Meadow', target: 'games', accent: '#5fe0c0' },
  { x: -22, z: -60, label: 'Wish Brook', target: 'wishes', accent: '#ff9ec4' },
  { x: -14, z: 104, label: 'Story Pines', target: 'story', accent: '#8b95f0' },
  { x: 2, z: -88, label: 'Our Story Hall', target: 'connection', accent: '#8b95f0' },
  { x: 14, z: -87, label: 'Star Tower', target: 'sky', accent: '#7fb2ff' },
  { x: 26, z: -87, label: 'Celebration Hall', target: 'special', accent: '#ffb454' },
  { x: 38, z: -88, label: 'Promise Chapel', target: 'vow', accent: '#d4a853' },
];

export const valleyGardenWorld: WorldDefinition = {
  id: 'valley-garden',
  title: "Princess's Vale",
  tagline: 'A sunlit alpine flower valley beneath the grand castle',
  description:
    'Wander a lifelike alpine valley carpeted with blooming flowers as the princess. Cross the stone bridge, climb the castle steps, and step into glowing portals.',
  icon: 'i-flower',
  accent: '#ff8fb8',
  spawn: { x: 0, z: 12 },
  playerStyle: 'princess',

  build(ctx: WorldContext) {
    const rand = ctx.rand;
    const isEco = ctx.quality === 'eco' || ctx.isMobile;
    const densityMult = isEco ? 0.58 : 1.0;
    const stream = streamPoints();
    const fbm = kit.makeFbm(11, 4);
    const fbmFine = kit.makeFbm(23, 3);
    const noiseFine = kit.makeNoise2D(31);
    const ridged = kit.makeRidgedFbm(47, 5);

    const envUniforms = kit.createEnvUniforms();
    const castleX = 20;
    const castleZ = -108;

    /* ------------------------------- terrain -------------------------------- */

    const terrainHeightAt = (x: number, z: number): number => {
      const r = Math.hypot(x, z);
      // gentle rolling valley floor
      let h = fbm(x * 0.013, z * 0.013) * 3.0 + fbmFine(x * 0.055, z * 0.055) * 0.5;

      // level the castle plateau so the grand terrace sits solidly
      const castleDist = Math.hypot(x - castleX, z - castleZ);
      const castleFlat = 1 - smooth(15, 34, castleDist);
      h = h * (1 - castleFlat) + 2.4 * castleFlat;

      // dramatic ridged alpine peaks surrounding the valley, tallest behind the castle
      const rim = smooth(104, 210, r);
      const northBoost = smooth(-60, -175, z) * 0.45;
      const crag = ridged(x * 0.014 + 5.2, z * 0.014 - 3.7);
      const foothill = fbm(x * 0.025 + 12, z * 0.025 + 4) * 8;
      h += rim * rim * (32 + crag * 64 + northBoost * 36 + foothill);

      // carve the mountain brook channel
      const d = distToStream(x, z, stream);
      const carve = smooth(7.8, 1.5, d) * 2.5;
      h -= carve;
      return h;
    };

    const castleBaseY = terrainHeightAt(castleX, castleZ) - 0.1;

    // stone arch bridge across the brook at z = -28
    const bridgeZ = -28;
    const bridgeX = streamX(bridgeZ);
    const slope = streamDxDz(bridgeZ);
    const perpLen = Math.hypot(1, slope);
    const bxAxis = 1 / perpLen;
    const bzAxis = -slope / perpLen;
    const bridgeSpan = 12;
    const bridgeWidth = 4.2;
    const bridgeBaseY = WATER_Y + 0.55;

    const ground = (x: number, z: number): number => {
      let h = terrainHeightAt(x, z);

      // walkable stone arch bridge deck
      const dxB = x - bridgeX;
      const dzB = z - bridgeZ;
      const lx = dxB * bxAxis + dzB * bzAxis;
      const lz = -dxB * bzAxis + dzB * bxAxis;
      if (Math.abs(lx) <= bridgeSpan * 0.5 && Math.abs(lz) <= bridgeWidth * 0.45) {
        const u = lx / bridgeSpan;
        const deckY = bridgeBaseY + Math.cos(u * Math.PI) * 1.15 + 0.21;
        if (deckY > h) h = deckY;
      }

      // walkable castle steps and grand forecourt terrace
      const cx = x - castleX;
      const cz = z - castleZ;
      if (Math.abs(cx) < 16.8 && cz >= -6 && cz <= 12.1) {
        const terraceY = castleBaseY + 1.7;
        if (terraceY > h) h = terraceY;
      } else if (Math.abs(cx) < 4.1 && cz > 12.1 && cz <= 17.5) {
        const tStep = 1 - (cz - 12.1) / 5.4;
        const stepY = castleBaseY + tStep * 1.7;
        if (stepY > h) h = stepY;
      }

      return h;
    };

    ctx.setGround(ground);
    ctx.setBounds({ minX: -136, maxX: 136, minZ: -136, maxZ: 136 });

    const terrain = kit.buildTerrain({
      size: WORLD_SIZE,
      segments: isEco ? 120 : 184,
      heightAt: terrainHeightAt,
      lowColor: '#5da64e',
      highColor: '#7d8898',
      rockStart: 15,
      snowStart: 38,
      meadowNoise: noiseFine,
    });
    ctx.scene.add(terrain);

    /* --------------------------------- zones --------------------------------- */

    ZONES.forEach((z) => ctx.addZone({ id: z.id, name: z.name, x: z.x, z: z.z, radius: z.radius }));

    /* ----------------------------- brook & bridge ---------------------------- */

    const water = kit.buildRealisticWater(stream, WATER_Y, 4.2, ctx.sunDirection, isEco ? 256 : 512);
    ctx.scene.add(water);
    const waterSpots = stream
      .filter((_, i) => i % 3 === 0)
      .map((p) => new THREE.Vector3(p.x, WATER_Y + 0.15, p.z));
    ctx.addWaterSpots(waterSpots);

    const bridge = kit.makeStoneBridge(bridgeSpan, bridgeWidth);
    bridge.position.set(bridgeX, bridgeBaseY, bridgeZ);
    bridge.rotation.y = Math.atan2(-bzAxis, bxAxis);
    ctx.scene.add(bridge);

    /* ------------------------- river life under the bridge ------------------------ */

    // lily pads floating on the brook, denser near the bridge crossing
    const padGeo = new THREE.CircleGeometry(0.42, 10, 0.35, Math.PI * 1.85);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({ color: '#3e8e4e', roughness: 0.9 });
    const pads = new THREE.InstancedMesh(padGeo, padMat, 90);
    const pm = new THREE.Matrix4();
    const pq = new THREE.Quaternion();
    const ps = new THREE.Vector3();
    const pp = new THREE.Vector3();
    const pcol = new THREE.Color();
    let padCount = 0;
    for (let i = 0; i < 400 && padCount < 90; i++) {
      const p = stream[Math.floor(rand() * stream.length)];
      const nearBridge = Math.abs(p.z - bridgeZ) < 16;
      if (!nearBridge && rand() < 0.55) continue;
      const off = (rand() - 0.5) * 2.6;
      const dx = streamDxDz(p.z);
      const px = -dx;
      const pz = 1;
      const pl = Math.hypot(px, pz) || 1;
      const wx = p.x + (px / pl) * off;
      const wz = p.z + (pz / pl) * off;
      pq.setFromEuler(new THREE.Euler(0, rand() * Math.PI * 2, 0));
      const sc = 0.7 + rand() * 0.9;
      ps.set(sc, 1, sc);
      pp.set(wx, WATER_Y + 0.03 + rand() * 0.02, wz);
      pm.compose(pp, pq, ps);
      pads.setMatrixAt(padCount, pm);
      pcol.set('#3e8e4e').offsetHSL(0, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.1);
      pads.setColorAt(padCount, pcol);
      padCount++;
    }
    pads.count = padCount;
    pads.instanceMatrix.needsUpdate = true;
    if (pads.instanceColor) pads.instanceColor.needsUpdate = true;
    ctx.scene.add(pads);

    // smooth river stones breaking the surface along the banks
    const stoneGeo = new THREE.IcosahedronGeometry(0.5, 1);
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#8d9299', roughness: 0.95, flatShading: true });
    const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, 70);
    stones.castShadow = true;
    let stoneCount = 0;
    for (let i = 0; i < 500 && stoneCount < 70; i++) {
      const p = stream[Math.floor(rand() * stream.length)];
      const off = (rand() < 0.5 ? -1 : 1) * (1.9 + rand() * 1.6);
      const dx = streamDxDz(p.z);
      const pl = Math.hypot(dx, 1) || 1;
      const wx = p.x + (-1 / pl) * off;
      const wz = p.z + (-dx / pl) * off;
      pq.setFromEuler(new THREE.Euler(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5));
      const sc = 0.35 + rand() * 0.85;
      ps.set(sc * (0.8 + rand() * 0.4), sc * 0.55, sc * (0.8 + rand() * 0.4));
      pp.set(wx, WATER_Y + sc * 0.18, wz);
      pm.compose(pp, pq, ps);
      stones.setMatrixAt(stoneCount, pm);
      pcol.set('#8d9299').offsetHSL(0, 0, (rand() - 0.5) * 0.1);
      stones.setColorAt(stoneCount, pcol);
      stoneCount++;
    }
    stones.count = stoneCount;
    stones.instanceMatrix.needsUpdate = true;
    if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
    ctx.scene.add(stones);

    ctx.addUpdater((t, dt) => {
      const uniforms = (water.material as THREE.ShaderMaterial).uniforms;
      if (uniforms['time']) uniforms['time'].value += dt * 0.65;
      envUniforms.time.value = t;
      envUniforms.playerPos.value.copy(ctx.playerPosition);
    });

    ctx.addDisposer(() => {
      const w = water as unknown as { renderTarget?: THREE.WebGLRenderTarget };
      w.renderTarget?.dispose();
    });

    /* -------------------------------- flowers -------------------------------- */

    const flowerSpotsAll: THREE.Vector3[] = [];
    const inMeadow = (x: number, z: number) => {
      const d = distToStream(x, z, stream);
      const h = terrainHeightAt(x, z);
      const nearCastle = Math.abs(x - castleX) < 18 && Math.abs(z - castleZ) < 16;
      return d > 4.6 && h > -1.5 && h < 14.5 && !nearCastle;
    };

    const zoneSampler = (zone: ZoneDef, margin = 0) => {
      return (): { x: number; z: number } | null => {
        const a = rand() * Math.PI * 2;
        const rr = Math.sqrt(rand()) * (zone.radius - margin);
        const x = zone.x + Math.cos(a) * rr;
        const z = zone.z + Math.sin(a) * rr;
        if (!inMeadow(x, z)) return null;
        if (Math.hypot(x, z - 12) < 2.2) return null;
        return { x, z };
      };
    };

    ZONES.forEach((zone) => {
      zone.flowerMix.forEach((typeId) => {
        const type = FLOWER_TYPES.find((f) => f.id === typeId)!;
        const count = Math.ceil((zone.density * densityMult) / zone.flowerMix.length);
        const res = kit.scatterFlowers(ctx.scene, {
          type,
          count,
          rand,
          place: zoneSampler(zone, 3),
          groundAt: terrainHeightAt,
          scale: [0.95, 1.85],
          envUniforms,
        });
        flowerSpotsAll.push(...res.headPositions);
      });
    });

    // Dense close-range foreground flower carpet around spawn (0, 12) and the brook/castle approach
    for (const typeId of ['rose', 'daisy', 'tulip', 'lavender', 'sunflower']) {
      const type = FLOWER_TYPES.find((f) => f.id === typeId)!;
      const res = kit.scatterFlowers(ctx.scene, {
        type,
        count: Math.round(95 * densityMult),
        rand,
        place: () => {
          const a = rand() * Math.PI * 2;
          const rr = 2.1 + Math.sqrt(rand()) * 17;
          const x = Math.cos(a) * rr;
          const z = 12 + Math.sin(a) * rr;
          if (!inMeadow(x, z)) return null;
          return { x, z };
        },
        groundAt: terrainHeightAt,
        scale: [0.95, 1.65],
        envUniforms,
      });
      flowerSpotsAll.push(...res.headPositions);
    }
    ctx.addFlowerSpots(flowerSpotsAll);

    /* ------------------------------- grass ----------------------------------- */

    kit.scatterGrass(ctx.scene, {
      count: Math.round(4200 * densityMult),
      rand,
      place: () => {
        const a = rand() * Math.PI * 2;
        const rr = Math.sqrt(rand()) * 124;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        if (!inMeadow(x, z)) return null;
        return { x, z };
      },
      groundAt: terrainHeightAt,
      bounds: { minX: -136, maxX: 136, minZ: -136, maxZ: 136 },
      envUniforms,
    });

    /* --------------------------------- trees --------------------------------- */

    const placedTrees: { x: number; z: number }[] = [];
    kit.scatterBroadleaf(ctx.scene, {
      count: Math.round(74 * (isEco ? 0.75 : 1)),
      rand,
      minDist: 7.5,
      placed: placedTrees,
      place: () => {
        const a = rand() * Math.PI * 2;
        const rr = 30 + rand() * 95;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        const h = terrainHeightAt(x, z);
        if (distToStream(x, z, stream) < 6.5 || h > 17 || Math.hypot(x - castleX, z - castleZ) < 22) return null;
        return { x, z };
      },
      groundAt: terrainHeightAt,
      scale: [0.95, 2.0],
    });

    kit.scatterPines(ctx.scene, {
      count: Math.round(130 * (isEco ? 0.72 : 1)),
      rand,
      minDist: 6.2,
      placed: placedTrees,
      place: () => {
        const a = rand() * Math.PI * 2;
        const rr = 90 + rand() * 62;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        const h = terrainHeightAt(x, z);
        if (h < 3 || h > 40 || distToStream(x, z, stream) < 8 || Math.hypot(x - castleX, z - castleZ) < 22) return null;
        return { x, z };
      },
      groundAt: terrainHeightAt,
      scale: [0.95, 2.35],
    });

    // boulders in the valley + riverbanks
    kit.scatterRocks(ctx.scene, {
      count: Math.round(86 * (isEco ? 0.75 : 1)),
      rand,
      place: () => {
        if (rand() < 0.35) {
          const p = stream[Math.floor(rand() * stream.length)];
          const side = rand() < 0.5 ? -1 : 1;
          return { x: p.x + side * (2.2 + rand() * 1.6), z: p.z + (rand() - 0.5) * 3 };
        }
        const a = rand() * Math.PI * 2;
        const rr = 14 + Math.sqrt(rand()) * 130;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        if (Math.hypot(x - castleX, z - castleZ) < 20) return null;
        return { x, z };
      },
      groundAt: terrainHeightAt,
      scale: [0.45, 2.1],
    });

    /* -------------------------- cobblestone footpath ------------------------- */

    // Route smoothly from spawn (0, 12) → Stone Bridge → Castle forecourt (20, -90)
    const pathPts: { x: number; z: number }[] = [];
    const pStart = { x: 0, z: 16 };
    const pBridgeIn = { x: bridgeX + bxAxis * 6.5, z: bridgeZ + bzAxis * 6.5 };
    const pBridgeOut = { x: bridgeX - bxAxis * 6.5, z: bridgeZ - bzAxis * 6.5 };
    const pCastle = { x: castleX, z: -90 };

    const pushSegment = (a: { x: number; z: number }, b: { x: number; z: number }, steps: number, curveAmp = 0) => {
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const s = Math.sin(t * Math.PI) * curveAmp;
        pathPts.push({
          x: THREE.MathUtils.lerp(a.x, b.x, t) + s,
          z: THREE.MathUtils.lerp(a.z, b.z, t),
        });
      }
    };
    pushSegment(pStart, pBridgeIn, 8, 2.5);
    pushSegment(pBridgeOut, pCastle, 10, -4.5);
    pathPts.push(pCastle);

    // Split into two cobble segments (before & after the bridge) so path never clips the water
    const pathBefore = kit.buildCobblePath(pathPts.slice(0, 9), 3.0, terrainHeightAt);
    const pathAfter = kit.buildCobblePath(pathPts.slice(8), 3.0, terrainHeightAt);
    ctx.scene.add(pathBefore, pathAfter);

    /* ------------------------------ the castle ------------------------------- */

    const castle = kit.makeCastle();
    castle.position.set(castleX, castleBaseY, castleZ);
    castle.rotation.y = 0;
    // peaceful courtyard fountain before the castle steps
    const fX = 20;
    const fZ = -88;
    const fG = new THREE.Group();
    const stoneMatF = new THREE.MeshStandardMaterial({ color: '#cfc4b0', roughness: 0.9 });
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.8, 18), stoneMatF);
    basin.position.y = 0.4;
    basin.castShadow = true;
    basin.receiveShadow = true;
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 1.6, 12), stoneMatF);
    pedestal.position.y = 1.4;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.7, 0.4, 14), stoneMatF);
    bowl.position.y = 2.3;
    const fWater = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 20),
      new THREE.MeshStandardMaterial({ color: '#4aa3d8', transparent: true, opacity: 0.85, roughness: 0.15, metalness: 0.1 }),
    );
    fWater.rotation.x = -Math.PI / 2;
    fWater.position.y = 0.78;
    const bowlWater = fWater.clone();
    bowlWater.scale.setScalar(0.42);
    bowlWater.position.y = 2.52;
    fG.add(basin, pedestal, bowl, fWater, bowlWater);
    fG.position.set(fX, ground(fX, fZ), fZ);
    ctx.scene.add(fG);
    ctx.addUpdater((t) => {
      const m = fWater.material as THREE.MeshStandardMaterial;
      m.opacity = 0.78 + Math.sin(t * 2.4) * 0.07;
      bowlWater.position.y = 2.52 + Math.sin(t * 3.1) * 0.015;
    });

    ctx.scene.add(castle);
    ctx.addUpdater((t) => kit.tickCastle(castle, t));

    /* ------------------------------- portals -------------------------------- */

    PORTALS.forEach((p) => {
      const gy = ground(p.x, p.z);
      ctx.addPortal({ x: p.x, z: p.z, radius: 4.5, label: p.label, target: p.target, accent: p.accent });
      const portal = kit.makePortal(p.accent);
      portal.object.position.set(p.x, gy + 1.85, p.z);
      portal.object.rotation.y = Math.atan2(castleX - p.x, castleZ - p.z) + Math.PI;
      ctx.addCreature(portal);
    });

    /* --------------------- peaceful garden furniture ----------------------- */

    // flower-covered arch at the meadow entrance — the classic fairytale gate
    const woodMat = new THREE.MeshStandardMaterial({ color: '#8a5a33', roughness: 0.9 });
    const archG = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(0.14, 0.18, 3.1, 8);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(side * 1.7, 1.55, 0);
      post.castShadow = true;
      archG.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.28, 0.3), woodMat);
    beam.position.y = 3.2;
    beam.castShadow = true;
    archG.add(beam);
    // climbing roses over the arch
    const roseMat = new THREE.MeshStandardMaterial({ color: '#e85d9e', roughness: 0.8 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#4c9e4f', roughness: 1 });
    for (let i = 0; i < 26; i++) {
      const side = rand() < 0.5 ? -1 : 1;
      const t = rand();
      const bx = side * (1.7 - t * 1.4);
      const by = 0.4 + t * 2.6 + Math.sin(t * Math.PI) * 0.35;
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.09 + rand() * 0.05, 7, 5), roseMat);
      bloom.position.set(bx + (rand() - 0.5) * 0.5, by, (rand() - 0.5) * 0.4);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), leafMat);
      leaf.scale.set(1.4, 0.4, 0.8);
      leaf.position.set(bx + (rand() - 0.5) * 0.6, by - 0.08, (rand() - 0.5) * 0.5);
      archG.add(bloom, leaf);
    }
    archG.position.set(3, ground(3, 24) , 24);
    archG.rotation.y = Math.atan2(20 - 3, -96 - 24) + Math.PI;
    ctx.scene.add(archG);

    // benches + lanterns resting along the garden path
    const benchSeat = new THREE.MeshStandardMaterial({ color: '#a5714a', roughness: 0.85 });
    const benchLeg = new THREE.MeshStandardMaterial({ color: '#3a3f4a', roughness: 0.6, metalness: 0.4 });
    const lanternGlow = new THREE.MeshBasicMaterial({ color: '#ffd98a' });
    const benchSpots: [number, number][] = [[-2, 2], [9, -30], [-6, -58]];
    benchSpots.forEach(([bx, bz], i) => {
      const b = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.09, 0.5), benchSeat);
      seat.position.y = 0.55;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 0.08), benchSeat);
      back.position.set(0, 0.95, -0.24);
      back.rotation.x = -0.18;
      back.castShadow = true;
      b.add(seat, back);
      for (const lx of [-0.7, 0.7]) {
        const legM = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.45), benchLeg);
        legM.position.set(lx, 0.28, 0);
        b.add(legM);
      }
      b.position.set(bx, ground(bx, bz), bz);
      b.rotation.y = (i * 2.1) % Math.PI;
      ctx.scene.add(b);
    });
    const lanternSpots: [number, number][] = [[5, 14], [14, -44], [24, -80]];
    lanternSpots.forEach(([lx, lz]) => {
      const lg = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.4, 6), benchLeg);
      pole.position.y = 1.2;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lanternGlow);
      lamp.position.y = 2.5;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 6), benchLeg);
      cap.position.y = 2.72;
      lg.add(pole, lamp, cap);
      lg.position.set(lx, ground(lx, lz), lz);
      ctx.scene.add(lg);
    });

    /* ------------------------------ fairy dust ------------------------------- */

    // glowing motes that drift and twinkle like fairy magic over the meadow
    const FD = 130;
    const fdPos = new Float32Array(FD * 3);
    const fdCol = new Float32Array(FD * 3);
    const fdSeed = new Float32Array(FD);
    const fdPalette = [new THREE.Color('#ffd166'), new THREE.Color('#ff9ec4'), new THREE.Color('#9fe8ff'), new THREE.Color('#d8b4ff')];
    for (let i = 0; i < FD; i++) {
      fdPos[i * 3] = (rand() - 0.5) * 230;
      fdPos[i * 3 + 1] = 0.6 + rand() * 5.5;
      fdPos[i * 3 + 2] = (rand() - 0.5) * 230;
      fdSeed[i] = rand() * 100;
      const c = fdPalette[Math.floor(rand() * fdPalette.length)];
      fdCol[i * 3] = c.r;
      fdCol[i * 3 + 1] = c.g;
      fdCol[i * 3 + 2] = c.b;
    }
    const fdGeo = new THREE.BufferGeometry();
    fdGeo.setAttribute('position', new THREE.BufferAttribute(fdPos, 3));
    fdGeo.setAttribute('color', new THREE.BufferAttribute(fdCol, 3));
    const fdMat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const fairyDust = new THREE.Points(fdGeo, fdMat);
    ctx.scene.add(fairyDust);
    ctx.addUpdater((t) => {
      const p = fdGeo.attributes['position'] as THREE.BufferAttribute;
      for (let i = 0; i < FD; i++) {
        const s = fdSeed[i];
        p.setX(i, p.getX(i) + Math.sin(t * 0.5 + s) * 0.012);
        p.setZ(i, p.getZ(i) + Math.cos(t * 0.4 + s * 0.7) * 0.012);
        p.setY(i, p.getY(i) + Math.sin(t * 0.8 + s * 1.3) * 0.008);
        if (p.getY(i) > 6.5) p.setY(i, 0.5);
        if (p.getY(i) < 0.3) p.setY(i, 6);
      }
      p.needsUpdate = true;
      fdMat.opacity = 0.65 + Math.sin(t * 1.7) * 0.2;
    });

    /* ---------------------------------- sky ---------------------------------- */

    const clouds: THREE.Group[] = [];
    for (let i = 0; i < (isEco ? 7 : 11); i++) {
      const c = kit.makeCloud(rand);
      const a = rand() * Math.PI * 2;
      const rr = 75 + rand() * 220;
      c.position.set(Math.cos(a) * rr, 88 + rand() * 52, Math.sin(a) * rr);
      const s = 1.6 + rand() * 2.8;
      c.scale.setScalar(s);
      clouds.push(c);
      ctx.scene.add(c);
    }
    ctx.addUpdater((_t, dt) => {
      clouds.forEach((c, i) => {
        c.position.x += dt * (1.1 + (i % 3) * 0.45);
        if (c.position.x > 340) c.position.x = -340;
      });
    });

    const pollen = kit.makePollen(rand, {
      count: Math.round(300 * densityMult),
      area: 190,
      color: '#fff4cc',
      size: 0.22,
      opacity: 0.72,
    });
    ctx.scene.add(pollen.points);
    ctx.addUpdater((t, dt) => pollen.tick(t, dt));

    const petals = kit.makePollen(rand, {
      count: Math.round(150 * densityMult),
      area: 170,
      color: '#ffb7cc',
      size: 0.28,
      opacity: 0.75,
      fall: true,
    });
    ctx.scene.add(petals.points);
    ctx.addUpdater((t, dt) => petals.tick(t, dt));

    /* -------------------------------- creatures ------------------------------- */

    const butterflyPalette = ['#ff8fa3', '#ffd166', '#c58bf0', '#7fd8ff', '#ff9e6d', '#f7f7f7'];
    for (let i = 0; i < Math.round(36 * (isEco ? 0.72 : 1)); i++) ctx.addCreature(kit.makeButterfly(rand, butterflyPalette));
    for (let i = 0; i < Math.round(26 * (isEco ? 0.72 : 1)); i++) ctx.addCreature(kit.makeBee(rand));
    for (let i = 0; i < Math.round(12 * (isEco ? 0.75 : 1)); i++) ctx.addCreature(kit.makeDragonfly(rand));
    for (let i = 0; i < Math.round(20 * (isEco ? 0.72 : 1)); i++) ctx.addCreature(kit.makeLadybug(rand));

    // Realistic wildlife: soaring & low-gliding birds, grazing deer/fawns, hopping rabbits, brook swans
    const birdColors = ['#4a4a55', '#7a5c48', '#5b6b8c', '#d8dee9', '#8b5e46'];
    for (let i = 0; i < 8; i++) ctx.addCreature(kit.makeBird(rand, birdColors[i % birdColors.length], false));
    for (let i = 0; i < (isEco ? 5 : 9); i++) ctx.addCreature(kit.makeBird(rand, birdColors[(i + 2) % birdColors.length], true));

    for (let i = 0; i < (isEco ? 3 : 5); i++) ctx.addCreature(kit.makeDeer(rand, i % 2 === 1));
    for (let i = 0; i < (isEco ? 4 : 8); i++) ctx.addCreature(kit.makeRabbit(rand));
    for (let i = 0; i < (isEco ? 2 : 4); i++) ctx.addCreature(kit.makeSwan(rand, stream, WATER_Y));
  },
};

function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
