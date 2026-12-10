import { Injectable, signal } from '@angular/core';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const WISH_KEY = 'rishika_wish_jar_v3';
const MAX_WISHES = 60;

@Injectable({ providedIn: 'root' })
export class WishJarService {
  readonly wishes = signal<string[]>(this.load());

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  private load(): string[] {
    try {
      return JSON.parse(localStorage.getItem(WISH_KEY) || '') || [];
    } catch {
      return [];
    }
  }

  private save(arr: string[]): void {
    try {
      localStorage.setItem(WISH_KEY, JSON.stringify(arr));
    } catch {
      /* noop */
    }
  }

  add(raw: string): void {
    const val = raw.trim();
    if (!val) {
      this.toast.show('Write something first ✦');
      return;
    }
    const arr = [val, ...this.wishes()];
    this.wishes.set(arr.slice(0, MAX_WISHES));
    this.save(this.wishes());
    this.audio.chime();
    this.fx.burst(window.innerWidth / 2, window.innerHeight * 0.8, 26);
    this.toast.show('Wish sealed in the jar ✦');
  }
}
