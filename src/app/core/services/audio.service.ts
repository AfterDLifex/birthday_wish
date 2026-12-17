import { Injectable } from '@angular/core';
import { randInt } from '../helpers';

@Injectable({ providedIn: 'root' })
export class AudioService {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientTimer: ReturnType<typeof setInterval> | null = null;
  private playing = false;

  private static readonly SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
  // gentle pentatonic lullaby notes for the peaceful ambient bed
  private static readonly LULLABY = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];

  private init(): void {
    if (this.ctx) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  resume(): void {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        this.ctx.resume().catch(() => {});
      } catch {
        /* noop */
      }
    }
  }

  private tone(freq: number, dur = 0.35, type: OscillatorType = 'sine', vol = 0.16, delay = 0): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  click(): void {
    this.resume();
    this.tone(660, 0.09, 'triangle', 0.1);
  }

  pop(): void {
    this.resume();
    this.tone(880, 0.14, 'sine', 0.13);
    this.tone(1320, 0.1, 'sine', 0.06, 0.04);
  }

  match(): void {
    this.resume();
    this.tone(587.33, 0.18, 'sine', 0.13);
    this.tone(880, 0.24, 'sine', 0.11, 0.1);
  }

  win(): void {
    this.resume();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.13, i * 0.11));
  }

  chime(): void {
    this.resume();
    this.tone(1046.5, 0.5, 'sine', 0.09);
    this.tone(1568, 0.4, 'sine', 0.05, 0.06);
  }

  note(i: number): void {
    this.resume();
    const f = [329.63, 392, 493.88, 587.33][i];
    this.tone(f, 0.32, 'sine', 0.15);
  }

  wrong(): void {
    this.resume();
    this.tone(180, 0.3, 'sawtooth', 0.12);
  }

  toggleAmbient(): boolean {
    if (this.playing) {
      this.stopAmbient();
      return false;
    }
    this.resume();
    this.startAmbient();
    return true;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  private startAmbient(): void {
    if (this.ambientTimer) return;
    this.playing = true;
    this.resume();

    // music-box celesta: gentle pentatonic phrases with a soft shimmer partial
    const phrase = () => {
      const base = AudioService.LULLABY[randInt(1, AudioService.LULLABY.length - 1)];
      const notes = [base];
      // little rising or falling motif, like a fairytale melody
      if (Math.random() > 0.45) notes.push(base * (Math.random() > 0.5 ? 1.25 : 0.8));
      if (Math.random() > 0.7) notes.push(base * 1.5);
      notes.forEach((f, i) => {
        this.tone(f, 1.9, 'sine', 0.05, i * 0.42);
        this.tone(f * 3, 0.9, 'sine', 0.012, i * 0.42 + 0.03); // celesta shimmer
      });
      if (Math.random() > 0.6) {
        // occasional warm low root under the phrase
        this.tone(base * 0.5, 3.2, 'sine', 0.02, 0.2);
      }
    };
    phrase();
    this.ambientTimer = setInterval(phrase, 2100);
  }

  private stopAmbient(): void {
    this.playing = false;
    if (this.ambientTimer) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }
}
