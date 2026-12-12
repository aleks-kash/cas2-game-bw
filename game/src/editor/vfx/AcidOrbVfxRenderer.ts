/**
 * Acid Orb renderer matching the reference 1:1: thick glowing neon-green ring shell,
 * dark olive core with glossy yellow-green highlight, straight olive-to-black tail, and pinpoint motes.
 */
export class AcidOrbVfxRenderer {
  public render(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_tailAngle: number,
    f_tailLength: number,
    f_time: number
  ): void {
    this.drawStraightCometTail(o_ctx, f_cx, f_cy, f_radius, f_tailAngle, f_tailLength);
    this.drawPinpointMotes(o_ctx, f_cx, f_cy, f_radius, f_tailAngle, f_tailLength, f_time);
    this.drawAcidSphere(o_ctx, f_cx, f_cy, f_radius);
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

    const f_darkR = (14 + f_t * 24) * f_scale;
    const o_darkMist = o_ctx.createRadialGradient(f_x, f_y, 2, f_x, f_y, f_darkR);
    o_darkMist.addColorStop(0, `rgba(12, 24, 6, ${(f_alpha * 0.8).toFixed(2)})`);
    o_darkMist.addColorStop(0.65, `rgba(55, 130, 18, ${(f_alpha * 0.4).toFixed(2)})`);
    o_darkMist.addColorStop(1, 'rgba(15, 35, 12, 0)');
    o_ctx.fillStyle = o_darkMist;
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_darkR, 0, Math.PI * 2);
    o_ctx.fill();

