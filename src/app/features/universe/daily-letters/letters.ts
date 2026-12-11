import { UpperCasePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { UniverseContentService } from '../services/universe-content.service';
import { UniverseStorageService } from '../services/universe-storage.service';
import { AudioService } from '../../../core/services/audio.service';
import { DailyLetter } from '../universe.models';

@Component({
  selector: 'app-letters',
  imports: [UpperCasePipe],
  templateUrl: './letters.html',
})
export class LettersComponent {
  private content = inject(UniverseContentService);
  private storage = inject(UniverseStorageService);
  private audio = inject(AudioService);

  protected readonly today = this.content.letterForToday();
  protected readonly archive = this.content.letters.filter((l) => l.id !== this.today.id).slice(0, 12);
  protected readonly opened = signal(false);
  protected readonly readLetters = this.storage.progress;
  protected readonly archiveOpen = signal<string | null>(null);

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
}
