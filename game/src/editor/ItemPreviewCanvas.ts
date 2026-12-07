import { TItemCategory } from './ItemTypes';
import { renderItemPreview } from './ItemVfxRenderer';

export type TItemPreviewMode = 'large' | 'small';

/**
 * Animated 2D preview canvas for an item (large inspection or small icon variant).
 */
export class ItemPreviewCanvas {
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_ctx: CanvasRenderingContext2D;
  private readonly sid_mode: TItemPreviewMode;
  private sid_itemId: string;
  private sid_category: TItemCategory;
  private i_rafId: number | null = null;
  private f_startMs: number = performance.now();

  public constructor(
    o_parent: HTMLElement,
    sid_mode: TItemPreviewMode,
    sid_itemId: string,
    sid_category: TItemCategory,
    i_width: number,
    i_height: number
  ) {
    this.sid_mode = sid_mode;
    this.sid_itemId = sid_itemId;
    this.sid_category = sid_category;

    this.o_canvas = document.createElement('canvas');
    this.o_canvas.width = i_width;
    this.o_canvas.height = i_height;
    this.o_canvas.className = 'magic-preview-canvas';
    o_parent.appendChild(this.o_canvas);

    const o_ctx = this.o_canvas.getContext('2d');
    if (!o_ctx) {
      throw new Error('Could not initialize 2D context for ItemPreviewCanvas');
    }
    this.o_ctx = o_ctx;
    this.start();
  }

  public setItem(sid_itemId: string, sid_category: TItemCategory): void {
    this.sid_itemId = sid_itemId;
    this.sid_category = sid_category;
  }

  public start(): void {
    if (this.i_rafId !== null) {
      return;
    }
    const fn_tick = (f_nowMs: number): void => {
      this.renderFrame((f_nowMs - this.f_startMs) / 1000);
      this.i_rafId = requestAnimationFrame(fn_tick);
    };
    this.i_rafId = requestAnimationFrame(fn_tick);
  }

  public stop(): void {
    if (this.i_rafId !== null) {
      cancelAnimationFrame(this.i_rafId);
      this.i_rafId = null;
    }
  }

  public dispose(): void {
    this.stop();
    this.o_canvas.remove();
  }

  private renderFrame(f_timeSec: number): void {
    const i_w = this.o_canvas.width;
    const i_h = this.o_canvas.height;
    const o_ctx = this.o_ctx;

    o_ctx.clearRect(0, 0, i_w, i_h);
    o_ctx.fillStyle = '#0d131a';
    o_ctx.fillRect(0, 0, i_w, i_h);

    // Subtle grid
    o_ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    o_ctx.lineWidth = 1;
    const i_step = 20;
    for (let i_x = i_step; i_x < i_w; i_x += i_step) {
      o_ctx.beginPath();
      o_ctx.moveTo(i_x, 0);
      o_ctx.lineTo(i_x, i_h);
      o_ctx.stroke();
    }
    for (let i_y = i_step; i_y < i_h; i_y += i_step) {
      o_ctx.beginPath();
      o_ctx.moveTo(0, i_y);
      o_ctx.lineTo(i_w, i_y);
      o_ctx.stroke();
    }

    const f_scale = this.sid_mode === 'large' ? 1.2 : 0.6;
    renderItemPreview(
      o_ctx,
      this.sid_itemId,
      this.sid_category,
      i_w / 2,
      i_h / 2,
      f_scale,
      f_timeSec
    );
  }
}
