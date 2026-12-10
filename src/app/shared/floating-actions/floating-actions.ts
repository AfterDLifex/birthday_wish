import { Component, inject } from '@angular/core';
import { AudioService } from '../../core/services/audio.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { FxService } from '../../core/services/fx.service';
import { rnd } from '../../core/helpers';

@Component({
  selector: 'app-floating-actions',
  templateUrl: './floating-actions.html',
})
export class FloatingActionsComponent {
  private audio = inject(AudioService);
  private theme = inject(ThemeService);
  private toast = inject(ToastService);
  private fx = inject(FxService);

  toggleAudio(): void {
    const playing = this.audio.toggleAmbient();
    const btn = document.getElementById('audioBtn');
    if (btn) btn.classList.toggle('playing', playing);
    this.toast.show(playing ? 'Ambient music on ✦' : 'Music paused');
  }

  cycleTheme(): void {
    const name = this.theme.next();
    this.audio.click();
    this.toast.show('Theme: ' + name + ' ✦');
  }

  celebrate(): void {
    this.audio.pop();
    this.fx.burst(rnd(window.innerWidth * 0.2, window.innerWidth * 0.8), rnd(120, window.innerHeight * 0.6), 55);
  }

  share(): void {
    this.audio.click();
    const data = {
      title: 'Rishika ✦ Eternal Story',
      text: 'A little universe made for Rishika ✦',
      url: location.href,
    };
    try {
      if (navigator.share) {
        navigator.share(data).catch(() => {});
      } else if (navigator.clipboard) {
        navigator.clipboard
          .writeText(location.href)
          .then(() => this.toast.show('Link copied ✦'))
          .catch(() => this.toast.show('Share: ' + location.href));
      } else {
        this.toast.show('Link: ' + location.href);
      }
    } catch {
      this.toast.show('Link copied ✦');
    }
  }

  toTop(): void {
    this.audio.click();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
