import { AfterViewInit, Component, OnDestroy, inject, signal } from '@angular/core';
import { AudioService } from '../../core/services/audio.service';
import { FxService } from '../../core/services/fx.service';
import { ToastService } from '../../core/services/toast.service';
import { rnd } from '../../core/helpers';

interface Elapsed {
  years: number;
  months: number;
  days: number;
  hours: number;
  mins: number;
  secs: number;
}

const START_DATE = new Date(2002, 7, 23, 0, 0, 0);

@Component({
  selector: 'app-story',
  templateUrl: './story.html',
})
export class StoryComponent implements AfterViewInit, OnDestroy {
  private audio = inject(AudioService);
  private fx = inject(FxService);
  private toast = inject(ToastService);

  protected readonly elapsed = signal<Elapsed>({ years: 0, months: 0, days: 0, hours: 0, mins: 0, secs: 0 });
  protected readonly lovePct = signal(0);
  protected readonly loveWidth = signal(0);

  private lifeTimer: ReturnType<typeof setInterval> | null = null;
  private loveFrame = 0;
  private loveAnimated = false;

  private calcElapsed(): Elapsed {
    const now = new Date();
    let years = now.getFullYear() - START_DATE.getFullYear();
    let months = now.getMonth() - START_DATE.getMonth();
    let days = now.getDate() - START_DATE.getDate();
    let hours = now.getHours() - START_DATE.getHours();
    let mins = now.getMinutes() - START_DATE.getMinutes();
    let secs = now.getSeconds() - START_DATE.getSeconds();
    if (secs < 0) { secs += 60; mins--; }
    if (mins < 0) { mins += 60; hours--; }
    if (hours < 0) { hours += 24; days--; }
    if (days < 0) {
      const prev = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
      days += prev;
      months--;
    }
    if (months < 0) { months += 12; years--; }
    return { years, months, days, hours, mins, secs };
  }

  protected pad2(n: number): string {
    return String(n).padStart(2, '0');
  }

  animateLove(): void {
    if (this.loveAnimated) {
      this.lovePct.set(99);
      this.loveWidth.set(99);
      return;
    }
    this.loveAnimated = true;
    this.loveWidth.set(99);
    let cur = 0;
    const step = () => {
      cur += 2;
      if (cur >= 99) {
        cur = 99;
        this.lovePct.set(99);
        return;
      }
      this.lovePct.set(cur);
      this.loveFrame = requestAnimationFrame(step);
    };
    this.loveFrame = requestAnimationFrame(step);
  }

  igniteSky(): void {
    this.audio.win();
    const magic = document.getElementById('magicBtn');
    if (!magic) return;
    const r = magic.getBoundingClientRect();
    this.fx.burst(r.left + r.width / 2, r.top, 60);
    setTimeout(() => {
      this.fx.burst(rnd(100, window.innerWidth - 100), rnd(100, 400), 50);
    }, 180);
    this.toast.show('The sky is lit ✦');
  }

  ngAfterViewInit(): void {
    const tick = () => this.elapsed.set(this.calcElapsed());
    tick();
    this.lifeTimer = setInterval(tick, 1000);
    setTimeout(() => this.animateLove(), 800);
  }

  ngOnDestroy(): void {
    if (this.lifeTimer) clearInterval(this.lifeTimer);
    cancelAnimationFrame(this.loveFrame);
  }
}
