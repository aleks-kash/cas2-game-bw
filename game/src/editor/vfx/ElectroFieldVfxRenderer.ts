/**
 * Animated electroshock AoE renderer: ornate glowing ground circle,
 * sky-to-ground lightning strikes, branching ground arcs, and electric sparks.
 */
export class ElectroFieldVfxRenderer {
  public render(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radiusX: number,
    f_radiusY: number,
    f_topY: number,
    f_time: number,
    f_intensity: number
  ): void {
    if (f_intensity <= 0.01) {
      return;
    }

    o_ctx.save();
    o_ctx.globalAlpha = Math.max(0, Math.min(1, f_intensity));

    // 1. Ornate glowing electric ground circle + 4 cardinal diamond points.
    this.drawGroundCircle(o_ctx, f_cx, f_cy, f_radiusX, f_radiusY, f_time);

    // Quantized flicker tick (~14 Hz) for realistic snapping lightning paths.
    const i_tick = Math.floor(f_time * 14);

    // 2. Sky-to-ground lightning bolts + strike flares.
    const a_strikeOffsets: [number, number][] = [
      [-0.38, -0.08],
      [0.42, 0.14],
      [0.04, -0.35],
    ];
    const a_strikePts: [number, number][] = [];

    for (let i_idx = 0; i_idx < a_strikeOffsets.length; i_idx += 1) {
      const f_seed = i_tick * 13.7 + i_idx * 31.3;
      const f_jitterX = (this.hash(f_seed + 1.1) - 0.5) * f_radiusX * 0.25;
      const f_jitterY = (this.hash(f_seed + 2.7) - 0.5) * f_radiusY * 0.22;
      const f_hitX = f_cx + a_strikeOffsets[i_idx][0] * f_radiusX + f_jitterX;
      const f_hitY = f_cy + a_strikeOffsets[i_idx][1] * f_radiusY + f_jitterY;
      a_strikePts.push([f_hitX, f_hitY]);

      // Flicker third bolt intermittently for natural variation.
      if (i_idx === 2 && this.hash(f_seed + 4.2) < 0.45) {
        continue;
      }

      const f_skyX = f_hitX + (this.hash(f_seed + 5.9) - 0.5) * f_radiusX * 0.7;
      this.drawJaggedBolt(
        o_ctx,
        f_skyX,
        f_topY,
        f_hitX,
        f_hitY,
        11,
        f_radiusX * 0.16,
        f_seed,
        1.15
      );
      this.drawStrikeFlare(o_ctx, f_hitX, f_hitY, f_radiusX * 0.28, f_seed);
    }

    // 3. Branching electric arcs crawling across the ground circle.
    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';
    for (let i_arc = 0; i_arc < 5; i_arc += 1) {
      const f_arcSeed = i_tick * 7.9 + i_arc * 19.1;
      const a_start = a_strikePts[i_arc % a_strikePts.length];
      const f_ringAng = this.hash(f_arcSeed + 3.3) * Math.PI * 2;
      const f_ringDist = 0.65 + this.hash(f_arcSeed + 6.1) * 0.42;
      const f_endX = f_cx + Math.cos(f_ringAng) * f_radiusX * f_ringDist;
      const f_endY = f_cy + Math.sin(f_ringAng) * f_radiusY * f_ringDist;

      this.drawJaggedBolt(
        o_ctx,
        a_start[0],
        a_start[1],
        f_endX,
        f_endY,
        7,
        f_radiusY * 0.28,
        f_arcSeed,
        0.72
      );
    }

    // 4. Crisp electric spark streaks popping around the perimeter.
    for (let i_spark = 0; i_spark < 14; i_spark += 1) {
      const f_sSeed = i_tick * 5.3 + i_spark * 11.7;
      const f_ang = this.hash(f_sSeed + 1.4) * Math.PI * 2;
      const f_dist = 0.25 + this.hash(f_sSeed + 2.8) * 0.85;
      const f_sx = f_cx + Math.cos(f_ang) * f_radiusX * f_dist;
      const f_sy = f_cy + Math.sin(f_ang) * f_radiusY * f_dist;
      const f_dirAng = -Math.PI * 0.5 + (this.hash(f_sSeed + 4.5) - 0.5) * 1.4;
      const f_len = 5 + this.hash(f_sSeed + 7.2) * 9;

      o_ctx.strokeStyle = 'rgba(185, 235, 255, 0.9)';
      o_ctx.lineWidth = 1.4;
      o_ctx.lineCap = 'round';
      o_ctx.beginPath();
      o_ctx.moveTo(f_sx, f_sy);
      o_ctx.lineTo(f_sx + Math.cos(f_dirAng) * f_len, f_sy + Math.sin(f_dirAng) * f_len);
      o_ctx.stroke();
    }
    o_ctx.restore();

    o_ctx.restore();
  }

