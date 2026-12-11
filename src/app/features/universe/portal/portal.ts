import { Component, computed, inject, signal } from '@angular/core';
import { UniverseContentService } from '../services/universe-content.service';
import { UniverseStorageService } from '../services/universe-storage.service';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { Surprise } from '../universe.models';

const BIRTHDAY_MONTH = 7; // August (0-based)
const BIRTHDAY_DATE = 23;

@Component({ selector: 'app-portal', templateUrl: './portal.html' })
export class PortalComponent {
  private content = inject(UniverseContentService);
  private storage = inject(UniverseStorageService);
  private audio = inject(AudioService);
  private fx = inject(FxService);
  protected readonly surprises = this.content.surprises;
  protected readonly progress = this.storage.progress;
  protected readonly opened = signal<Surprise | null>(null);
  protected readonly starsFound = computed(() => this.progress().discoveredStars.length);
  protected readonly daily = this.pickDaily();
  protected readonly countdown = this.calcCountdown();

  private pickDaily(): Surprise {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const day = Math.floor((now.getTime() - start.getTime()) / 86400000);
    return this.surprises[day % this.surprises.length];
  }

  private calcCountdown(): { days: number; isToday: boolean } {
    const now = new Date();
    let target = new Date(now.getFullYear(), BIRTHDAY_MONTH, BIRTHDAY_DATE);
    if (now >= target) target = new Date(now.getFullYear() + 1, BIRTHDAY_MONTH, BIRTHDAY_DATE);
    const diff = target.getTime() - now.getTime();
    return { days: Math.max(0, Math.ceil(diff / 86400000)), isToday: diff <= 86400000 };
  }

  locked(s: Surprise): boolean {
    return (s.requiresStars || 0) > this.starsFound();
  }
  viewed(s: Surprise): boolean {
    return this.progress().viewedSurprises.includes(s.id);
  }
  open(s: Surprise): void {
    if (this.locked(s)) return;
    this.audio.chime();
    this.opened.set(s);
    this.storage.viewSurprise(s.id);
    this.fx.burst(window.innerWidth / 2, window.innerHeight * 0.4, 30);
  }
}
