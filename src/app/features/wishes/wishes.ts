import { AfterViewInit, Component, inject } from '@angular/core';
import { WishCardsService } from './services/wish-cards.service';
import { DrawCanvasService } from './services/draw-canvas.service';
import { WishJarService } from './services/wish-jar.service';

@Component({
  selector: 'app-wishes',
  templateUrl: './wishes.html',
})
export class WishesComponent implements AfterViewInit {
  protected readonly jar = inject(WishJarService);
  protected readonly draw = inject(DrawCanvasService);
  private wishCards = inject(WishCardsService);

  ngAfterViewInit(): void {
    this.wishCards.build();
    this.draw.init();
  }

  selectSwatch(color: string, ev: Event): void {
    const btn = ev.currentTarget as HTMLElement;
    btn.parentElement?.querySelectorAll('.swatch').forEach((s) => s.classList.remove('active'));
    btn.classList.add('active');
    this.draw.setColor(color);
  }

  addWish(input: HTMLInputElement): void {
    this.jar.add(input.value);
    input.value = '';
  }

  onWishKeydown(ev: KeyboardEvent, input: HTMLInputElement): void {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      this.addWish(input);
    }
  }
}
