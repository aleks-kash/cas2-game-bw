/**
 * Minimalist cannonball shot renderer: tiny dark-metallic sphere with crisp white-grey tapering tracer.
 */
export class CannonShotVfxRenderer {
  public render(
    o_ctx: CanvasRenderingContext2D,
    f_headX: number,
    f_headY: number,
    f_tailX: number,
    f_tailY: number,
    f_scale: number
  ): void {
    const f_dx = f_headX - f_tailX;
    const f_dy = f_headY - f_tailY;
    const f_len = Math.hypot(f_dx, f_dy);
    if (f_len > 1) {
      const f_perpX = -f_dy / f_len;
      const f_perpY = f_dx / f_len;

      // 1. Soft outer vapor mist along the contrail.
      o_ctx.save();
      const o_mistGrad = o_ctx.createLinearGradient(f_tailX, f_tailY, f_headX, f_headY);
      o_mistGrad.addColorStop(0, 'rgba(190, 200, 210, 0)');
      o_mistGrad.addColorStop(0.55, 'rgba(210, 218, 226, 0.18)');
      o_mistGrad.addColorStop(1, 'rgba(225, 232, 240, 0.35)');
      o_ctx.strokeStyle = o_mistGrad;
      o_ctx.lineWidth = 4.8 * f_scale;
      o_ctx.lineCap = 'round';
      o_ctx.beginPath();
      o_ctx.moveTo(f_tailX, f_tailY);
      o_ctx.lineTo(f_headX, f_headY);
      o_ctx.stroke();

      // 2. Crisp straight tapering white-grey contrail polygon.
      const f_headHalfW = 1.2 * f_scale;
      const f_tailHalfW = 0.3 * f_scale;
      const o_trailGrad = o_ctx.createLinearGradient(f_tailX, f_tailY, f_headX, f_headY);
      o_trailGrad.addColorStop(0, 'rgba(200, 208, 216, 0)');
      o_trailGrad.addColorStop(0.45, 'rgba(225, 230, 235, 0.55)');
      o_trailGrad.addColorStop(0.85, 'rgba(242, 246, 250, 0.88)');
      o_trailGrad.addColorStop(1, 'rgba(248, 250, 252, 0.95)');

      o_ctx.fillStyle = o_trailGrad;
      o_ctx.beginPath();
      o_ctx.moveTo(f_tailX + f_perpX * f_tailHalfW, f_tailY + f_perpY * f_tailHalfW);
      o_ctx.lineTo(f_headX + f_perpX * f_headHalfW, f_headY + f_perpY * f_headHalfW);
      o_ctx.lineTo(f_headX - f_perpX * f_headHalfW, f_headY - f_perpY * f_headHalfW);
      o_ctx.lineTo(f_tailX - f_perpX * f_tailHalfW, f_tailY - f_perpY * f_tailHalfW);
      o_ctx.closePath();
      o_ctx.fill();
      o_ctx.restore();
    }

    // 3. Tiny iron/metallic cannonball core at the leading tip.
    const f_r = 3.2 * f_scale;
    o_ctx.save();

    const o_glow = o_ctx.createRadialGradient(f_headX, f_headY, 0, f_headX, f_headY, f_r * 2.2);
    o_glow.addColorStop(0, 'rgba(240, 246, 255, 0.45)');
    o_glow.addColorStop(0.6, 'rgba(180, 195, 210, 0.15)');
    o_glow.addColorStop(1, 'rgba(150, 165, 180, 0)');
    o_ctx.fillStyle = o_glow;
    o_ctx.beginPath();
    o_ctx.arc(f_headX, f_headY, f_r * 2.2, 0, Math.PI * 2);
    o_ctx.fill();

    const o_bodyGrad = o_ctx.createRadialGradient(
      f_headX - f_r * 0.25,
      f_headY - f_r * 0.25,
      f_r * 0.1,
      f_headX,
      f_headY,
      f_r
    );
    o_bodyGrad.addColorStop(0, '#a2adb8');
    o_bodyGrad.addColorStop(0.55, '#6b7682');
    o_bodyGrad.addColorStop(1, '#1a2026');
    o_ctx.fillStyle = o_bodyGrad;
    o_ctx.strokeStyle = '#1a2026';
    o_ctx.lineWidth = Math.max(0.8, 0.9 * f_scale);
    o_ctx.beginPath();
    o_ctx.arc(f_headX, f_headY, f_r, 0, Math.PI * 2);
    o_ctx.fill();
    o_ctx.stroke();

    // Crisp leading white specular pinpoint.
    o_ctx.fillStyle = '#ffffff';
    o_ctx.beginPath();
    o_ctx.arc(f_headX + f_r * 0.28, f_headY - f_r * 0.22, Math.max(0.9, f_r * 0.34), 0, Math.PI * 2);
    o_ctx.fill();

    o_ctx.restore();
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

    // Compact white-grey hit flash.
    const f_flashR = (7 + f_t * 10) * f_scale;
    const o_flash = o_ctx.createRadialGradient(f_x, f_y, 0.5, f_x, f_y, f_flashR);
    o_flash.addColorStop(0, `rgba(255, 255, 255, ${(f_alpha * 0.9).toFixed(2)})`);
    o_flash.addColorStop(0.45, `rgba(215, 222, 230, ${(f_alpha * 0.45).toFixed(2)})`);
    o_flash.addColorStop(1, 'rgba(180, 190, 200, 0)');
    o_ctx.fillStyle = o_flash;
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_flashR, 0, Math.PI * 2);
    o_ctx.fill();

    // Small crisp dust/smoke ring.
    const f_ringR = (5 + f_t * 18) * f_scale;
    o_ctx.strokeStyle = `rgba(220, 226, 232, ${(f_alpha * 0.65).toFixed(2)})`;
    o_ctx.lineWidth = Math.max(1, 1.8 * (1 - f_t));
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_ringR, 0, Math.PI * 2);
    o_ctx.stroke();

    o_ctx.restore();
  }
}

