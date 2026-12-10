import { Injectable } from '@angular/core';
import { qs, randInt, rnd } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const BEST_KEY = 'rishika_bubble_best';
const BUBBLE_COLORS = ['#8b95f0', '#f0a3b8', '#5fe0c0', '#d4a853', '#ff8b6b', '#c58bf0'];
const BUBBLE_EMOJI = ['✦', '☾', '❋', '★', '❥', '∞'];

@Injectable({ providedIn: 'root' })
export class BubblePopService {
  private score = 0;
  private time = 30;
  private timer: ReturnType<typeof setInterval> | null = null;
  private spawn: ReturnType<typeof setInterval> | null = null;
  private running = false;
  best = +(localStorage.getItem(BEST_KEY) || 0);

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  private spawnBubble(): void {
    const zone = qs('#bubbleZone');
    if (!this.running || !zone) return;
    const rect = zone.getBoundingClientRect();
    if (rect.width < 40) return;
    const size = randInt(46, 68);
    const b = document.createElement('div');
    b.className = 'bubble';
    const c = BUBBLE_COLORS[randInt(0, BUBBLE_COLORS.length - 1)];
    b.style.width = size + 'px';
    b.style.height = size + 'px';
    b.style.background = 'radial-gradient(circle at 30% 30%, ' + c + 'cc, ' + c + '44)';
    b.style.color = c;
    b.style.border = '1px solid ' + c;
    b.textContent = BUBBLE_EMOJI[randInt(0, BUBBLE_EMOJI.length - 1)];
    b.style.fontSize = size * 0.4 + 'px';
    b.style.left = rnd(4, Math.max(4, rect.width - size - 4)) + 'px';
    b.style.top = rect.height + 20 + 'px';
    b.style.transition = 'top ' + rnd(2.6, 4) + 's linear';
    zone.appendChild(b);
    requestAnimationFrame(() => {
      b.style.top = '-80px';
    });
    const removeT = setTimeout(() => b.parentNode?.removeChild(b), 4500);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.running || b.classList.contains('pop')) return;
      clearTimeout(removeT);
      b.classList.add('pop');
      this.score++;
      const bs = qs('#bubbleScore');
      if (bs) bs.textContent = String(this.score);
      this.audio.pop();
      const r = b.getBoundingClientRect();
      this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 8);
      setTimeout(() => b.parentNode?.removeChild(b), 320);
    });
  }

  start(): void {
    if (this.running) return;
    const zone = qs('#bubbleZone');
    if (!zone) return;
    const rect = zone.getBoundingClientRect();
    if (rect.width < 40) {
      setTimeout(() => this.start(), 200);
      return;
    }
    this.running = true;
    this.score = 0;
    this.time = 30;
    const bs = qs('#bubbleScore');
    const bt = qs('#bubbleTime');
    const btn = qs('#bubbleBtn');
    if (bs) bs.textContent = '0';
    if (bt) bt.textContent = '30';
    if (btn) btn.textContent = 'Playing…';
    zone.innerHTML = '';
    this.spawn = setInterval(() => this.spawnBubble(), 420);
    for (let i = 0; i < 3; i++) setTimeout(() => this.spawnBubble(), i * 180);
    this.timer = setInterval(() => {
      this.time--;
      if (bt) bt.textContent = String(this.time);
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
    const zone = qs('#bubbleZone');
    if (zone) zone.innerHTML = '';
    const btn = qs('#bubbleBtn');
    if (btn) btn.textContent = 'Play again';
    if (this.score > this.best) {
      this.best = this.score;
      const bb = qs('#bubbleBest');
      if (bb) bb.textContent = String(this.best);
      try {
        localStorage.setItem(BEST_KEY, String(this.best));
      } catch {
        /* noop */
      }
      this.toast.show('New best: ' + this.score + ' bubbles ✦');
    } else {
      this.toast.show('You popped ' + this.score + ' bubbles ✦');
    }
    this.audio.win();
    this.fx.burst(window.innerWidth / 2, window.innerHeight / 2, 50);
  }
}
