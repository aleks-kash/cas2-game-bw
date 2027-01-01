import { AcidOrbVfxRenderer } from '../editor/vfx/AcidOrbVfxRenderer';
import { CannonShotVfxRenderer } from '../editor/vfx/CannonShotVfxRenderer';
import { ElectroFieldVfxRenderer } from '../editor/vfx/ElectroFieldVfxRenderer';
import { FireballVfxRenderer } from '../editor/vfx/FireballVfxRenderer';
import { IceArrowVfxRenderer } from '../editor/vfx/IceArrowVfxRenderer';
import { PoisonOrbVfxRenderer } from '../editor/vfx/PoisonOrbVfxRenderer';
import { SpellVisualKind } from './MapLayout';

export interface IScreenTrailPoint {
  readonly f_x: number;
  readonly f_y: number;
  readonly f_age: number;
  readonly f_maxAge: number;
}

export interface ISpellRenderParams {
  readonly sid_visual: SpellVisualKind;
  readonly f_headX: number;
  readonly f_headY: number;
  readonly f_angle: number;
  readonly f_scale: number;
  readonly f_time: number;
  readonly is_impacted?: boolean;
  readonly is_omitShortTail?: boolean;
  readonly a_trail: readonly IScreenTrailPoint[];
}

interface IRibbonColors {
  readonly s_inner: string;
  readonly s_outer: string;
  readonly f_baseWidth: number;
}

/**
 * Single shared renderer for spell projectiles and dynamic ribbon trails,
 * used by both the Magic Editor preview and the 3D battle scene overlay.
 */
export class SpellProjectileRenderer {
  private readonly o_cannonVfx = new CannonShotVfxRenderer();
  private readonly o_fireballVfx = new FireballVfxRenderer();
  private readonly o_iceArrowVfx = new IceArrowVfxRenderer();
  private readonly o_electroVfx = new ElectroFieldVfxRenderer();
  private readonly o_poisonVfx = new PoisonOrbVfxRenderer();
  private readonly o_acidVfx = new AcidOrbVfxRenderer();

  public renderImpact(
    o_ctx: CanvasRenderingContext2D,
    sid_visual: SpellVisualKind,
    f_x: number,
    f_y: number,
    f_scale: number,
    f_impactT: number
  ): void {
    const f_t = Math.max(0, Math.min(1, f_impactT));
    const f_alpha = Math.max(0, 1 - f_t);
    if (f_alpha <= 0.01) {
      return;
    }

    const o_colors = this.getRibbonColors(sid_visual);
    const f_radius = (8 + f_t * 28) * f_scale;

    o_ctx.save();
    o_ctx.globalAlpha = f_alpha * 0.85;
    o_ctx.strokeStyle = o_colors.s_inner;
    o_ctx.lineWidth = Math.max(1.2, (3.2 - f_t * 2.0) * f_scale);
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_radius, 0, Math.PI * 2);
    o_ctx.stroke();

