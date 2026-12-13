import { ISpellDefinition, SpellVisualKind } from '../../map/MapLayout';
import {
  IScreenTrailPoint,
  SpellProjectileRenderer,
} from '../../map/SpellProjectileRenderer';
import { AcidOrbVfxRenderer } from '../vfx/AcidOrbVfxRenderer';
import { CannonShotVfxRenderer } from '../vfx/CannonShotVfxRenderer';
import { ElectroFieldVfxRenderer } from '../vfx/ElectroFieldVfxRenderer';
import { FireballVfxRenderer } from '../vfx/FireballVfxRenderer';
import { IceArrowVfxRenderer } from '../vfx/IceArrowVfxRenderer';
import { PoisonOrbVfxRenderer } from '../vfx/PoisonOrbVfxRenderer';

export type SpellPreviewMode = 'inspect' | 'flight';

type ParticleKind = 'spark' | 'smoke' | 'flame' | 'shard' | 'spore';

interface IPreviewParticle {
  sid_kind: ParticleKind;
  f_x: number;
  f_y: number;
  f_vx: number;
  f_vy: number;
  f_life: number;
  f_maxLife: number;
  f_size: number;
  f_growRate: number;
  f_rot?: number;
}

/**
 * Animated 2D canvas renderer for close-up spell inspection and Point A -> Point B flight preview.
 */
export class SpellPreviewCanvas {
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_ctx: CanvasRenderingContext2D | null;
  private readonly sid_mode: SpellPreviewMode;
  private sid_visual: SpellVisualKind;
  private f_scale: number;
  private f_projectileSpeed: number;
  private is_running: boolean;
  private i_rafId: number;
  private f_lastTs: number;
  private f_time: number;
  private f_flightProgress: number;
  private f_impactTimer: number;
  private f_spawnAccum: number;
  private readonly a_particles: IPreviewParticle[];
  private readonly a_flightTrail: IScreenTrailPoint[];
  private readonly o_sharedProjectileRenderer: SpellProjectileRenderer;
  private readonly o_fireballVfx: FireballVfxRenderer;
  private readonly o_iceArrowVfx: IceArrowVfxRenderer;
  private readonly o_electroFieldVfx: ElectroFieldVfxRenderer;
  private readonly o_cannonShotVfx: CannonShotVfxRenderer;
  private readonly o_poisonOrbVfx: PoisonOrbVfxRenderer;
  private readonly o_acidOrbVfx: AcidOrbVfxRenderer;

  public constructor(o_canvas: HTMLCanvasElement, sid_mode: SpellPreviewMode) {
    this.o_canvas = o_canvas;
    this.o_ctx = o_canvas.getContext('2d');
    this.sid_mode = sid_mode;
    this.sid_visual = 'fire_ball';
    this.f_scale = 1.0;
    this.f_projectileSpeed = 18;
    this.is_running = false;
    this.i_rafId = 0;
    this.f_lastTs = 0;
    this.f_time = 0;
    this.f_flightProgress = 0;
    this.f_impactTimer = 0;
    this.f_spawnAccum = 0;
    this.a_particles = [];
    this.a_flightTrail = [];
    this.o_sharedProjectileRenderer = new SpellProjectileRenderer();
    this.o_fireballVfx = new FireballVfxRenderer();
    this.o_iceArrowVfx = new IceArrowVfxRenderer();
    this.o_electroFieldVfx = new ElectroFieldVfxRenderer();
    this.o_cannonShotVfx = new CannonShotVfxRenderer();
    this.o_poisonOrbVfx = new PoisonOrbVfxRenderer();
    this.o_acidOrbVfx = new AcidOrbVfxRenderer();
  }

  public setSpell(o_spell: ISpellDefinition): void {
    const is_visualChanged = this.sid_visual !== o_spell.sid_visual;
    this.sid_visual = o_spell.sid_visual;
    this.f_scale = o_spell.f_scale;
    this.f_projectileSpeed = o_spell.f_projectileSpeed;
    if (is_visualChanged) {
      this.a_particles.length = 0;
      this.a_flightTrail.length = 0;
      this.f_flightProgress = 0;
      this.f_impactTimer = 0;
    }
  }

  public start(): void {
    if (this.is_running) {
      return;
    }
    this.is_running = true;
    this.f_lastTs = performance.now();
    const fn_tick = (f_now: number): void => {
      if (!this.is_running) {
        return;
      }
      const f_dt = Math.min(0.05, Math.max(0.001, (f_now - this.f_lastTs) * 0.001));
      this.f_lastTs = f_now;
      this.stepAndRender(f_dt);
      this.i_rafId = requestAnimationFrame(fn_tick);
    };
    this.i_rafId = requestAnimationFrame(fn_tick);
  }

  public stop(): void {
    this.is_running = false;
    if (this.i_rafId !== 0) {
      cancelAnimationFrame(this.i_rafId);
      this.i_rafId = 0;
    }
  }

  public dispose(): void {
    this.stop();
    this.a_particles.length = 0;
  }

