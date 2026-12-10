import { Injectable } from '@angular/core';
import { qs, randInt } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

@Injectable({ providedIn: 'root' })
export class HeartPuzzleService {
  private state: number[] = [];
  private moves = 0;

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  build(): void {
    const board = qs('#puzzleBoard');
    if (!board) return;
    this.state = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    for (let i = 0; i < 200; i++) {
      const emptyIdx = this.state.indexOf(0);
      const r = Math.floor(emptyIdx / 3);
      const c = emptyIdx % 3;
      const neigh: number[] = [];
      if (r > 0) neigh.push(emptyIdx - 3);
      if (r < 2) neigh.push(emptyIdx + 3);
      if (c > 0) neigh.push(emptyIdx - 1);
      if (c < 2) neigh.push(emptyIdx + 1);
      const pick = neigh[randInt(0, neigh.length - 1)];
      const tmp = this.state[emptyIdx];
      this.state[emptyIdx] = this.state[pick];
      this.state[pick] = tmp;
    }
    this.moves = 0;
    const pm = qs('#puzzleMoves');
    if (pm) pm.textContent = '0';
    const pw = qs('#puzzleWin');
    if (pw) (pw as HTMLElement).style.display = 'none';
    this.render();
  }

  private render(): void {
    const board = qs('#puzzleBoard');
    if (!board) return;
    board.innerHTML = '';
    this.state.forEach((val, idx) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'puzzle-tile' + (val === 0 ? ' empty' : '');
      if (val !== 0) {
        tile.textContent = String(val);
        if (val === idx + 1) tile.classList.add('correct');
      }
      tile.addEventListener('click', () => this.tryMove(idx));
      board.appendChild(tile);
    });
  }

  private tryMove(idx: number): void {
    if (this.state[idx] === 0) return;
    const emptyIdx = this.state.indexOf(0);
    const r1 = Math.floor(idx / 3);
    const c1 = idx % 3;
    const r2 = Math.floor(emptyIdx / 3);
    const c2 = emptyIdx % 3;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
    const tmp = this.state[idx];
    this.state[idx] = this.state[emptyIdx];
    this.state[emptyIdx] = tmp;
    this.moves++;
    const pm = qs('#puzzleMoves');
    if (pm) pm.textContent = String(this.moves);
    this.audio.click();
    this.render();
    if (this.isSolved()) {
      setTimeout(() => {
        const pw = qs('#puzzleWin');
        if (pw) (pw as HTMLElement).style.display = 'inline';
        this.audio.win();
        this.toast.show('Solved in ' + this.moves + ' moves ✦');
        this.fx.burst(window.innerWidth / 2, window.innerHeight / 2, 70);
      }, 200);
    }
  }

  private isSolved(): boolean {
    for (let i = 0; i < 8; i++) if (this.state[i] !== i + 1) return false;
    return this.state[8] === 0;
  }
}
