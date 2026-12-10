import { Component, inject } from '@angular/core';
import { GamesService } from './services/games.service';

@Component({
  selector: 'app-games',
  templateUrl: './games.html',
})
export class GamesComponent {
  protected readonly games = inject(GamesService);
}
