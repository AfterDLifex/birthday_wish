import { Injectable } from '@angular/core';
import { qs } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const MESSAGES: [number, string][] = [
  [30, 'The stars are still deciding… keep trying ✦'],
  [55, 'A lovely orbit — worth nurturing ✦'],
  [75, 'Written in the same constellation ✦'],
  [90, 'Almost written in starlight ✦'],
  [101, 'A bond the universe itself approved ✦'],
];

@Injectable({ providedIn: 'root' })
export class LoveCalculatorService {
  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  calculate(): void {
    const n1 = (qs<HTMLInputElement>('#lcName1')?.value || '').trim();
    const n2 = (qs<HTMLInputElement>('#lcName2')?.value || '').trim();
    if (!n1 || !n2) {
      this.toast.show('Enter both names first ✦');
      return;
    }
    const combined = (n1 + '♥' + n2).toLowerCase();
    let hash = 0;
    for (let i = 0; i < combined.length; i++) {
      hash = (hash * 31 + combined.charCodeAt(i)) >>> 0;
    }
    const pct = 60 + (hash % 41); // 60–100
    const result = qs('#lcResult');
    if (result) result.textContent = pct + '%';
    const msg = qs('#lcMsg');
    if (msg) {
      const tier = MESSAGES.find(([min]) => pct <= min) || MESSAGES[MESSAGES.length - 1];
      msg.textContent = tier[1];
    }
    this.audio.chime();
    const r = result?.getBoundingClientRect();
    if (r) this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, pct > 90 ? 50 : 22);
    if (pct > 90) {
      setTimeout(() => this.audio.win(), 350);
      this.toast.show('The universe approves ✦');
    }
  }
}
