import { Injectable } from '@angular/core';
import { qs } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const MEM_ICONS = ['🌙', '⭐', '🌸', '🔥', '☾', '✦', '❋', '∞'];

@Injectable({ providedIn: 'root' })
export class MemoryService {
  private lock = false;
  private first: HTMLElement | null = null;
  private moves = 0;
  private pairs = 0;
  private startTime = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  build(): void {
    const grid = qs('#memoryGrid');
    if (!grid) return;
    if (this.timer) clearInterval(this.timer);
    grid.innerHTML = '';
    this.lock = false;
    this.first = null;
    this.moves = 0;
    this.pairs = 0;
    const movesEl = qs('#memMoves');
    const pairsEl = qs('#memPairs');
    const timeEl = qs('#memTime');
    if (movesEl) movesEl.textContent = '0';
    if (pairsEl) pairsEl.textContent = '0';
    if (timeEl) timeEl.textContent = '0';
    this.startTime = Date.now();
    this.timer = setInterval(() => {
      if (timeEl) timeEl.textContent = String(Math.floor((Date.now() - this.startTime) / 1000));
    }, 500);

    const deck = MEM_ICONS.concat(MEM_ICONS).map((v) => ({ v, id: Math.random() }));
    deck.sort(() => Math.random() - 0.5);

    deck.forEach((card) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'mem-cell';
      cell.dataset['val'] = card.v;
      cell.setAttribute('aria-label', 'Hidden card');
      grid.appendChild(cell);

      cell.addEventListener('click', () => {
        if (this.lock || cell.classList.contains('flipped') || cell.classList.contains('matched')) return;
        cell.classList.add('flipped');
        cell.textContent = card.v;
        this.audio.click();
        if (!this.first) {
          this.first = cell;
          return;
        }
        this.moves++;
        if (movesEl) movesEl.textContent = String(this.moves);
        const a = this.first;
        const b = cell;
        this.first = null;
        if (a.dataset['val'] === b.dataset['val']) {
          a.classList.add('matched');
          b.classList.add('matched');
          this.pairs++;
          if (pairsEl) pairsEl.textContent = String(this.pairs);
          this.audio.match();
          const r = b.getBoundingClientRect();
          this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 16);
          if (this.pairs === 8) {
            if (this.timer) clearInterval(this.timer);
            setTimeout(() => {
              this.audio.win();
              this.toast.show('All 8 pairs found ✦ beautiful memory');
              this.fx.burst(window.innerWidth / 2, window.innerHeight / 2, 70);
            }, 380);
          }
        } else {
          this.lock = true;
          setTimeout(() => {
            a.classList.remove('flipped');
            b.classList.remove('flipped');
            a.textContent = '';
            b.textContent = '';
            this.lock = false;
          }, 720);
        }
      });
    });
  }
}
