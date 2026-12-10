import { Injectable } from '@angular/core';
import { qs, qsa } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const CONST_POINTS = [
  { x: 10, y: 74 },
  { x: 25, y: 46 },
  { x: 42, y: 62 },
  { x: 55, y: 26 },
  { x: 70, y: 52 },
  { x: 86, y: 22 },
  { x: 62, y: 84 },
];

@Injectable({ providedIn: 'root' })
export class ConstellationService {
  private progress = 0;

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  build(): void {
    const map = qs('#constMap');
    const svg = qs('#constSvg');
    const status = qs('#constStatus');
    if (!map || !svg) return;
    qsa('.const-star', map).forEach((el) => el.remove());
    svg.innerHTML = '';
    this.progress = 0;
    if (status) status.textContent = '0 / ' + CONST_POINTS.length + ' stars';

    const ns = 'http://www.w3.org/2000/svg';
    for (let li = 0; li < CONST_POINTS.length - 1; li++) {
      const a = CONST_POINTS[li];
      const b = CONST_POINTS[li + 1];
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', a.x + '%');
      line.setAttribute('y1', a.y + '%');
      line.setAttribute('x2', b.x + '%');
      line.setAttribute('y2', b.y + '%');
      line.setAttribute('class', 'const-line');
      line.dataset['index'] = String(li);
      svg.appendChild(line);
    }

    CONST_POINTS.forEach((pt, idx) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'const-star';
      el.style.left = pt.x + '%';
      el.style.top = pt.y + '%';
      el.innerHTML = '<span class="idx">' + (idx + 1) + '</span>';
      el.setAttribute('aria-label', 'Star ' + (idx + 1));
      el.addEventListener('click', () => this.handleClick(idx, el));
      map.appendChild(el);
    });
  }

  private handleClick(i: number, el: HTMLElement): void {
    if (i !== this.progress) {
      el.classList.add('shake');
      setTimeout(() => el.classList.remove('shake'), 420);
      return;
    }
    el.classList.add('done');
    this.progress++;
    const status = qs('#constStatus');
    if (status) status.textContent = this.progress + ' / ' + CONST_POINTS.length + ' stars';
    this.audio.pop();
    const r = el.getBoundingClientRect();
    this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 12);

    if (this.progress > 1) {
      const line = qs(`.const-line[data-index="${this.progress - 2}"]`);
      if (line) line.classList.add('drawn');
    }

    if (this.progress === CONST_POINTS.length) {
      setTimeout(() => {
        this.audio.win();
        this.toast.show('Constellation complete ✦');
        this.fx.burst(window.innerWidth / 2, window.innerHeight / 2, 70);
      }, 350);
    }
  }
}
