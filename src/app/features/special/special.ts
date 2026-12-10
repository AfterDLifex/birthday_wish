import { AfterViewInit, Component, OnDestroy, inject, signal } from '@angular/core';
import { AudioService } from '../../core/services/audio.service';
import { FxService } from '../../core/services/fx.service';
import { ToastService } from '../../core/services/toast.service';
import { randInt, rnd } from '../../core/helpers';

interface Countdown {
  days: number;
  hours: number;
  mins: number;
  secs: number;
  isToday: boolean;
}

const BIRTHDAY_MONTH = 7; // August (0-based)
const BIRTHDAY_DATE = 23;

const OPEN_WHEN = [
  {
    title: 'Open When You Miss Me',
    text: 'Close your eyes for a second. I am already there — in the quiet, in the warm, in every ordinary moment you almost miss.',
  },
  {
    title: 'Open When You Smile',
    text: 'That smile? It rearranged something in the universe. Thank you for letting me witness it.',
  },
  {
    title: 'Open When You Cannot Sleep',
    text: 'The night is big and you are not alone in it. I am keeping watch until morning finds you.',
  },
  {
    title: 'Open When You Need a Hug',
    text: 'Consider this the longest, warmest hug ever folded into pixels. Keep it. It was made only for you.',
  },
  {
    title: 'Open When Today Was Hard',
    text: 'You do not have to be okay today. I will be here tomorrow, and the day after, and every day until you are.',
  },
  {
    title: 'Open When You Achieve Something',
    text: 'I knew you would. I always knew. Now go celebrate like the universe owes you a parade — because it kind of does.',
  },
  {
    title: 'Open When You Are Proud of Yourself',
    text: 'Be proud loudly. You earned every bit of it, and I am your biggest fan in any galaxy.',
  },
];

const HUG_MESSAGES = [
  'Sending the biggest hug in the galaxy ✦',
  'Hug deployed — no returns needed ✦',
  'You are held, always ✦',
  'A warm squeeze, just for you ✦',
  'Hug incoming — prepare to be loved ✦',
];

const NOTES = [
  "You are someone's favourite notification.",
  'Your laugh is my favourite sound in any universe.',
  'You make ordinary days feel like small celebrations.',
  'I would choose you in every lifetime, again and again.',
  'You are the calm inside my chaos.',
  'Thank you for being the soft place I land.',
  'You are proof that magic is real and walks around in human form.',
  'I love you in the language of stars.',
  'You are the reason ordinary Tuesdays feel like adventures.',
  'If hugs were constellations, you would be the brightest one.',
  'I keep your laugh saved in the folder marked “forever”.',
  'You are my favourite plot twist and my favourite ending.',
  'Every version of forever I imagine has you in it.',
  'You make being known feel like being found.',
];

@Component({
  selector: 'app-special',
  templateUrl: './special.html',
})
export class SpecialComponent implements AfterViewInit, OnDestroy {
  private audio = inject(AudioService);
  private fx = inject(FxService);
  private toast = inject(ToastService);

  protected readonly countdown = signal<Countdown>({ days: 0, hours: 0, mins: 0, secs: 0, isToday: false });
  protected readonly openWhen = OPEN_WHEN;
  protected readonly flipped = signal<boolean[]>(OPEN_WHEN.map(() => false));
  protected readonly note = signal(NOTES[0]);

  private timer: ReturnType<typeof setInterval> | null = null;
  private hugCooldown = false;

  private calcCountdown(): Countdown {
    const now = new Date();
    let target = new Date(now.getFullYear(), BIRTHDAY_MONTH, BIRTHDAY_DATE, 0, 0, 0);
    if (now >= target) {
      target = new Date(now.getFullYear() + 1, BIRTHDAY_MONTH, BIRTHDAY_DATE, 0, 0, 0);
    }
    const diff = target.getTime() - now.getTime();
    if (diff <= 0) {
      return { days: 0, hours: 0, mins: 0, secs: 0, isToday: true };
    }
    return {
      days: Math.floor(diff / 86400000),
      hours: Math.floor((diff % 86400000) / 3600000),
      mins: Math.floor((diff % 3600000) / 60000),
      secs: Math.floor((diff % 60000) / 1000),
      isToday: false,
    };
  }

  protected pad2(n: number): string {
    return String(n).padStart(2, '0');
  }

  toggleCard(i: number): void {
    this.audio.chime();
    const next = [...this.flipped()];
    next[i] = !next[i];
    this.flipped.set(next);
    if (next[i]) {
      const el = document.getElementById('ow' + i);
      const r = el?.getBoundingClientRect();
      if (r) this.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 10);
    }
  }

  hug(): void {
    if (this.hugCooldown) return;
    this.hugCooldown = true;
    setTimeout(() => (this.hugCooldown = false), 1200);
    this.audio.pop();
    const msg = HUG_MESSAGES[randInt(0, HUG_MESSAGES.length - 1)];
    this.toast.show(msg);
    for (let i = 0; i < 7; i++) {
      setTimeout(() => {
        this.fx.burst(rnd(window.innerWidth * 0.15, window.innerWidth * 0.85), rnd(window.innerHeight * 0.2, window.innerHeight * 0.75), 30);
      }, i * 140);
    }
    setTimeout(() => this.audio.win(), 700);
  }

  newNote(): void {
    let next = NOTES[randInt(0, NOTES.length - 1)];
    if (next === this.note()) next = NOTES[(NOTES.indexOf(next) + 1) % NOTES.length];
    this.note.set(next);
    this.audio.chime();
  }

  ngAfterViewInit(): void {
    const tick = () => this.countdown.set(this.calcCountdown());
    tick();
    this.timer = setInterval(tick, 1000);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