  public drawJaggedBolt(
    o_ctx: CanvasRenderingContext2D,
    f_xStart: number,
    f_yStart: number,
    f_xEnd: number,
    f_yEnd: number,
    i_segments: number,
    f_jitter: number,
    f_seed: number,
    f_widthScale: number
  ): void {
    const f_dx = f_xEnd - f_xStart;
    const f_dy = f_yEnd - f_yStart;
    const f_len = Math.max(1, Math.hypot(f_dx, f_dy));
    const f_perpX = -f_dy / f_len;
    const f_perpY = f_dx / f_len;

    const a_ptsX: number[] = [f_xStart];
    const a_ptsY: number[] = [f_yStart];
    for (let i_seg = 1; i_seg < i_segments; i_seg += 1) {
      const f_t = i_seg / i_segments;
      const f_env = Math.sin(f_t * Math.PI);
      const f_offset = (this.hash(f_seed + i_seg * 3.17) - 0.5) * 2 * f_jitter * f_env;
      a_ptsX.push(f_xStart + f_dx * f_t + f_perpX * f_offset);
      a_ptsY.push(f_yStart + f_dy * f_t + f_perpY * f_offset);
    }
    a_ptsX.push(f_xEnd);
    a_ptsY.push(f_yEnd);

    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';
    o_ctx.lineJoin = 'round';
    o_ctx.lineCap = 'round';

    const tracePath = (): void => {
      o_ctx.beginPath();
      o_ctx.moveTo(a_ptsX[0], a_ptsY[0]);
      for (let i_idx = 1; i_idx < a_ptsX.length; i_idx += 1) {
        o_ctx.lineTo(a_ptsX[i_idx], a_ptsY[i_idx]);
      }
    };

    // Wide electric blue halo.
    tracePath();
    o_ctx.strokeStyle = 'rgba(55, 135, 255, 0.36)';
    o_ctx.lineWidth = 8.5 * f_widthScale;
    o_ctx.stroke();

    // Mid cyan-blue glow.
    tracePath();
    o_ctx.strokeStyle = 'rgba(120, 205, 255, 0.8)';
    o_ctx.lineWidth = 3.4 * f_widthScale;
    o_ctx.stroke();

    // Razor-sharp white plasma core.
    tracePath();
    o_ctx.strokeStyle = '#ffffff';
    o_ctx.lineWidth = 1.4 * f_widthScale;
    o_ctx.stroke();

    o_ctx.restore();
  }

