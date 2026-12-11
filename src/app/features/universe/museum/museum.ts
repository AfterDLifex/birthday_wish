import { Component, inject, signal } from '@angular/core';
import { UniverseContentService } from '../services/universe-content.service';
import { UniverseStorageService } from '../services/universe-storage.service';
import { AudioService } from '../../../core/services/audio.service';
import { Memory } from '../universe.models';

@Component({ selector: 'app-museum', templateUrl: './museum.html' })
export class MuseumComponent {
  private content = inject(UniverseContentService);
  private storage = inject(UniverseStorageService);
  private audio = inject(AudioService);
  protected readonly rooms = this.content.memoryRooms;
  protected readonly memories = this.content.memories;
  protected readonly selectedRoom = signal(this.content.memoryRooms[0].id);
  protected readonly opened = signal<Memory | null>(null);
  protected readonly progress = this.storage.progress;

  roomMemories(roomId: string) {
    return this.memories.filter((m) => m.category === roomId);
  }
  select(m: Memory) {
    this.audio.chime();
    this.opened.set(m);
    this.storage.openMemory(m.id);
  }
}
