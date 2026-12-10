import { Injectable } from '@angular/core';
import { qs, qsa } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { FxService } from '../../../core/services/fx.service';
import { ToastService } from '../../../core/services/toast.service';

interface QuizQuestion {
  q: string;
  opts: string[];
  a: number;
}

const QUIZ: QuizQuestion[] = [
  { q: 'What is the most important day of this whole page?', opts: ['23 August', '1 January', '14 February', '31 December'], a: 0 },
  { q: 'What is Rishika made of, mostly?', opts: ['Coffee and chaos', 'Starlight and stubborn kindness', 'Rain and playlists', 'Books and sarcasm'], a: 1 },
  { q: 'What does the universe do when Rishika laughs?', opts: ['Nothing', 'It pauses politely', 'It rearranges a constellation', 'It sends rain'], a: 2 },
  { q: 'How many promises are kept for her?', opts: ['One', 'Three', 'Five', 'Seven'], a: 2 },
  { q: 'What colour is the sky she deserves?', opts: ['Grey', 'Whatever she wants it to be', 'Only blue', 'No colour'], a: 1 },
  { q: 'How long is forever, according to this page?', opts: ['A very long time', 'Exactly 100 years', 'As long as she wants', 'Not long enough for her'], a: 3 },
  { q: 'What should you do when Rishika enters a room?', opts: ['Look away politely', 'Pretend you are busy', 'Smile like the stars just aligned', 'Check your phone'], a: 2 },
  { q: 'Best gift for Rishika?', opts: ['A spreadsheet', 'A hug and a whole sky of stars', 'A toaster', 'More emails'], a: 1 },
];

@Injectable({ providedIn: 'root' })
export class QuizService {
  private idx = 0;
  private score = 0;
  private active = false;

  constructor(
    private audio: AudioService,
    private fx: FxService,
    private toast: ToastService,
  ) {}

  start(): void {
    this.idx = 0;
    this.score = 0;
    this.active = true;
    const qsEl = qs('#quizScore');
    if (qsEl) qsEl.textContent = '0';
    this.renderQuestion();
  }

  private renderQuestion(): void {
    const prog = qs('#quizProg');
    const q = qs('#quizQ');
    const opts = qs('#quizOpts');
    if (!prog || !q || !opts) return;
    prog.textContent = 'Question ' + (this.idx + 1) + ' / ' + QUIZ.length;
    const item = QUIZ[this.idx];
    q.textContent = item.q;
    opts.innerHTML = '';
    item.opts.forEach((opt, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'quiz-opt';
      b.textContent = opt;
      b.addEventListener('click', () => this.answer(i, b));
      opts.appendChild(b);
    });
  }

  private answer(i: number, btn: HTMLElement): void {
    if (!this.active) return;
    this.active = false;
    const correct = QUIZ[this.idx].a;
    qsa('.quiz-opt').forEach((o, idx) => {
      (o as HTMLButtonElement).disabled = true;
      if (idx === correct) o.classList.add('correct');
      else if (idx === i) o.classList.add('wrong');
    });
    if (i === correct) {
      this.score++;
      const qsEl = qs('#quizScore');
      if (qsEl) qsEl.textContent = String(this.score);
      this.audio.match();
      const r = btn.getBoundingClientRect();
      this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 20);
    } else {
      this.audio.wrong();
    }
    setTimeout(() => {
      this.idx++;
      if (this.idx >= QUIZ.length) this.end();
      else {
        this.renderQuestion();
        this.active = true;
      }
    }, 1100);
  }

  private end(): void {
    const prog = qs('#quizProg');
    const q = qs('#quizQ');
    const opts = qs('#quizOpts');
    if (prog) prog.textContent = 'Quiz complete ✦';
    if (q)
      q.textContent =
        this.score === QUIZ.length
          ? 'Perfect! ' + this.score + ' / ' + QUIZ.length + ' — of course you know ✦'
          : 'You scored ' + this.score + ' / ' + QUIZ.length + ' ✦ try again?';
    if (opts) opts.innerHTML = '';
    if (this.score >= QUIZ.length - 1) {
      this.audio.win();
      this.fx.burst(window.innerWidth / 2, window.innerHeight / 2, 70);
    }
  }

  reset(): void {
    this.idx = 0;
    this.score = 0;
    this.active = false;
    const qsEl = qs('#quizScore');
    if (qsEl) qsEl.textContent = '0';
    const prog = qs('#quizProg');
    if (prog) prog.textContent = 'Question 1 / ' + QUIZ.length;
    const q = qs('#quizQ');
    if (q) q.textContent = 'Press Start to begin ✦';
    const opts = qs('#quizOpts');
    if (opts) opts.innerHTML = '';
  }
}
