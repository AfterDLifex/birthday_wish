import { Component, OnInit, inject, output } from '@angular/core';
import { AudioService } from '../../core/services/audio.service';

interface World {
  id: string;
  icon: string;
  title: string;
  desc: string;
  featured?: boolean;
}

const CHAPTERS: World[] = [
  { id: 'story', icon: 'i-book', title: 'Birthday Story', desc: 'How it all began — the first hello.' },
  { id: 'connection', icon: 'i-link', title: 'Our Story', desc: 'The chapters of us, told slowly.' },
  { id: 'poems', icon: 'i-poem', title: 'Poems', desc: 'Verses written for quiet nights.' },
  { id: 'games', icon: 'i-game', title: 'Games', desc: 'Twelve little games among the stars.' },
  { id: 'wishes', icon: 'i-heart', title: 'Wishes', desc: 'A jar of hopes and a canvas of dreams.' },
  { id: 'sky', icon: 'i-constellation', title: 'Sky', desc: 'Readings from the night above.' },
  { id: 'special', icon: 'i-cake', title: 'Special', desc: 'Countdowns, hugs and open-when letters.' },
  { id: 'vow', icon: 'i-seal', title: 'Vows', desc: 'The five promises, kept quietly.' },
];

@Component({
  selector: 'app-world-hub',
  templateUrl: './world-hub.html',
})
export class WorldHubComponent implements OnInit {
  private audio = inject(AudioService);
  readonly visit = output<string>();
  protected readonly chapters = CHAPTERS;

  private tiltEl: HTMLElement | null = null;
  private reduceMotion = false;

  go(id: string): void {
    this.audio.click();
    this.visit.emit(id);
  }

  onMove(e: PointerEvent): void {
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
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    card.style.setProperty('--ry', (px * 16).toFixed(2) + 'deg');
    card.style.setProperty('--rx', (-py * 14).toFixed(2) + 'deg');
    card.style.setProperty('--mx', ((px + 0.5) * 100).toFixed(1) + '%');
    card.style.setProperty('--my', ((py + 0.5) * 100).toFixed(1) + '%');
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
}
