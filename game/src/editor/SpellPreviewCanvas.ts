import { ISpellDefinition, SpellVisualKind } from '../map/MapLayout';

export type SpellPreviewMode = 'inspect' | 'flight';

type ParticleKind = 'spark' | 'smoke' | 'flame';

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
  }

  public setSpell(o_spell: ISpellDefinition): void {
    const is_visualChanged = this.sid_visual !== o_spell.sid_visual;
    this.sid_visual = o_spell.sid_visual;
    this.f_scale = o_spell.f_scale;
    this.f_projectileSpeed = o_spell.f_projectileSpeed;
    if (is_visualChanged) {
      this.a_particles.length = 0;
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

  private updateInspectMode(
    o_ctx: CanvasRenderingContext2D,
    f_dt: number,
    f_w: number,
    f_h: number
  ): void {
    if (this.sid_visual === 'fire_ball') {
      const f_cx = f_w * 0.34;
      const f_cy = f_h * 0.62;
      const f_baseRadius = 29 * this.f_scale;
      const f_tailAngle = -0.48;
      const f_tailLength = f_baseRadius * 4.8;

      this.emitFireballTrail(f_cx, f_cy, f_baseRadius, f_tailAngle, f_dt, 44);
      this.advanceParticles(f_dt);
      this.drawSmokeParticles(o_ctx);
      this.drawFireball(o_ctx, f_cx, f_cy, f_baseRadius, f_tailAngle, f_tailLength);
      this.drawAdditiveParticles(o_ctx);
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

    if (this.f_impactTimer > 0) {
      this.f_impactTimer = Math.max(0, this.f_impactTimer - f_dt);
      this.advanceParticles(f_dt);
      this.drawSmokeParticles(o_ctx);
      this.drawImpactRing(o_ctx, f_xEnd, f_cy, 1 - this.f_impactTimer / 0.45);
      this.drawAdditiveParticles(o_ctx);
      if (this.f_impactTimer === 0) {
        this.f_flightProgress = 0;
      }
      return;
    }

    const f_travelRate = Math.max(0.25, this.f_projectileSpeed / 22);
    this.f_flightProgress += f_travelRate * f_dt;
    if (this.f_flightProgress >= 1) {
      this.f_flightProgress = 1;
      this.f_impactTimer = 0.45;
      this.spawnImpactBurst(f_xEnd, f_cy);
      this.advanceParticles(f_dt);
      this.drawSmokeParticles(o_ctx);
      this.drawAdditiveParticles(o_ctx);
      return;
    }

    const f_projX = f_xStart + (f_xEnd - f_xStart) * this.f_flightProgress;
    const f_projRadius = 18 * this.f_scale;

    if (this.sid_visual === 'fire_ball') {
      this.emitFireballTrail(f_projX, f_cy, f_projRadius, Math.PI, f_dt, 64);
      this.advanceParticles(f_dt);
      this.drawSmokeParticles(o_ctx);
      this.drawFireball(o_ctx, f_projX, f_cy, f_projRadius, Math.PI, f_projRadius * 4.2);
      this.drawAdditiveParticles(o_ctx);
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
        const f_speed = 38 + Math.random() * 44;
        this.a_particles.push({
          sid_kind: 'smoke',
          f_x: f_cx + f_dirX * f_radius * 0.5 + f_perpX * f_spread * 0.65,
          f_y: f_cy + f_dirY * f_radius * 0.5 + f_perpY * f_spread * 0.65,
          f_vx: f_dirX * f_speed + (Math.random() - 0.5) * 14,
          f_vy: f_dirY * f_speed - 14 - Math.random() * 16,
          f_life: 0,
          f_maxLife: 0.75 + Math.random() * 0.45,
          f_size: f_radius * (0.48 + Math.random() * 0.35),
          f_growRate: f_radius * 0.85,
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

  private spawnImpactBurst(f_x: number, f_y: number): void {
    const i_count = this.sid_visual === 'fire_ball' ? 28 : 16;
    for (let i_idx = 0; i_idx < i_count; i_idx += 1) {
      const f_ang = (i_idx / i_count) * Math.PI * 2 + Math.random() * 0.25;
      const f_speed = 45 + Math.random() * 85;
      const is_smoke = this.sid_visual === 'fire_ball' && i_idx % 3 === 0;
      this.a_particles.push({
        sid_kind: is_smoke ? 'smoke' : 'spark',
        f_x,
        f_y,
        f_vx: Math.cos(f_ang) * (is_smoke ? f_speed * 0.45 : f_speed),
        f_vy: Math.sin(f_ang) * (is_smoke ? f_speed * 0.45 : f_speed) - (is_smoke ? 16 : 0),
        f_life: 0,
        f_maxLife: is_smoke ? 0.6 : 0.42,
        f_size: is_smoke ? 10 * this.f_scale : 2.6 + Math.random() * 3.0,
        f_growRate: is_smoke ? 22 * this.f_scale : 0,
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
    o_ctx.save();
    if (this.sid_visual === 'fire_ball') {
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
      this.sid_visual === 'fire_ball'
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

      // Bright spark streak aligned with velocity.
      if (this.sid_visual === 'fire_ball') {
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

  private drawFireball(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_tailAngle: number,
    f_tailLength: number
  ): void {
    const f_pulse = 1 + Math.sin(this.f_time * 9.5) * 0.045;
    const f_outerGlow = f_radius * 2.15 * f_pulse;

    // 1. Ambient outer glow.
    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';
    const o_ambient = o_ctx.createRadialGradient(f_cx, f_cy, f_radius * 0.2, f_cx, f_cy, f_outerGlow);
    o_ambient.addColorStop(0, 'rgba(255, 200, 90, 0.55)');
    o_ambient.addColorStop(0.45, 'rgba(255, 95, 20, 0.34)');
    o_ambient.addColorStop(1, 'rgba(180, 20, 5, 0)');
    o_ctx.fillStyle = o_ambient;
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_outerGlow, 0, Math.PI * 2);
    o_ctx.fill();

    // 2. Turbulent swirling flame tail ribbons.
    this.drawFlameTailRibbons(o_ctx, f_cx, f_cy, f_radius, f_tailAngle, f_tailLength);
    o_ctx.restore();

    // 3. Boiling magma/plasma sphere core.
    this.drawBoilingCore(o_ctx, f_cx, f_cy, f_radius, f_tailAngle);
  }

  private drawFlameTailRibbons(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_tailAngle: number,
    f_tailLength: number
  ): void {
    const f_dirX = Math.cos(f_tailAngle);
    const f_dirY = Math.sin(f_tailAngle);
    const f_perpX = -f_dirY;
    const f_perpY = f_dirX;

    const i_ribbons = 5;
    const i_segments = 16;

    for (let i_ribbon = 0; i_ribbon < i_ribbons; i_ribbon += 1) {
      const f_phase = i_ribbon * 1.37;
      const f_lateralBias = ((i_ribbon / (i_ribbons - 1)) - 0.5) * f_radius * 0.85;
      const f_ribbonLen = f_tailLength * (0.76 + (i_ribbon % 2) * 0.24);

      const a_upperX: number[] = [];
      const a_upperY: number[] = [];
      const a_lowerX: number[] = [];
      const a_lowerY: number[] = [];

      for (let i_seg = 0; i_seg <= i_segments; i_seg += 1) {
        const f_t = i_seg / i_segments;
        const f_dist = f_t * f_ribbonLen;
        const f_wave =
          Math.sin(f_t * 6.5 - this.f_time * (8.5 + i_ribbon * 0.7) + f_phase) *
          f_radius *
          (0.18 + f_t * 0.55);
        const f_curl =
          Math.cos(f_t * 4.2 - this.f_time * 5.2 + f_phase) * f_radius * f_t * 0.22;

        const f_centerX = f_cx + f_dirX * f_dist + f_perpX * (f_lateralBias * (1 - f_t * 0.6) + f_wave + f_curl);
        const f_centerY = f_cy + f_dirY * f_dist + f_perpY * (f_lateralBias * (1 - f_t * 0.6) + f_wave + f_curl);

        const f_halfWidth =
          f_radius * (0.85 - i_ribbon * 0.08) * Math.pow(Math.max(0, 1 - f_t), 0.72) *
          (0.85 + 0.2 * Math.sin(f_t * 9 - this.f_time * 11 + f_phase));

        a_upperX.push(f_centerX + f_perpX * f_halfWidth);
        a_upperY.push(f_centerY + f_perpY * f_halfWidth);
        a_lowerX.push(f_centerX - f_perpX * f_halfWidth);
        a_lowerY.push(f_centerY - f_perpY * f_halfWidth);
      }

      const o_tailGrad = o_ctx.createLinearGradient(
        f_cx,
        f_cy,
        f_cx + f_dirX * f_ribbonLen,
        f_cy + f_dirY * f_ribbonLen
      );
      o_tailGrad.addColorStop(0, 'rgba(255, 224, 118, 0.56)');
      o_tailGrad.addColorStop(0.35, 'rgba(255, 130, 28, 0.42)');
      o_tailGrad.addColorStop(0.75, 'rgba(220, 48, 12, 0.22)');
      o_tailGrad.addColorStop(1, 'rgba(140, 16, 4, 0)');

      o_ctx.fillStyle = o_tailGrad;
      o_ctx.beginPath();
      o_ctx.moveTo(a_upperX[0], a_upperY[0]);
      for (let i_seg = 1; i_seg <= i_segments; i_seg += 1) {
        o_ctx.lineTo(a_upperX[i_seg], a_upperY[i_seg]);
      }
      for (let i_seg = i_segments; i_seg >= 0; i_seg -= 1) {
        o_ctx.lineTo(a_lowerX[i_seg], a_lowerY[i_seg]);
      }
      o_ctx.closePath();
      o_ctx.fill();
    }
  }

  private drawBoilingCore(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_tailAngle: number
  ): void {
    const f_leadX = -Math.cos(f_tailAngle);
    const f_leadY = -Math.sin(f_tailAngle);

    o_ctx.save();
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_radius, 0, Math.PI * 2);
    o_ctx.clip();

    // Base molten radial gradient.
    const o_baseGrad = o_ctx.createRadialGradient(
      f_cx + f_leadX * f_radius * 0.25,
      f_cy + f_leadY * f_radius * 0.25,
      f_radius * 0.08,
      f_cx,
      f_cy,
      f_radius
    );
    o_baseGrad.addColorStop(0, '#fffce3');
    o_baseGrad.addColorStop(0.35, '#ffbe38');
    o_baseGrad.addColorStop(0.75, '#dc3c10');
    o_baseGrad.addColorStop(1, '#610d05');
    o_ctx.fillStyle = o_baseGrad;
    o_ctx.fillRect(f_cx - f_radius, f_cy - f_radius, f_radius * 2, f_radius * 2);

    // Dark magma veins drifting across the sphere.
    const i_veins = 5;
    for (let i_idx = 0; i_idx < i_veins; i_idx += 1) {
      const f_ang = i_idx * 1.25 + this.f_time * (1.8 + i_idx * 0.25);
      const f_dist = f_radius * (0.28 + 0.32 * Math.sin(this.f_time * 2.1 + i_idx));
      const f_px = f_cx + Math.cos(f_ang) * f_dist;
      const f_py = f_cy + Math.sin(f_ang) * f_dist;
      const f_patchR = f_radius * (0.34 + 0.08 * Math.cos(this.f_time * 3 + i_idx));

      const o_patch = o_ctx.createRadialGradient(f_px, f_py, 1, f_px, f_py, f_patchR);
      o_patch.addColorStop(0, 'rgba(95, 14, 6, 0.72)');
      o_patch.addColorStop(0.6, 'rgba(165, 32, 10, 0.35)');
      o_patch.addColorStop(1, 'rgba(165, 32, 10, 0)');
      o_ctx.fillStyle = o_patch;
      o_ctx.beginPath();
      o_ctx.arc(f_px, f_py, f_patchR, 0, Math.PI * 2);
      o_ctx.fill();
    }

    // Bright boiling plasma swirls and hotspot flare.
    o_ctx.globalCompositeOperation = 'lighter';
    const i_swirls = 4;
    for (let i_idx = 0; i_idx < i_swirls; i_idx += 1) {
      const f_ang = -this.f_time * 2.7 + i_idx * 1.57;
      const f_px = f_cx + Math.cos(f_ang) * f_radius * 0.34;
      const f_py = f_cy + Math.sin(f_ang) * f_radius * 0.34;
      const f_swirlR = f_radius * 0.45;
      const o_swirl = o_ctx.createRadialGradient(f_px, f_py, 1, f_px, f_py, f_swirlR);
      o_swirl.addColorStop(0, 'rgba(255, 250, 200, 0.78)');
      o_swirl.addColorStop(0.5, 'rgba(255, 165, 45, 0.36)');
      o_swirl.addColorStop(1, 'rgba(255, 90, 15, 0)');
      o_ctx.fillStyle = o_swirl;
      o_ctx.beginPath();
      o_ctx.arc(f_px, f_py, f_swirlR, 0, Math.PI * 2);
      o_ctx.fill();
    }

    const f_hotX = f_cx + f_leadX * f_radius * 0.28;
    const f_hotY = f_cy + f_leadY * f_radius * 0.28;
    const o_hotspot = o_ctx.createRadialGradient(f_hotX, f_hotY, 1, f_hotX, f_hotY, f_radius * 0.58);
    o_hotspot.addColorStop(0, 'rgba(255, 255, 245, 0.95)');
    o_hotspot.addColorStop(0.4, 'rgba(255, 215, 110, 0.55)');
    o_hotspot.addColorStop(1, 'rgba(255, 120, 20, 0)');
    o_ctx.fillStyle = o_hotspot;
    o_ctx.beginPath();
    o_ctx.arc(f_hotX, f_hotY, f_radius * 0.58, 0, Math.PI * 2);
    o_ctx.fill();

    o_ctx.restore();

    // Glowing fiery rim around the core.
    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';
    o_ctx.strokeStyle = 'rgba(255, 185, 70, 0.7)';
    o_ctx.lineWidth = Math.max(1.5, f_radius * 0.08);
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_radius, 0, Math.PI * 2);
    o_ctx.stroke();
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
