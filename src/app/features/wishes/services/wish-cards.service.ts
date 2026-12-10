import { Injectable } from '@angular/core';
import { qs } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';

const WISHES = [
  { icon: '✦', text: 'May your year be as radiant, gentle and boundless as your heart.' },
  { icon: '☾', text: 'May every step you take lead to laughter, peace and quiet wonder.' },
  { icon: '❋', text: 'May you always remember how deeply loved and cherished you truly are.' },
  { icon: '∞', text: 'May you never run out of reasons to smile at ordinary mornings.' },
  { icon: '★', text: 'May every dream you whisper to the dark find its way back to you.' },
  { icon: '❥', text: 'May you be held, always, by something kinder than the world.' },
  { icon: '☀', text: 'May your shadows always be small and your dawns always be gold.' },
  { icon: '❀', text: 'May you bloom exactly where you are planted — beautifully, unapologetically.' },
];

@Injectable({ providedIn: 'root' })
export class WishCardsService {
  constructor(
    private audio: AudioService,
    private fx: FxService,
  ) {}

  build(): void {
    const container = qs('#wishCards');
    if (!container) return;
    container.innerHTML = '';
    WISHES.forEach((w, i) => {
      const card = document.createElement('div');
      card.className = 'flip-card';
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', 'Secret wish ' + (i + 1) + ', tap to reveal');
      card.innerHTML =
        '<div class="flip-inner">' +
        '<div class="flip-face flip-front">' +
        '<span class="num">Wish ' +
        String(i + 1).padStart(2, '0') +
        '</span>' +
        '<span class="big">' +
        w.icon +
        '</span>' +
        '<span class="hint">Tap to reveal</span>' +
        '</div>' +
        '<div class="flip-face flip-back">' +
        w.text +
        '</div>' +
        '</div>';
      const flip = () => {
        card.classList.toggle('flipped');
        this.audio.chime();
        if (card.classList.contains('flipped')) {
          const r = card.getBoundingClientRect();
          this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 14);
        }
      };
      card.addEventListener('click', flip);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          flip();
        }
      });
      container.appendChild(card);
    });
  }
}
