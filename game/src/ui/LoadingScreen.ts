/**
 * Controls dismissal of the Russian loading screen once the scene is ready.
 */
export class LoadingScreen {
  private readonly o_rootEl: HTMLElement | null;

  public constructor() {
    this.o_rootEl = document.getElementById('loading_screen');
  }

  public hide(): void {
    if (!this.o_rootEl) {
      return;
    }
    this.o_rootEl.classList.add('is-hidden');
  }
}