  private stepAndRender(f_dt: number): void {
    const o_ctx = this.o_ctx;
    if (!o_ctx) {
      return;
    }
    this.syncCanvasResolution();
    this.f_time += f_dt;

    const f_w = this.o_canvas.clientWidth || this.o_canvas.width;
    const f_h = this.o_canvas.clientHeight || this.o_canvas.height;
    const f_dpr = window.devicePixelRatio || 1;

    o_ctx.save();
    o_ctx.scale(f_dpr, f_dpr);
    this.drawBackground(o_ctx, f_w, f_h);

    if (this.sid_mode === 'inspect') {
      this.updateInspectMode(o_ctx, f_dt, f_w, f_h);
    } else {
      this.updateFlightMode(o_ctx, f_dt, f_w, f_h);
    }
    o_ctx.restore();
  }

  private syncCanvasResolution(): void {
    const f_dpr = window.devicePixelRatio || 1;
    const i_targetW = Math.max(1, Math.round((this.o_canvas.clientWidth || 340) * f_dpr));
    const i_targetH = Math.max(1, Math.round((this.o_canvas.clientHeight || 220) * f_dpr));
    if (this.o_canvas.width !== i_targetW || this.o_canvas.height !== i_targetH) {
      this.o_canvas.width = i_targetW;
      this.o_canvas.height = i_targetH;
    }
  }

  private drawBackground(o_ctx: CanvasRenderingContext2D, f_w: number, f_h: number): void {
    o_ctx.fillStyle = '#0c1110';
    o_ctx.fillRect(0, 0, f_w, f_h);

    o_ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    o_ctx.lineWidth = 1;
    const f_step = 24;
    o_ctx.beginPath();
    for (let f_x = f_step; f_x < f_w; f_x += f_step) {
      o_ctx.moveTo(f_x, 0);
      o_ctx.lineTo(f_x, f_h);
    }
    for (let f_y = f_step; f_y < f_h; f_y += f_step) {
      o_ctx.moveTo(0, f_y);
      o_ctx.lineTo(f_w, f_y);
    }
    o_ctx.stroke();
  }

  private isFireVisual(): boolean {
    return this.sid_visual === 'fire_ball' || this.sid_visual === 'fire_comet';
  }

  private isCometVisual(): boolean {
    return this.sid_visual === 'fire_comet';
  }

  private updateInspectMode(
    o_ctx: CanvasRenderingContext2D,
    f_dt: number,
    f_w: number,
    f_h: number
  ): void {
    if (this.isFireVisual()) {
      const f_cx = f_w * 0.34;
      const f_cy = f_h * 0.62;
      const f_baseRadius = 29 * this.f_scale;
      const f_tailAngle = -0.48;
      const is_comet = this.isCometVisual();
      const f_tailLength = f_baseRadius * (is_comet ? 5.6 : 4.8);

      this.emitFireballTrail(f_cx, f_cy, f_baseRadius, f_tailAngle, f_dt, is_comet ? 62 : 52);
      this.advanceParticles(f_dt);
      this.drawSmokeParticles(o_ctx);
      this.o_fireballVfx.render(
        o_ctx,
        f_w,
        f_h,
        f_cx,
        f_cy,
        f_baseRadius,
        f_tailAngle,
        f_tailLength,
        this.f_time,
        is_comet
      );
      this.drawAdditiveParticles(o_ctx);
      return;
    }

    if (this.sid_visual === 'ice_arrow') {
      const f_cx = f_w * 0.56;
      const f_cy = f_h * 0.48;
      const f_baseRadius = 33 * this.f_scale;
      const f_angle = -0.28;
      const f_tailLength = f_baseRadius * 5.2;

      this.emitIceArrowTrail(f_cx, f_cy, f_baseRadius, f_angle + Math.PI, f_dt, 56);
      this.advanceParticles(f_dt);
      this.o_iceArrowVfx.render(
        o_ctx,
        f_w,
        f_h,
        f_cx,
        f_cy,
        f_baseRadius,
        f_angle,
        f_tailLength,
        this.f_time
      );
      this.drawAdditiveParticles(o_ctx);
      return;
    }

    if (this.sid_visual === 'electro_field') {
      this.o_electroFieldVfx.render(
        o_ctx,
        f_w * 0.5,
        f_h * 0.68,
        88 * this.f_scale,
        38 * this.f_scale,
        0,
        this.f_time,
        1
      );
      return;
    }

    if (this.sid_visual === 'cannon_shot') {
      const f_shimmer = 1 + Math.sin(this.f_time * 12) * 0.04;
      this.o_cannonShotVfx.render(
        o_ctx,
        f_w * 0.72,
        f_h * 0.38,
        f_w * 0.22,
        f_h * 0.72,
        this.f_scale * 1.35 * f_shimmer
      );
      return;
    }

    if (this.sid_visual === 'poison_orb') {
      const f_cx = f_w * 0.62;
      const f_cy = f_h * 0.62;
      const f_radius = 22 * this.f_scale;
      const f_tailAngle = -2.45;
      const f_tailLength = f_radius * 4.8;

      this.emitPoisonSpores(f_cx, f_cy, f_radius, f_tailAngle, f_dt, 10);
      this.advanceParticles(f_dt);
      this.o_poisonOrbVfx.render(
        o_ctx,
        f_cx,
        f_cy,
        f_radius,
        f_tailAngle,
        f_tailLength,
        this.f_time
      );
      this.drawAdditiveParticles(o_ctx);
      return;
    }

    if (this.sid_visual === 'acid_orb') {
      const f_radius = 19 * this.f_scale;
      this.o_acidOrbVfx.render(
        o_ctx,
        f_w * 0.62,
        f_h * 0.62,
        f_radius,
        -2.42,
        f_radius * 5.2,
        this.f_time
      );
      return;
    }

    const f_cx = f_w * 0.5;
    const f_cy = f_h * 0.5;
    const f_baseRadius = 38 * this.f_scale;

    this.f_spawnAccum += f_dt * 22;
    while (this.f_spawnAccum >= 1) {
      this.f_spawnAccum -= 1;
      const f_ang = Math.random() * Math.PI * 2;
      const f_dist = f_baseRadius * (0.55 + Math.random() * 0.4);
      const f_speed = 18 + Math.random() * 28;
      this.a_particles.push({
        sid_kind: 'spark',
        f_x: f_cx + Math.cos(f_ang) * f_dist,
        f_y: f_cy + Math.sin(f_ang) * f_dist,
        f_vx: Math.cos(f_ang) * f_speed,
        f_vy: Math.sin(f_ang) * f_speed,
        f_life: 0,
        f_maxLife: 0.45 + Math.random() * 0.35,
        f_size: 2.2 + Math.random() * 2.8,
        f_growRate: 0,
      });
    }

    this.advanceParticles(f_dt);
    this.drawIceShard(o_ctx, f_cx, f_cy, f_baseRadius, -0.35);
    this.drawAdditiveParticles(o_ctx);
  }

