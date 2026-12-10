import { Injectable } from '@angular/core';
import { rnd } from '../helpers';

const GLYPHS = ['❤', '💗', '🧸', '⭐', '🌸'];
const MAX_HEARTS = 9;

@Injectable({ providedIn: 'root' })
export class AmbientHeartsService {
  private active = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private bound = false;

  init(): void {
    if (this.bound) return;
    this.bound = true;
    const spawn = () => {
      if (this.active < MAX_HEARTS && Math.random() > 0.35) this.spawn();
    };
    this.timer = setInterval(spawn, 2600);
    spawn();
  }

  private spawn(): void {
    const el = document.createElement('span');
    el.className = 'ambient-heart';
    el.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    el.style.left = rnd(3, 94) + 'vw';
    el.style.fontSize = Math.floor(rnd(15, 30)) + 'px';
    el.style.animationDuration = rnd(9, 15) + 's';
    el.style.setProperty('--sway', rnd(-40, 40) + 'px');
    el.style.opacity = rnd(0.18, 0.4).toFixed(2);
    document.body.appendChild(el);
    this.active++;
    const done = () => {
      el.remove();
      this.active--;
    };
    el.addEventListener('animationend', done, { once: true });
    setTimeout(done, 17000);
  }
}
