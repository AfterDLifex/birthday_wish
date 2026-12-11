import { Component, computed, inject, output, signal } from '@angular/core';
import { UniverseStorageService } from '../services/universe-storage.service';
import { UniverseContentService } from '../services/universe-content.service';
import { AudioService } from '../../../core/services/audio.service';
import { UniverseView } from '../universe-shell';

interface RecentItem {
  icon: string;
  label: string;
  view: UniverseView;
}

const GREETINGS: { test: (h: number) => boolean; hello: string; sub: string }[] = [
  { test: (h) => h >= 5 && h < 12, hello: 'The stars have saved a little sunshine for you.', sub: 'Good morning, Rishika.' },
  { test: (h) => h >= 12 && h < 17, hello: 'A little universe is waiting for your visit.', sub: 'Good afternoon, Rishika.' },
  { test: (h) => h >= 17 && h < 21, hello: 'The sky looks prettier when you are here.', sub: 'Good evening, Rishika.' },
  { test: () => true, hello: 'The universe is quieter tonight. Come explore.', sub: 'Good night, Rishika.' },
];

@Component({
  selector: 'app-universe-home',
  templateUrl: './universe-home.html',
})
export class UniverseHomeComponent {
  private storage = inject(UniverseStorageService);
  private content = inject(UniverseContentService);
  private audio = inject(AudioService);
  readonly navigate = output<UniverseView>();

  protected readonly p = this.storage.progress;
  protected readonly letter = this.content.letterForToday();
  protected readonly letterIsNew = !this.storage.progress().readLetters.includes(this.content.letterForToday().id);
  protected readonly starsFound = this.storage.progress().discoveredStars.length;
  protected readonly totalStars = this.content.stars.length;
  protected readonly flowerTotal = this.content.flowers.length;
  protected readonly noteIndex = signal(this.pickNote());
  protected readonly note = computed(() => this.content.starNotes[this.noteIndex()]);

  protected readonly greeting = GREETINGS.find((g) => g.test(new Date().getHours()))!;

  protected readonly stats = computed(() => {
    const p = this.p();
    return [
      { icon: '✦', value: p.discoveredStars.length, label: 'Stars' },
      { icon: '✉', value: p.readLetters.length, label: 'Letters' },
      { icon: '▣', value: p.openedMemories.length, label: 'Memories' },
      { icon: '❀', value: p.collectedFlowers.length, label: 'Flowers' },
      { icon: '☄', value: p.viewedSurprises.length, label: 'Surprises' },
    ];
  });

  protected readonly totalDiscoveries = computed(() => {
    const p = this.p() as unknown as Record<string, string[]>;
    return ['discoveredStars', 'readLetters', 'openedMemories', 'collectedFlowers', 'viewedSurprises'].reduce(
      (n, k) => n + p[k].length,
      0,
    );
  });

  protected readonly recent = computed<RecentItem[]>(() => {
    const p = this.p();
    const items: RecentItem[] = [];
    const star = [...p.discoveredStars].reverse()[0];
    if (star) {
      const s = this.content.stars.find((x) => x.id === star);
      items.push({ icon: '✦', label: s ? s.title : 'A hidden star', view: 'observatory' });
    }
    const letter = [...p.readLetters].reverse()[0];
    if (letter) {
      const l = this.content.letters.find((x) => x.id === letter);
      items.push({ icon: '✉', label: l ? l.title : 'An old letter', view: 'letters' });
    }
    const mem = [...p.openedMemories].reverse()[0];
    if (mem) {
      const m = this.content.memories.find((x) => x.id === mem);
      items.push({ icon: '▣', label: m ? m.title : 'A kept moment', view: 'museum' });
    }
    const fl = [...p.collectedFlowers].reverse()[0];
    if (fl) {
      const f = this.content.flowers.find((x) => x.id === fl);
      items.push({ icon: '❀', label: f ? f.name : 'A bloom', view: 'garden' });
    }
    const sv = [...p.viewedSurprises].reverse()[0];
    if (sv) {
      const s = this.content.surprises.find((x) => x.id === sv);
      items.push({ icon: '☄', label: s ? s.title : 'A surprise', view: 'portal' });
    }
    return items.slice(0, 5);
  });

  private pickNote(): number {
    return Math.floor(Math.random() * this.content.starNotes.length);
  }

  anotherNote(): void {
    let next = this.pickNote();
    if (next === this.noteIndex()) next = (next + 1) % this.content.starNotes.length;
    this.noteIndex.set(next);
    this.audio.chime();
  }

  go(v: UniverseView): void {
    this.navigate.emit(v);
  }
}
