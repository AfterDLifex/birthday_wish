import { Injectable, signal } from '@angular/core';
import { GardenWish, SkyWish, UniverseProgress } from '../universe.models';

const STORAGE_KEY = 'rishika_universe_v1';

function emptyProgress(): UniverseProgress {
  return {
    version: 1,
    firstVisit: new Date().toISOString(),
    totalVisits: 0,
    visitDates: [],
    discoveredStars: [],
    readLetters: [],
    collectedFlowers: [],
    viewedSurprises: [],
    openedMemories: [],
    skyWishes: [],
    gardenWishes: [],
  };
}

@Injectable({ providedIn: 'root' })
export class UniverseStorageService {
  readonly progress = signal<UniverseProgress>(this.load());

  private load(): UniverseProgress {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyProgress();
      const parsed = JSON.parse(raw);
      return { ...emptyProgress(), ...parsed };
    } catch {
      return emptyProgress();
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress()));
    } catch {
      /* noop */
    }
  }

  recordVisit(): void {
    const p = this.progress();
    const today = new Date().toISOString().slice(0, 10);
    const isNewDay = !p.visitDates.includes(today);
    const next: UniverseProgress = {
      ...p,
      totalVisits: p.totalVisits + 1,
      visitDates: isNewDay ? [...p.visitDates, today] : p.visitDates,
    };
    this.progress.set(next);
    this.save();
  }

  hasVisitedBefore(): boolean {
    return this.progress().totalVisits > 1;
  }

  discoverStar(id: string): void {
    const p = this.progress();
    if (p.discoveredStars.includes(id)) return;
    this.progress.set({ ...p, discoveredStars: [...p.discoveredStars, id] });
    this.save();
  }

  markLetterRead(id: string): void {
    const p = this.progress();
    if (p.readLetters.includes(id)) return;
    this.progress.set({ ...p, readLetters: [...p.readLetters, id] });
    this.save();
  }

  collectFlower(id: string): void {
    const p = this.progress();
    if (p.collectedFlowers.includes(id)) return;
    this.progress.set({ ...p, collectedFlowers: [...p.collectedFlowers, id] });
    this.save();
  }

  viewSurprise(id: string): void {
    const p = this.progress();
    if (p.viewedSurprises.includes(id)) return;
    this.progress.set({ ...p, viewedSurprises: [...p.viewedSurprises, id] });
    this.save();
  }

  openMemory(id: string): void {
    const p = this.progress();
    if (p.openedMemories.includes(id)) return;
    this.progress.set({ ...p, openedMemories: [...p.openedMemories, id] });
    this.save();
  }

  addSkyWish(text: string): void {
    const p = this.progress();
    const wish: SkyWish = { id: 'sw' + Date.now(), text: text.trim(), date: new Date().toISOString().slice(0, 10) };
    this.progress.set({ ...p, skyWishes: [...p.skyWishes, wish] });
    this.save();
  }

  addGardenWish(text: string): void {
    const p = this.progress();
    const wish: GardenWish = { id: 'gw' + Date.now(), text: text.trim(), date: new Date().toISOString().slice(0, 10) };
    this.progress.set({ ...p, gardenWishes: [...p.gardenWishes, wish] });
    this.save();
  }

  isStarDiscovered(id: string): boolean {
    return this.progress().discoveredStars.includes(id);
  }

  reset(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* noop */
    }
    this.progress.set(emptyProgress());
  }
}
