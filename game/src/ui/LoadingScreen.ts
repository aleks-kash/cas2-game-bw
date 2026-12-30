/**
 * Controls progress updates and dismissal of the Russian loading screen.
 */
export class LoadingScreen {
  private readonly o_rootEl: HTMLElement | null;
  private readonly o_textEl: HTMLElement | null;
  private readonly o_percentEl: HTMLElement | null;
  private readonly o_barFillEl: HTMLElement | null;
  private readonly o_detailEl: HTMLElement | null;
  private f_currentPercent: number;

  public constructor() {
    this.o_rootEl = document.getElementById('loading_screen');
    this.o_textEl = document.getElementById('loading_text');
    this.o_percentEl = document.getElementById('loading_percent');
    this.o_barFillEl = document.getElementById('loading_bar_fill');
    this.o_detailEl = document.getElementById('loading_detail');
    this.f_currentPercent = 0;
  }

  public setProgress(f_percent: number, text_status: string, text_detail: string = ''): void {
    const f_clamped = Math.max(0, Math.min(100, f_percent));
    this.f_currentPercent = Math.max(this.f_currentPercent, f_clamped);
    const i_rounded = Math.round(this.f_currentPercent);

    if (this.o_textEl) {
      this.o_textEl.textContent = text_status;
    }
    if (this.o_percentEl) {
      this.o_percentEl.textContent = `${i_rounded}%`;
    }
    if (this.o_barFillEl) {
      this.o_barFillEl.style.width = `${this.f_currentPercent.toFixed(1)}%`;
    }
    if (this.o_detailEl) {
      this.o_detailEl.textContent = text_detail;
    }
  }

  public hide(): void {
    if (!this.o_rootEl) {
      return;
    }
    this.o_rootEl.classList.add('is-hidden');
  }
}
