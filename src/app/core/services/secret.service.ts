import { Injectable, inject } from '@angular/core';
import { AudioService } from './audio.service';
import { FxService } from './fx.service';
import { ToastService } from './toast.service';

const SECRET_WORD = 'love';

@Injectable({ providedIn: 'root' })
export class SecretService {
  private audio = inject(AudioService);
  private fx = inject(FxService);
  private toast = inject(ToastService);
  private buffer = '';
  private armed = true;

  handleKey(key: string): void {
    if (!this.armed) return;
    const k = key.toLowerCase();
    if (!/^[a-z]$/.test(k)) return;
    this.buffer = (this.buffer + k).slice(-SECRET_WORD.length);
    if (this.buffer === SECRET_WORD) {
      this.buffer = '';
      this.armed = false;
      this.celebrate();
      setTimeout(() => (this.armed = true), 8000);
    }
  }

  private celebrate(): void {
    this.audio.win();
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        this.fx.burst(
          Math.random() * window.innerWidth,
          Math.random() * window.innerHeight * 0.7,
          40,
        );
      }, i * 160);
    }
    this.toast.show('You found the secret word ✦');
  }
}
