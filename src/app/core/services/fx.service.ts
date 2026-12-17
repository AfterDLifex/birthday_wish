import { Injectable } from '@angular/core';
import { qsa, randInt, rnd } from '../helpers';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  rot: number;
  vr: number;
  shape: 'circle' | 'rect';
  update(): void;
  draw(): void;
}

interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  tw: number;
  dir: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const COLORS = ['#d4a853', '#e86f99', '#56a874', '#6da8d8', '#f5c26b', '#ffffff'];

@Injectable({ providedIn: 'root' })
export class FxService {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private particles: Particle[] = [];
  private starField: Star[] = [];
  private shootingStars: ShootingStar[] = [];
  private nextShoot = 0;
  private dpr = 1;
  private running = false;

  init(): void {
    this.canvas = document.getElementById('fxCanvas') as HTMLCanvasElement | null;
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.sizeFx();
    this.animateFx();
  }

  sizeFx(): void {
    if (!this.canvas || !this.ctx) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * this.dpr);
    this.canvas.height = Math.floor(window.innerHeight * this.dpr);
    this.canvas.style.width = window.innerWidth + 'px';
    this.canvas.style.height = window.innerHeight + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.buildStars();
  }

  private buildStars(): void {
    const c = Math.min(120, Math.floor(window.innerWidth / 12));
    this.starField = [];
    for (let i = 0; i < c; i++) {
      this.starField.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: rnd(0.4, 1.4),
        a: rnd(0.15, 0.65),
        tw: rnd(0.004, 0.02),
        dir: Math.random() > 0.5 ? 1 : -1,
      });
    }
  }

  private makeParticle(x: number, y: number): Particle {
    const ctx = this.ctx;
    const p: Particle = {
      x,
      y,
      vx: rnd(-5, 5),
      vy: rnd(-7, -1),
      size: rnd(1.5, 4.5),
      color: COLORS[randInt(0, COLORS.length - 1)],
      alpha: 1,
      decay: rnd(0.008, 0.022),
      gravity: 0.14,
      rot: rnd(0, Math.PI * 2),
      vr: rnd(-0.2, 0.2),
      shape: Math.random() > 0.5 ? 'circle' : 'rect',
      update() {
        this.vy += this.gravity;
        this.vx *= 0.99;
        this.x += this.vx;
        this.y += this.vy;
        this.rot += this.vr;
        this.alpha -= this.decay;
      },
      draw() {
        if (!ctx) return;
        ctx.save();
        ctx.globalAlpha = Math.max(this.alpha, 0);
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 12;
        ctx.shadowColor = this.color;
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rot);
        if (this.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, this.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-this.size, -this.size * 0.5, this.size * 2, this.size);
        }
        ctx.restore();
      },
    };
    return p;
  }

  burst(x: number, y: number, n = 42): void {
    for (let i = 0; i < n; i++) {
      this.particles.push(this.makeParticle(x, y));
    }
  }

  private animateFx(): void {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      const ctx = this.ctx;
      if (!ctx) return;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (const s of this.starField) {
        s.a += s.tw * s.dir;
        if (s.a > 0.75 || s.a < 0.1) s.dir *= -1;
        ctx.save();
        ctx.globalAlpha = s.a * 0.45;
        ctx.fillStyle = '#fff5d6';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const now = performance.now();
      if (now >= this.nextShoot) {
        this.nextShoot = now + rnd(5000, 11000);
        this.shootingStars.push({
          x: rnd(window.innerWidth * 0.35, window.innerWidth * 0.95),
          y: rnd(0, window.innerHeight * 0.35),
          vx: -rnd(7, 11),
          vy: rnd(2.5, 4.5),
          life: 0,
          maxLife: rnd(45, 75),
        });
      }
      this.shootingStars = this.shootingStars.filter((s) => s.life < s.maxLife);
      for (const s of this.shootingStars) {
        s.life++;
        s.x += s.vx;
        s.y += s.vy;
        const t = 1 - s.life / s.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(t, 0) * 0.9;
        const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 9, s.y - s.vy * 9);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 9, s.y - s.vy * 9);
        ctx.stroke();
        ctx.restore();
      }
      this.particles = this.particles.filter((p) => p.alpha > 0 && p.y < window.innerHeight + 80);
      for (const p of this.particles) {
        p.update();
        p.draw();
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
