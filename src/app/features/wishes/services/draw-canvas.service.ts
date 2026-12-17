import { Injectable } from '@angular/core';
import { qs } from '../../../core/helpers';
import { AudioService } from '../../../core/services/audio.service';
import { ToastService } from '../../../core/services/toast.service';

@Injectable({ providedIn: 'root' })
export class DrawCanvasService {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private drawing = false;
  private drawColor = '#b8862d';
  private lastPt: { x: number; y: number } | null = null;
  private fitTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private audio: AudioService,
    private toast: ToastService,
  ) {}

  init(): void {
    this.canvas = qs<HTMLCanvasElement>('#drawCanvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) return;

    this.canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      this.drawing = true;
      this.lastPt = this.ptFromEvent(e);
      this.ctx!.beginPath();
      this.ctx!.moveTo(this.lastPt.x, this.lastPt.y);
    });
    this.canvas.addEventListener('mousemove', (e) => {
      if (!this.drawing) return;
      e.preventDefault();
      this.strokeTo(this.ptFromEvent(e));
    });
    window.addEventListener('mouseup', () => {
      this.drawing = false;
      this.lastPt = null;
      if (this.ctx) this.ctx.shadowBlur = 0;
    });
    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        this.drawing = true;
        this.lastPt = this.ptFromEvent(e);
        this.ctx!.beginPath();
        this.ctx!.moveTo(this.lastPt.x, this.lastPt.y);
      },
      { passive: false },
    );
    this.canvas.addEventListener(
      'touchmove',
      (e) => {
        if (!this.drawing) return;
        e.preventDefault();
        this.strokeTo(this.ptFromEvent(e));
      },
      { passive: false },
    );
    window.addEventListener('touchend', () => {
      this.drawing = false;
      this.lastPt = null;
      if (this.ctx) this.ctx.shadowBlur = 0;
    });

    setTimeout(() => this.fit(), 400);
    setTimeout(() => this.fit(), 1500);
  }

  private strokeTo(p: { x: number; y: number }): void {
    if (!this.ctx || !this.lastPt) return;
    this.ctx.strokeStyle = this.drawColor;
    this.ctx.lineWidth = 3;
    this.ctx.shadowBlur = 12;
    this.ctx.shadowColor = this.drawColor;
    this.ctx.beginPath();
    this.ctx.moveTo(this.lastPt.x, this.lastPt.y);
    this.ctx.lineTo(p.x, p.y);
    this.ctx.stroke();
    this.lastPt = p;
  }

  private ptFromEvent(e: MouseEvent | TouchEvent): { x: number; y: number } {
    const rect = this.canvas!.getBoundingClientRect();
    const src = (e as TouchEvent).touches ? (e as TouchEvent).touches[0] : (e as MouseEvent);
    return { x: src.clientX - rect.left, y: src.clientY - rect.top };
  }

  fit(): void {
    if (!this.canvas || !this.ctx) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width) return;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    let snapshot: string | null = null;
    try {
      snapshot = this.canvas.toDataURL();
    } catch {
      /* noop */
    }
    this.canvas.width = Math.floor(rect.width * d);
    this.canvas.height = Math.floor(rect.height * d);
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    if (snapshot && snapshot.length > 100) {
      const img = new Image();
      img.onload = () => {
        this.ctx!.drawImage(img, 0, 0, rect.width, rect.height);
      };
      img.src = snapshot;
    }
  }

  fitDebounced(): void {
    if (this.fitTimer) clearTimeout(this.fitTimer);
    this.fitTimer = setTimeout(() => this.fit(), 250);
  }

  setColor(color: string): void {
    this.drawColor = color;
    this.audio.click();
  }

  clear(): void {
    if (this.ctx && this.canvas) this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.audio.click();
    this.toast.show('Sky cleared ✦');
  }

  save(): void {
    if (!this.canvas) return;
    try {
      const link = document.createElement('a');
      link.download = 'rishika-wish.png';
      link.href = this.canvas.toDataURL('image/png');
      link.click();
      this.audio.chime();
      this.toast.show('Wish saved ✦');
    } catch {
      this.toast.show('Could not save — try a screenshot ✦');
    }
  }
}
