import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { UniverseStorageService } from './services/universe-storage.service';
import { UniverseContentService } from './services/universe-content.service';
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

const BEGINNING: { id: string; label: string }[] = [
  { id: 'story', label: 'Birthday Story' },
  { id: 'connection', label: 'Our Story' },
  { id: 'poems', label: 'Poems' },
  { id: 'games', label: 'Games' },
  { id: 'wishes', label: 'Wishes' },
  { id: 'sky', label: 'Sky' },
  { id: 'special', label: 'Special' },
  { id: 'vow', label: 'Vows' },
];

@Component({
  selector: 'app-universe-shell',
  imports: [UniverseHomeComponent, ObservatoryComponent, LettersComponent, MuseumComponent, GardenComponent, LibraryComponent, PortalComponent],
  templateUrl: './universe-shell.html',
})
export class UniverseShellComponent implements OnInit {
  private storage = inject(UniverseStorageService);
  private content = inject(UniverseContentService);
  readonly view = signal<UniverseView>('home');
  readonly nav = NAV;
  readonly beginning = BEGINNING;
  readonly goTab = output<string>();

  readonly letterIsNew = computed(() => {
    const p = this.storage.progress();
    return !p.readLetters.includes(this.content.letterForToday().id);
  });
  readonly surpriseCount = computed(() => this.storage.progress().viewedSurprises.length);

  ngOnInit(): void {
    this.storage.recordVisit();
  }

  go(v: UniverseView): void {
    this.view.set(v);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openTab(tab: string): void {
    this.goTab.emit(tab);
  }

  badgeFor(id: UniverseView): string | null {
    if (id === 'letters' && this.letterIsNew()) return 'New';
    if (id === 'portal' && this.surpriseCount() < this.content.surprises.filter((s) => (s.requiresStars || 0) === 0).length) return 'New';
    return null;
  }
}
