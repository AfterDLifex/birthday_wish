import { Injectable } from '@angular/core';

const THEMES = ['', 'rose', 'mint', 'amber'];
const THEME_NAMES = ['Morning Vale', 'Rose Terrace', 'Alpine Brook', 'Castle Golden Hour'];
const STORAGE_KEY = 'rishika_theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private index = 0;

  constructor() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const found = THEMES.indexOf(saved);
        if (found >= 0) {
          this.index = found;
          this.apply(found);
        }
      }
    } catch {
      /* noop */
    }
  }

  private apply(idx: number): void {
    const t = THEMES[idx];
    if (t) document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
    try {
      localStorage.setItem(STORAGE_KEY, t || '');
    } catch {
      /* noop */
    }
  }

  next(): string {
    this.index = (this.index + 1) % THEMES.length;
    this.apply(this.index);
    return THEME_NAMES[this.index];
  }
}
