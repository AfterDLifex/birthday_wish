import * as THREE from 'three';
import type { WorldContext, WorldDefinition, WorldZone } from './world.models';
import * as kit from './world-kit';
import { FLOWER_TYPES } from './world-kit';

const WORLD_SIZE = 360;
const SEGMENTS = 170;
const WATER_Y = 0.55;

/* The brook: a lazy S-curve running north → south through the valley. */
function streamPoints(): { x: number; z: number }[] {
  const pts: { x: number; z: number }[] = [];
  for (let z = -185; z <= 185; z += 10) {
    pts.push({ x: 18 * Math.sin(z * 0.02) + 9 * Math.sin(z * 0.047 + 1.3), z });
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
  density: number; // flowers per zone
}

const ZONES: ZoneDef[] = [
  { id: 'meadow', name: 'Flower Crown Meadow', x: 0, z: 12, radius: 30, flowerMix: ['daisy', 'tulip', 'rose'], density: 420 },
  { id: 'roses', name: 'Rose Terrace', x: -62, z: 28, radius: 26, flowerMix: ['rose', 'rose', 'lavender', 'tulip'], density: 380 },
  { id: 'sunflowers', name: 'Sunflower Field', x: 66, z: -28, radius: 28, flowerMix: ['sunflower', 'sunflower', 'daisy'], density: 300 },
  { id: 'brook', name: 'Brookside', x: -14, z: -72, radius: 24, flowerMix: ['daisy', 'lavender', 'tulip'], density: 280 },
  { id: 'pines', name: 'Pine Grove', x: -8, z: 92, radius: 30, flowerMix: ['lavender', 'daisy', 'rose'], density: 240 },
  { id: 'castle', name: "Princess's Castle", x: 20, z: -108, radius: 30, flowerMix: ['rose', 'tulip'], density: 140 },
];

/* Glowing doorways — walk into one and press E (or tap) to visit that feature. */
const PORTALS: { x: number; z: number; label: string; target: string; accent: string }[] = [
  { x: 4, z: 26, label: 'The Little Universe', target: 'universe', accent: '#c58bf0' },
  { x: -52, z: 40, label: 'Poems Arbor', target: 'poems', accent: '#f0a3b8' },
  { x: 56, z: -16, label: 'Game Meadow', target: 'games', accent: '#5fe0c0' },
  { x: -22, z: -60, label: 'Wish Brook', target: 'wishes', accent: '#ff9ec4' },
  { x: -14, z: 104, label: 'Story Pines', target: 'story', accent: '#8b95f0' },
  { x: 2, z: -92, label: 'Our Story Hall', target: 'connection', accent: '#8b95f0' },
  { x: 14, z: -90, label: 'Star Tower', target: 'sky', accent: '#7fb2ff' },
  { x: 26, z: -92, label: 'Celebration Hall', target: 'special', accent: '#ffb454' },
  { x: 38, z: -90, label: 'Promise Chapel', target: 'vow', accent: '#d4a853' },
];

export const valleyGardenWorld: WorldDefinition = {
  id: 'valley-garden',
  title: "Princess's Vale",
  tagline: 'A fairytale flower valley beneath the castle',
  description:
    'Wander a hidden valley carpeted with flowers as the little princess. Glowing portals among the blooms and around the castle lead to every story, poem, game and promise.',
  icon: 'i-flower',
  accent: '#ff8fb8',
  spawn: { x: 0, z: 12 },
  playerStyle: 'princess',

  build(ctx: WorldContext) {
    const rand = ctx.rand;
    const stream = streamPoints();
    const fbm = kit.makeFbm(11, 4);
    const fbmFine = kit.makeFbm(23, 3);
    const noiseFine = kit.makeNoise2D(31);

    /* ------------------------------- terrain -------------------------------- */

    const heightAt = (x: number, z: number): number => {
      const r = Math.hypot(x, z);
      // rolling meadow floor
      let h = fbm(x * 0.014, z * 0.014) * 3.2 + fbmFine(x * 0.06, z * 0.06) * 0.55;
      // mountains rise beyond the valley rim
      const rim = smooth(105, 185, r);
      const ridge = 1 - Math.abs(fbm(x * 0.02 + 9, z * 0.02 + 9));
      h += rim * rim * (26 + ridge * 30 + r * 0.08);
      // carve the brook channel
      const d = distToStream(x, z, stream);
      const carve = smooth(7.5, 1.4, d) * 2.4;
      h -= carve;
      return h;
    };

    const ground = heightAt;
    ctx.setGround(ground);
    ctx.setBounds({ minX: -132, maxX: 132, minZ: -132, maxZ: 132 });

    const terrain = kit.buildTerrain({
      size: WORLD_SIZE,
      segments: SEGMENTS,
      heightAt: ground,
      lowColor: '#69b95c',
      highColor: '#7d8ba0',
      rockStart: 16,
      snowStart: 44,
      meadowNoise: noiseFine,
    });
    ctx.scene.add(terrain);

    /* --------------------------------- zones --------------------------------- */

    ZONES.forEach((z) => ctx.addZone({ id: z.id, name: z.name, x: z.x, z: z.z, radius: z.radius }));

    /* --------------------------------- brook --------------------------------- */

    const water = kit.buildWaterRibbon(stream, WATER_Y, 3.4, '#3f9fd8');
    ctx.scene.add(water);
    const waterSpots = stream
      .filter((_, i) => i % 3 === 0)
      .map((p) => new THREE.Vector3(p.x, WATER_Y + 0.15, p.z));
    ctx.addWaterSpots(waterSpots);

    // gentle flowing shimmer on the brook surface
    const waterPos = water.geometry.attributes['position'] as THREE.BufferAttribute;
    const waterBase = new Float32Array(waterPos.array as Float32Array);
    ctx.addUpdater((t) => {
      const m = water.material as THREE.MeshStandardMaterial;
      m.opacity = 0.72 + Math.sin(t * 1.8) * 0.06;
      for (let i = 0; i < waterPos.count; i++) {
        const x = waterBase[i * 3];
        const z = waterBase[i * 3 + 2];
        waterPos.setY(i, WATER_Y + Math.sin(t * 2.2 + x * 0.9 + z * 0.6) * 0.05);
      }
      waterPos.needsUpdate = true;
    });

    /* -------------------------------- flowers -------------------------------- */

    const flowerSpotsAll: THREE.Vector3[] = [];
    const inMeadow = (x: number, z: number) => {
      const d = distToStream(x, z, stream);
      const h = ground(x, z);
      // dry land only: clear of the channel, above carved-out pits, below the peaks
      return d > 4.5 && h > -2 && h < 15;
    };

    const zoneSampler = (zone: ZoneDef, margin = 0) => {
      return (): { x: number; z: number } | null => {
        const a = rand() * Math.PI * 2;
        const rr = Math.sqrt(rand()) * (zone.radius - margin);
        const x = zone.x + Math.cos(a) * rr;
        const z = zone.z + Math.sin(a) * rr;
        if (!inMeadow(x, z)) return null;
        // keep flower fields out of the spawn clearing
        if (Math.hypot(x, z - 12) < 6) return null;
        return { x, z };
      };
    };

    ZONES.forEach((zone) => {
      zone.flowerMix.forEach((typeId) => {
        const type = FLOWER_TYPES.find((f) => f.id === typeId)!;
        const res = kit.scatterFlowers(ctx.scene, {
          type,
          count: Math.ceil(zone.density / zone.flowerMix.length),
          rand,
          place: zoneSampler(zone, 3),
          groundAt: ground,
          scale: [0.95, 1.8],
        });
        flowerSpotsAll.push(...res.headPositions);
      });
    });
    ctx.addFlowerSpots(flowerSpotsAll);

    /* ------------------------------- grass ----------------------------------- */

    kit.scatterGrass(ctx.scene, {
      count: 2600,
      rand,
      place: () => {
        const a = rand() * Math.PI * 2;
        const rr = Math.sqrt(rand()) * 120;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        if (!inMeadow(x, z)) return null;
        return { x, z };
      },
      groundAt: ground,
      bounds: { minX: -132, maxX: 132, minZ: -132, maxZ: 132 },
    });

    /* --------------------------------- trees --------------------------------- */

    const placedTrees: { x: number; z: number }[] = [];
    kit.scatterBroadleaf(ctx.scene, {
      count: 55,
      rand,
      minDist: 7,
      placed: placedTrees,
      place: () => {
        const a = rand() * Math.PI * 2;
        const rr = 30 + rand() * 95;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        const h = ground(x, z);
        if (distToStream(x, z, stream) < 6 || h > 18) return null;
        return { x, z };
      },
      groundAt: ground,
      scale: [0.9, 2.1],
    });

    kit.scatterPines(ctx.scene, {
      count: 95,
      rand,
      minDist: 6,
      placed: placedTrees,
      place: () => {
        const a = rand() * Math.PI * 2;
        const rr = 95 + rand() * 55;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        const h = ground(x, z);
        if (h < 4 || h > 42 || distToStream(x, z, stream) < 8) return null;
        return { x, z };
      },
      groundAt: ground,
      scale: [0.9, 2.4],
    });

    kit.scatterRocks(ctx.scene, {
      count: 55,
      rand,
      place: () => {
        const a = rand() * Math.PI * 2;
        const rr = Math.sqrt(rand()) * 135;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        return { x, z };
      },
      groundAt: ground,
      scale: [0.5, 2.2],
    });

    /* --------------------------- garden footpath ----------------------------- */

    // a winding dirt path from the meadow to the castle forecourt
    const pathPts: { x: number; z: number }[] = [];
    for (let z = 20; z >= -96; z -= 8) {
      const t = (20 - z) / 116;
      pathPts.push({ x: 2 + Math.sin(t * Math.PI * 1.6) * 7 + t * 10, z });
    }
    const path = kit.buildWaterRibbon(pathPts, 0, 3.2, '#b98d5f');
    const pathMat = path.material as THREE.MeshStandardMaterial;
    pathMat.transparent = false;
    pathMat.opacity = 1;
    pathMat.roughness = 1;
    // drape the ribbon over the terrain
    const pathPos = path.geometry.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pathPos.count; i++) {
      pathPos.setY(i, ground(pathPos.getX(i), pathPos.getZ(i)) + 0.07);
    }
    pathPos.needsUpdate = true;
    path.receiveShadow = true;
    ctx.scene.add(path);

    /* ------------------------------ the castle ------------------------------- */

    const castle = kit.makeCastle();
    const castleX = 20;
    const castleZ = -108;
    castle.position.set(castleX, ground(castleX, castleZ) - 0.1, castleZ);
    // grand door faces the meadow and portals (+z toward spawn)
    castle.rotation.y = 0;
    ctx.scene.add(castle);

    /* ------------------------------- portals -------------------------------- */

    PORTALS.forEach((p) => {
      const gy = ground(p.x, p.z);
      ctx.addPortal({ x: p.x, z: p.z, radius: 4.5, label: p.label, target: p.target, accent: p.accent });
      const portal = kit.makePortal(p.accent);
      portal.object.position.set(p.x, gy + 1.9, p.z);
      portal.object.rotation.y = Math.atan2(castleX - p.x, castleZ - p.z) + Math.PI;
      ctx.addCreature(portal);
    });

    /* ---------------------------------- sky ---------------------------------- */

    ctx.scene.background = new THREE.Color('#8ecdf7');
    ctx.scene.fog = new THREE.Fog('#cfe8ff', 140, 560);

    const clouds: THREE.Group[] = [];
    for (let i = 0; i < 11; i++) {
      const c = kit.makeCloud(rand);
      const a = rand() * Math.PI * 2;
      const rr = 60 + rand() * 220;
      c.position.set(Math.cos(a) * rr, 85 + rand() * 55, Math.sin(a) * rr);
      const s = 1.4 + rand() * 2.6;
      c.scale.setScalar(s);
      clouds.push(c);
      ctx.scene.add(c);
    }
    ctx.addUpdater((t, dt) => {
      clouds.forEach((c, i) => {
        c.position.x += dt * (1.2 + (i % 3) * 0.5);
        if (c.position.x > 320) c.position.x = -320;
      });
    });

    const pollen = kit.makePollen(rand, { count: 320, area: 190, color: '#fff3c4', size: 0.13, opacity: 0.65 });
    ctx.scene.add(pollen.points);
    ctx.addUpdater((t, dt) => pollen.tick(t, dt));

    // petals drifting down from the flowers
    const petals = kit.makePollen(rand, { count: 140, area: 170, color: '#ffb3c7', size: 0.17, opacity: 0.55, fall: true });
    ctx.scene.add(petals.points);
    ctx.addUpdater((t, dt) => petals.tick(t, dt));

    /* -------------------------------- creatures ------------------------------- */

    const butterflyPalette = ['#ff8fa3', '#ffd166', '#c58bf0', '#7fd8ff', '#ff9e6d', '#f2f2f2'];
    for (let i = 0; i < 20; i++) ctx.addCreature(kit.makeButterfly(rand, butterflyPalette));
    for (let i = 0; i < 16; i++) ctx.addCreature(kit.makeBee(rand));
    for (let i = 0; i < 8; i++) ctx.addCreature(kit.makeDragonfly(rand));
    for (let i = 0; i < 14; i++) ctx.addCreature(kit.makeLadybug(rand));
    for (let i = 0; i < 7; i++) ctx.addCreature(kit.makeBird(rand, ['#4a4a55', '#7a5c48', '#5b6b8c'][i % 3]));
  },
};

function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
