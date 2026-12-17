import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, computed, inject, output } from '@angular/core';
import { AudioService } from '../../core/services/audio.service';
import { UniverseStorageService } from '../universe/services/universe-storage.service';
import { UniverseContentService } from '../universe/services/universe-content.service';
import { FxService } from '../../core/services/fx.service';
import { randInt } from '../../core/helpers';

const SEEN_KEY = 'rishika_worlds_seen';

interface World {
  id: string;
  icon: string;
  title: string;
  desc: string;
  meta: string;
  scene: string;
  accent: string;
}

const CHAPTERS: World[] = [
  { id: 'valley', icon: 'i-flower', title: 'Valley of Blooms', desc: 'A real place you can walk through — a mountain valley carpeted with flowers, butterflies, bees and a cold brook.', meta: 'Real world · 3D', scene: 'meadow', accent: '#7dd87d' },
  { id: 'story', icon: 'i-book', title: 'Birthday Story', desc: 'How it all began — the first hello, the first spark.', meta: 'The origin', scene: 'book', accent: '#f0a3b8' },
  { id: 'connection', icon: 'i-link', title: 'Our Story', desc: 'The chapters of us, told slowly, kept forever.', meta: 'Chapters', scene: 'orbit', accent: '#8b95f0' },
  { id: 'poems', icon: 'i-poem', title: 'Poems', desc: 'Verses written for quiet nights and loud hearts.', meta: 'Five verses', scene: 'verses', accent: '#c58bf0' },
  { id: 'games', icon: 'i-game', title: 'Games', desc: 'Twelve little games hidden among the stars.', meta: '12 games', scene: 'play', accent: '#5fe0c0' },
  { id: 'wishes', icon: 'i-heart', title: 'Wishes', desc: 'A jar of hopes, a canvas of dreams, a sky to send them to.', meta: 'Jar + canvas', scene: 'jar', accent: '#f0a3b8' },
  { id: 'sky', icon: 'i-constellation', title: 'Sky', desc: 'Readings from the night above, fresh every visit.', meta: 'Night readings', scene: 'moon', accent: '#7fb2ff' },
  { id: 'special', icon: 'i-cake', title: 'Special', desc: 'Countdowns, hugs and letters sealed for the right moment.', meta: 'Open when…', scene: 'cake', accent: '#ffb454' },
  { id: 'vow', icon: 'i-seal', title: 'Vows', desc: 'The five promises, kept quietly, every single day.', meta: '5 promises', scene: 'seal', accent: '#d4a853' },
];

@Component({
  selector: 'app-world-hub',
  templateUrl: './world-hub.html',
})
export class WorldHubComponent implements OnInit, AfterViewInit {
  private audio = inject(AudioService);
  private fx = inject(FxService);
  private storage = inject(UniverseStorageService);
  private content = inject(UniverseContentService);
  private host = inject(ElementRef<HTMLElement>);
  readonly visit = output<string>();
  protected readonly chapters = CHAPTERS;

  protected readonly uniStats = computed(() => {
    const p = this.storage.progress();
    return {
      stars: p.discoveredStars.length + '/' + this.content.stars.length,
      letters: p.readLetters.length,
      flowers: p.collectedFlowers.length,
    };
  });

  private tiltEl: HTMLElement | null = null;
  private reduceMotion = false;
  private observer: IntersectionObserver | null = null;
  private onScroll = () => {
    this.host.nativeElement.style.setProperty('--par', Math.min(window.scrollY, 900) + 'px');
  };

  go(id: string): void {
    this.audio.click();
    this.visit.emit(id);
  }

  seen(id: string): boolean {
    try {
      return (JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') as string[]).includes(id);
    } catch {
      return false;
    }
  }

  sparkle(e: MouseEvent): void {
    if ((e.target as HTMLElement).closest('button, a')) return;
    this.fx.burst(e.clientX, e.clientY, 7);
  }

  surprise(): void {
    const all = ['universe', ...this.chapters.map((c) => c.id)];
    this.go(all[randInt(0, all.length - 1)]);
  }

  onMove(e: PointerEvent): void {
    const hub = this.host.nativeElement;
    const r = hub.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * 100;
    const py = ((e.clientY - r.top) / r.height) * 100;
    hub.style.setProperty('--sx', px.toFixed(1) + '%');
    hub.style.setProperty('--sy', py.toFixed(1) + '%');
    if (this.reduceMotion || e.pointerType === 'touch') return;
    const card = (e.target as HTMLElement).closest('.world-card') as HTMLElement | null;
    if (card !== this.tiltEl) {
      if (this.tiltEl) {
        this.tiltEl.style.setProperty('--rx', '0deg');
        this.tiltEl.style.setProperty('--ry', '0deg');
      }
      this.tiltEl = card;
    }
    if (!card) return;
    const cr = card.getBoundingClientRect();
    const cx = (e.clientX - cr.left) / cr.width - 0.5;
    const cy = (e.clientY - cr.top) / cr.height - 0.5;
    card.style.setProperty('--ry', (cx * 16).toFixed(2) + 'deg');
    card.style.setProperty('--rx', (-cy * 14).toFixed(2) + 'deg');
    card.style.setProperty('--mx', ((cx + 0.5) * 100).toFixed(1) + '%');
    card.style.setProperty('--my', ((cy + 0.5) * 100).toFixed(1) + '%');
  }

  onLeave(): void {
    if (this.tiltEl) {
      this.tiltEl.style.setProperty('--rx', '0deg');
      this.tiltEl.style.setProperty('--ry', '0deg');
    }
    this.tiltEl = null;
  }

  ngOnInit(): void {
    this.reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  ngAfterViewInit(): void {
    const els = Array.from(this.host.nativeElement.querySelectorAll('.reveal')) as HTMLElement[];
    if (!('IntersectionObserver' in window) || this.reduceMotion) {
      els.forEach((el) => el.classList.add('in'));
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('in');
            this.observer?.unobserve(en.target);
          }
        });
      },
      { threshold: 0.18 },
    );
    els.forEach((el) => this.observer!.observe(el));
    window.addEventListener('scroll', this.onScroll, { passive: true });
    this.onScroll();
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    window.removeEventListener('scroll', this.onScroll);
  }
}
