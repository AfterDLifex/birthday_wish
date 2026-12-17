import type * as THREE from 'three';

export type WorldKit = typeof import('./world-kit');
export type WorldQuality = 'high' | 'eco';

/** A moving, living thing inside a world (butterfly, bee, falling leaf…). */
export interface Creature {
  object: THREE.Object3D;
  /** Called every frame with elapsed seconds, delta seconds and shared helpers. */
  tick?: (t: number, dt: number, ctx: CreatureContext) => void;
}

export interface CreatureContext {
  rand: () => number;
  randRange: (min: number, max: number) => number;
  pick: <T>(arr: readonly T[]) => T;
  /** World terrain height at a position — creatures stay glued to the ground. */
  groundAt: (x: number, z: number) => number;
  /** Flower-head anchor points creatures can visit. */
  flowerSpots: readonly THREE.Vector3[];
  waterSpots: readonly THREE.Vector3[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface WorldZone {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

/** A glowing doorway in the world — walk in and press E (or tap the button) to visit `target`. */
export interface WorldPortal {
  x: number;
  z: number;
  radius: number;
  label: string;
  /** Tab/feature id the portal opens (handled by the shell). */
  target: string;
  accent?: string;
}

/** Everything a world builder needs from the engine. */
export interface WorldContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  kit: WorldKit;
  isMobile: boolean;
  quality: WorldQuality;
  sunDirection: THREE.Vector3;
  playerPosition: THREE.Vector3;
  /** Deterministic random in [0,1) — same seed, same world. */
  rand: () => number;
  randRange: (min: number, max: number) => number;
  pick: <T>(arr: readonly T[]) => T;
  /** Terrain height function the world defined (used by the walker too). */
  groundAt: (x: number, z: number) => number;
  /** Walkable bounds for the player character. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Define the terrain height function — call before scattering anything. */
  setGround(fn: (x: number, z: number) => number): void;
  /** Define walkable bounds (defaults to a 280×280 area). */
  setBounds(b: { minX: number; maxX: number; minZ: number; maxZ: number }): void;
  /** Register points insects can visit (flower heads, water surface…). */
  addFlowerSpots(spots: readonly THREE.Vector3[]): void;
  addWaterSpots(spots: readonly THREE.Vector3[]): void;
  /** Register a glowing portal that opens a feature when entered. */
  addPortal(portal: WorldPortal): void;
  /** Register a named place — shown as a HUD chip and detected while walking. */
  addZone(zone: WorldZone): void;
  /** Register a per-frame updater (clouds drifting, water shimmering…). */
  addUpdater(fn: (t: number, dt: number) => void): void;
  /** Register a creature; its tick runs every frame. */
  addCreature(creature: Creature): void;
  /** Register cleanup run when the world is unloaded. */
  addDisposer(fn: () => void): void;
}

/**
 * One "real life" world. To add a new explorable place, write a builder
 * function and drop a WorldDefinition into WORLDS (worlds.registry.ts).
 */
export interface WorldDefinition {
  id: string;
  title: string;
  tagline: string;
  description: string;
  icon: string;
  accent: string;
  /** Where the wanderer spawns. */
  spawn: { x: number; z: number };
  /** Which wanderer model the player controls. */
  playerStyle?: 'wanderer' | 'princess';
  build(ctx: WorldContext): void;
}
