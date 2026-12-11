import { UpperCasePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { UniverseContentService } from '../services/universe-content.service';
import { UniverseStorageService } from '../services/universe-storage.service';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';
import { DailyLetter, TimeCapsule } from '../universe.models';
import { randInt, rnd } from '../../../core/helpers';

@Component({
  selector: 'app-letters',
  imports: [UpperCasePipe],
  templateUrl: './letters.html',
})
export class LettersComponent {
  private content = inject(UniverseContentService);
  private storage = inject(UniverseStorageService);
  private audio = inject(AudioService);
  private fx = inject(FxService);
  private toast = inject(ToastService);

  protected readonly today = this.content.letterForToday();
  protected readonly archive = this.content.letters.filter((l) => l.id !== this.today.id).slice(0, 12);
  protected readonly opened = signal(false);
  protected readonly readLetters = this.storage.progress;
  protected readonly archiveOpen = signal<string | null>(null);
  protected readonly openWhen = this.content.openWhen;
  protected readonly flipped = signal<boolean[]>(this.content.openWhen.map(() => false));
  protected readonly capsules = this.content.timeCapsules;
  protected readonly openCapsule = signal<string | null>(null);
  protected readonly progress = this.storage.progress;

  open(): void {
    if (this.opened()) return;
    this.opened.set(true);
    this.audio.chime();
    this.storage.markLetterRead(this.today.id);
  }

  openArchive(l: DailyLetter): void {
    this.audio.click();
    this.archiveOpen.set(this.archiveOpen() === l.id ? null : l.id);
  }

  toggleWhen(i: number): void {
    this.audio.chime();
    const next = [...this.flipped()];
    next[i] = !next[i];
    this.flipped.set(next);
    if (next[i]) {
      const el = document.getElementById('ow' + i);
      const r = el?.getBoundingClientRect();
      if (r) this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 10);
    }
  }

  capsuleUnlocked(c: TimeCapsule): boolean {
    return this.content.capsuleUnlocked(c, this.progress().firstVisit);
  }

  toggleCapsule(c: TimeCapsule): void {
    if (!this.capsuleUnlocked(c)) {
      this.audio.click();
      this.toast.show('Still sealed — ' + c.hint.toLowerCase() + ' ✦');
      return;
    }
    this.audio.chime();
    this.openCapsule.set(this.openCapsule() === c.id ? null : c.id);
  }

  hug(): void {
    this.audio.pop();
    const msg = this.content.hugMessages[randInt(0, this.content.hugMessages.length - 1)];
    this.toast.show(msg);
    for (let i = 0; i < 7; i++) {
      setTimeout(() => {
        this.fx.burst(rnd(window.innerWidth * 0.15, window.innerWidth * 0.85), rnd(window.innerHeight * 0.2, window.innerHeight * 0.75), 30);
      }, i * 140);
    }
    setTimeout(() => this.audio.win(), 700);
  }
}
