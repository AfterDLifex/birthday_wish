import { Component, computed, inject, signal } from '@angular/core';
import { UniverseContentService } from '../services/universe-content.service';
import { UniverseStorageService } from '../services/universe-storage.service';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { Surprise } from '../universe.models';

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
