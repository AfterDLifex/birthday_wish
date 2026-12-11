import { Component, inject, signal } from '@angular/core';
import { UniverseContentService } from '../services/universe-content.service';
import { UniverseStorageService } from '../services/universe-storage.service';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';
import { Flower } from '../universe.models';

@Component({ selector: 'app-garden', templateUrl: './garden.html' })
export class GardenComponent {
  private content = inject(UniverseContentService);
  private storage = inject(UniverseStorageService);
  private audio = inject(AudioService);
  private fx = inject(FxService);
  private toast = inject(ToastService);
  protected readonly flowers = this.content.flowers;
  protected readonly progress = this.storage.progress;
  protected readonly bloomed = signal<string | null>(null);
  protected readonly wishText = signal('');
  protected readonly worryText = signal('');
  protected readonly worryFloating = signal(false);

  unlocked(f: Flower): boolean {
    return this.content.flowerUnlocked(f, this.progress());
  }
  collected(f: Flower): boolean {
    return this.progress().collectedFlowers.includes(f.id);
  }
  bloom(f: Flower): void {
    if (!this.unlocked(f) || this.collected(f)) return;
    this.storage.collectFlower(f.id);
    this.bloomed.set(f.id);
    this.audio.chime();
    const el = document.getElementById('flower-' + f.id);
    const r = el?.getBoundingClientRect();
    if (r) this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 25);
    setTimeout(() => this.bloomed.set(null), 2600);
  }

  plantWish(): void {
    const text = this.wishText().trim();
    if (!text) {
      this.toast.show('Write your wish first ✦');
      return;
    }
    this.storage.addGardenWish(text);
    this.wishText.set('');
    this.audio.chime();
    this.toast.show('Planted — watch it grow ✦');
  }

  releaseWorry(): void {
    const text = this.worryText().trim();
    if (!text) {
      this.toast.show('Write what weighs on you first ✦');
      return;
    }
    this.worryFloating.set(true);
    this.audio.chime();
    setTimeout(() => {
      this.worryFloating.set(false);
      this.worryText.set('');
      this.toast.show('Released into the sky ✦');
    }, 2600);
  }
}
