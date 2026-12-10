import { Injectable } from '@angular/core';
import { rnd } from '../helpers';

const GLYPHS = ['❤', '💗', '✨', '⭐'];
const MAX_BEADS = 40;

@Injectable({ providedIn: 'root' })
export class HeartTrailService {
  private beads = 0;
  private lastSpawn = 0;
  private bound = false;

  init(): void {
    if (this.bound) return;
    if (!window.matchMedia('(pointer:fine)').matches) return;
    this.bound = true;
    window.addEventListener(
      'pointermove',
      (e) => {
        const now = performance.now();
        if (now - this.lastSpawn < 90 || this.beads >= MAX_BEADS) return;
        this.lastSpawn = now;
        this.spawn(e.clientX, e.clientY);
      },
      { passive: true },
    );
  }

  private spawn(x: number, y: number): void {
    const el = document.createElement('span');
    el.className = 'heart-bead';
    el.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.fontSize = Math.floor(rnd(10, 18)) + 'px';
    el.style.setProperty('--drift', rnd(-24, 24) + 'px');
    document.body.appendChild(el);
    this.beads++;
    setTimeout(() => {
      el.remove();
      this.beads--;
    }, 1600);
  }
}
