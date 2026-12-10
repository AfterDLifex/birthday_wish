import { Injectable } from '@angular/core';
import { qs, qsa, randInt } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const BEST_KEY = 'rishika_simon_best';

@Injectable({ providedIn: 'root' })
export class StarEchoService {
  private sequence: number[] = [];
  private input: number[] = [];
  private canClick = false;
  private playing = false;
  best = +(localStorage.getItem(BEST_KEY) || 0);

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  private flash(i: number, dur = 380): void {
    const pad = qs(`.simon-pad[data-color="${i}"]`);
    if (!pad) return;
    pad.classList.add('lit');
    this.audio.note(i);
    setTimeout(() => pad.classList.remove('lit'), dur);
  }

  private playSequence(): void {
    this.canClick = false;
    for (let k = 0; k < this.sequence.length; k++) {
      const idx = k;
      setTimeout(() => this.flash(this.sequence[idx], 400), 500 * idx + 500);
    }
    setTimeout(() => {
      this.canClick = true;
      this.input = [];
    }, 500 * this.sequence.length + 700);
  }

  private nextRound(): void {
    this.sequence.push(randInt(0, 3));
    const lvl = qs('#simonLevel');
    if (lvl) lvl.textContent = String(this.sequence.length);
    this.playSequence();
  }

  start(): void {
    if (this.playing) return;
    this.sequence = [];
    this.playing = true;
    const btn = qs('#simonBtn');
    if (btn) btn.textContent = 'Playing…';
    this.nextRound();
  }

  padClick(color: number): void {
    if (!this.canClick || !this.playing) return;
    this.flash(color, 220);
    this.input.push(color);
    const idx = this.input.length - 1;
    if (this.input[idx] !== this.sequence[idx]) {
      this.audio.wrong();
      this.canClick = false;
      this.playing = false;
      const score = this.sequence.length - 1;
      if (score > this.best) {
        this.best = score;
        const sb = qs('#simonBest');
        if (sb) sb.textContent = String(this.best);
        try {
          localStorage.setItem(BEST_KEY, String(this.best));
        } catch {
          /* noop */
        }
        this.toast.show('New best: level ' + score + ' ✦');
      } else {
        this.toast.show('You reached level ' + score + ' ✦');
      }
      const btn = qs('#simonBtn');
      if (btn) btn.textContent = 'Try again';
      return;
    }
    if (this.input.length === this.sequence.length) {
      this.canClick = false;
      setTimeout(() => this.nextRound(), 900);
    }
  }
}
