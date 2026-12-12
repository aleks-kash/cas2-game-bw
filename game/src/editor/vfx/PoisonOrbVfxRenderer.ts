/**
 * Acid-green toxic orb renderer with dark smoky tapering tail and glowing rim.
 */
export class PoisonOrbVfxRenderer {
  public render(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_tailAngle: number,
    f_tailLength: number,
    f_time: number
  ): void {
    this.drawToxicTail(o_ctx, f_cx, f_cy, f_radius, f_tailAngle, f_tailLength, f_time);
    this.drawPoisonSphere(o_ctx, f_cx, f_cy, f_radius, f_time);
  }

  public renderImpact(
    o_ctx: CanvasRenderingContext2D,
    f_x: number,
    f_y: number,
    f_t: number,
    f_scale: number
  ): void {
    const f_alpha = Math.max(0, 1 - f_t);
    o_ctx.save();

    // Dark-green toxic mist puff.
    const f_mistR = (14 + f_t * 28) * f_scale;
    const o_mist = o_ctx.createRadialGradient(f_x, f_y, 2, f_x, f_y, f_mistR);
    o_mist.addColorStop(0, `rgba(20, 48, 12, ${(f_alpha * 0.72).toFixed(2)})`);
    o_mist.addColorStop(0.6, `rgba(56, 155, 22, ${(f_alpha * 0.4).toFixed(2)})`);
    o_mist.addColorStop(1, 'rgba(18, 40, 10, 0)');
    o_ctx.fillStyle = o_mist;
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_mistR, 0, Math.PI * 2);
    o_ctx.fill();

