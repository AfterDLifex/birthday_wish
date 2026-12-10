import { Injectable } from '@angular/core';
import { qs, randInt } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const PREFIXES = [
  'Luna', 'Astrid', 'Celeste', 'Nova', 'Seraphine', 'Isolde', 'Vesper', 'Ondine',
  'Thalassa', 'Evangeline', 'Cassiopeia', 'Lyra', 'Estelle', 'Faye', 'Nocturne', 'Ione',
];
const SUFFIXES = [
  'of the Ninth Orbit', 'of the Silver Sea', 'of Endless Dawn', 'of the Quiet Hour',
  'of Falling Stars', 'of the Velvet Sky', 'of a Thousand Wishes', 'of the Last Lighthouse',
];
const DESIGNATIONS = ['α', 'β', 'γ', 'δ', 'ε', 'ζ', 'η', 'θ'];

@Injectable({ providedIn: 'root' })
export class StarNamingService {
  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  name(): void {
    const prefix = PREFIXES[randInt(0, PREFIXES.length - 1)];
    const suffix = SUFFIXES[randInt(0, SUFFIXES.length - 1)];
    const desig = DESIGNATIONS[randInt(0, DESIGNATIONS.length - 1)];
    const ra = randInt(0, 23);
    const dec = (randInt(-60, 60) / 10).toFixed(1);
    const full = `${prefix} ${desig} ${suffix}`;
    const out = qs('#starNameOut');
    if (out) {
      out.style.opacity = '0';
      setTimeout(() => {
        out.innerHTML =
          `<div class="star-name-main">✦ ${full} ✦</div>` +
          `<div class="star-name-sub">RA ${String(ra).padStart(2, '0')}h ${randInt(0, 59)}m · Dec ${dec}° · Registered in her honour</div>`;
        out.style.transition = 'opacity .5s';
        out.style.opacity = '1';
      }, 180);
    }
    this.audio.chime();
    const btn = qs('#starNameBtn');
    const r = (btn || out)?.getBoundingClientRect();
    if (r) this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 24);
    this.toast.show('A star was named for her ✦');
  }
}