  private drawGroundCircle(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radiusX: number,
    f_radiusY: number,
    f_time: number
  ): void {
    const f_pulse = 0.88 + 0.12 * Math.sin(f_time * 8.5);

    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';

    // Floor ambient glow.
    o_ctx.save();
    o_ctx.translate(f_cx, f_cy);
    o_ctx.scale(1, f_radiusY / Math.max(1, f_radiusX));
    const o_floorGrad = o_ctx.createRadialGradient(0, 0, f_radiusX * 0.1, 0, 0, f_radiusX * 1.15);
    o_floorGrad.addColorStop(0, `rgba(60, 155, 255, ${(0.28 * f_pulse).toFixed(2)})`);
    o_floorGrad.addColorStop(0.7, `rgba(38, 120, 235, ${(0.18 * f_pulse).toFixed(2)})`);
    o_floorGrad.addColorStop(1, 'rgba(20, 70, 180, 0)');
    o_ctx.fillStyle = o_floorGrad;
    o_ctx.beginPath();
    o_ctx.arc(0, 0, f_radiusX * 1.15, 0, Math.PI * 2);
    o_ctx.fill();
    o_ctx.restore();

    // Outer glowing ring + inner concentric ring.
    o_ctx.strokeStyle = `rgba(55, 165, 255, ${(0.55 * f_pulse).toFixed(2)})`;
    o_ctx.lineWidth = 5;
    o_ctx.beginPath();
    o_ctx.ellipse(f_cx, f_cy, f_radiusX, f_radiusY, 0, 0, Math.PI * 2);
    o_ctx.stroke();

    o_ctx.strokeStyle = `rgba(182, 238, 255, ${(0.92 * f_pulse).toFixed(2)})`;
    o_ctx.lineWidth = 1.8;
    o_ctx.beginPath();
    o_ctx.ellipse(f_cx, f_cy, f_radiusX, f_radiusY, 0, 0, Math.PI * 2);
    o_ctx.stroke();

    o_ctx.strokeStyle = 'rgba(110, 200, 255, 0.55)';
    o_ctx.lineWidth = 1.2;
    o_ctx.beginPath();
    o_ctx.ellipse(f_cx, f_cy, f_radiusX * 0.88, f_radiusY * 0.88, 0, 0, Math.PI * 2);
    o_ctx.stroke();

    // 4 cardinal diamond rune accents on the ellipse perimeter.
    const a_cardinals: [number, number, number][] = [
      [f_cx, f_cy + f_radiusY, 7],
      [f_cx, f_cy - f_radiusY, 5.5],
      [f_cx - f_radiusX, f_cy, 6],
      [f_cx + f_radiusX, f_cy, 6],
    ];
    for (const [f_px, f_py, f_sz] of a_cardinals) {
      o_ctx.fillStyle = 'rgba(170, 232, 255, 0.9)';
      o_ctx.beginPath();
      o_ctx.moveTo(f_px, f_py - f_sz * 0.65);
      o_ctx.lineTo(f_px + f_sz, f_py);
      o_ctx.lineTo(f_px, f_py + f_sz * 0.65);
      o_ctx.lineTo(f_px - f_sz, f_py);
      o_ctx.closePath();
      o_ctx.fill();
    }

    o_ctx.restore();
  }

  private drawStrikeFlare(
    o_ctx: CanvasRenderingContext2D,
    f_x: number,
    f_y: number,
    f_radius: number,
    f_seed: number
  ): void {
    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';

    const o_flare = o_ctx.createRadialGradient(f_x, f_y, 1, f_x, f_y, f_radius);
    o_flare.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    o_flare.addColorStop(0.3, 'rgba(120, 205, 255, 0.68)');
    o_flare.addColorStop(1, 'rgba(40, 110, 255, 0)');
    o_ctx.fillStyle = o_flare;
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_radius, 0, Math.PI * 2);
    o_ctx.fill();

    // Ground starburst rays at impact point.
    o_ctx.strokeStyle = 'rgba(220, 246, 255, 0.85)';
    o_ctx.lineWidth = 1.25;
    for (let i_ray = 0; i_ray < 6; i_ray += 1) {
      const f_ang = (i_ray / 6) * Math.PI * 2 + this.hash(f_seed + i_ray * 2.1) * 0.4;
      const f_rayLen = f_radius * (0.45 + this.hash(f_seed + i_ray * 4.3) * 0.45);
      o_ctx.beginPath();
      o_ctx.moveTo(f_x, f_y);
      o_ctx.lineTo(f_x + Math.cos(f_ang) * f_rayLen, f_y + Math.sin(f_ang) * f_rayLen * 0.5);
      o_ctx.stroke();
    }

    o_ctx.restore();
  }

  private hash(f_val: number): number {
    const f_s = Math.sin(f_val * 127.1 + 311.7) * 43758.5453123;
    return f_s - Math.floor(f_s);
  }
}

