import { Component, OnInit, inject, signal } from '@angular/core';
import { UniverseStorageService } from './services/universe-storage.service';
import { UniverseHomeComponent } from './universe-home/universe-home';
import { ObservatoryComponent } from './observatory/observatory';
import { LettersComponent } from './daily-letters/letters';
import { MuseumComponent } from './museum/museum';
import { GardenComponent } from './garden/garden';
import { LibraryComponent } from './library/library';
import { PortalComponent } from './portal/portal';

export type UniverseView = 'home' | 'observatory' | 'letters' | 'museum' | 'garden' | 'library' | 'portal';

const NAV: { id: UniverseView; label: string; icon: string; desc: string }[] = [
  { id: 'observatory', label: 'The Observatory', icon: '✦', desc: 'Discover stars and unlock secrets' },
  { id: 'letters', label: "Today's Letter", icon: '✉', desc: 'A new message every visit' },
  { id: 'museum', label: 'Memory Museum', icon: '▣', desc: 'Moments to revisit' },
  { id: 'garden', label: 'Dream Garden', icon: '❀', desc: 'A world that grows' },
  { id: 'library', label: 'Midnight Library', icon: '❧', desc: 'Poems, notes and letters' },
  { id: 'portal', label: 'Surprise Portal', icon: '☄', desc: 'Unexpected discoveries' },
];

@Component({
  selector: 'app-universe-shell',
  imports: [UniverseHomeComponent, ObservatoryComponent, LettersComponent, MuseumComponent, GardenComponent, LibraryComponent, PortalComponent],
  templateUrl: './universe-shell.html',
})
export class UniverseShellComponent implements OnInit {
  private storage = inject(UniverseStorageService);
  readonly view = signal<UniverseView>('home');
  readonly nav = NAV;

  ngOnInit(): void {
    this.storage.recordVisit();
  }

  go(v: UniverseView): void {
    this.view.set(v);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