  private updateFlightMode(
    o_ctx: CanvasRenderingContext2D,
    f_dt: number,
    f_w: number,
    f_h: number
  ): void {
    const f_xStart = f_w * 0.14;
    const f_xEnd = f_w * 0.86;
    const f_cy = f_h * 0.52;

    o_ctx.save();
    o_ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    o_ctx.setLineDash([6, 6]);
    o_ctx.lineWidth = 1.5;
    o_ctx.beginPath();
    o_ctx.moveTo(f_xStart, f_cy);
    o_ctx.lineTo(f_xEnd, f_cy);
    o_ctx.stroke();
    o_ctx.restore();

    this.drawEndpointMarker(o_ctx, f_xStart, f_cy, 'Точка A', '#7be098');
    this.drawEndpointMarker(o_ctx, f_xEnd, f_cy, 'Точка B', '#ff9b71');

    const f_impactDuration =
      this.sid_visual === 'electro_field' ? 1.1 : this.sid_visual === 'cannon_shot' ? 0.38 : 0.45;
    if (this.f_impactTimer > 0) {
      this.f_impactTimer = Math.max(0, this.f_impactTimer - f_dt);
      if (this.sid_visual === 'electro_field') {
        const f_fade = Math.min(1, this.f_impactTimer / 0.25);
        this.o_electroFieldVfx.render(
          o_ctx,
          f_xEnd,
          f_cy,
          52 * this.f_scale,
          24 * this.f_scale,
          0,
          this.f_time,
          f_fade
        );
      } else if (this.sid_visual === 'cannon_shot') {
        const f_t = 1 - this.f_impactTimer / f_impactDuration;
        const f_fade = Math.max(0, 1 - f_t * 1.4);
        if (f_fade > 0.02) {
          o_ctx.save();
          o_ctx.globalAlpha = f_fade;
          const f_tailX = Math.max(f_xStart, f_xEnd - (f_xEnd - f_xStart) * 0.82 * (1 - f_t * 0.5));
          this.o_cannonShotVfx.render(o_ctx, f_xEnd, f_cy, f_tailX, f_cy, this.f_scale);
          o_ctx.restore();
        }
        this.o_cannonShotVfx.renderImpact(o_ctx, f_xEnd, f_cy, f_t, this.f_scale);
      } else if (this.sid_visual === 'poison_orb') {
        const f_t = 1 - this.f_impactTimer / f_impactDuration;
        this.advanceParticles(f_dt);
        this.o_poisonOrbVfx.renderImpact(o_ctx, f_xEnd, f_cy, f_t, this.f_scale);
        this.drawAdditiveParticles(o_ctx);
      } else if (this.sid_visual === 'acid_orb') {
        const f_t = 1 - this.f_impactTimer / f_impactDuration;
        this.o_acidOrbVfx.renderImpact(o_ctx, f_xEnd, f_cy, f_t, this.f_scale);
      } else {
        this.advanceParticles(f_dt);
        this.drawSmokeParticles(o_ctx);
        this.drawImpactRing(o_ctx, f_xEnd, f_cy, 1 - this.f_impactTimer / f_impactDuration);
        this.drawAdditiveParticles(o_ctx);
      }
      if (this.f_impactTimer === 0) {
        this.f_flightProgress = 0;
      }
      return;
    }

    const f_travelRate = Math.max(0.25, this.f_projectileSpeed / 22);
    this.f_flightProgress += f_travelRate * f_dt;
    if (this.f_flightProgress >= 1) {
      this.f_flightProgress = 1;
      this.f_impactTimer = f_impactDuration;
      if (this.sid_visual === 'electro_field') {
        this.o_electroFieldVfx.render(
          o_ctx,
          f_xEnd,
          f_cy,
          52 * this.f_scale,
          24 * this.f_scale,
          0,
          this.f_time,
          1
        );
      } else if (this.sid_visual === 'cannon_shot') {
        this.o_cannonShotVfx.renderImpact(o_ctx, f_xEnd, f_cy, 0, this.f_scale);
      } else if (this.sid_visual === 'poison_orb') {
        this.spawnPoisonImpactBurst(f_xEnd, f_cy);
        this.advanceParticles(f_dt);
        this.o_poisonOrbVfx.renderImpact(o_ctx, f_xEnd, f_cy, 0, this.f_scale);
        this.drawAdditiveParticles(o_ctx);
      } else if (this.sid_visual === 'acid_orb') {
        this.o_acidOrbVfx.renderImpact(o_ctx, f_xEnd, f_cy, 0, this.f_scale);
      } else {
        this.spawnImpactBurst(f_xEnd, f_cy);
        this.advanceParticles(f_dt);
        this.drawSmokeParticles(o_ctx);
        this.drawAdditiveParticles(o_ctx);
      }
      return;
    }

    const f_t = this.f_flightProgress;
    const f_invT = 1 - f_t;
    const f_ctrlX = (f_xStart + f_xEnd) * 0.5;
    const f_ctrlY = f_cy - 34;
    const f_projX = f_invT * f_invT * f_xStart + 2 * f_invT * f_t * f_ctrlX + f_t * f_t * f_xEnd;
    const f_projY = f_invT * f_invT * f_cy + 2 * f_invT * f_t * f_ctrlY + f_t * f_t * f_cy;
    const f_tangentX = 2 * f_invT * (f_ctrlX - f_xStart) + 2 * f_t * (f_xEnd - f_ctrlX);
    const f_tangentY = 2 * f_invT * (f_ctrlY - f_cy) + 2 * f_t * (f_cy - f_ctrlY);
    const f_flightAngle = Math.atan2(f_tangentY, f_tangentX);

    if (f_t < 0.02 && this.a_flightTrail.length > 2) {
      this.a_flightTrail.length = 0;
    }
    for (let i_t = this.a_flightTrail.length - 1; i_t >= 0; i_t -= 1) {
      const o_pt = this.a_flightTrail[i_t];
      const f_nextAge = o_pt.f_age + f_dt;
      if (f_nextAge >= o_pt.f_maxAge) {
        this.a_flightTrail.splice(i_t, 1);
      } else {
        this.a_flightTrail[i_t] = {
          f_x: o_pt.f_x,
          f_y: o_pt.f_y,
          f_age: f_nextAge,
          f_maxAge: o_pt.f_maxAge,
        };
      }
    }
    this.a_flightTrail.push({
      f_x: f_projX,
      f_y: f_projY,
      f_age: 0,
      f_maxAge: this.sid_visual === 'cannon_shot' ? 0.95 : 0.42,
    });

    this.o_sharedProjectileRenderer.render(o_ctx, {
      sid_visual: this.sid_visual,
      f_headX: f_projX,
      f_headY: f_projY,
      f_angle: f_flightAngle,
      f_scale: this.f_scale,
      f_time: this.f_time,
      a_trail: this.a_flightTrail,
    });
    return;

    const f_projRadius = 18 * this.f_scale;

    if (this.isFireVisual()) {
      const is_comet = this.isCometVisual();
      this.emitFireballTrail(f_projX, f_cy, f_projRadius, Math.PI, f_dt, is_comet ? 84 : 72);
      this.advanceParticles(f_dt);
      this.drawSmokeParticles(o_ctx);
      this.o_fireballVfx.render(
        o_ctx,
        f_w,
        f_h,
        f_projX,
        f_cy,
        f_projRadius,
        Math.PI,
        f_projRadius * (is_comet ? 5.4 : 4.8),
        this.f_time,
        is_comet
      );
      this.drawAdditiveParticles(o_ctx);
      return;
    }

    if (this.sid_visual === 'ice_arrow') {
      const f_arrowRadius = f_projRadius * 1.1;
      const f_maxTrail = Math.max(f_arrowRadius * 2.5, f_projX - f_xStart);
      const f_tailLength = Math.min(f_arrowRadius * 8.5, f_maxTrail);
      this.emitIceArrowTrail(f_projX, f_cy, f_arrowRadius, Math.PI, f_dt, 58);
      this.advanceParticles(f_dt);
      this.o_iceArrowVfx.render(
        o_ctx,
        f_w,
        f_h,
        f_projX,
        f_cy,
        f_arrowRadius,
        0,
        f_tailLength,
        this.f_time
      );
      this.drawAdditiveParticles(o_ctx);
      return;
    }

    if (this.sid_visual === 'electro_field') {
      const f_tailStart = Math.max(f_xStart, f_projX - 52 * this.f_scale);
      this.o_electroFieldVfx.drawJaggedBolt(
        o_ctx,
        f_tailStart,
        f_cy,
        f_projX,
        f_cy,
        7,
        10 * this.f_scale,
        Math.floor(this.f_time * 18),
        0.95
      );
      o_ctx.save();
      o_ctx.globalCompositeOperation = 'lighter';
      const f_orbR = 14 * this.f_scale;
      const o_orb = o_ctx.createRadialGradient(f_projX, f_cy, 1, f_projX, f_cy, f_orbR);
      o_orb.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      o_orb.addColorStop(0.45, 'rgba(110, 200, 255, 0.65)');
      o_orb.addColorStop(1, 'rgba(40, 115, 255, 0)');
      o_ctx.fillStyle = o_orb;
      o_ctx.beginPath();
      o_ctx.arc(f_projX, f_cy, f_orbR, 0, Math.PI * 2);
      o_ctx.fill();
      o_ctx.restore();
      return;
    }

    if (this.sid_visual === 'cannon_shot') {
      const f_tailX = Math.max(f_xStart, f_projX - (f_xEnd - f_xStart) * 0.82);
      this.o_cannonShotVfx.render(o_ctx, f_projX, f_cy, f_tailX, f_cy, this.f_scale);
      return;
    }

    if (this.sid_visual === 'poison_orb') {
      const f_orbR = 12 * this.f_scale;
      const f_tailLen = Math.min(f_orbR * 5.2, Math.max(24, f_projX - f_xStart));
      this.emitPoisonSpores(f_projX, f_cy, f_orbR, Math.PI, f_dt, 14);
      this.advanceParticles(f_dt);
      this.o_poisonOrbVfx.render(
        o_ctx,
        f_projX,
        f_cy,
        f_orbR,
        Math.PI,
        f_tailLen,
        this.f_time
      );
      this.drawAdditiveParticles(o_ctx);
      return;
    }

    if (this.sid_visual === 'acid_orb') {
      const f_orbR = 11 * this.f_scale;
      const f_tailLen = Math.min(f_orbR * 5.2, Math.max(22, f_projX - f_xStart));
      this.o_acidOrbVfx.render(o_ctx, f_projX, f_cy, f_orbR, Math.PI, f_tailLen, this.f_time);
      return;
    }

    this.f_spawnAccum += f_dt * 45;
    while (this.f_spawnAccum >= 1) {
      this.f_spawnAccum -= 1;
      this.a_particles.push({
        sid_kind: 'spark',
        f_x: f_projX - f_projRadius * 0.35 + (Math.random() - 0.5) * 6,
        f_y: f_cy + (Math.random() - 0.5) * f_projRadius * 0.55,
        f_vx: -40 - Math.random() * 35,
        f_vy: (Math.random() - 0.5) * 26,
        f_life: 0,
        f_maxLife: 0.35 + Math.random() * 0.25,
        f_size: 2.5 + Math.random() * 3.0,
        f_growRate: 0,
      });
    }

    this.advanceParticles(f_dt);
    this.drawIceShard(o_ctx, f_projX, f_cy, f_projRadius * 1.15, 0);
    this.drawAdditiveParticles(o_ctx);
  }

