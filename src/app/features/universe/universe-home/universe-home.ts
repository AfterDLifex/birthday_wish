import { Component, inject, output } from '@angular/core';
import { UniverseStorageService } from '../services/universe-storage.service';
import { UniverseContentService } from '../services/universe-content.service';
import { UniverseView } from '../universe-shell';

@Component({
  selector: 'app-universe-home',
  templateUrl: './universe-home.html',
})
export class UniverseHomeComponent {
  private storage = inject(UniverseStorageService);
  private content = inject(UniverseContentService);
  readonly navigate = output<UniverseView>();

  protected readonly p = this.storage.progress;
  protected readonly letter = this.content.letterForToday();
  protected readonly letterIsNew = !this.storage.progress().readLetters.includes(this.content.letterForToday().id);
  protected readonly starsFound = this.storage.progress().discoveredStars.length;
  protected readonly totalStars = this.content.stars.length;

  go(v: UniverseView): void {
    this.navigate.emit(v);
  }
}
