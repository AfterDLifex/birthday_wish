import { Injectable } from '@angular/core';
import { randInt } from '../helpers';

@Injectable({ providedIn: 'root' })
export class AudioService {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientTimer: ReturnType<typeof setInterval> | null = null;
  private playing = false;
  private padNodes: { osc: OscillatorNode; gain: GainNode }[] = [];
  private padBus: GainNode | null = null;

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

    // --- sleep-frequency bed: low warm pad with a slow ~4s breathing swell ---
    if (this.ctx && this.master) {
      const padBus = this.ctx.createGain();
      padBus.gain.setValueAtTime(0, this.ctx.currentTime);
      padBus.gain.linearRampToValueAtTime(0.05, this.ctx.currentTime + 4);
      padBus.connect(this.master);
      this.padBus = padBus;

      // slow LFO (~0.22 Hz — deep delta-style swell) breathing the pad volume
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.22;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.018;
      lfo.connect(lfoGain);
      lfoGain.connect(padBus.gain);
      lfo.start();

      // stacked low sine partials — a soft, deep hum
      for (const f of [98, 147, 196, 246.94]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        const g = this.ctx.createGain();
        g.gain.value = f < 200 ? 0.5 : 0.22;
        osc.connect(g);
        g.connect(padBus);
        osc.start();
        this.padNodes.push({ osc, gain: g });
      }
      this.padNodes.push({ osc: lfo, gain: lfoGain });
    }

    // sparse, distant bell notes over the drone
    const step = () => {
      const n = AudioService.LULLABY[randInt(0, AudioService.LULLABY.length - 1)];
      this.tone(n, 4.2, 'sine', 0.025);
      if (Math.random() > 0.7) this.tone(n * 2, 3.4, 'sine', 0.012, 0.6);
    };
    step();
    this.ambientTimer = setInterval(step, 3600);
  }

  private stopAmbient(): void {
    this.playing = false;
    for (const p of this.padNodes) {
      try {
        p.osc.stop();
      } catch {
        /* already stopped */
      }
    }
    this.padNodes = [];
    if (this.padBus && this.ctx) {
      const bus = this.padBus;
      bus.gain.cancelScheduledValues(this.ctx.currentTime);
      bus.gain.setValueAtTime(bus.gain.value, this.ctx.currentTime);
      bus.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 1.2);
      setTimeout(() => bus.disconnect(), 1400);
      this.padBus = null;
    }
    if (this.ambientTimer) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }
}
