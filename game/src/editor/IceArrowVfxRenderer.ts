/**
 * Procedural frost vortex and jagged crystalline Ice Arrow renderer for spell previews.
 */
export class IceArrowVfxRenderer {
  private readonly i_bufW: number;
  private readonly i_bufH: number;
  private readonly o_offCanvas: HTMLCanvasElement;
  private readonly o_offCtx: CanvasRenderingContext2D | null;
  private readonly o_imageData: ImageData | null;
  private readonly a_hash: Uint8Array;
  private readonly a_rand: Float32Array;

  public constructor() {
    this.i_bufW = 180;
    this.i_bufH = 116;

    this.o_offCanvas = document.createElement('canvas');
    this.o_offCanvas.width = this.i_bufW;
    this.o_offCanvas.height = this.i_bufH;
    this.o_offCtx = this.o_offCanvas.getContext('2d');
    this.o_imageData = this.o_offCtx
      ? this.o_offCtx.createImageData(this.i_bufW, this.i_bufH)
      : null;

    this.a_hash = new Uint8Array(512);
    this.a_rand = new Float32Array(256);
    this.initNoiseTables();
  }

  public render(
    o_ctx: CanvasRenderingContext2D,
    f_viewW: number,
    f_viewH: number,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_angle: number,
    f_tailLength: number,
    f_time: number
  ): void {
    this.renderFrostVortex(
      o_ctx,
      f_viewW,
      f_viewH,
      f_cx,
      f_cy,
      f_radius,
      f_angle,
      f_tailLength,
      f_time
    );
    this.drawJaggedIceArrow(o_ctx, f_cx, f_cy, f_radius, f_angle, f_time);
  }

  private renderFrostVortex(
    o_ctx: CanvasRenderingContext2D,
    f_viewW: number,
    f_viewH: number,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_angle: number,
    f_tailLength: number,
    f_time: number
  ): void {
    if (!this.o_offCtx || !this.o_imageData || f_viewW <= 0 || f_viewH <= 0 || f_radius <= 0) {
      return;
    }

    const a_data = this.o_imageData.data;
    const i_w = this.i_bufW;
    const i_h = this.i_bufH;
    const f_scaleX = f_viewW / i_w;
    const f_scaleY = f_viewH / i_h;

    // Back direction runs opposite to arrow forward angle.
    const f_backAngle = f_angle + Math.PI;
    const f_dirX = Math.cos(f_backAngle);
    const f_dirY = Math.sin(f_backAngle);
    const f_perpX = -f_dirY;
    const f_perpY = f_dirX;

    const f_invRadius = 1 / f_radius;
    const f_invTailLen = 1 / Math.max(1, f_tailLength);
    const f_minAlong = -f_radius * 0.45;
    const f_maxAlong = f_tailLength * 1.15;
    const f_maxPerp = f_radius * 2.55;
    const f_flow = f_time * 3.8;

    for (let i_py = 0; i_py < i_h; i_py += 1) {
      const f_vy = (i_py + 0.5) * f_scaleY;
      const f_dy = f_vy - f_cy;

      for (let i_px = 0; i_px < i_w; i_px += 1) {
        const i_offset = (i_py * i_w + i_px) * 4;
        const f_vx = (i_px + 0.5) * f_scaleX;
        const f_dx = f_vx - f_cx;

        const f_along = f_dx * f_dirX + f_dy * f_dirY;
        const f_perp = f_dx * f_perpX + f_dy * f_perpY;

        if (f_along < f_minAlong || f_along > f_maxAlong || Math.abs(f_perp) > f_maxPerp) {
          a_data[i_offset] = 0;
          a_data[i_offset + 1] = 0;
          a_data[i_offset + 2] = 0;
          a_data[i_offset + 3] = 0;
          continue;
        }

        const f_normAlong = f_along * f_invRadius;
        const f_normPerp = f_perp * f_invRadius;
        const f_tailT = Math.max(0, Math.min(1.15, f_along * f_invTailLen));

        const f_swirlPhase = f_normAlong * 2.4 - f_flow;
        const f_ringCenter = Math.sin(f_swirlPhase) * (0.28 + f_tailT * 0.45);
        const f_vortexRadius = 0.52 + f_tailT * 1.05;
        const f_radialDist = Math.abs(f_normPerp - f_ringCenter) / f_vortexRadius;

        const f_warp = this.fbm(f_normAlong * 0.9 - f_flow * 0.65, f_normPerp * 1.1 + 3.4);
        const f_mistNoise = this.fbm(
          f_normAlong * 1.4 - f_flow + (f_warp - 0.5) * 1.9,
          f_normPerp * 1.6 + Math.cos(f_swirlPhase) * 0.8 + (f_warp - 0.5) * 1.5
        );
        const f_spiralRings =
          0.5 + 0.5 * Math.sin(f_normAlong * 5.2 - f_flow * 1.4 + f_normPerp * 2.2 + f_warp * 3.1);

        const f_envelope = Math.exp(-f_radialDist * f_radialDist * 1.45);
        const f_lengthFade =
          Math.min(1, (f_along + f_radius * 0.4) / (f_radius * 0.7)) *
          Math.pow(Math.max(0, 1 - f_tailT * 0.85), 1.05);

        const f_density = Math.max(
          0,
          (f_mistNoise * 0.78 + f_spiralRings * 0.34 - 0.32) * 1.85 * f_envelope * f_lengthFade
        );

        if (f_density <= 0.015) {
          a_data[i_offset] = 0;
          a_data[i_offset + 1] = 0;
          a_data[i_offset + 2] = 0;
          a_data[i_offset + 3] = 0;
          continue;
        }

        const f_clamped = Math.min(1.2, f_density);
        let f_r = 0;
        let f_g = 0;
        let f_b = 0;
        if (f_clamped < 0.38) {
          const f_t = f_clamped / 0.38;
          f_r = 18 + f_t * 57;
          f_g = 95 + f_t * 100;
          f_b = 175 + f_t * 70;
        } else {
          const f_t = Math.min(1, (f_clamped - 0.38) / 0.82);
          f_r = 75 + f_t * 150;
          f_g = 195 + f_t * 53;
          f_b = 245 + f_t * 10;
        }

        a_data[i_offset] = Math.min(255, Math.round(f_r));
        a_data[i_offset + 1] = Math.min(255, Math.round(f_g));
        a_data[i_offset + 2] = Math.min(255, Math.round(f_b));
        a_data[i_offset + 3] = Math.min(255, Math.round(Math.min(1, f_clamped * 0.92) * 255));
      }
    }

    this.o_offCtx.putImageData(this.o_imageData, 0, 0);

    o_ctx.save();
    o_ctx.imageSmoothingEnabled = true;
    o_ctx.imageSmoothingQuality = 'high';
    o_ctx.drawImage(this.o_offCanvas, 0, 0, f_viewW, f_viewH);
    o_ctx.restore();
  }

