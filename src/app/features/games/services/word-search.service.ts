import { Injectable } from '@angular/core';
import { qs, randInt } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

const WS_SIZE = 10;
const WS_WORDS = ['RISHIKA', 'STARLIGHT', 'WISH', 'LOVE', 'DREAM', 'FOREVER', 'MOON', 'HEART'];

interface WsPlacement {
  word: string;
  r: number;
  c: number;
  dr: number;
  dc: number;
}

interface WsData {
  grid: string[][];
  placed: WsPlacement[];
}

@Injectable({ providedIn: 'root' })
export class WordSearchService {
  private data: WsData | null = null;
  private found: Record<string, boolean> = {};

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  build(): void {
    const grid = qs('#wsGrid');
    const chips = qs('#wsChips');
    if (!grid || !chips) return;
    const g: string[][] = [];
    for (let i = 0; i < WS_SIZE; i++) {
      const row: string[] = [];
      for (let j = 0; j < WS_SIZE; j++) row.push('');
      g.push(row);
    }
    const dirs = [
      [0, 1],
      [1, 0],
      [1, 1],
      [-1, 1],
      [0, -1],
      [-1, 0],
      [-1, -1],
      [1, -1],
    ];
    const placed: WsPlacement[] = [];
    const shuffled = WS_WORDS.slice().sort((a, b) => b.length - a.length);

    for (const word of shuffled) {
      let ok = false;
      for (let attempt = 0; attempt < 400 && !ok; attempt++) {
        const d = dirs[randInt(0, dirs.length - 1)];
        const dr = d[0];
        const dc = d[1];
        const r = randInt(0, WS_SIZE - 1);
        const c = randInt(0, WS_SIZE - 1);
        const er = r + dr * (word.length - 1);
        const ec = c + dc * (word.length - 1);
        if (er < 0 || er >= WS_SIZE || ec < 0 || ec >= WS_SIZE) continue;
        let fits = true;
        for (let k = 0; k < word.length; k++) {
          const cur = g[r + dr * k][c + dc * k];
          if (cur && cur !== word[k]) {
            fits = false;
            break;
          }
        }
        if (!fits) continue;
        for (let k = 0; k < word.length; k++) g[r + dr * k][c + dc * k] = word[k];
        placed.push({ word, r, c, dr, dc });
        ok = true;
      }
    }

    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let rr = 0; rr < WS_SIZE; rr++) {
      for (let cc = 0; cc < WS_SIZE; cc++) {
        if (!g[rr][cc]) g[rr][cc] = A[randInt(0, 25)];
      }
    }

    this.data = { grid: g, placed };
    this.found = {};

    grid.innerHTML = '';
    chips.innerHTML = '';

    for (let r = 0; r < WS_SIZE; r++) {
      for (let c = 0; c < WS_SIZE; c++) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'ws-cell';
        cell.textContent = g[r][c];
        cell.dataset['r'] = String(r);
        cell.dataset['c'] = String(c);
        cell.addEventListener('click', () => this.handleClick(r, c, cell));
        grid.appendChild(cell);
      }
    }

    WS_WORDS.forEach((w) => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.dataset['word'] = w;
      chip.textContent = w;
      chips.appendChild(chip);
    });
  }

  private handleClick(r: number, c: number, cell: HTMLElement): void {
    if (!this.data) return;
    this.audio.click();
    let hit: WsPlacement | null = null;
    for (const p of this.data.placed) {
      if (!this.found[p.word] && p.r === r && p.c === c) {
        hit = p;
        break;
      }
    }
    if (!hit) {
      cell.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-4px)' },
          { transform: 'translateX(4px)' },
          { transform: 'translateX(0)' },
        ],
        { duration: 260 },
      );
      return;
    }
    this.found[hit.word] = true;
    for (let k = 0; k < hit.word.length; k++) {
      const rr = hit.r + hit.dr * k;
      const cc = hit.c + hit.dc * k;
      const el = qs(`#wsGrid [data-r="${rr}"][data-c="${cc}"]`);
      if (el) el.classList.add('found');
    }
    const chip = qs(`#wsChips [data-word="${hit.word}"]`);
    if (chip) chip.classList.add('done');
    this.audio.match();
    const rect = cell.getBoundingClientRect();
    this.fx.burst(rect.left + rect.width / 2, rect.top, 14);

    const foundCount = Object.values(this.found).filter(Boolean).length;
    if (foundCount === WS_WORDS.length) {
      setTimeout(() => {
        this.audio.win();
        this.toast.show('Every word found ✦');
        this.fx.burst(window.innerWidth / 2, window.innerHeight / 2, 60);
      }, 350);
    }
  }
}