  private emitFireballTrail(
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_tailAngle: number,
    f_dt: number,
    f_rate: number
  ): void {
    const f_dirX = Math.cos(f_tailAngle);
    const f_dirY = Math.sin(f_tailAngle);
    const f_perpX = -f_dirY;
    const f_perpY = f_dirX;

    this.f_spawnAccum += f_dt * f_rate;
    while (this.f_spawnAccum >= 1) {
      this.f_spawnAccum -= 1;
      const f_roll = Math.random();
      const f_spread = (Math.random() - 0.5) * f_radius * 1.3;

      if (f_roll < 0.26) {
        const is_comet = this.isCometVisual();
        const f_speed = is_comet ? 0 : 38 + Math.random() * 44;
        this.a_particles.push({
          sid_kind: 'smoke',
          f_x: f_cx + f_dirX * f_radius * 0.5 + f_perpX * f_spread * 0.65,
          f_y: f_cy + f_dirY * f_radius * 0.5 + f_perpY * f_spread * 0.65,
          f_vx: is_comet ? (Math.random() - 0.5) * 10 : f_dirX * f_speed + (Math.random() - 0.5) * 14,
          f_vy: is_comet ? -8 - Math.random() * 10 : f_dirY * f_speed - 14 - Math.random() * 16,
          f_life: 0,
          f_maxLife: is_comet ? 1.25 + Math.random() * 0.65 : 0.75 + Math.random() * 0.45,
          f_size: f_radius * (0.48 + Math.random() * 0.35),
          f_growRate: f_radius * (is_comet ? 0.65 : 0.85),
        });
      } else if (f_roll < 0.54) {
        const f_speed = 55 + Math.random() * 65;
        this.a_particles.push({
          sid_kind: 'flame',
          f_x: f_cx + f_dirX * f_radius * 0.35 + f_perpX * f_spread * 0.55,
          f_y: f_cy + f_dirY * f_radius * 0.35 + f_perpY * f_spread * 0.55,
          f_vx: f_dirX * f_speed + f_perpX * (Math.random() - 0.5) * 24,
          f_vy: f_dirY * f_speed + f_perpY * (Math.random() - 0.5) * 24 - 8,
          f_life: 0,
          f_maxLife: 0.35 + Math.random() * 0.25,
          f_size: f_radius * (0.32 + Math.random() * 0.25),
          f_growRate: -f_radius * 0.25,
        });
      } else {
        const f_speed = 65 + Math.random() * 90;
        const f_ang = f_tailAngle + (Math.random() - 0.5) * 1.15;
        this.a_particles.push({
          sid_kind: 'spark',
          f_x: f_cx + (Math.random() - 0.5) * f_radius * 1.1,
          f_y: f_cy + (Math.random() - 0.5) * f_radius * 1.1,
          f_vx: Math.cos(f_ang) * f_speed,
          f_vy: Math.sin(f_ang) * f_speed - 10,
          f_life: 0,
          f_maxLife: 0.32 + Math.random() * 0.38,
          f_size: 1.8 + Math.random() * 2.4,
          f_growRate: 0,
        });
      }
    }
  }

