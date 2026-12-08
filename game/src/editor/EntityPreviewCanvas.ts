import { IHeroEntityConfig, O_DEFAULT_HERO_CONFIG } from '../map/MapLayout';

/**
 * Animated 2D preview canvas for an entity (e.g., Hero) with live height/width scaling.
 */
export class EntityPreviewCanvas {
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_ctx: CanvasRenderingContext2D;
  private o_config: IHeroEntityConfig;
  private i_rafId: number | null = null;
  private f_startMs: number = performance.now();

  public constructor(
    o_parent: HTMLElement,
    i_width: number,
    i_height: number,
    o_initialConfig?: IHeroEntityConfig
  ) {
    this.o_config = o_initialConfig ? { ...o_initialConfig } : { ...O_DEFAULT_HERO_CONFIG };

    this.o_canvas = document.createElement('canvas');
    this.o_canvas.width = i_width;
    this.o_canvas.height = i_height;
    this.o_canvas.className = 'magic-preview-canvas';
    o_parent.appendChild(this.o_canvas);

    const o_ctx = this.o_canvas.getContext('2d');
    if (!o_ctx) {
      throw new Error('Could not initialize 2D context for EntityPreviewCanvas');
    }
    this.o_ctx = o_ctx;
    this.start();
  }

  public setConfig(o_config: IHeroEntityConfig): void {
    this.o_config = { ...o_config };
    this.renderFrame(0);
  }

  public start(): void {
    this.renderFrame(0);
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

    this.drawGrid(o_ctx, i_w, i_h);
    this.drawHero(o_ctx, i_w, i_h, f_timeSec);
  }

  private drawGrid(o_ctx: CanvasRenderingContext2D, i_w: number, i_h: number): void {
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
  }

  private drawHero(
    o_ctx: CanvasRenderingContext2D,
    i_w: number,
    i_h: number,
    f_timeSec: number
  ): void {
    const f_baseScale = 34;
    const f_scaleX = this.o_config.f_width * f_baseScale;
    const f_scaleY = this.o_config.f_height * f_baseScale;
    const f_bob = 0;
    const f_centerX = i_w * 0.5;
    const f_groundY = i_h * 0.82;

    // Ground shadow
    o_ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    o_ctx.beginPath();
    o_ctx.ellipse(f_centerX, f_groundY, Math.max(14, f_scaleX * 0.82), 7, 0, 0, Math.PI * 2);
    o_ctx.fill();

    o_ctx.save();
    o_ctx.translate(f_centerX, f_groundY + f_bob);

    // Robe (trapezoid)
    o_ctx.fillStyle = '#3361cc';
    o_ctx.beginPath();
    o_ctx.moveTo(-f_scaleX * 0.68, 0);
    o_ctx.lineTo(f_scaleX * 0.68, 0);
    o_ctx.lineTo(f_scaleX * 0.36, -f_scaleY * 1.9);
    o_ctx.lineTo(-f_scaleX * 0.36, -f_scaleY * 1.9);
    o_ctx.closePath();
    o_ctx.fill();

    // Staff
    const f_staffX = f_scaleX * 0.72;
    o_ctx.strokeStyle = '#7a4a26';
    o_ctx.lineWidth = Math.max(2, f_scaleX * 0.12);
    o_ctx.beginPath();
    o_ctx.moveTo(f_staffX, 0);
    o_ctx.lineTo(f_staffX, -f_scaleY * 2.5);
    o_ctx.stroke();

    // Glowing orb
    const f_orbY = -f_scaleY * 2.58;
    const f_orbR = Math.max(4, f_scaleX * 0.22);
    const o_grad = o_ctx.createRadialGradient(
      f_staffX,
      f_orbY,
      f_orbR * 0.2,
      f_staffX,
      f_orbY,
      f_orbR * 2.2
    );
    o_grad.addColorStop(0, 'rgba(56, 219, 235, 0.95)');
    o_grad.addColorStop(1, 'rgba(56, 219, 235, 0)');
    o_ctx.fillStyle = o_grad;
    o_ctx.beginPath();
    o_ctx.arc(f_staffX, f_orbY, f_orbR * 2.2, 0, Math.PI * 2);
    o_ctx.fill();

    o_ctx.fillStyle = '#38dbeb';
    o_ctx.beginPath();
    o_ctx.arc(f_staffX, f_orbY, f_orbR, 0, Math.PI * 2);
    o_ctx.fill();

    // Head
    o_ctx.fillStyle = '#ebc29e';
    o_ctx.beginPath();
    o_ctx.ellipse(
      0,
      -f_scaleY * 2.15,
      Math.max(5, f_scaleX * 0.37),
      Math.max(5, f_scaleY * 0.37),
      0,
      0,
      Math.PI * 2
    );
    o_ctx.fill();

    // Hat brim
    o_ctx.fillStyle = '#1c337a';
    o_ctx.beginPath();
    o_ctx.ellipse(
      0,
      -f_scaleY * 2.46,
      Math.max(10, f_scaleX * 0.72),
      Math.max(3, f_scaleY * 0.11),
      0,
      0,
      Math.PI * 2
    );
    o_ctx.fill();

    // Hat cone
    o_ctx.beginPath();
    o_ctx.moveTo(-f_scaleX * 0.47, -f_scaleY * 2.48);
    o_ctx.lineTo(f_scaleX * 0.47, -f_scaleY * 2.48);
    o_ctx.lineTo(0, -f_scaleY * 3.48);
    o_ctx.closePath();
    o_ctx.fill();

    o_ctx.restore();
  }
}
