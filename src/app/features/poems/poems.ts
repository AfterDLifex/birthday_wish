import { Component, inject, signal } from '@angular/core';
import { AudioService } from '../../core/services/audio.service';

interface Poem {
  id: string;
  pill: string;
}

const POEMS: Poem[] = [
  { id: 'p1', pill: 'The Sky Learned' },
  { id: 'p2', pill: 'A Small Thing' },
  { id: 'p3', pill: 'If You Forget' },
  { id: 'p4', pill: 'Ordinary Magic' },
  { id: 'p5', pill: 'Night Letter' },
];

@Component({
  selector: 'app-poems',
  templateUrl: './poems.html',
})
export class PoemsComponent {
  protected readonly poems = POEMS;
  protected readonly active = signal('p1');

  private audio = inject(AudioService);

  select(id: string): void {
    this.audio.click();
    this.active.set(id);
  }
}
