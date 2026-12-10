import { Injectable } from '@angular/core';
import { qs, qsa, randInt, rnd } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const BEST_KEY = 'rishika_rush_best';
const HEARTS = ['❤', '💗', '💖', '💕', '💝'];
const DURATION = 20;

@Injectable({ providedIn: 'root' })
export class HeartRushService {
  private score = 0;
  private time = DURATION;
  private timer: ReturnType<typeof setInterval> | null = null;
  private spawn: ReturnType<typeof setInterval> | null = null;
  private running = false;
  best = +(localStorage.getItem(BEST_KEY) || 0);

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  private spawnHeart(): void {
    const zone = qs('#rushZone');
    if (!this.running || !zone) return;
    const rect = zone.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    const size = randInt(34, 54);
    const h = document.createElement('button');
    h.type = 'button';
    h.className = 'rush-heart';
    h.textContent = HEARTS[randInt(0, HEARTS.length - 1)];
    h.style.fontSize = size + 'px';
    h.style.left = rnd(4, Math.max(4, rect.width - size - 4)) + 'px';
    h.style.animationDuration = rnd(2.4, 3.8) + 's';
    h.style.animationDelay = rnd(0, 0.8) + 's';
    zone.appendChild(h);
    const removeT = setTimeout(() => h.remove(), 5200);
    h.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.running) return;
      clearTimeout(removeT);
      this.score++;
      const sc = qs('#rushScore');
      if (sc) sc.textContent = String(this.score);
      this.audio.pop();
      const r = h.getBoundingClientRect();
      this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 8);
      h.classList.add('pop');
      setTimeout(() => h.remove(), 260);
    });
  }

  start(): void {
    if (this.running) return;
    const zone = qs('#rushZone');
    if (!zone) return;
    const rect = zone.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) {
      setTimeout(() => this.start(), 200);
      return;
    }
    this.running = true;
    this.score = 0;
    this.time = DURATION;
    const sc = qs('#rushScore');
    const tc = qs('#rushTime');
    const btn = qs('#rushBtn');
    if (sc) sc.textContent = '0';
    if (tc) tc.textContent = String(DURATION);
    if (btn) btn.textContent = 'Playing…';
    qsa('.rush-heart', zone).forEach((h) => h.remove());
    this.spawn = setInterval(() => this.spawnHeart(), 520);
    for (let i = 0; i < 3; i++) setTimeout(() => this.spawnHeart(), i * 160);
    this.timer = setInterval(() => {
      this.time--;
      if (tc) tc.textContent = String(this.time);
      if (this.time <= 0) this.end();
    }, 1000);
  }

  private end(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.spawn) {
      clearInterval(this.spawn);
      this.spawn = null;
    }
    const zone = qs('#rushZone');
    if (zone) qsa('.rush-heart', zone).forEach((h) => h.remove());
    const btn = qs('#rushBtn');
    if (btn) btn.textContent = 'Play again';
    if (this.score > this.best) {
      this.best = this.score;
      const bb = qs('#rushBest');
      if (bb) bb.textContent = String(this.best);
      try {
        localStorage.setItem(BEST_KEY, String(this.best));
      } catch {
        /* noop */
      }
      this.toast.show('New best: ' + this.score + ' hearts ✦');
    } else {
      this.toast.show('You caught ' + this.score + ' hearts ✦');
    }
    this.audio.win();
    this.fx.burst(window.innerWidth / 2, window.innerHeight / 2, 50);
  }
}
