import { AfterViewInit, Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { FxService } from './core/services/fx.service';
import { AudioService } from './core/services/audio.service';
import { ToastService } from './core/services/toast.service';
import { GamesService } from './features/games/services/games.service';
import { DrawCanvasService } from './features/wishes/services/draw-canvas.service';
import { HeartTrailService } from './core/services/heart-trail.service';
import { SecretService } from './core/services/secret.service';
import { AmbientHeartsService } from './core/services/ambient-hearts.service';
import { IntroComponent } from './features/intro/intro';
import { FloatingActionsComponent } from './shared/floating-actions/floating-actions';
import { StoryComponent } from './features/story/story';
import { ConnectionComponent } from './features/connection/connection';
import { PoemsComponent } from './features/poems/poems';
import { GamesComponent } from './features/games/games';
import { WishesComponent } from './features/wishes/wishes';
import { SkyComponent } from './features/sky/sky';
import { VowComponent } from './features/vow/vow';
import { SpecialComponent } from './features/special/special';
import { UniverseShellComponent } from './features/universe/universe-shell';
import { WorldHubComponent } from './features/world/world-hub';
import { WorldsShellComponent } from './features/worlds/worlds-shell';

const INTRO_KEY = 'rishika_intro_opened';
const SEEN_KEY = 'rishika_worlds_seen';

const TABS = [
  { id: 'valley', icon: 'i-flower', label: '3D Vale' },
  { id: 'hub', icon: 'i-sparkle', label: 'World Map' },
  { id: 'story', icon: 'i-book', label: 'Story' },
  { id: 'connection', icon: 'i-link', label: 'Our Story' },
  { id: 'poems', icon: 'i-poem', label: 'Poems' },
  { id: 'games', icon: 'i-game', label: 'Games' },
  { id: 'wishes', icon: 'i-heart', label: 'Wishes' },
  { id: 'sky', icon: 'i-constellation', label: 'Sky' },
  { id: 'special', icon: 'i-cake', label: 'Special' },
  { id: 'universe', icon: 'i-star', label: 'Universe' },
  { id: 'vow', icon: 'i-seal', label: 'Vow' },
] as const;

@Component({
  selector: 'app-root',
  imports: [
    IntroComponent,
    FloatingActionsComponent,
    StoryComponent,
    ConnectionComponent,
    PoemsComponent,
    GamesComponent,
    WishesComponent,
    SkyComponent,
    VowComponent,
    SpecialComponent,
    UniverseShellComponent,
    WorldHubComponent,
    WorldsShellComponent,
  ],
  templateUrl: './app.html',
})
export class App implements AfterViewInit, OnDestroy {
  private fx = inject(FxService);
  private audio = inject(AudioService);
  private toast = inject(ToastService);
  private games = inject(GamesService);
  private drawCanvas = inject(DrawCanvasService);
  private heartTrail = inject(HeartTrailService);
  private secret = inject(SecretService);
  private ambientHearts = inject(AmbientHeartsService);

  protected readonly tabs = TABS;
  protected readonly activeTab = signal<string>('valley');

  private story = viewChild(StoryComponent);
  private floating = viewChild(FloatingActionsComponent);
  private intro = viewChild(IntroComponent);
  private progressBar = viewChild<ElementRef<HTMLElement>>('progressBar');

  private onScroll = () => this.updProgress();
  private onResize = () => {
    this.fx.sizeFx();
    this.drawCanvas.fitDebounced();
  };
  private onOrientation = () => {
    setTimeout(() => {
      this.fx.sizeFx();
      this.drawCanvas.fit();
    }, 300);
  };
  private onKeydown = (e: KeyboardEvent) => this.secret.handleKey(e.key);
  private onDblClick = (e: MouseEvent) => {
    e.preventDefault();
    this.fx.burst(e.clientX, e.clientY, 26);
  };
  private onLoad = () => {
    this.drawCanvas.fit();
    this.story()?.animateLove();
    this.updProgress();
  };

  setTab(tab: string, btn?: HTMLElement): void {
    this.audio.click();
    try {
      const seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') as string[];
      if (!seen.includes(tab)) {
        seen.push(tab);
        localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
      }
    } catch {
      /* noop */
    }
    this.activeTab.set(tab);
    if (tab === 'games') {
      setTimeout(() => this.games.rebuildAll(), 60);
      setTimeout(() => this.games.rebuildAll(), 250);
    }
    if (tab === 'wishes') setTimeout(() => this.drawCanvas.fit(), 60);
    if (tab === 'vow') setTimeout(() => this.story()?.animateLove(), 200);
    btn?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }

  onIntroOpened(): void {
    try {
      localStorage.setItem(INTRO_KEY, '1');
    } catch {
      /* noop */
    }
    this.audio.resume();
    this.fx.burst(window.innerWidth / 2, window.innerHeight * 0.45, 70);
    setTimeout(() => {
      if (!this.audio.isPlaying()) this.floating()?.toggleAudio();
    }, 400);
    setTimeout(() => this.toast.show("Welcome to Princess's Vale ✦"), 1200);
    setTimeout(() => this.games.rebuildAll(), 800);
  }

  private updProgress(): void {
    const bar = this.progressBar()?.nativeElement;
    if (!bar) return;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    const p = h > 0 ? (window.scrollY / h) * 100 : 0;
    bar.style.width = Math.min(p, 100) + '%';
  }

  ngAfterViewInit(): void {
    this.fx.init();
    this.games.rebuildAll();
    this.heartTrail.init();
    this.ambientHearts.init();
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('keydown', this.onKeydown);
    window.addEventListener('dblclick', this.onDblClick);
    window.addEventListener('resize', this.onResize, { passive: true });
    window.addEventListener('orientationchange', this.onOrientation);
    window.addEventListener('load', this.onLoad);
    this.updProgress();
    try {
      if (localStorage.getItem(INTRO_KEY)) {
        this.activeTab.set('valley');
        setTimeout(() => this.intro()?.open(), 80);
      }
    } catch {
      /* noop */
    }
  }

  ngOnDestroy(): void {
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('keydown', this.onKeydown);
    window.removeEventListener('dblclick', this.onDblClick);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onOrientation);
    window.removeEventListener('load', this.onLoad);
  }
}