    // Bright acid-lime splash ring & center flash.
    o_ctx.globalCompositeOperation = 'lighter';
    const f_flashR = (10 + f_t * 20) * f_scale;
    const o_flash = o_ctx.createRadialGradient(f_x, f_y, 1, f_x, f_y, f_flashR);
    o_flash.addColorStop(0, `rgba(220, 255, 115, ${(f_alpha * 0.9).toFixed(2)})`);
    o_flash.addColorStop(0.5, `rgba(95, 240, 40, ${(f_alpha * 0.45).toFixed(2)})`);
    o_flash.addColorStop(1, 'rgba(40, 160, 15, 0)');
    o_ctx.fillStyle = o_flash;
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_flashR, 0, Math.PI * 2);
    o_ctx.fill();

    const f_ringR = (12 + f_t * 36) * f_scale;
    o_ctx.strokeStyle = `rgba(140, 255, 59, ${(f_alpha * 0.85).toFixed(2)})`;
    o_ctx.lineWidth = Math.max(1.2, 2.8 * (1 - f_t));
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_ringR, 0, Math.PI * 2);
    o_ctx.stroke();

    o_ctx.restore();
  }

  private drawToxicTail(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_tailAngle: number,
    f_tailLength: number,
    f_time: number
  ): void {
    const f_dirX = Math.cos(f_tailAngle);
    const f_dirY = Math.sin(f_tailAngle);
    const f_perpX = -f_dirY;
    const f_perpY = f_dirX;

    const i_segments = 16;
    const a_upperX: number[] = [];
    const a_upperY: number[] = [];
    const a_lowerX: number[] = [];
    const a_lowerY: number[] = [];

    for (let i_seg = 0; i_seg <= i_segments; i_seg += 1) {
      const f_t = i_seg / i_segments;
      const f_dist = f_t * f_tailLength;
      const f_wave = Math.sin(f_t * 5.2 - f_time * 6.0) * f_radius * 0.14 * f_t;
      const f_centerX = f_cx + f_dirX * f_dist + f_perpX * f_wave;
      const f_centerY = f_cy + f_dirY * f_dist + f_perpY * f_wave;
      const f_halfW = f_radius * 0.88 * Math.pow(Math.max(0, 1 - f_t), 0.78);

      a_upperX.push(f_centerX + f_perpX * f_halfW);
      a_upperY.push(f_centerY + f_perpY * f_halfW);
      a_lowerX.push(f_centerX - f_perpX * f_halfW);
      a_lowerY.push(f_centerY - f_perpY * f_halfW);
    }

    const o_outerGrad = o_ctx.createLinearGradient(
      f_cx,
      f_cy,
      f_cx + f_dirX * f_tailLength,
      f_cy + f_dirY * f_tailLength
    );
    o_outerGrad.addColorStop(0, 'rgba(140, 210, 32, 0.55)');
    o_outerGrad.addColorStop(0.28, 'rgba(38, 76, 18, 0.72)');
    o_outerGrad.addColorStop(0.7, 'rgba(8, 20, 8, 0.75)');
    o_outerGrad.addColorStop(1, 'rgba(6, 16, 6, 0)');

    o_ctx.save();
    o_ctx.fillStyle = o_outerGrad;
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

    // Inner darker smoky ribbon undulating slightly.
    const a_innerUpperX: number[] = [];
    const a_innerUpperY: number[] = [];
    const a_innerLowerX: number[] = [];
    const a_innerLowerY: number[] = [];

    for (let i_seg = 0; i_seg <= i_segments; i_seg += 1) {
      const f_t = i_seg / i_segments;
      const f_dist = f_t * f_tailLength * 0.92;
      const f_wave = Math.sin(f_t * 6.4 - f_time * 6.0 + 1.2) * f_radius * 0.16 * f_t;
      const f_centerX = f_cx + f_dirX * f_dist + f_perpX * f_wave;
      const f_centerY = f_cy + f_dirY * f_dist + f_perpY * f_wave;
      const f_halfW = f_radius * 0.44 * Math.pow(Math.max(0, 1 - f_t), 0.75);

      a_innerUpperX.push(f_centerX + f_perpX * f_halfW);
      a_innerUpperY.push(f_centerY + f_perpY * f_halfW);
      a_innerLowerX.push(f_centerX - f_perpX * f_halfW);
      a_innerLowerY.push(f_centerY - f_perpY * f_halfW);
    }

    const o_innerGrad = o_ctx.createLinearGradient(
      f_cx,
      f_cy,
      f_cx + f_dirX * f_tailLength * 0.92,
      f_cy + f_dirY * f_tailLength * 0.92
    );
    o_innerGrad.addColorStop(0, 'rgba(42, 85, 16, 0.35)');
    o_innerGrad.addColorStop(0.38, 'rgba(10, 22, 10, 0.72)');
    o_innerGrad.addColorStop(0.82, 'rgba(4, 10, 4, 0.58)');
    o_innerGrad.addColorStop(1, 'rgba(4, 10, 4, 0)');

    o_ctx.fillStyle = o_innerGrad;
    o_ctx.beginPath();
    o_ctx.moveTo(a_innerUpperX[0], a_innerUpperY[0]);
    for (let i_seg = 1; i_seg <= i_segments; i_seg += 1) {
      o_ctx.lineTo(a_innerUpperX[i_seg], a_innerUpperY[i_seg]);
    }
    for (let i_seg = i_segments; i_seg >= 0; i_seg -= 1) {
      o_ctx.lineTo(a_innerLowerX[i_seg], a_innerLowerY[i_seg]);
    }
    o_ctx.closePath();
    o_ctx.fill();
    o_ctx.restore();
  }

  private drawPoisonSphere(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_time: number
  ): void {
    const f_pulse = 1 + Math.sin(f_time * 7.5) * 0.04;

    // 1. Outer soft neon-green glow halo.
    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';
    const f_haloR = f_radius * 1.9 * f_pulse;
    const o_halo = o_ctx.createRadialGradient(f_cx, f_cy, f_radius * 0.4, f_cx, f_cy, f_haloR);
    o_halo.addColorStop(0, 'rgba(90, 245, 40, 0.42)');
    o_halo.addColorStop(0.55, 'rgba(55, 195, 22, 0.2)');
    o_halo.addColorStop(1, 'rgba(20, 90, 10, 0)');
    o_ctx.fillStyle = o_halo;
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_haloR, 0, Math.PI * 2);
    o_ctx.fill();
    o_ctx.restore();

    // 2. Glassy/hollow toxic orb body: dark murky center -> rich green -> neon lime rim.
    o_ctx.save();
    const o_sphereGrad = o_ctx.createRadialGradient(
      f_cx,
      f_cy,
      f_radius * 0.14,
      f_cx,
      f_cy,
      f_radius
    );
    o_sphereGrad.addColorStop(0, '#1f3b0d');
    o_sphereGrad.addColorStop(0.42, '#2d7a14');
    o_sphereGrad.addColorStop(0.76, '#38b818');
    o_sphereGrad.addColorStop(1, '#8cff3b');
    o_ctx.fillStyle = o_sphereGrad;
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_radius, 0, Math.PI * 2);
    o_ctx.fill();

    // Crisp neon-green rim stroke.
    o_ctx.strokeStyle = 'rgba(155, 255, 78, 0.92)';
    o_ctx.lineWidth = Math.max(1.4, f_radius * 0.1);
    o_ctx.stroke();

    // Inner glossy yellow-green highlight spot.
    const f_spotX = f_cx - f_radius * 0.28;
    const f_spotY = f_cy - f_radius * 0.28;
    const f_spotR = f_radius * 0.42;
    const o_spot = o_ctx.createRadialGradient(f_spotX, f_spotY, 0.5, f_spotX, f_spotY, f_spotR);
    o_spot.addColorStop(0, 'rgba(223, 255, 120, 0.95)');
    o_spot.addColorStop(0.55, 'rgba(150, 245, 58, 0.42)');
    o_spot.addColorStop(1, 'rgba(100, 220, 30, 0)');
    o_ctx.fillStyle = o_spot;
    o_ctx.beginPath();
    o_ctx.arc(f_spotX, f_spotY, f_spotR, 0, Math.PI * 2);
    o_ctx.fill();

    o_ctx.restore();
  }
}

