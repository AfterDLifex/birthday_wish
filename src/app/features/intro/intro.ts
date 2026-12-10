import { Component, output } from '@angular/core';

@Component({
  selector: 'app-intro',
  templateUrl: './intro.html',
})
export class IntroComponent {
  readonly opened = output<void>();
  protected openedState = false;

  open(): void {
    if (this.openedState) return;
    this.openedState = true;
    this.opened.emit();
  }
}