  private drawJaggedIceArrow(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_angle: number,
    f_time: number
  ): void {
    const f_pulse = 0.85 + 0.15 * Math.sin(f_time * 6.0);

    o_ctx.save();
    o_ctx.translate(f_cx, f_cy);
    o_ctx.rotate(f_angle);

    // Subtle cold cyan aura behind the crystal blade.
    const o_aura = o_ctx.createRadialGradient(0, 0, 2, 0, 0, f_radius * 1.85);
    o_aura.addColorStop(0, 'rgba(90, 215, 255, 0.42)');
    o_aura.addColorStop(0.55, 'rgba(28, 125, 215, 0.18)');
    o_aura.addColorStop(1, 'rgba(15, 70, 150, 0)');
    o_ctx.fillStyle = o_aura;
    o_ctx.beginPath();
    o_ctx.arc(0, 0, f_radius * 1.85, 0, Math.PI * 2);
    o_ctx.fill();

    // 1. Crystalline shaft extending backward into the frost vortex.
    const f_shaftStart = -f_radius * 0.25;
    const f_shaftEnd = -f_radius * 2.95;
    const f_shaftGrad = o_ctx.createLinearGradient(f_shaftStart, 0, f_shaftEnd, 0);
    f_shaftGrad.addColorStop(0, '#3ca9e6');
    f_shaftGrad.addColorStop(0.55, '#195c9c');
    f_shaftGrad.addColorStop(1, 'rgba(20, 75, 138, 0.1)');

    o_ctx.fillStyle = f_shaftGrad;
    o_ctx.beginPath();
    o_ctx.moveTo(f_shaftStart, -f_radius * 0.18);
    o_ctx.lineTo(-f_radius * 1.3, -f_radius * 0.13);
    o_ctx.lineTo(f_shaftEnd, -f_radius * 0.04);
    o_ctx.lineTo(f_shaftEnd, f_radius * 0.06);
    o_ctx.lineTo(-f_radius * 1.3, f_radius * 0.16);
    o_ctx.lineTo(f_shaftStart, f_radius * 0.2);
    o_ctx.closePath();
    o_ctx.fill();

    // Top highlight ridge along shaft.
    o_ctx.strokeStyle = 'rgba(205, 244, 255, 0.65)';
    o_ctx.lineWidth = 1.4;
    o_ctx.beginPath();
    o_ctx.moveTo(f_shaftStart, -f_radius * 0.14);
    o_ctx.lineTo(-f_radius * 2.2, -f_radius * 0.06);
    o_ctx.stroke();

    // 2. Jagged spiked ice arrowhead silhouette.
    const f_tipX = f_radius * 1.65;
    const a_outline: [number, number][] = [
      [f_tipX, 0],
      [f_radius * 1.08, -f_radius * 0.22],
      [f_radius * 1.15, -f_radius * 0.34],
      [f_radius * 0.72, -f_radius * 0.32],
      [f_radius * 0.76, -f_radius * 0.52],
      [f_radius * 0.35, -f_radius * 0.44],
      [f_radius * 0.28, -f_radius * 0.72],
      [-f_radius * 0.08, -f_radius * 0.5],
      [-f_radius * 0.38, -f_radius * 0.85],
      [-f_radius * 0.28, -f_radius * 0.34],
      [-f_radius * 0.62, -f_radius * 0.44],
      [-f_radius * 0.38, -f_radius * 0.14],
      [-f_radius * 0.38, f_radius * 0.14],
      [-f_radius * 0.62, f_radius * 0.44],
      [-f_radius * 0.28, f_radius * 0.34],
      [-f_radius * 0.38, f_radius * 0.85],
      [-f_radius * 0.08, f_radius * 0.5],
      [f_radius * 0.28, f_radius * 0.72],
      [f_radius * 0.35, f_radius * 0.44],
      [f_radius * 0.76, f_radius * 0.52],
      [f_radius * 0.72, f_radius * 0.32],
      [f_radius * 1.15, f_radius * 0.34],
      [f_radius * 1.08, f_radius * 0.22],
    ];

    const o_bladeGrad = o_ctx.createLinearGradient(-f_radius * 0.5, -f_radius * 0.6, f_tipX, f_radius * 0.4);
    o_bladeGrad.addColorStop(0, '#0b2c4d');
    o_bladeGrad.addColorStop(0.45, '#1867a8');
    o_bladeGrad.addColorStop(0.82, '#3eb5eb');
    o_bladeGrad.addColorStop(1, '#9fe8ff');

    o_ctx.save();
    o_ctx.beginPath();
    o_ctx.moveTo(a_outline[0][0], a_outline[0][1]);
    for (let i_idx = 1; i_idx < a_outline.length; i_idx += 1) {
      o_ctx.lineTo(a_outline[i_idx][0], a_outline[i_idx][1]);
    }
    o_ctx.closePath();
    o_ctx.fillStyle = o_bladeGrad;
    o_ctx.fill();
    o_ctx.clip();

    // 3. Faceted internal crystal polygons (light upper facets, deep lower facets).
    const a_facets: { a_pts: [number, number][]; s_fill: string }[] = [
      {
        a_pts: [
          [f_tipX, 0],
          [f_radius * 0.72, -f_radius * 0.32],
          [f_radius * 0.35, -f_radius * 0.04],
        ],
        s_fill: 'rgba(195, 244, 255, 0.52)',
      },
      {
        a_pts: [
          [f_radius * 0.72, -f_radius * 0.32],
          [f_radius * 0.28, -f_radius * 0.72],
          [-f_radius * 0.02, -f_radius * 0.14],
          [f_radius * 0.35, -f_radius * 0.04],
        ],
        s_fill: 'rgba(115, 212, 252, 0.36)',
      },
      {
        a_pts: [
          [f_tipX, 0],
          [f_radius * 0.35, -f_radius * 0.04],
          [f_radius * 0.72, f_radius * 0.32],
        ],
        s_fill: 'rgba(14, 62, 118, 0.58)',
      },
      {
        a_pts: [
          [f_radius * 0.35, -f_radius * 0.04],
          [-f_radius * 0.28, -f_radius * 0.34],
          [-f_radius * 0.38, f_radius * 0.2],
          [f_radius * 0.28, f_radius * 0.45],
        ],
        s_fill: 'rgba(8, 40, 82, 0.62)',
      },
    ];

    for (const o_facet of a_facets) {
      o_ctx.fillStyle = o_facet.s_fill;
      o_ctx.beginPath();
      o_ctx.moveTo(o_facet.a_pts[0][0], o_facet.a_pts[0][1]);
      for (let i_idx = 1; i_idx < o_facet.a_pts.length; i_idx += 1) {
        o_ctx.lineTo(o_facet.a_pts[i_idx][0], o_facet.a_pts[i_idx][1]);
      }
      o_ctx.closePath();
      o_ctx.fill();
    }

    // 4. Glowing cyan core pockets inside the crystal.
    o_ctx.globalCompositeOperation = 'lighter';
    const a_cores: [number, number, number][] = [
      [f_radius * 0.22, -f_radius * 0.04, f_radius * 0.46],
      [f_radius * 0.85, -f_radius * 0.06, f_radius * 0.28],
      [-f_radius * 0.12, f_radius * 0.14, f_radius * 0.32],
    ];
    for (const [f_px, f_py, f_pr] of a_cores) {
      const o_coreGlow = o_ctx.createRadialGradient(f_px, f_py, 1, f_px, f_py, f_pr);
      o_coreGlow.addColorStop(0, `rgba(140, 240, 255, ${(0.58 * f_pulse).toFixed(2)})`);
      o_coreGlow.addColorStop(0.55, `rgba(38, 175, 245, ${(0.25 * f_pulse).toFixed(2)})`);
      o_coreGlow.addColorStop(1, 'rgba(20, 110, 210, 0)');
      o_ctx.fillStyle = o_coreGlow;
      o_ctx.beginPath();
      o_ctx.arc(f_px, f_py, f_pr, 0, Math.PI * 2);
      o_ctx.fill();
    }

    // 5. Internal white frost fracture lines.
    o_ctx.strokeStyle = 'rgba(220, 248, 255, 0.58)';
    o_ctx.lineWidth = 1.05;
    const a_cracks: [number, number, number, number][] = [
      [f_tipX * 0.92, 0, f_radius * 0.32, -f_radius * 0.06],
      [f_radius * 0.88, -f_radius * 0.1, f_radius * 0.25, -f_radius * 0.58],
      [f_radius * 0.55, f_radius * 0.02, -f_radius * 0.18, -f_radius * 0.36],
      [f_radius * 0.62, f_radius * 0.14, -f_radius * 0.06, f_radius * 0.48],
      [f_radius * 0.12, -f_radius * 0.12, -f_radius * 0.32, f_radius * 0.24],
    ];
    o_ctx.beginPath();
    for (const [f_ax, f_ay, f_bx, f_by] of a_cracks) {
      o_ctx.moveTo(f_ax, f_ay);
      o_ctx.lineTo(f_bx, f_by);
    }
    o_ctx.stroke();
    o_ctx.restore();

    // Crisp icy rim highlight around the jagged outline.
    o_ctx.strokeStyle = 'rgba(195, 242, 255, 0.82)';
    o_ctx.lineWidth = 1.35;
    o_ctx.beginPath();
    o_ctx.moveTo(a_outline[0][0], a_outline[0][1]);
    for (let i_idx = 1; i_idx < a_outline.length; i_idx += 1) {
      o_ctx.lineTo(a_outline[i_idx][0], a_outline[i_idx][1]);
    }
    o_ctx.closePath();
    o_ctx.stroke();

    o_ctx.restore();
  }

