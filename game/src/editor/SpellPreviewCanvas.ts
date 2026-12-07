import { ISpellDefinition, SpellVisualKind } from '../map/MapLayout';

export type SpellPreviewMode = 'inspect' | 'flight';

interface IPreviewParticle {
  f_x: number;
  f_y: number;
  f_vx: number;
  f_vy: number;
  f_life: number;
  f_maxLife: number;
  f_size: number;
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
    o_ctx.fillStyle = '#0e1512';
    o_ctx.fillRect(0, 0, f_w, f_h);

    o_ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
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
        f_x: f_cx + Math.cos(f_ang) * f_dist,
        f_y: f_cy + Math.sin(f_ang) * f_dist,
        f_vx: Math.cos(f_ang) * f_speed,
        f_vy: Math.sin(f_ang) * f_speed - (this.sid_visual === 'fire_ball' ? 18 : 0),
        f_life: 0,
        f_maxLife: 0.45 + Math.random() * 0.35,
        f_size: 2.2 + Math.random() * 2.8,
      });
    }

    this.stepAndDrawParticles(o_ctx, f_dt);
    this.drawSpellBody(o_ctx, f_cx, f_cy, f_baseRadius, -0.35);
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
      this.stepAndDrawParticles(o_ctx, f_dt);
      this.drawImpactRing(o_ctx, f_xEnd, f_cy, 1 - this.f_impactTimer / 0.45);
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
      this.stepAndDrawParticles(o_ctx, f_dt);
      return;
    }

    const f_projX = f_xStart + (f_xEnd - f_xStart) * this.f_flightProgress;
    const f_projRadius = 22 * this.f_scale;

    this.f_spawnAccum += f_dt * 45;
    while (this.f_spawnAccum >= 1) {
      this.f_spawnAccum -= 1;
      this.a_particles.push({
        f_x: f_projX - f_projRadius * 0.35 + (Math.random() - 0.5) * 6,
        f_y: f_cy + (Math.random() - 0.5) * f_projRadius * 0.55,
        f_vx: -40 - Math.random() * 35,
        f_vy: (Math.random() - 0.5) * 26,
        f_life: 0,
        f_maxLife: 0.35 + Math.random() * 0.25,
        f_size: 2.5 + Math.random() * 3.0,
      });
    }

    this.stepAndDrawParticles(o_ctx, f_dt);
    this.drawSpellBody(o_ctx, f_projX, f_cy, f_projRadius, 0);
  }

  private spawnImpactBurst(f_x: number, f_y: number): void {
    for (let i_idx = 0; i_idx < 16; i_idx += 1) {
      const f_ang = (i_idx / 16) * Math.PI * 2 + Math.random() * 0.25;
      const f_speed = 45 + Math.random() * 65;
      this.a_particles.push({
        f_x,
        f_y,
        f_vx: Math.cos(f_ang) * f_speed,
        f_vy: Math.sin(f_ang) * f_speed,
        f_life: 0,
        f_maxLife: 0.4,
        f_size: 3.0 + Math.random() * 3.0,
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
    const f_ringRadius = (14 + f_t * 38) * this.f_scale;
    o_ctx.save();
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

  private stepAndDrawParticles(o_ctx: CanvasRenderingContext2D, f_dt: number): void {
    for (let i_idx = this.a_particles.length - 1; i_idx >= 0; i_idx -= 1) {
      const o_p = this.a_particles[i_idx];
      o_p.f_life += f_dt;
      if (o_p.f_life >= o_p.f_maxLife) {
        this.a_particles.splice(i_idx, 1);
        continue;
      }
      o_p.f_x += o_p.f_vx * f_dt;
      o_p.f_y += o_p.f_vy * f_dt;

      const f_alpha = Math.max(0, 1 - o_p.f_life / o_p.f_maxLife);
      o_ctx.fillStyle =
        this.sid_visual === 'fire_ball'
          ? `rgba(255, 175, 55, ${f_alpha.toFixed(2)})`
          : `rgba(145, 232, 255, ${f_alpha.toFixed(2)})`;
      o_ctx.beginPath();
      o_ctx.arc(o_p.f_x, o_p.f_y, o_p.f_size * f_alpha, 0, Math.PI * 2);
      o_ctx.fill();
    }
  }

  private drawSpellBody(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_angle: number
  ): void {
    if (this.sid_visual === 'fire_ball') {
      this.drawFireball(o_ctx, f_cx, f_cy, f_radius);
    } else {
      this.drawIceShard(o_ctx, f_cx, f_cy, f_radius, f_angle);
    }
  }

  private drawFireball(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number
  ): void {
    const f_pulse = 1 + Math.sin(this.f_time * 9) * 0.05;
    const f_outer = f_radius * 1.45 * f_pulse;

    const o_glow = o_ctx.createRadialGradient(f_cx, f_cy, f_radius * 0.15, f_cx, f_cy, f_outer);
    o_glow.addColorStop(0, 'rgba(255, 248, 200, 1)');
    o_glow.addColorStop(0.38, 'rgba(255, 155, 32, 0.95)');
    o_glow.addColorStop(0.7, 'rgba(232, 58, 20, 0.55)');
    o_glow.addColorStop(1, 'rgba(180, 20, 10, 0)');

    o_ctx.fillStyle = o_glow;
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_outer, 0, Math.PI * 2);
    o_ctx.fill();

    // Animated flame tongues around the core.
    const i_lobes = 7;
    o_ctx.save();
    o_ctx.fillStyle = 'rgba(255, 122, 24, 0.65)';
    o_ctx.beginPath();
    for (let i_idx = 0; i_idx <= i_lobes * 2; i_idx += 1) {
      const f_ang = (i_idx / (i_lobes * 2)) * Math.PI * 2 + this.f_time * 2.2;
      const f_wave = i_idx % 2 === 0 ? 1.05 + Math.sin(this.f_time * 8 + i_idx) * 0.12 : 0.72;
      const f_px = f_cx + Math.cos(f_ang) * f_radius * f_wave;
      const f_py = f_cy + Math.sin(f_ang) * f_radius * f_wave;
      if (i_idx === 0) {
        o_ctx.moveTo(f_px, f_py);
      } else {
        o_ctx.lineTo(f_px, f_py);
      }
    }
    o_ctx.closePath();
    o_ctx.fill();
    o_ctx.restore();

    const o_core = o_ctx.createRadialGradient(
      f_cx - f_radius * 0.15,
      f_cy - f_radius * 0.15,
      2,
      f_cx,
      f_cy,
      f_radius * 0.68
    );
    o_core.addColorStop(0, '#fffce0');
    o_core.addColorStop(0.55, '#ffbe3b');
    o_core.addColorStop(1, 'rgba(255, 96, 20, 0.85)');
    o_ctx.fillStyle = o_core;
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_radius * 0.68, 0, Math.PI * 2);
    o_ctx.fill();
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

    // Main faceted crystal body.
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

    // Bright upper highlight facet.
    o_ctx.fillStyle = 'rgba(225, 250, 255, 0.72)';
    o_ctx.beginPath();
    o_ctx.moveTo(f_len, 0);
    o_ctx.lineTo(f_len * 0.15, -f_halfW);
    o_ctx.lineTo(-f_len * 0.65, 0);
    o_ctx.closePath();
    o_ctx.fill();

    // Dark lower shadow facet.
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