  private emitIceArrowTrail(
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_backAngle: number,
    f_dt: number,
    f_rate: number
  ): void {
    const f_dirX = Math.cos(f_backAngle);
    const f_dirY = Math.sin(f_backAngle);
    const f_perpX = -f_dirY;
    const f_perpY = f_dirX;

    this.f_spawnAccum += f_dt * f_rate;
    while (this.f_spawnAccum >= 1) {
      this.f_spawnAccum -= 1;
      const f_roll = Math.random();
      const f_spread = (Math.random() - 0.5) * f_radius * 2.5;
      const f_speed = 48 + Math.random() * 92;
      const is_shard = f_roll < 0.36;
      const f_vortexBias = f_roll < 0.5 ? 1.4 + Math.random() * 1.3 : -0.2 + Math.random() * 1.1;
      const f_swirlTangential = (Math.random() - 0.5) * 65;
      this.a_particles.push({
        sid_kind: is_shard ? 'shard' : 'spark',
        f_x: f_cx + f_dirX * f_radius * f_vortexBias + f_perpX * f_spread,
        f_y: f_cy + f_dirY * f_radius * f_vortexBias + f_perpY * f_spread,
        f_vx: f_dirX * f_speed + f_perpX * f_swirlTangential,
        f_vy: f_dirY * f_speed + f_perpY * f_swirlTangential,
        f_life: 0,
        f_maxLife: is_shard ? 0.55 + Math.random() * 0.38 : 0.38 + Math.random() * 0.32,
        f_size: is_shard ? 3.5 + Math.random() * 4.6 : 1.3 + Math.random() * 2.1,
        f_growRate: 0,
        f_rot: Math.random() * Math.PI * 2,
      });
    }
  }

