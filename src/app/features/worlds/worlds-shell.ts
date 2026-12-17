import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, computed, input, output, signal, viewChild } from '@angular/core';
import { JoystickState, WorldEngine } from './world-engine';
import { WORLDS, getWorld } from './worlds.registry';
import type { WorldDefinition, WorldPortal, WorldQuality } from './world.models';

@Component({
  selector: 'app-worlds-shell',
  templateUrl: './worlds-shell.html',
})
export class WorldsShellComponent implements OnInit, AfterViewInit, OnDestroy {
  /** Which world to open — defaults to the first registered world. */
  readonly worldId = input<string>('');
  /** A portal was entered — the app should open that feature tab. */
  readonly visit = output<string>();
  /** The map button was pressed — the app should open the world hub. */
  readonly home = output<void>();

  private host = viewChild.required<ElementRef<HTMLElement>>('host');
  private engine: WorldEngine | null = null;

  protected readonly worlds = WORLDS;
  protected readonly currentId = signal<string>('');
  protected readonly zoneName = signal<string | null>(null);
  protected readonly activePortal = signal<WorldPortal | null>(null);
  protected readonly zones = signal<{ id: string; name: string; x: number; z: number; radius: number }[]>([]);
  protected readonly isTouch = signal(false);
  protected readonly quality = signal<WorldQuality>('high');
  protected readonly joystick = signal<JoystickState>({ active: false, ox: 0, oy: 0, dx: 0, dy: 0 });

  protected readonly def = computed<WorldDefinition | undefined>(() => getWorld(this.currentId()));

  private resizeObs: ResizeObserver | null = null;
  private onResize = () => this.engine?.resize();

  ngOnInit(): void {
    this.isTouch.set(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
  }

  ngAfterViewInit(): void {
    const el = this.host().nativeElement;
    this.engine = new WorldEngine(el);
    this.quality.set(this.engine.getQuality());
    this.engine.onZone = (name) => this.zoneName.set(name);
    this.engine.onPortal = (p) => this.activePortal.set(p);
    this.engine.onJoystick = (j) => this.joystick.set(j);
    this.engine.onPortalEnter = (target) => {
      if (target) this.visit.emit(target);
    };
    this.engine.onWorldReady = () => {
      this.zones.set([...this.engine!.getZones()]);
    };
    this.loadWorld(this.worldId() || WORLDS[0]?.id || '');
    this.resizeObs = new ResizeObserver(this.onResize);
    this.resizeObs.observe(el);
    window.addEventListener('resize', this.onResize);
    this.engine.resize();
  }

  loadWorld(id: string): void {
    const def = getWorld(id);
    if (!def || !this.engine) return;
    this.zoneName.set(null);
    this.activePortal.set(null);
    this.zones.set([]);
    this.currentId.set(id);
    this.engine.loadWorld(def);
    window.scrollTo({ top: 0 });
  }

  toggleQuality(): void {
    if (!this.engine) return;
    const next: WorldQuality = this.quality() === 'high' ? 'eco' : 'high';
    this.quality.set(next);
    this.engine.setQuality(next);
  }

  teleportZone(zone: { x: number; z: number }): void {
    this.engine?.teleport(zone.x, zone.z);
  }

  enterPortal(): void {
    const p = this.engine?.getActivePortal();
    if (p) this.visit.emit(p.target);
  }

  ngOnDestroy(): void {
    this.resizeObs?.disconnect();
    window.removeEventListener('resize', this.onResize);
    this.engine?.dispose();
    this.engine = null;
  }
}
