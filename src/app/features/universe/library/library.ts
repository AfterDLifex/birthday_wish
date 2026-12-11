import { Component, inject, signal } from '@angular/core';
import { UniverseContentService } from '../services/universe-content.service';
import { AudioService } from '../../../core/services/audio.service';
import { Book } from '../universe.models';

@Component({ selector: 'app-library', templateUrl: './library.html' })
export class LibraryComponent {
  private content = inject(UniverseContentService);
  private audio = inject(AudioService);
  protected readonly shelves = [...new Set(this.content.books.map((b) => b.shelf))];
  protected readonly selectedShelf = signal(this.shelves[0]);
  protected readonly openBook = signal<Book | null>(null);

  books(shelf: string) {
    return this.content.books.filter((b) => b.shelf === shelf);
  }
  read(b: Book) {
    this.audio.chime();
    this.openBook.set(b);
  }
}
