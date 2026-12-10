import { Injectable } from '@angular/core';
import { qs, randInt, rnd } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const BEST_KEY = 'rishika_catch_best';

@Injectable({ providedIn: 'root' })
export class CatchStarService {
  private score = 0;
  private time = 45;
  private timer: ReturnType<typeof setInterval> | null = null;
  private spawnTimer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  best = +(localStorage.getItem(BEST_KEY) || 0);

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  private spawnStar(): void {
    const zone = qs('#catchZone');
    if (!this.running || !zone) return;
    const rect = zone.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    const star = document.createElement('div');
    star.className = 'catch-star';
    star.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"/></svg>';
    const size = 38;
    star.style.left = rnd(4, Math.max(4, rect.width - size - 4)) + 'px';
    star.style.top = rnd(4, Math.max(4, rect.height - size - 4)) + 'px';
    zone.appendChild(star);

    const life = setTimeout(() => {
      star.style.transition = 'opacity .3s, transform .3s';
      star.style.opacity = '0';
      star.style.transform = 'scale(.4)';
      setTimeout(() => star.parentNode?.removeChild(star), 320);
    }, rnd(1200, 2200));

    star.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.running) return;
      clearTimeout(life);
      this.score++;
      const sc = qs('#catchScore');
      if (sc) sc.textContent = String(this.score);
      this.audio.pop();
      const r = star.getBoundingClientRect();
      const zr = zone.getBoundingClientRect();
      const float = document.createElement('div');
      float.className = 'float-up';
      float.textContent = '+1';
      float.style.left = r.left - zr.left + 'px';
      float.style.top = r.top - zr.top + 'px';
      zone.appendChild(float);
      setTimeout(() => float.parentNode?.removeChild(float), 850);
      this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 10);
      star.parentNode?.removeChild(star);
    });
  }

  start(): void {
    if (this.running) return;
    const zone = qs('#catchZone');
    if (!zone) return;
    const rect = zone.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) {
      setTimeout(() => this.start(), 200);
      return;
    }
    this.running = true;
    this.score = 0;
    this.time = 45;
    const sc = qs('#catchScore');
    const tc = qs('#catchTime');
    const btn = qs('#catchBtn');
    if (sc) sc.textContent = '0';
    if (tc) tc.textContent = '45';
    if (btn) btn.textContent = 'Playing…';
    zone.innerHTML = '';
    this.spawnTimer = setInterval(() => this.spawnStar(), 480);
    this.spawnStar();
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
    if (this.spawnTimer) {
      clearInterval(this.spawnTimer);
      this.spawnTimer = null;
    }
    const zone = qs('#catchZone');
    if (zone) zone.innerHTML = '';
    const btn = qs('#catchBtn');
    if (btn) btn.textContent = 'Play again';
    if (this.score > this.best) {
      this.best = this.score;
      const bb = qs('#catchBest');
      if (bb) bb.textContent = String(this.best);
      try {
        localStorage.setItem(BEST_KEY, String(this.best));
      } catch {
        /* noop */
      }
      this.toast.show('New best! ' + this.score + ' stars ✦');
    } else {
      this.toast.show('You caught ' + this.score + ' stars ✦');
    }
    this.audio.win();
    this.fx.burst(window.innerWidth / 2, window.innerHeight / 2, 50);
  }
}
