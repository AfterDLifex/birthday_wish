import { Injectable } from '@angular/core';
import { qs } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const WHEEL_WISHES = [
  'May your coffee always be warm and your worries always be small.',
  'May you laugh so hard the stars take notes.',
  'May every door you knock on open into kindness.',
  'May your dreams arrive before your alarms do.',
  'May you always land softly, wherever you are.',
  'May the universe keep your name in gold ink.',
  'May your ordinary days feel like small celebrations.',
  'May you be the reason someone else believes in magic.',
];

const SEGMENTS = 8;
const STEP = 360 / SEGMENTS;

@Injectable({ providedIn: 'root' })
export class WishWheelService {
  private rotation = 0;
  private spinning = false;

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  spin(): void {
    if (this.spinning) return;
    const wheel = qs<HTMLElement>('#wishWheel');
    const result = qs('#wheelResult');
    if (!wheel || !result) return;
    this.spinning = true;
    result.style.opacity = '0';
    this.audio.click();

    const target = Math.floor(Math.random() * SEGMENTS);
    const segmentCenter = target * STEP + STEP / 2;
    const delta = (((360 - segmentCenter) % 360) + 360) % 360;
    const spins = 5 * 360;
    const prev = this.rotation;
    const norm = ((prev % 360) + 360) % 360;
    const extra = (((delta - norm) % 360) + 360) % 360;
    this.rotation = prev + spins + extra;

    wheel.style.transform = `rotate(${this.rotation}deg)`;

    setTimeout(() => {
      result.textContent = '✦ ' + WHEEL_WISHES[target] + ' ✦';
      result.style.transition = 'opacity .6s';
      result.style.opacity = '1';
      this.audio.win();
      const r = result.getBoundingClientRect();
      this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 40);
      this.spinning = false;
    }, 4100);
  }
}
