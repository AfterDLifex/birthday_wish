import { Injectable, inject } from '@angular/core';
import { qs } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { ToastService } from '../../../core/services/toast.service';
import { MemoryService } from './memory.service';
import { CatchStarService } from './catch-star.service';
import { WordSearchService } from './word-search.service';
import { ConstellationService } from './constellation.service';
import { StarEchoService } from './star-echo.service';
import { BubblePopService } from './bubble-pop.service';
import { HeartPuzzleService } from './heart-puzzle.service';
import { QuizService } from './quiz.service';
import { LoveCalculatorService } from './love-calculator.service';
import { StarNamingService } from './star-naming.service';
import { HeartRushService } from './heart-rush.service';
import { WishWheelService } from './wish-wheel.service';

@Injectable({ providedIn: 'root' })
export class GamesService {
  private audio = inject(AudioService);
  private toast = inject(ToastService);
  private memory = inject(MemoryService);
  private catchStar = inject(CatchStarService);
  private wordSearch = inject(WordSearchService);
  private constellation = inject(ConstellationService);
  private starEcho = inject(StarEchoService);
  private bubblePop = inject(BubblePopService);
  private puzzle = inject(HeartPuzzleService);
  private quiz = inject(QuizService);
  private loveCalc = inject(LoveCalculatorService);
  private starNaming = inject(StarNamingService);
  private heartRush = inject(HeartRushService);
  private wishWheel = inject(WishWheelService);

  rebuildAll(): void {
    try {
      this.memory.build();
    } catch (e) {
      console.warn('memory', e);
    }
    try {
      this.wordSearch.build();
    } catch (e) {
      console.warn('ws', e);
    }
    try {
      this.constellation.build();
    } catch (e) {
      console.warn('const', e);
    }
    try {
      this.puzzle.build();
    } catch (e) {
      console.warn('puzzle', e);
    }
    try {
      this.quiz.reset();
    } catch (e) {
      console.warn('quiz', e);
    }

    const cb = qs('#catchBest');
    if (cb) cb.textContent = String(this.catchStar.best);
    const sb = qs('#simonBest');
    if (sb) sb.textContent = String(this.starEcho.best);
    const bb = qs('#bubbleBest');
    if (bb) bb.textContent = String(this.bubblePop.best);
    const rb = qs('#rushBest');
    if (rb) rb.textContent = String(this.heartRush.best);
  }

  resetMemory(): void {
    this.audio.click();
    this.memory.build();
    this.toast.show('Shuffled ✦');
  }

  startCatch(): void {
    this.audio.click();
    this.catchStar.start();
  }

  resetWordSearch(): void {
    this.audio.click();
    this.wordSearch.build();
    this.toast.show('New puzzle ✦');
  }

  resetConstellation(): void {
    this.audio.click();
    this.constellation.build();
  }

  startStarEcho(): void {
    this.audio.click();
    this.starEcho.start();
  }

  starEchoPad(color: number): void {
    this.starEcho.padClick(color);
  }

  startBubble(): void {
    this.audio.click();
    this.bubblePop.start();
  }

  resetPuzzle(): void {
    this.audio.click();
    this.puzzle.build();
    this.toast.show('Shuffled ✦');
  }

  startQuiz(): void {
    this.audio.click();
    this.quiz.start();
  }

  calculateLove(): void {
    this.audio.click();
    this.loveCalc.calculate();
  }

  nameStar(): void {
    this.audio.click();
    this.starNaming.name();
  }

  startHeartRush(): void {
    this.audio.click();
    this.heartRush.start();
  }

  spinWishWheel(): void {
    this.audio.click();
    this.wishWheel.spin();
  }
}