  private emitPoisonSpores(
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_tailAngle: number,
    f_dt: number,
    f_rate: number
  ): void {
    const f_dirX = Math.cos(f_tailAngle);
    const f_dirY = Math.sin(f_tailAngle);
    const f_perpX = -f_dirY;
    const f_perpY = f_dirX;

    this.f_spawnAccum += f_dt * f_rate;
    while (this.f_spawnAccum >= 1) {
      this.f_spawnAccum -= 1;
      const f_along = f_radius * (0.4 + Math.random() * 2.8);
      const f_spread = (Math.random() - 0.5) * f_radius * 2.2;
      const f_speed = 25 + Math.random() * 40;
      this.a_particles.push({
        sid_kind: 'spore',
        f_x: f_cx + f_dirX * f_along + f_perpX * f_spread,
        f_y: f_cy + f_dirY * f_along + f_perpY * f_spread,
        f_vx: f_dirX * f_speed + f_perpX * (Math.random() - 0.5) * 20,
        f_vy: f_dirY * f_speed + f_perpY * (Math.random() - 0.5) * 20,
        f_life: 0,
        f_maxLife: 0.45 + Math.random() * 0.4,
        f_size: 1.4 + Math.random() * 1.6,
        f_growRate: 0,
      });
    }
  }

  private spawnPoisonImpactBurst(f_x: number, f_y: number): void {
    for (let i_idx = 0; i_idx < 14; i_idx += 1) {
      const f_ang = (i_idx / 14) * Math.PI * 2 + Math.random() * 0.3;
      const f_speed = 35 + Math.random() * 55;
      this.a_particles.push({
        sid_kind: 'spore',
        f_x,
        f_y,
        f_vx: Math.cos(f_ang) * f_speed,
        f_vy: Math.sin(f_ang) * f_speed,
        f_life: 0,
        f_maxLife: 0.45,
        f_size: 1.8 + Math.random() * 1.8,
        f_growRate: 0,
      });
    }
  }

  private spawnImpactBurst(f_x: number, f_y: number): void {
    const is_fire = this.isFireVisual();
    const is_arrow = this.sid_visual === 'ice_arrow';
    const i_count = is_fire || is_arrow ? 28 : 16;
    for (let i_idx = 0; i_idx < i_count; i_idx += 1) {
      const f_ang = (i_idx / i_count) * Math.PI * 2 + Math.random() * 0.25;
      const f_speed = 45 + Math.random() * 85;
      const is_smoke = is_fire && i_idx % 3 === 0;
      const is_shard = is_arrow && i_idx % 2 === 0;
      this.a_particles.push({
        sid_kind: is_smoke ? 'smoke' : is_shard ? 'shard' : 'spark',
        f_x,
        f_y,
        f_vx: Math.cos(f_ang) * (is_smoke ? f_speed * 0.45 : f_speed),
        f_vy: Math.sin(f_ang) * (is_smoke ? f_speed * 0.45 : f_speed) - (is_smoke ? 16 : 0),
        f_life: 0,
        f_maxLife: is_smoke ? 0.6 : 0.45,
        f_size: is_smoke ? 10 * this.f_scale : is_shard ? 4.5 + Math.random() * 3.5 : 2.6 + Math.random() * 3.0,
        f_growRate: is_smoke ? 22 * this.f_scale : 0,
        f_rot: Math.random() * Math.PI * 2,
      });
    }
  }