    o_ctx.globalCompositeOperation = 'lighter';
    const f_flashR = (9 + f_t * 18) * f_scale;
    const o_flash = o_ctx.createRadialGradient(f_x, f_y, 1, f_x, f_y, f_flashR);
    o_flash.addColorStop(0, `rgba(235, 255, 110, ${(f_alpha * 0.92).toFixed(2)})`);
    o_flash.addColorStop(0.5, `rgba(102, 255, 34, ${(f_alpha * 0.45).toFixed(2)})`);
    o_flash.addColorStop(1, 'rgba(40, 160, 15, 0)');
    o_ctx.fillStyle = o_flash;
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_flashR, 0, Math.PI * 2);
    o_ctx.fill();

    const f_ringR = (10 + f_t * 32) * f_scale;
    o_ctx.strokeStyle = `rgba(156, 255, 66, ${(f_alpha * 0.88).toFixed(2)})`;
    o_ctx.lineWidth = Math.max(1.2, 2.6 * (1 - f_t));
    o_ctx.beginPath();
    o_ctx.arc(f_x, f_y, f_ringR, 0, Math.PI * 2);
    o_ctx.stroke();

    o_ctx.restore();
  }

  private drawStraightCometTail(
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

    const f_endX = f_cx + f_dirX * f_tailLength;
    const f_endY = f_cy + f_dirY * f_tailLength;

    o_ctx.save();

    // 1. Soft feathered outer olive-green mist cone (no hard polygon edges).
    const f_outerBaseHalf = f_radius * 0.95;
    const o_outerGrad = o_ctx.createLinearGradient(f_cx, f_cy, f_endX, f_endY);
    o_outerGrad.addColorStop(0, 'rgba(175, 205, 32, 0.72)');
    o_outerGrad.addColorStop(0.32, 'rgba(72, 118, 22, 0.48)');
    o_outerGrad.addColorStop(0.72, 'rgba(25, 58, 16, 0.22)');
    o_outerGrad.addColorStop(1, 'rgba(15, 35, 12, 0)');

    o_ctx.shadowColor = 'rgba(110, 175, 28, 0.45)';
    o_ctx.shadowBlur = Math.max(6, f_radius * 0.55);
    o_ctx.fillStyle = o_outerGrad;
    o_ctx.beginPath();
    o_ctx.moveTo(f_cx + f_perpX * f_outerBaseHalf, f_cy + f_perpY * f_outerBaseHalf);
    o_ctx.lineTo(f_endX, f_endY);
    o_ctx.lineTo(f_cx - f_perpX * f_outerBaseHalf, f_cy - f_perpY * f_outerBaseHalf);
    o_ctx.closePath();
    o_ctx.fill();

    // Second softer feathered pass to remove any crisp edge.
    o_ctx.shadowBlur = Math.max(10, f_radius * 0.9);
    o_ctx.globalAlpha = 0.65;
    o_ctx.fill();

    // 2. Straight dark-blackish-green tapered needle core inside the tail.
    const f_coreStartX = f_cx + f_dirX * f_radius * 0.65;
    const f_coreStartY = f_cy + f_dirY * f_radius * 0.65;
    const f_coreHalf = f_radius * 0.42;
    const f_coreEndX = f_cx + f_dirX * f_tailLength * 0.96;
    const f_coreEndY = f_cy + f_dirY * f_tailLength * 0.96;

    const o_coreGrad = o_ctx.createLinearGradient(f_coreStartX, f_coreStartY, f_coreEndX, f_coreEndY);
    o_coreGrad.addColorStop(0, 'rgba(16, 26, 8, 0.15)');
    o_coreGrad.addColorStop(0.35, 'rgba(6, 16, 6, 0.92)');
    o_coreGrad.addColorStop(0.78, 'rgba(5, 14, 6, 0.85)');
    o_coreGrad.addColorStop(1, 'rgba(4, 12, 6, 0)');

    o_ctx.globalAlpha = 1;
    o_ctx.shadowColor = 'rgba(4, 10, 4, 0.85)';
    o_ctx.shadowBlur = Math.max(3, f_radius * 0.25);
    o_ctx.fillStyle = o_coreGrad;
    o_ctx.beginPath();
    o_ctx.moveTo(f_coreStartX + f_perpX * f_coreHalf, f_coreStartY + f_perpY * f_coreHalf);
    o_ctx.lineTo(f_coreEndX, f_coreEndY);
    o_ctx.lineTo(f_coreStartX - f_perpX * f_coreHalf, f_coreStartY - f_perpY * f_coreHalf);
    o_ctx.closePath();
    o_ctx.fill();

    o_ctx.restore();
  }

  private drawPinpointMotes(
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

    // 3 tiny pale-yellow pinpoint motes beside the tail (matching the screenshot).
    const a_motes: [number, number, number][] = [
      [0.82, 0.68, 2.2],
      [0.44, -0.78, 1.5],
      [0.62, 0.95, 1.3],
    ];

    o_ctx.save();
    for (let i_idx = 0; i_idx < a_motes.length; i_idx += 1) {
      const [f_alongFrac, f_sideFrac, f_dotSize] = a_motes[i_idx];
      const f_drift = ((f_alongFrac + f_time * 0.18 + i_idx * 0.13) % 0.85) + 0.15;
      const f_dist = f_tailLength * f_drift;
      const f_side = f_radius * f_sideFrac;
      const f_mx = f_cx + f_dirX * f_dist + f_perpX * f_side;
      const f_my = f_cy + f_dirY * f_dist + f_perpY * f_side;

      const f_alpha = Math.sin(((f_drift - 0.15) / 0.85) * Math.PI);
      if (f_alpha <= 0.05) {
        continue;
      }

      const o_dotGlow = o_ctx.createRadialGradient(f_mx, f_my, 0.2, f_mx, f_my, f_dotSize * 2.6);
      o_dotGlow.addColorStop(0, `rgba(244, 255, 176, ${f_alpha.toFixed(2)})`);
      o_dotGlow.addColorStop(0.5, `rgba(200, 240, 95, ${(f_alpha * 0.45).toFixed(2)})`);
      o_dotGlow.addColorStop(1, 'rgba(140, 210, 40, 0)');
      o_ctx.fillStyle = o_dotGlow;
      o_ctx.beginPath();
      o_ctx.arc(f_mx, f_my, f_dotSize * 2.6, 0, Math.PI * 2);
      o_ctx.fill();

      o_ctx.fillStyle = `rgba(250, 255, 200, ${f_alpha.toFixed(2)})`;
      o_ctx.beginPath();
      o_ctx.arc(f_mx, f_my, f_dotSize * 0.65, 0, Math.PI * 2);
      o_ctx.fill();
    }
    o_ctx.restore();
  }

  private drawAcidSphere(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number
  ): void {
    // 1. Soft outer neon-green bloom around the orb.
    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';
    const f_bloomR = f_radius * 1.85;
    const o_bloom = o_ctx.createRadialGradient(f_cx, f_cy, f_radius * 0.45, f_cx, f_cy, f_bloomR);
    o_bloom.addColorStop(0, 'rgba(85, 245, 38, 0.45)');
    o_bloom.addColorStop(0.55, 'rgba(45, 190, 20, 0.18)');
    o_bloom.addColorStop(1, 'rgba(20, 100, 10, 0)');
    o_ctx.fillStyle = o_bloom;
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_bloomR, 0, Math.PI * 2);
    o_ctx.fill();
    o_ctx.restore();

    // 2. Dark olive-black inner sphere.
    o_ctx.save();
    const o_innerGrad = o_ctx.createRadialGradient(
      f_cx - f_radius * 0.12,
      f_cy - f_radius * 0.12,
      f_radius * 0.08,
      f_cx,
      f_cy,
      f_radius * 0.92
    );
    o_innerGrad.addColorStop(0, '#0e1f05');
    o_innerGrad.addColorStop(0.55, '#1d3c0a');
    o_innerGrad.addColorStop(1, '#2f6e10');
    o_ctx.fillStyle = o_innerGrad;
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_radius * 0.92, 0, Math.PI * 2);
    o_ctx.fill();

    // Darker shadow crescent in lower-right interior.
    o_ctx.fillStyle = 'rgba(6, 14, 3, 0.72)';
    o_ctx.beginPath();
    o_ctx.arc(f_cx + f_radius * 0.16, f_cy + f_radius * 0.18, f_radius * 0.44, 0, Math.PI * 2);
    o_ctx.fill();

    // Bright yellow-green glossy droplet highlight upper-left inside the dark core.
    const f_dropX = f_cx - f_radius * 0.16;
    const f_dropY = f_cy - f_radius * 0.22;
    const f_dropR = f_radius * 0.36;
    const o_dropGrad = o_ctx.createRadialGradient(f_dropX, f_dropY, 0.5, f_dropX, f_dropY, f_dropR);
    o_dropGrad.addColorStop(0, '#ebff6b');
    o_dropGrad.addColorStop(0.55, '#9eff2e');
    o_dropGrad.addColorStop(1, 'rgba(110, 230, 30, 0)');
    o_ctx.fillStyle = o_dropGrad;
    o_ctx.beginPath();
    o_ctx.arc(f_dropX, f_dropY, f_dropR, 0, Math.PI * 2);
    o_ctx.fill();

    // 3. Thick glowing neon-green outer ring shell.
    o_ctx.shadowColor = 'rgba(102, 255, 34, 0.95)';
    o_ctx.shadowBlur = Math.max(5, f_radius * 0.42);
    o_ctx.strokeStyle = '#66ff22';
    o_ctx.lineWidth = Math.max(2.4, f_radius * 0.24);
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_radius * 0.88, 0, Math.PI * 2);
    o_ctx.stroke();

    // Brighter lime inner arcs along top/left/bottom-right rim.
    o_ctx.shadowBlur = 0;
    o_ctx.strokeStyle = 'rgba(180, 255, 92, 0.88)';
    o_ctx.lineWidth = Math.max(1.2, f_radius * 0.11);
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_radius * 0.86, Math.PI * 0.72, Math.PI * 1.38);
    o_ctx.stroke();

    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_radius * 0.86, -Math.PI * 0.32, Math.PI * 0.25);
    o_ctx.stroke();

    o_ctx.restore();
  }
}

