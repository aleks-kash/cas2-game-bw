import { IObjectScaleOverride } from '../../map/MapLayout';

/**
 * 2D canvas preview for buildings (Tower) inside BuildingEditorOverlay.
 */
export class BuildingPreviewCanvas {
  private readonly o_boxEl: HTMLDivElement;
  private readonly o_canvasEl: HTMLCanvasElement;
  private readonly o_ctx: CanvasRenderingContext2D;
  private o_scale: IObjectScaleOverride;
  private sid_team: string;

  public constructor(o_initialScale?: IObjectScaleOverride, sid_initialTeam: string = 'sid_blue') {
    this.o_scale = o_initialScale
      ? { f_width: o_initialScale.f_width, f_height: o_initialScale.f_height }
      : { f_width: 1, f_height: 1 };
    this.sid_team = sid_initialTeam;

    this.o_boxEl = document.createElement('div');

    this.o_canvasEl = document.createElement('canvas');
    this.o_canvasEl.className = 'magic-preview-canvas';
    this.o_canvasEl.width = 340;
    this.o_canvasEl.height = 220;
    this.o_boxEl.appendChild(this.o_canvasEl);

    const o_ctx = this.o_canvasEl.getContext('2d');
    if (!o_ctx) {
      throw new Error('Не удалось создать 2D контекст для предпросмотра здания');
    }
    this.o_ctx = o_ctx;
    this.render();
  }

  public getElement(): HTMLDivElement {
    return this.o_boxEl;
  }

  public update(o_scale: IObjectScaleOverride, sid_team: string): void {
    this.o_scale = { f_width: o_scale.f_width, f_height: o_scale.f_height };
    this.sid_team = sid_team;
    this.render();
  }

  private getTeamColor(): { s_body: string; s_roof: string } {
    if (this.sid_team === 'sid_red') {
      return { s_body: '#7d2f2f', s_roof: '#d94848' };
    }
    if (this.sid_team === 'sid_green') {
      return { s_body: '#2f6f3e', s_roof: '#49b665' };
    }
    return { s_body: '#2b4f8c', s_roof: '#4a85e8' };
  }

  private render(): void {
    const o_ctx = this.o_ctx;
    const i_w = this.o_canvasEl.width;
    const i_h = this.o_canvasEl.height;

    o_ctx.clearRect(0, 0, i_w, i_h);
    o_ctx.fillStyle = '#0d111a';
    o_ctx.fillRect(0, 0, i_w, i_h);

    // Subtle background grid
    o_ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    o_ctx.lineWidth = 1;
    for (let i_x = 0; i_x < i_w; i_x += 20) {
      o_ctx.beginPath();
      o_ctx.moveTo(i_x, 0);
      o_ctx.lineTo(i_x, i_h);
      o_ctx.stroke();
    }
    for (let i_y = 0; i_y < i_h; i_y += 20) {
      o_ctx.beginPath();
      o_ctx.moveTo(0, i_y);
      o_ctx.lineTo(i_w, i_y);
      o_ctx.stroke();
    }

    const f_cx = i_w * 0.5;
    const f_groundY = i_h * 0.82;
    const f_bodyW = Math.max(18, Math.min(72, 26 * this.o_scale.f_width));
    const f_bodyH = Math.max(28, Math.min(110, 56 * this.o_scale.f_height));
    const f_roofH = Math.max(16, Math.min(48, 26 * this.o_scale.f_height));
    const o_colors = this.getTeamColor();

    // Ground shadow
    o_ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    o_ctx.beginPath();
    o_ctx.ellipse(f_cx, f_groundY + 3, f_bodyW * 0.8, 7, 0, 0, Math.PI * 2);
    o_ctx.fill();

    // Tower base/body
    o_ctx.fillStyle = o_colors.s_body;
    o_ctx.beginPath();
    o_ctx.moveTo(f_cx - f_bodyW * 0.55, f_groundY);
    o_ctx.lineTo(f_cx + f_bodyW * 0.55, f_groundY);
    o_ctx.lineTo(f_cx + f_bodyW * 0.44, f_groundY - f_bodyH);
    o_ctx.lineTo(f_cx - f_bodyW * 0.44, f_groundY - f_bodyH);
    o_ctx.closePath();
    o_ctx.fill();

    // Tower cone roof
    o_ctx.fillStyle = o_colors.s_roof;
    o_ctx.beginPath();
    o_ctx.moveTo(f_cx - f_bodyW * 0.62, f_groundY - f_bodyH);
    o_ctx.lineTo(f_cx + f_bodyW * 0.62, f_groundY - f_bodyH);
    o_ctx.lineTo(f_cx, f_groundY - f_bodyH - f_roofH);
    o_ctx.closePath();
    o_ctx.fill();
  }
}

