import { AfterViewInit, Component, OnDestroy, inject, signal } from '@angular/core';
import { AudioService } from '../../core/services/audio.service';
import { randInt } from '../../core/helpers';

const READINGS = [
  'Tonight the stars lean a little closer — they know your name by heart.',
  'A quiet sky, a loud heart. Something good is walking toward you.',
  'The moon is keeping a secret for you. It will tell you at 3 a.m.',
  'Every star you can see is one you have already survived.',
  'The sky says: rest. You have been carrying light for everyone else.',
  'A constellation rearranged itself today, just to spell your name.',
  'Somewhere, a star is falling and making your wish come true.',
  'The sky kept your name written in light all day. It was showing off.',
  'Mercury is in retrograde, but your luck is moving forward at light speed.',
  'A comet passed by today and whispered your name to the moon.',
  'The stars arranged themselves into a heart today. They do that for you.',
  'Tonight, wish on the brightest star — it is the one thinking of you.',
  'The cosmos says: you are the plot twist it is proudest of.',
  'Somewhere above, a nebula is glowing pink in your honour.',
];

@Component({
  selector: 'app-sky',
  templateUrl: './sky.html',
})
export class SkyComponent implements AfterViewInit, OnDestroy {
  private audio = inject(AudioService);

  protected readonly reading = signal(READINGS[0]);
  protected readonly opacity = signal(1);

  private fadeTimer: ReturnType<typeof setTimeout> | null = null;

  newReading(): void {
    this.opacity.set(0);
    if (this.fadeTimer) clearTimeout(this.fadeTimer);
    this.fadeTimer = setTimeout(() => {
      this.reading.set(READINGS[randInt(0, READINGS.length - 1)]);
      this.opacity.set(1);
    }, 220);
    this.audio.chime();
  }

  ngAfterViewInit(): void {
    this.newReading();
  }

  ngOnDestroy(): void {
    if (this.fadeTimer) clearTimeout(this.fadeTimer);
  }
}
