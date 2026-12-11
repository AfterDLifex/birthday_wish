import { Component, computed, inject, signal } from '@angular/core';
import { UniverseContentService } from '../services/universe-content.service';
import { AudioService } from '../../../core/services/audio.service';
import { ToastService } from '../../../core/services/toast.service';
import { Book } from '../universe.models';
import { randInt } from '../../../core/helpers';

const REASONS_SHELF = '100 Little Reasons';
const FORTUNE_SHELF = 'The Fortune Teller';

@Component({ selector: 'app-library', templateUrl: './library.html' })
export class LibraryComponent {
  private content = inject(UniverseContentService);
  private audio = inject(AudioService);
  private toast = inject(ToastService);
  protected readonly shelves = [...new Set(this.content.books.map((b) => b.shelf)), REASONS_SHELF, FORTUNE_SHELF];
  protected readonly selectedShelf = signal(this.shelves[0]);
  protected readonly openBook = signal<Book | null>(null);
  protected readonly reasonIndex = signal(randInt(0, this.content.reasons.length - 1));
  protected readonly fortune = signal<string | null>(null);
  protected readonly reasonsCount = this.content.reasons.length;
  protected readonly reason = computed(() => this.content.reasons[this.reasonIndex()]);
  protected readonly reasonsShelf = REASONS_SHELF;
  protected readonly fortuneShelf = FORTUNE_SHELF;

  books(shelf: string) {
    return this.content.books.filter((b) => b.shelf === shelf);
  }
  read(b: Book) {
    this.audio.chime();
    this.openBook.set(b);
  }
  isSpecial(shelf: string): boolean {
    return shelf === REASONS_SHELF || shelf === FORTUNE_SHELF;
  }
  nextReason(): void {
    let next = randInt(0, this.content.reasons.length - 1);
    if (next === this.reasonIndex()) next = (next + 1) % this.content.reasons.length;
    this.reasonIndex.set(next);
    this.audio.chime();
  }
  drawFortune(): void {
    let next = this.content.fortunes[randInt(0, this.content.fortunes.length - 1)];
    if (next === this.fortune()) {
      next = this.content.fortunes[(this.content.fortunes.indexOf(next) + 1) % this.content.fortunes.length];
    }
    this.fortune.set(next);
    this.audio.chime();
    this.toast.show('The stars have spoken ✦');
  }
}