    o_ctx.globalAlpha = f_alpha * 0.4;
    o_ctx.fillStyle = o_colors.s_outer;
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_radius * 0.55, 0, Math.PI * 2);
    o_ctx.fill();
    o_ctx.restore();
  }

  public render(o_ctx: CanvasRenderingContext2D, o_params: ISpellRenderParams): void {
    const { sid_visual, f_headX, f_headY, f_angle, f_scale, f_time, a_trail } = o_params;

    if (a_trail.length >= 2) {
      this.drawRibbonTrail(o_ctx, sid_visual, a_trail, f_scale);
    }

    if (o_params.is_impacted) {
      return;
    }

    const f_tailAngle = f_angle + Math.PI;
    const f_shortTail = o_params.is_omitShortTail ? 0 : 22 * f_scale;
    const f_tailX = f_headX + Math.cos(f_tailAngle) * f_shortTail;
    const f_tailY = f_headY + Math.sin(f_tailAngle) * f_shortTail;

    if (sid_visual === 'cannon_shot') {
      this.o_cannonVfx.render(o_ctx, f_headX, f_headY, f_tailX, f_tailY, f_scale);
      return;
    }

    if (sid_visual === 'poison_orb') {
      this.o_poisonVfx.render(o_ctx, f_headX, f_headY, 10 * f_scale, f_tailAngle, f_shortTail, f_time);
      return;
    }

    if (sid_visual === 'acid_orb') {
      this.o_acidVfx.render(o_ctx, f_headX, f_headY, 10 * f_scale, f_tailAngle, f_shortTail, f_time);
      return;
    }

    if (sid_visual === 'electro_field') {
      this.o_electroVfx.render(
        o_ctx,
        f_headX,
        f_headY,
        24 * f_scale,
        14 * f_scale,
        f_headY - 26 * f_scale,
        f_time,
        1.0
      );
      return;
    }

    const f_boxSize = 220;
    const f_halfBox = f_boxSize * 0.5;
    o_ctx.save();
    o_ctx.translate(f_headX - f_halfBox, f_headY - f_halfBox);
    if (sid_visual === 'ice_arrow' || sid_visual === 'ice_shard') {
      this.o_iceArrowVfx.render(
        o_ctx,
        f_boxSize,
        f_boxSize,
        f_halfBox,
        f_halfBox,
        11 * f_scale,
        f_angle,
        52 * f_scale,
        f_time
      );
    } else {
      this.o_fireballVfx.render(
        o_ctx,
        f_boxSize,
        f_boxSize,
        f_halfBox,
        f_halfBox,
        12 * f_scale,
        f_tailAngle,
        o_params.is_omitShortTail ? 0 : 56 * f_scale,
        f_time,
        sid_visual === 'fire_comet'
      );
    }
    o_ctx.restore();
  }

  private drawRibbonTrail(
    o_ctx: CanvasRenderingContext2D,
    sid_visual: SpellVisualKind,
    a_trail: readonly IScreenTrailPoint[],
    f_scale: number
  ): void {
    const o_colors = this.getRibbonColors(sid_visual);
    o_ctx.save();
    o_ctx.lineCap = 'butt';
    o_ctx.lineJoin = 'round';

    for (let i_idx = 1; i_idx < a_trail.length; i_idx += 1) {
      const o_prev = a_trail[i_idx - 1];
      const o_curr = a_trail[i_idx];
      const f_lifeRatio = Math.max(0, 1 - o_curr.f_age / Math.max(0.01, o_curr.f_maxAge));
      if (f_lifeRatio <= 0.01) {
        continue;
      }

      const f_width = o_colors.f_baseWidth * f_scale * f_lifeRatio;

      o_ctx.globalAlpha = f_lifeRatio * 0.35;
      o_ctx.strokeStyle = o_colors.s_outer;
      o_ctx.lineWidth = f_width * 2.1;
      o_ctx.beginPath();
      o_ctx.moveTo(o_prev.f_x, o_prev.f_y);
      o_ctx.lineTo(o_curr.f_x, o_curr.f_y);
      o_ctx.stroke();

      o_ctx.globalAlpha = f_lifeRatio * 0.85;
      o_ctx.strokeStyle = o_colors.s_inner;
      o_ctx.lineWidth = Math.max(0.8, f_width);
      o_ctx.beginPath();
      o_ctx.moveTo(o_prev.f_x, o_prev.f_y);
      o_ctx.lineTo(o_curr.f_x, o_curr.f_y);
      o_ctx.stroke();
    }

    o_ctx.restore();
  }

  private getRibbonColors(sid_visual: SpellVisualKind): IRibbonColors {
    switch (sid_visual) {
      case 'fire_ball':
      case 'fire_comet':
        return { s_inner: '#ffcf66', s_outer: '#ff5511', f_baseWidth: 6.5 };
      case 'ice_shard':
      case 'ice_arrow':
        return { s_inner: '#e6f7ff', s_outer: '#48b8ff', f_baseWidth: 4.5 };
      case 'electro_field':
        return { s_inner: '#d6eaff', s_outer: '#4d88ff', f_baseWidth: 5.0 };
      case 'poison_orb':
        return { s_inner: '#a6ff9e', s_outer: '#2ea843', f_baseWidth: 5.5 };
      case 'acid_orb':
        return { s_inner: '#e2ff8a', s_outer: '#7acc1f', f_baseWidth: 5.5 };
      case 'cannon_shot':
      default:
        return { s_inner: '#f4f7fa', s_outer: '#9fb0c2', f_baseWidth: 3.2 };
    }
  }
}

