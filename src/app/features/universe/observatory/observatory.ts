import { Component, inject, signal } from '@angular/core';
import { UniverseContentService } from '../services/universe-content.service';
import { UniverseStorageService } from '../services/universe-storage.service';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';
import { StarDiscovery } from '../universe.models';
import { randInt } from '../../../core/helpers';

@Component({
  selector: 'app-observatory',
  templateUrl: './observatory.html',
})
export class ObservatoryComponent {
  private content = inject(UniverseContentService);
  private storage = inject(UniverseStorageService);
  private audio = inject(AudioService);
  private fx = inject(FxService);
  private toast = inject(ToastService);

  protected readonly stars = this.content.stars;
  protected readonly constellations = this.content.constellations;
  protected readonly selected = signal<StarDiscovery | null>(null);
  protected readonly progress = this.storage.progress;
  protected readonly planet = this.content.planetOfDay();
  protected readonly bottleNote = signal<string | null>(null);
  protected readonly wishText = signal('');

  protected constellationDone(id: string): boolean {
    const ids = this.content.stars.filter((s) => s.constellationId === id).map((s) => s.id);
    return ids.every((sid) => this.progress().discoveredStars.includes(sid));
  }

  protected isLocked(s: StarDiscovery): boolean {
    if (!s.unlockDate) return false;
    const [m, d] = s.unlockDate.split('-').map(Number);
    const target = new Date(new Date().getFullYear(), m - 1, d);
    if (new Date() > target) {
      const next = new Date(new Date().getFullYear() + 1, m - 1, d);
      return new Date() > next ? false : new Date() < next;
    }
    return new Date() < target;
  }

  protected isDiscovered(s: StarDiscovery): boolean {
    return this.progress().discoveredStars.includes(s.id);
  }

  protected discoveredCount(): number {
    return this.progress().discoveredStars.length;
  }

  select(s: StarDiscovery): void {
    this.audio.click();
    this.selected.set(s);
  }

  discover(): void {
    const s = this.selected();
    if (!s) return;
    this.storage.discoverStar(s.id);
    this.audio.chime();
    const r = document.querySelector('.uni-stage')?.getBoundingClientRect();
    if (r) this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 30);
    const c = this.constellations.find((x) => x.id === s.constellationId);
    if (c && this.constellationDone(c.id)) {
      setTimeout(() => {
        this.audio.win();
        this.toast.show(c.name + ' complete ✦ ' + c.message);
        this.fx.burst(window.innerWidth / 2, window.innerHeight / 2, 60);
      }, 400);
    } else {
      this.toast.show('Star discovered ✦');
    }
    this.selected.set(null);
  }

  constellationStars(cid: string) {
    return this.content.stars.filter((s) => s.constellationId === cid);
  }

  castBottle(): void {
    this.audio.chime();
    let note = this.content.bottleNotes[randInt(0, this.content.bottleNotes.length - 1)];
    if (note === this.bottleNote()) {
      note = this.content.bottleNotes[(this.content.bottleNotes.indexOf(note) + 1) % this.content.bottleNotes.length];
    }
    this.bottleNote.set(note);
  }

  sendWish(): void {
    const text = this.wishText().trim();
    if (!text) {
      this.toast.show('Write your wish first ✦');
      return;
    }
    this.storage.addSkyWish(text);
    this.wishText.set('');
    this.audio.chime();
    this.fx.burst(window.innerWidth / 2, window.innerHeight * 0.4, 40);
    this.toast.show('Your wish is now a star ✦');
  }
}