  private initNoiseTables(): void {
    for (let i_idx = 0; i_idx < 256; i_idx += 1) {
      const f_s = Math.sin(i_idx * 17.13 + 41.7) * 43758.5453;
      this.a_rand[i_idx] = f_s - Math.floor(f_s);
    }
    const a_perm = new Uint8Array(256);
    for (let i_idx = 0; i_idx < 256; i_idx += 1) {
      a_perm[i_idx] = i_idx;
    }
    for (let i_idx = 255; i_idx > 0; i_idx -= 1) {
      const i_swap = Math.floor(this.a_rand[i_idx] * (i_idx + 1));
      const i_tmp = a_perm[i_idx];
      a_perm[i_idx] = a_perm[i_swap];
      a_perm[i_swap] = i_tmp;
    }
    for (let i_idx = 0; i_idx < 512; i_idx += 1) {
      this.a_hash[i_idx] = a_perm[i_idx & 255];
    }
  }

  private valueNoise(f_x: number, f_y: number): number {
    const i_xi = Math.floor(f_x) & 255;
    const i_yi = Math.floor(f_y) & 255;
    const f_xf = f_x - Math.floor(f_x);
    const f_yf = f_y - Math.floor(f_y);

    const f_u = f_xf * f_xf * (3 - 2 * f_xf);
    const f_v = f_yf * f_yf * (3 - 2 * f_yf);

    const i_aa = this.a_hash[this.a_hash[i_xi] + i_yi];
    const i_ba = this.a_hash[this.a_hash[i_xi + 1] + i_yi];
    const i_ab = this.a_hash[this.a_hash[i_xi] + i_yi + 1];
    const i_bb = this.a_hash[this.a_hash[i_xi + 1] + i_yi + 1];

    const f_xOne = this.a_rand[i_aa] + f_u * (this.a_rand[i_ba] - this.a_rand[i_aa]);
    const f_xTwo = this.a_rand[i_ab] + f_u * (this.a_rand[i_bb] - this.a_rand[i_ab]);
    return f_xOne + f_v * (f_xTwo - f_xOne);
  }

  private fbm(f_x: number, f_y: number): number {
    let f_sum = 0;
    let f_amp = 0.5;
    let f_freq = 1;
    for (let i_oct = 0; i_oct < 3; i_oct += 1) {
      f_sum += f_amp * this.valueNoise(f_x * f_freq, f_y * f_freq);
      f_freq *= 2.05;
      f_amp *= 0.5;
    }
    return f_sum;
  }
}