  private drawImpactRing(
    o_ctx: CanvasRenderingContext2D,
    f_x: number,
    f_y: number,
    f_t: number
  ): void {
    const f_alpha = Math.max(0, 1 - f_t);
    const f_ringRadius = (14 + f_t * 42) * this.f_scale;
    const is_fire = this.isFireVisual();
    o_ctx.save();
    if (is_fire) {
      o_ctx.globalCompositeOperation = 'lighter';
      const o_flash = o_ctx.createRadialGradient(f_x, f_y, 2, f_x, f_y, f_ringRadius);
      o_flash.addColorStop(0, `rgba(255, 240, 180, ${(f_alpha * 0.85).toFixed(2)})`);
      o_flash.addColorStop(0.5, `rgba(255, 110, 24, ${(f_alpha * 0.55).toFixed(2)})`);
      o_flash.addColorStop(1, 'rgba(200, 30, 10, 0)');
      o_ctx.fillStyle = o_flash;
      o_ctx.beginPath();
      o_ctx.arc(f_x, f_y, f_ringRadius, 0, Math.PI * 2);
      o_ctx.fill();
    }
    o_ctx.strokeStyle =
      is_fire
        ? `rgba(255, 160, 48, ${f_alpha.toFixed(2)})`
        : `rgba(120, 225, 255, ${f_alpha.toFixed(2)})`;
    o_ctx.lineWidth = 3;
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_ringRadius, 0, Math.PI * 2);
    o_ctx.stroke();
    o_ctx.restore();
  }

  private drawEndpointMarker(
    o_ctx: CanvasRenderingContext2D,
    f_x: number,
    f_y: number,
    text_label: string,
    s_color: string
  ): void {
    o_ctx.save();
    o_ctx.fillStyle = s_color;
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, 5.5, 0, Math.PI * 2);
    o_ctx.fill();

    o_ctx.font = '600 12px system-ui, sans-serif';
    o_ctx.textAlign = 'center';
    o_ctx.fillStyle = '#dce7de';
    o_ctx.fillText(text_label, f_x, f_y + 26);
    o_ctx.restore();
  }

  private advanceParticles(f_dt: number): void {
    for (let i_idx = this.a_particles.length - 1; i_idx >= 0; i_idx -= 1) {
      const o_p = this.a_particles[i_idx];
      o_p.f_life += f_dt;
      if (o_p.f_life >= o_p.f_maxLife) {
        this.a_particles.splice(i_idx, 1);
        continue;
      }
      o_p.f_x += o_p.f_vx * f_dt;
      o_p.f_y += o_p.f_vy * f_dt;
      o_p.f_size = Math.max(0.5, o_p.f_size + o_p.f_growRate * f_dt);
      if (o_p.f_rot !== undefined) {
        o_p.f_rot += 4.2 * f_dt;
      }
    }
  }

  private drawSmokeParticles(o_ctx: CanvasRenderingContext2D): void {
    o_ctx.save();
    for (const o_p of this.a_particles) {
      if (o_p.sid_kind !== 'smoke') {
        continue;
      }
      const f_progress = o_p.f_life / o_p.f_maxLife;
      const f_alpha = Math.sin(f_progress * Math.PI) * 0.28;
      if (f_alpha <= 0.01) {
        continue;
      }
      const o_grad = o_ctx.createRadialGradient(o_p.f_x, o_p.f_y, 0, o_p.f_x, o_p.f_y, o_p.f_size);
      o_grad.addColorStop(0, `rgba(92, 82, 76, ${f_alpha.toFixed(3)})`);
      o_grad.addColorStop(0.55, `rgba(54, 48, 46, ${(f_alpha * 0.55).toFixed(3)})`);
      o_grad.addColorStop(1, 'rgba(30, 28, 28, 0)');
      o_ctx.fillStyle = o_grad;
      o_ctx.beginPath();
      o_ctx.arc(o_p.f_x, o_p.f_y, o_p.f_size, 0, Math.PI * 2);
      o_ctx.fill();
    }
    o_ctx.restore();
  }

  private drawAdditiveParticles(o_ctx: CanvasRenderingContext2D): void {
    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';
    for (const o_p of this.a_particles) {
      if (o_p.sid_kind === 'smoke') {
        continue;
      }
      const f_alpha = Math.max(0, 1 - o_p.f_life / o_p.f_maxLife);
      if (o_p.sid_kind === 'flame') {
        const o_grad = o_ctx.createRadialGradient(
          o_p.f_x,
          o_p.f_y,
          0,
          o_p.f_x,
          o_p.f_y,
          o_p.f_size
        );
        o_grad.addColorStop(0, `rgba(255, 210, 90, ${(f_alpha * 0.72).toFixed(3)})`);
        o_grad.addColorStop(0.5, `rgba(255, 102, 24, ${(f_alpha * 0.42).toFixed(3)})`);
        o_grad.addColorStop(1, 'rgba(180, 30, 8, 0)');
        o_ctx.fillStyle = o_grad;
        o_ctx.beginPath();
        o_ctx.arc(o_p.f_x, o_p.f_y, o_p.f_size, 0, Math.PI * 2);
        o_ctx.fill();
        continue;
      }

      if (o_p.sid_kind === 'spore') {
        const o_grad = o_ctx.createRadialGradient(
          o_p.f_x,
          o_p.f_y,
          0,
          o_p.f_x,
          o_p.f_y,
          o_p.f_size * 2.2
        );
        o_grad.addColorStop(0, `rgba(220, 255, 130, ${f_alpha.toFixed(2)})`);
        o_grad.addColorStop(0.5, `rgba(120, 235, 55, ${(f_alpha * 0.55).toFixed(2)})`);
        o_grad.addColorStop(1, 'rgba(60, 180, 20, 0)');
        o_ctx.fillStyle = o_grad;
        o_ctx.beginPath();
        o_ctx.arc(o_p.f_x, o_p.f_y, o_p.f_size * 2.2, 0, Math.PI * 2);
        o_ctx.fill();
        continue;
      }

      if (o_p.sid_kind === 'shard') {
        o_ctx.save();
        o_ctx.translate(o_p.f_x, o_p.f_y);
        o_ctx.rotate(o_p.f_rot ?? 0);
        const f_s = o_p.f_size;
        o_ctx.fillStyle = `rgba(135, 228, 255, ${(f_alpha * 0.88).toFixed(2)})`;
        o_ctx.strokeStyle = `rgba(235, 252, 255, ${(f_alpha * 0.95).toFixed(2)})`;
        o_ctx.lineWidth = 1;
        o_ctx.beginPath();
        o_ctx.moveTo(f_s, 0);
        o_ctx.lineTo(0, -f_s * 0.38);
        o_ctx.lineTo(-f_s * 0.8, 0);
        o_ctx.lineTo(0, f_s * 0.38);
        o_ctx.closePath();
        o_ctx.fill();
        o_ctx.stroke();
        o_ctx.restore();
        continue;
      }

      // Bright spark streak aligned with velocity.
      if (this.isFireVisual()) {
        o_ctx.strokeStyle = `rgba(255, 205, 85, ${(f_alpha * 0.95).toFixed(3)})`;
        o_ctx.lineWidth = Math.max(1.1, o_p.f_size * 0.65 * f_alpha);
        o_ctx.lineCap = 'round';
        o_ctx.beginPath();
        o_ctx.moveTo(o_p.f_x, o_p.f_y);
        o_ctx.lineTo(o_p.f_x - o_p.f_vx * 0.045, o_p.f_y - o_p.f_vy * 0.045);
        o_ctx.stroke();
      } else {
        o_ctx.fillStyle = `rgba(145, 232, 255, ${f_alpha.toFixed(2)})`;
        o_ctx.beginPath();
        o_ctx.arc(o_p.f_x, o_p.f_y, o_p.f_size * f_alpha, 0, Math.PI * 2);
        o_ctx.fill();
      }
    }
    o_ctx.restore();
  }

  private drawIceShard(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_angle: number
  ): void {
    const f_auraRadius = f_radius * 1.4;
    const o_aura = o_ctx.createRadialGradient(f_cx, f_cy, 4, f_cx, f_cy, f_auraRadius);
    o_aura.addColorStop(0, 'rgba(170, 240, 255, 0.65)');
    o_aura.addColorStop(0.6, 'rgba(65, 175, 245, 0.25)');
    o_aura.addColorStop(1, 'rgba(40, 120, 220, 0)');
    o_ctx.fillStyle = o_aura;
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_auraRadius, 0, Math.PI * 2);
    o_ctx.fill();

    o_ctx.save();
    o_ctx.translate(f_cx, f_cy);
    o_ctx.rotate(f_angle);

    const f_len = f_radius * 1.35;
    const f_halfW = f_radius * 0.48;

    o_ctx.fillStyle = '#53c3f5';
    o_ctx.strokeStyle = '#d9f6ff';
    o_ctx.lineWidth = 2;
    o_ctx.beginPath();
    o_ctx.moveTo(f_len, 0);
    o_ctx.lineTo(f_len * 0.15, -f_halfW);
    o_ctx.lineTo(-f_len * 0.85, -f_halfW * 0.45);
    o_ctx.lineTo(-f_len * 0.65, 0);
    o_ctx.lineTo(-f_len * 0.85, f_halfW * 0.45);
    o_ctx.lineTo(f_len * 0.15, f_halfW);
    o_ctx.closePath();
    o_ctx.fill();
    o_ctx.stroke();

    o_ctx.fillStyle = 'rgba(225, 250, 255, 0.72)';
    o_ctx.beginPath();
    o_ctx.moveTo(f_len, 0);
    o_ctx.lineTo(f_len * 0.15, -f_halfW);
    o_ctx.lineTo(-f_len * 0.65, 0);
    o_ctx.closePath();
    o_ctx.fill();

    o_ctx.fillStyle = 'rgba(22, 102, 178, 0.55)';
    o_ctx.beginPath();
    o_ctx.moveTo(f_len, 0);
    o_ctx.lineTo(f_len * 0.15, f_halfW);
    o_ctx.lineTo(-f_len * 0.65, 0);
    o_ctx.closePath();
    o_ctx.fill();

    o_ctx.restore();
  }
}
