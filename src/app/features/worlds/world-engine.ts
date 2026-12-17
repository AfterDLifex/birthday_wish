import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { WorldContext, WorldDefinition, WorldPortal, WorldQuality, WorldZone, Creature, CreatureContext } from './world.models';
import * as kit from './world-kit';
import { getWorldTextures, SHARED_TEXTURES } from './world-textures';

const WALK_SPEED = 9.2;
const SPRINT_MULT = 1.68;

interface Particle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
  size: number;
}

export interface JoystickState {
  active: boolean;
  ox: number;
  oy: number;
  dx: number;
  dy: number;
}

/**
 * Owns the WebGL renderer, physical atmospheric sky & IBL lighting, HDR bloom composer,
 * third-person camera rig, mobile touch controls, and frame loop.
 */
export class WorldEngine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly isMobile: boolean;

  private host: HTMLElement;
  private clock = new THREE.Clock();
  private raf = 0;
  private disposed = false;
  private quality: WorldQuality;

  // post-processing
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private outputPass: OutputPass | null = null;

  // physical sky & environment IBL
  private sky!: Sky;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private sunDir = new THREE.Vector3();

  // player rig
  private player!: THREE.Group;
  private playerPos = new THREE.Vector3();
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private targetYaw = 0;
  private moveBlend = 0;

  // camera rig
  private camYaw = 0.6;
  private camPitch = 0.38;
  private camDist = 26;
  private camDistTarget = 12.5;
  private introT = 0;

  // input
  private keys = new Set<string>();
  private lookPointer: number | null = null;
  private lookLast = { x: 0, y: 0 };
  private tapStart = { x: 0, y: 0, time: 0 };
  private joyPointer: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private joyVec = { x: 0, y: 0 };
  private pointers = new Map<number, { x: number; y: number; type: string }>();
  private pinchDist: number | null = null;
  private dragged = false;

  // world state
  private currentDef: WorldDefinition | null = null;
  private updaters: ((t: number, dt: number) => void)[] = [];
  private creatures: Creature[] = [];
  private disposers: (() => void)[] = [];
  private zones: WorldZone[] = [];
  private portals: WorldPortal[] = [];
  private activePortal: WorldPortal | null = null;
  private zoneIndex = -1;
  private groundAt: (x: number, z: number) => number = () => 0;
  private bounds = { minX: -140, maxX: 140, minZ: -140, maxZ: 140 };
  private flowerSpots: THREE.Vector3[] = [];
  private waterSpots: THREE.Vector3[] = [];
  private rand: () => number = Math.random;
  private randRange = (a: number, b: number) => a + this.rand() * (b - a);
  private pick = <T,>(arr: readonly T[]): T => arr[Math.floor(this.rand() * arr.length)];

  onZone: ((name: string | null) => void) | null = null;
  onPortal: ((portal: WorldPortal | null) => void) | null = null;
  onPortalEnter: ((target: string) => void) | null = null;
  onWorldReady: (() => void) | null = null;
  onJoystick: ((state: JoystickState) => void) | null = null;

  // particles
  private particleGeo!: THREE.BufferGeometry;
  private particlePos!: Float32Array;
  private particleCol!: Float32Array;
  private particlePoints!: THREE.Points;
  private particles: Particle[] = [];
  private readonly MAX_PARTICLES = 400;

  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private tmpV = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();

  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private sunGlow!: THREE.Sprite;
  private sunOffset = new THREE.Vector3(105, 82, 130);

  constructor(host: HTMLElement) {
    this.host = host;
    this.isMobile =
      (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
    this.quality = this.isMobile ? 'eco' : 'high';

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobile,
      powerPreference: 'high-performance',
    });
    this.applyRendererQuality();
    this.renderer.setSize(host.clientWidth || 1, host.clientHeight || 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';

    this.camera = new THREE.PerspectiveCamera(56, (host.clientWidth || 1) / (host.clientHeight || 1), 0.15, 1200);
    this.camera.position.set(0, 30, 60);

    this.sunDir.copy(this.sunOffset).normalize();

    this.initSkyAndIBL();
    this.initParticles();
    this.ensureLights();
    this.initPostProcessing();
    this.bindInput();
    this.loop();
  }

  getQuality(): WorldQuality {
    return this.quality;
  }

  setQuality(q: WorldQuality): void {
    if (this.quality === q) return;
    this.quality = q;
    this.applyRendererQuality();
    if (this.sun) {
      const sm = q === 'high' ? 2048 : 1024;
      if (this.sun.shadow.mapSize.width !== sm) {
        this.sun.shadow.mapSize.set(sm, sm);
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
      }
    }
    this.resize();
    if (this.currentDef) this.loadWorld(this.currentDef);
  }

  private applyRendererQuality(): void {
    const cap = this.quality === 'high' ? (this.isMobile ? 1.5 : 2) : 1.25;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  }

  /* ------------------------------ sky & IBL --------------------------------- */

  private initSkyAndIBL(): void {
    this.sky = new Sky();
    this.sky.scale.setScalar(10000);
    const u = this.sky.material.uniforms;
    u['turbidity'].value = 2.4;
    u['rayleigh'].value = 1.3;
    u['mieCoefficient'].value = 0.0045;
    u['mieDirectionalG'].value = 0.84;
    u['sunPosition'].value.copy(this.sunDir).multiplyScalar(4000);
    u['cloudScale'].value = 0.00022;
    u['cloudSpeed'].value = 0.000025;
    u['cloudCoverage'].value = 0.4;
    u['cloudDensity'].value = 0.45;
    u['cloudElevation'].value = 0.55;
    this.scene.add(this.sky);

    // Bake sky environment into PMREM for realistic PBR reflections & ambient bounce
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      const envSky = new Sky();
      envSky.scale.setScalar(1000);
      const eu = envSky.material.uniforms;
      eu['turbidity'].value = 2.4;
      eu['rayleigh'].value = 1.3;
      eu['mieCoefficient'].value = 0.0045;
      eu['mieDirectionalG'].value = 0.84;
      eu['sunPosition'].value.copy(this.sunDir).multiplyScalar(400);
      eu['showSunDisc'].value = 0;
      envScene.add(envSky);
      this.envRT = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.72;
      envSky.geometry.dispose();
      envSky.material.dispose();
      pmrem.dispose();
    } catch {
      /* fallback if WebGL context lacks float PMREM */
    }
  }

  private initPostProcessing(): void {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.45, 0.95);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
  }

  /* --------------------------------- worlds --------------------------------- */

  loadWorld(def: WorldDefinition): void {
    this.currentDef = def;
    this.unloadWorld();

    this.updaters = [];
    this.creatures = [];
    this.disposers = [];
    this.zones = [];
    this.portals = [];
    this.activePortal = null;
    this.zoneIndex = -1;
    this.flowerSpots = [];
    this.waterSpots = [];
    this.particles = [];
    this.introT = 0;
    this.camDist = 30;
    this.camDistTarget = this.isMobile ? 11.5 : 12.5;

    const seed = def.id.split('').reduce((a, c) => a + c.charCodeAt(0), 7);
    this.rand = kit.mulberry32(seed * 7919 + 13);
    this.randRange = (a, b) => a + this.rand() * (b - a);
    this.pick = <T,>(arr: readonly T[]): T => arr[Math.floor(this.rand() * arr.length)];

    this.scene.fog = new THREE.FogExp2('#c9e3f7', 0.0021);
    this.ensureLights();

    const ctx: WorldContext = {
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      kit,
      isMobile: this.isMobile,
      quality: this.quality,
      sunDirection: this.sunDir,
      playerPosition: this.playerPos,
      rand: this.rand,
      randRange: this.randRange,
      pick: this.pick,
      groundAt: (x, z) => this.groundAt(x, z),
      bounds: this.bounds,
      setGround: (fn) => (this.groundAt = fn),
      setBounds: (b) => (this.bounds = b),
      addFlowerSpots: (spots) => this.flowerSpots.push(...spots),
      addWaterSpots: (spots) => this.waterSpots.push(...spots),
      addPortal: (p) => this.portals.push({ ...p }),
      addZone: (z) => this.zones.push(z),
      addUpdater: (fn) => this.updaters.push(fn),
      addCreature: (c) => {
        this.creatures.push(c);
        this.scene.add(c.object);
      },
      addDisposer: (fn) => this.disposers.push(fn),
    };

    this.groundAt = () => 0;
    this.bounds = { minX: -140, maxX: 140, minZ: -140, maxZ: 140 };

    def.build(ctx);

    this.player = kit.makeWanderer(def.playerStyle === 'princess' ? { princess: true } : undefined);
    this.playerPos.set(def.spawn.x, this.groundAt(def.spawn.x, def.spawn.z), def.spawn.z);
    this.player.position.copy(this.playerPos);
    this.scene.add(this.player);

    const cctx: CreatureContext = {
      rand: this.rand,
      randRange: this.randRange,
      pick: this.pick,
      groundAt: (x, z) => this.groundAt(x, z),
      flowerSpots: this.flowerSpots,
      waterSpots: this.waterSpots,
      bounds: this.bounds,
    };
    this.creatureCtx = cctx;

    this.camYaw = Math.PI * 0.92;
    this.camPitch = 0.34;
    this.updateCamera(1);

    this.onWorldReady?.();
  }

  private creatureCtx!: CreatureContext;

  getZones(): readonly WorldZone[] {
    return this.zones;
  }

  getWorldBounds() {
    return this.bounds;
  }

  teleport(x: number, z: number): void {
    this.playerPos.set(x, this.groundAt(x, z), z);
    this.player.position.copy(this.playerPos);
    this.zoneIndex = -1;
  }

  private unloadWorld(): void {
    const keep = new Set<THREE.Object3D>([this.sky, this.sun, this.hemi, this.sunGlow, this.particlePoints]);
    const toRemove: THREE.Object3D[] = [];
    this.scene.children.forEach((c) => {
      if (!keep.has(c)) toRemove.push(c);
    });
    toRemove.forEach((c) => {
      this.scene.remove(c);
      c.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((mm) => this.disposeMaterialSafe(mm));
        else if (mat) this.disposeMaterialSafe(mat);
      });
    });
    this.disposers.forEach((fn) => {
      try {
        fn();
      } catch {
        /* noop */
      }
    });
  }

  private disposeMaterialSafe(mat: THREE.Material): void {
    const m = mat as THREE.MeshStandardMaterial;
    for (const tex of [m.map, m.normalMap, m.roughnessMap, m.alphaMap, m.bumpMap]) {
      if (tex && !SHARED_TEXTURES.has(tex)) tex.dispose();
    }
    mat.dispose();
  }

  /* --------------------------------- lights ---------------------------------- */

  private ensureLights(): void {
    if (!this.hemi) {
      this.hemi = new THREE.HemisphereLight('#c4e4ff', '#4b6e3c', 0.85);
      this.scene.add(this.hemi);
    }
    if (!this.sun) {
      this.sun = new THREE.DirectionalLight('#fff1d4', 2.8);
      this.sun.castShadow = true;
      const sm = this.quality === 'high' ? 2048 : 1024;
      this.sun.shadow.mapSize.set(sm, sm);
      const sc = this.sun.shadow.camera;
      sc.left = -75;
      sc.right = 75;
      sc.top = 75;
      sc.bottom = -75;
      sc.near = 10;
      sc.far = 420;
      this.sun.shadow.bias = -0.00045;
      this.sun.shadow.normalBias = 0.03;
      this.scene.add(this.sun, this.sun.target);
    }
    if (!this.sunGlow) {
      this.sunGlow = kit.makeSunGlow();
      this.scene.add(this.sunGlow);
    }
  }

  /* --------------------------------- input ----------------------------------- */

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', 'e'].includes(k)) {
      this.keys.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
      if (k === 'e' && !e.repeat && this.activePortal) this.onPortalEnter?.(this.activePortal.target);
    }
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());

  private onPointerDown = (e: PointerEvent) => {
    this.dragged = false;
    this.renderer.domElement.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    const rect = this.renderer.domElement.getBoundingClientRect();
    const isTouch = e.pointerType === 'touch';
    if (isTouch && e.clientX - rect.left < rect.width * 0.44 && this.joyPointer === null) {
      this.joyPointer = e.pointerId;
      this.joyOrigin = { x: e.clientX, y: e.clientY };
      this.joyVec = { x: 0, y: 0 };
      this.onJoystick?.({
        active: true,
        ox: e.clientX - rect.left,
        oy: e.clientY - rect.top,
        dx: 0,
        dy: 0,
      });
    } else if (this.lookPointer === null) {
      this.lookPointer = e.pointerId;
      this.lookLast = { x: e.clientX, y: e.clientY };
      this.tapStart = { x: e.clientX, y: e.clientY, time: performance.now() };
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const prev = this.pointers.get(e.pointerId);
    if (prev) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: prev.type });
    this.updatePinch();
    if (e.pointerId === this.joyPointer) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const dx = e.clientX - this.joyOrigin.x;
      const dy = e.clientY - this.joyOrigin.y;
      const len = Math.hypot(dx, dy);
      const max = 52;
      const cl = len > max ? max / len : 1;
      this.joyVec.x = (dx * cl) / max;
      this.joyVec.y = (dy * cl) / max;
      this.onJoystick?.({
        active: true,
        ox: this.joyOrigin.x - rect.left,
        oy: this.joyOrigin.y - rect.top,
        dx: dx * cl,
        dy: dy * cl,
      });
      return;
    }
    if (e.pointerId !== this.lookPointer) return;
    const dx = e.clientX - this.lookLast.x;
    const dy = e.clientY - this.lookLast.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) this.dragged = true;
    this.lookLast = { x: e.clientX, y: e.clientY };
    this.camYaw -= dx * 0.0052;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.06, 1.25);
  };

  private updatePinch(): void {
    const touches = [...this.pointers.entries()].filter(([, p]) => p.type === 'touch');
    if (touches.length < 2) {
      this.pinchDist = null;
      return;
    }
    const [a, b] = touches;
    const d = Math.hypot(a[1].x - b[1].x, a[1].y - b[1].y);
    if (this.pinchDist !== null && d > 0) {
      this.camDistTarget = THREE.MathUtils.clamp(this.camDistTarget * (this.pinchDist / d), 4, 70);
    }
    this.pinchDist = d;
  }

  private onPointerUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    this.updatePinch();
    if (e.pointerId === this.joyPointer) {
      this.joyPointer = null;
      this.joyVec = { x: 0, y: 0 };
      this.onJoystick?.({ active: false, ox: 0, oy: 0, dx: 0, dy: 0 });
    }
    if (e.pointerId === this.lookPointer) {
      // Touch tap-to-bloom burst
      if (e.pointerType === 'touch' && !this.dragged && performance.now() - this.tapStart.time < 280) {
        const move = Math.hypot(e.clientX - this.tapStart.x, e.clientY - this.tapStart.y);
        if (move < 8) this.burstAtScreenPoint(e.clientX, e.clientY);
      }
      this.lookPointer = null;
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.camDistTarget = THREE.MathUtils.clamp(this.camDistTarget * (1 + e.deltaY * 0.0011), 3.6, 70);
  };

  private onClick = (e: MouseEvent) => {
    if ((e as PointerEvent).pointerType === 'touch' || this.dragged) {
      this.dragged = false;
      return;
    }
    this.burstAtScreenPoint(e.clientX, e.clientY);
  };

  private burstAtScreenPoint(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const h of hits) {
      if ((h.object as THREE.Mesh).isMesh && h.object !== this.sky && h.point.y < 32) {
        this.burst(h.point.x, h.point.y + 0.25, h.point.z, 16);
        break;
      }
    }
  }

  private bindInput(): void {
    const el = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointercancel', this.onPointerUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('click', this.onClick);
  }

  /* -------------------------------- particles -------------------------------- */

  private initParticles(): void {
    const tex = getWorldTextures();
    this.particlePos = new Float32Array(this.MAX_PARTICLES * 3);
    this.particleCol = new Float32Array(this.MAX_PARTICLES * 3);
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePos, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleCol, 3));
    const mat = new THREE.PointsMaterial({
      map: tex.petalParticle,
      size: 0.3,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      alphaTest: 0.05,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  /** Petal/sparkle burst at a world position. */
  burst(x: number, y: number, z: number, n = 16, color?: THREE.ColorRepresentation): void {
    const palette = color
      ? [new THREE.Color(color)]
      : ['#ff8fa3', '#ffd166', '#c58bf0', '#ffffff', '#ffb3c7'].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= this.MAX_PARTICLES) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const up = Math.random() * 3.2 + 1.6;
      const sp = Math.random() * 2.5 + 0.8;
      this.particles.push({
        pos: new THREE.Vector3(x, y, z),
        vel: new THREE.Vector3(Math.cos(a) * sp, up, Math.sin(a) * sp),
        life: 0,
        maxLife: 0.85 + Math.random() * 0.75,
        color: palette[Math.floor(Math.random() * palette.length)],
        size: 0.14 + Math.random() * 0.14,
      });
    }
  }

  private updateParticles(dt: number): void {
    let w = 0;
    for (const p of this.particles) {
      p.life += dt;
      if (p.life >= p.maxLife) continue;
      p.vel.y -= 5.2 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const k = 1 - p.life / p.maxLife;
      this.particlePos[w * 3] = p.pos.x;
      this.particlePos[w * 3 + 1] = p.pos.y;
      this.particlePos[w * 3 + 2] = p.pos.z;
      this.particleCol[w * 3] = p.color.r * k;
      this.particleCol[w * 3 + 1] = p.color.g * k;
      this.particleCol[w * 3 + 2] = p.color.b * k;
      this.particles[w] = p;
      w++;
    }
    this.particles.length = w;
    this.particleGeo.setDrawRange(0, w);
    (this.particleGeo.attributes['position'] as THREE.BufferAttribute).needsUpdate = true;
    (this.particleGeo.attributes['color'] as THREE.BufferAttribute).needsUpdate = true;
  }

  /* ---------------------------------- loop ----------------------------------- */

  private loop = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    this.updatePlayer(dt);
    this.updateCamera(dt);
    this.updateZones();

    if (this.sky) {
      this.sky.material.uniforms['time'].value = t;
    }

    for (const fn of this.updaters) fn(t, dt);
    for (const c of this.creatures) c.tick?.(t, dt, this.creatureCtx);
    this.updateParticles(dt);

    if (this.sun && this.player) {
      this.sun.position.copy(this.playerPos).add(this.sunOffset);
      this.sun.target.position.copy(this.playerPos);
      this.sunGlow.position.copy(this.playerPos).add(this.tmpV.copy(this.sunOffset).normalize().multiplyScalar(420));
    }

    if (this.quality === 'high' && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private updatePlayer(dt: number): void {
    if (!this.player) return;
    let ix = 0;
    let iz = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) iz -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) iz += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;
    ix += this.joyVec.x;
    iz += this.joyVec.y;

    const desired = this.tmpV.set(0, 0, 0);
    if (ix !== 0 || iz !== 0) {
      const len = Math.hypot(ix, iz);
      ix /= len;
      iz /= len;
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      const sprint = this.keys.has('shift') ? SPRINT_MULT : 1;
      const speed = WALK_SPEED * sprint;
      desired.set(ix * cos - iz * sin, 0, ix * sin + iz * cos).multiplyScalar(speed);
    }

    const blend = Math.min(1, dt * (desired.lengthSq() > 0 ? 9 : 12));
    this.playerVel.lerp(desired, blend);
    const spd = this.playerVel.length();
    this.moveBlend += ((spd > 0.4 ? Math.min(1, spd / WALK_SPEED) : 0) - this.moveBlend) * Math.min(1, dt * 8);

    if (spd > 0.15) {
      this.playerPos.addScaledVector(this.playerVel, dt);
      this.targetYaw = Math.atan2(this.playerVel.x, this.playerVel.z);
    }

    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, this.bounds.minX, this.bounds.maxX);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, this.bounds.minZ, this.bounds.maxZ);
    this.playerPos.y = this.groundAt(this.playerPos.x, this.playerPos.z);

    let dy = this.targetYaw - this.playerYaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.playerYaw += dy * Math.min(1, dt * (4 + this.moveBlend * 10));
    this.player.rotation.y = this.playerYaw;

    // Articulated natural princess stride + flowing gown/hair physics
    const t = this.clock.elapsedTime;
    const stride = Math.sin(t * 10.5);
    const swing = stride * 0.62 * this.moveBlend;

    const arms = this.player.userData['arms'] as THREE.Object3D[] | undefined;
    if (arms?.length === 2) {
      const idleArm = Math.sin(t * 2.1) * 0.035;
      arms[0].rotation.x = swing + idleArm;
      arms[1].rotation.x = -swing - idleArm;
      arms[0].rotation.z = -0.14 - this.moveBlend * 0.06;
      arms[1].rotation.z = 0.14 + this.moveBlend * 0.06;
    }

    const legs = this.player.userData['legs'] as THREE.Object3D[] | undefined;
    if (legs?.length === 2) {
      legs[0].rotation.x = -stride * 0.45 * this.moveBlend;
      legs[1].rotation.x = stride * 0.45 * this.moveBlend;
    }

    const skirt = this.player.userData['bob'] as THREE.Object3D | undefined;
    if (skirt) {
      skirt.scale.y = 1 + Math.abs(stride) * 0.035 * this.moveBlend + Math.sin(t * 2.1) * 0.01;
      skirt.rotation.x = -this.moveBlend * 0.09;
      skirt.rotation.z = Math.sin(t * 5.25) * 0.03 * this.moveBlend;
    }

    const hair = this.player.userData['hair'] as THREE.Object3D | undefined;
    if (hair) {
      hair.rotation.x = 0.08 + this.moveBlend * 0.34 + Math.sin(t * 10.5) * 0.05 * this.moveBlend + Math.sin(t * 1.9) * 0.025;
      hair.rotation.z = Math.sin(t * 5.25) * 0.06 * this.moveBlend;
    }

    const head = this.player.userData['head'] as THREE.Object3D | undefined;
    if (head) {
      head.rotation.y = THREE.MathUtils.clamp(dy * 0.25, -0.35, 0.35);
      head.rotation.x = Math.sin(t * 2.1) * 0.02;
    }

    this.player.rotation.z = Math.sin(t * 10.5) * 0.035 * this.moveBlend;
    const bob = Math.sin(t * 10.5) * 0.045 * this.moveBlend;
    this.player.position.set(this.playerPos.x, this.playerPos.y + Math.abs(bob), this.playerPos.z);
    this.player.rotation.x = this.moveBlend * 0.05;
  }

  private updateCamera(dt: number): void {
    if (!this.player) return;
    if (this.introT < 1) {
      this.introT = Math.min(1, this.introT + dt / 3.0);
      const e = 1 - Math.pow(1 - this.introT, 3);
      this.camDist = THREE.MathUtils.lerp(32, this.camDistTarget, e);
      this.camPitch = THREE.MathUtils.lerp(0.75, this.camPitch, e);
    } else {
      this.camDist = THREE.MathUtils.lerp(this.camDist, this.camDistTarget, Math.min(1, dt * 8));
    }

    const cp = Math.cos(this.camPitch);
    const bobY = Math.sin(this.clock.elapsedTime * 10.5) * 0.05 * this.moveBlend;
    const off = this.tmpV.set(
      Math.sin(this.camYaw) * cp * this.camDist,
      Math.sin(this.camPitch) * this.camDist + 1.25 + bobY,
      Math.cos(this.camYaw) * cp * this.camDist,
    );
    const desired = this.tmpV2.copy(this.playerPos).add(off);
    const minY = this.groundAt(desired.x, desired.z) + 0.65;
    if (desired.y < minY) desired.y = minY;
    this.camera.position.lerp(desired, Math.min(1, dt * 14));
    this.tmpV.copy(this.playerPos);
    this.tmpV.y += 1.18;
    this.camera.lookAt(this.tmpV);

    const targetFov = 56 + this.moveBlend * 6;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateZones(): void {
    if (!this.player) return;
    let portal: WorldPortal | null = null;
    for (const p of this.portals) {
      const dx = this.playerPos.x - p.x;
      const dz = this.playerPos.z - p.z;
      if (dx * dx + dz * dz < p.radius * p.radius) {
        portal = p;
        break;
      }
    }
    if (portal !== this.activePortal) {
      this.activePortal = portal;
      this.onPortal?.(portal);
    }
    if (this.zones.length === 0) return;
    let idx = -1;
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      const dx = this.playerPos.x - z.x;
      const dz = this.playerPos.z - z.z;
      if (dx * dx + dz * dz < z.radius * z.radius) {
        idx = i;
        break;
      }
    }
    if (idx !== this.zoneIndex) {
      this.zoneIndex = idx;
      this.onZone?.(idx >= 0 ? this.zones[idx].name : null);
    }
  }

  getActivePortal(): WorldPortal | null {
    return this.activePortal;
  }

  resize(): void {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.bloomPass?.setSize(w, h);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointercancel', this.onPointerUp);
    el.removeEventListener('wheel', this.onWheel);
    el.removeEventListener('click', this.onClick);
    this.unloadWorld();
    this.envRT?.dispose();
    this.bloomPass?.dispose();
    this.outputPass?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    el.remove();
  }
}
