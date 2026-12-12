import { IHeroEntityConfig, IFootmanEntityConfig, O_DEFAULT_HERO_CONFIG } from '../../map/MapLayout';

export type EntityPreviewKind = 'hero' | 'footman';

/**
 * Animated 2D preview canvas for an entity (Hero or Footman) with live height/width scaling.
 */
export class EntityPreviewCanvas {
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_ctx: CanvasRenderingContext2D;
  private o_config: { f_height: number; f_width: number };
  private sid_kind: EntityPreviewKind = 'hero';
  private sid_team: string = 'sid_blue';
  private i_rafId: number | null = null;

  public constructor(
    o_parent: HTMLElement,
    i_width: number,
    i_height: number,
    o_initialConfig?: IHeroEntityConfig | IFootmanEntityConfig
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

  public setTeam(sid_team: string): void {
    this.sid_team = sid_team;
    this.renderFrame();
  }

  private getTeamPalette(): { s_primary: string; s_dark: string } {
    if (this.sid_team === 'sid_red') {
      return { s_primary: '#d94848', s_dark: '#8c2424' };
    }
    if (this.sid_team === 'sid_green') {
      return { s_primary: '#49b665', s_dark: '#28733b' };
    }
    return { s_primary: '#3361cc', s_dark: '#1c337a' };
  }

  public setConfig(o_config: { f_height: number; f_width: number }, sid_kind?: EntityPreviewKind): void {
    this.o_config = { f_height: o_config.f_height, f_width: o_config.f_width };
    if (sid_kind) {
      this.sid_kind = sid_kind;
    }
    this.renderFrame();
  }

  public start(): void {
    this.renderFrame();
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

  private renderFrame(): void {
    const i_w = this.o_canvas.width;
    const i_h = this.o_canvas.height;
    const o_ctx = this.o_ctx;

    o_ctx.clearRect(0, 0, i_w, i_h);
    o_ctx.fillStyle = '#0d131a';
    o_ctx.fillRect(0, 0, i_w, i_h);

    this.drawGrid(o_ctx, i_w, i_h);
    if (this.sid_kind === 'footman') {
      this.drawFootman(o_ctx, i_w, i_h);
    } else {
      this.drawHero(o_ctx, i_w, i_h);
    }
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
    i_h: number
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
    o_ctx.fillStyle = this.getTeamPalette().s_primary;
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
    o_ctx.fillStyle = this.getTeamPalette().s_dark;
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

  private drawFootman(
    o_ctx: CanvasRenderingContext2D,
    i_w: number,
    i_h: number
  ): void {
    const f_baseScale = 34;
    const f_scaleX = this.o_config.f_width * f_baseScale;
    const f_scaleY = this.o_config.f_height * f_baseScale;
    const f_centerX = i_w * 0.5;
    const f_groundY = i_h * 0.82;

    // Ground shadow
    o_ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    o_ctx.beginPath();
    o_ctx.ellipse(f_centerX, f_groundY, Math.max(12, f_scaleX * 0.78), 6, 0, 0, Math.PI * 2);
    o_ctx.fill();

    o_ctx.save();
    o_ctx.translate(f_centerX, f_groundY);

    // Legs
    o_ctx.fillStyle = '#3b4252';
    o_ctx.fillRect(-f_scaleX * 0.32, -f_scaleY * 0.65, f_scaleX * 0.24, f_scaleY * 0.65);
    o_ctx.fillRect(f_scaleX * 0.08, -f_scaleY * 0.65, f_scaleX * 0.24, f_scaleY * 0.65);

    // Armored torso
    o_ctx.fillStyle = '#6c7a89';
    o_ctx.beginPath();
    o_ctx.moveTo(-f_scaleX * 0.48, -f_scaleY * 0.65);
    o_ctx.lineTo(f_scaleX * 0.48, -f_scaleY * 0.65);
    o_ctx.lineTo(f_scaleX * 0.40, -f_scaleY * 1.75);
    o_ctx.lineTo(-f_scaleX * 0.40, -f_scaleY * 1.75);
    o_ctx.closePath();
    o_ctx.fill();

    // Chest plate accent
    o_ctx.fillStyle = '#8fa1b3';
    o_ctx.fillRect(-f_scaleX * 0.26, -f_scaleY * 1.62, f_scaleX * 0.52, f_scaleY * 0.65);

    // Head
    o_ctx.fillStyle = '#ebbfa0';
    o_ctx.beginPath();
    o_ctx.ellipse(0, -f_scaleY * 2.02, Math.max(5, f_scaleX * 0.28), Math.max(5, f_scaleY * 0.28), 0, 0, Math.PI * 2);
    o_ctx.fill();

    // Steel helmet
    o_ctx.fillStyle = '#4e5b68';
    o_ctx.beginPath();
    o_ctx.arc(0, -f_scaleY * 2.08, Math.max(6, f_scaleX * 0.34), Math.PI, 0);
    o_ctx.closePath();
    o_ctx.fill();

    // Shield (left side)
    o_ctx.fillStyle = this.getTeamPalette().s_primary;
    o_ctx.strokeStyle = '#b8c4d0';
    o_ctx.lineWidth = 2;
    o_ctx.beginPath();
    o_ctx.roundRect(-f_scaleX * 0.72, -f_scaleY * 1.65, f_scaleX * 0.34, f_scaleY * 0.85, 4);
    o_ctx.fill();
    o_ctx.stroke();

    // Sword (right side)
    o_ctx.fillStyle = '#cfd8dc';
    o_ctx.fillRect(f_scaleX * 0.46, -f_scaleY * 2.25, Math.max(3, f_scaleX * 0.1), f_scaleY * 1.05);
    o_ctx.fillStyle = '#8d6e63';
    o_ctx.fillRect(f_scaleX * 0.38, -f_scaleY * 1.25, f_scaleX * 0.26, Math.max(3, f_scaleY * 0.1));

    o_ctx.restore();
  }
}
