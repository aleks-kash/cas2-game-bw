/**
 * Procedural 3D faceted crystal Ice Arrow and spiral frost vortex renderer.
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
    this.i_bufW = 210;
    this.i_bufH = 136;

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
    if (!this.o_offCtx || !this.o_imageData || f_viewW <= 0 || f_viewH <= 0 || f_radius <= 0) {
      return;
    }

    const a_data = this.o_imageData.data;
    const i_w = this.i_bufW;
    const i_h = this.i_bufH;
    const f_scaleX = f_viewW / i_w;
    const f_scaleY = f_viewH / i_h;

    // Back direction runs opposite to forward arrow direction.
    const f_backAngle = f_angle + Math.PI;
    const f_dirX = Math.cos(f_backAngle);
    const f_dirY = Math.sin(f_backAngle);
    const f_perpX = -f_dirY;
    const f_perpY = f_dirX;

    const f_invRadius = 1 / f_radius;
    const f_invTailLen = 1 / Math.max(1, f_tailLength);
    const f_minAlong = -f_radius * 2.15;
    const f_maxAlong = f_tailLength * 1.12;
    const f_maxPerp = f_radius * 2.35;

    const f_flow = f_time * 4.2;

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
        const f_tailT = Math.max(0, Math.min(1.2, f_along * f_invTailLen));

        // 1. Trailing helical frost vortex wake behind the arrow.
        let f_vortexAlpha = 0;
        let f_vortexR = 0;
        let f_vortexG = 0;
        let f_vortexB = 0;

        if (f_normAlong > -0.25 && f_tailT < 1.08) {
          const f_warp = this.fbm(f_normAlong * 0.85 - f_flow * 0.65, f_normPerp * 1.1 + 2.7);
          const f_helixAmp = 0.22 + f_tailT * 0.72;
          const f_helixPhase = f_normAlong * 2.3 - f_flow + (f_warp - 0.5) * 1.4;
          const f_helixA = Math.sin(f_helixPhase) * f_helixAmp;
          const f_helixB = -f_helixA;

          const f_bandWidth = 0.34 + f_tailT * 0.42;
          const f_bandA = Math.exp(-Math.pow((f_normPerp - f_helixA) / f_bandWidth, 2) * 1.5);
          const f_bandB = Math.exp(-Math.pow((f_normPerp - f_helixB) / f_bandWidth, 2) * 1.5);
          const f_coreWake =
            Math.exp(-Math.pow(f_normPerp / (0.48 + f_tailT * 0.75), 2) * 1.65) * 0.65;

          const f_mistNoise = this.fbm(
            f_normAlong * 1.15 - f_flow * 0.85 + (f_warp - 0.5) * 1.9,
            f_normPerp * 1.35 + (f_warp - 0.5) * 1.6
          );
          const f_entryFade = Math.min(1, (f_normAlong + 0.25) * 1.15);
          const f_lengthFade = Math.pow(Math.max(0, 1 - f_tailT * 0.92), 1.05);

          const f_vortexDensity = Math.max(
            0,
            (f_mistNoise * 0.88 + 0.22) *
              (f_bandA * 0.78 + f_bandB * 0.68 + f_coreWake) *
              f_entryFade *
              f_lengthFade -
              0.14
          );

          if (f_vortexDensity > 0.015) {
            const f_clampedV = Math.min(1.25, f_vortexDensity * 1.65);
            f_vortexAlpha = Math.min(0.95, f_clampedV);
            if (f_clampedV < 0.36) {
              const f_t = f_clampedV / 0.36;
              f_vortexR = 8 + f_t * 52;
              f_vortexG = 72 + f_t * 110;
              f_vortexB = 145 + f_t * 100;
            } else {
              const f_t = Math.min(1, (f_clampedV - 0.36) / 0.89);
              f_vortexR = 60 + f_t * 180;
              f_vortexG = 182 + f_t * 70;
              f_vortexB = 245 + f_t * 10;
            }
          }
        }

        // 2. Procedural jagged ice arrowhead + tapered shaft SDF.
        const f_iceDist = this.sampleIceArrowSdf(f_normAlong, f_normPerp);
        const f_iceAlpha = Math.max(0, Math.min(1, 0.5 - f_iceDist * 14));

        let f_iceR = 0;
        let f_iceG = 0;
        let f_iceB = 0;

        if (f_iceAlpha > 0.01) {
          const f_eps = 0.04;
          const f_hCenter = this.ridgedFbm(f_normAlong * 3.8 + 1.2, f_normPerp * 3.8 - 0.7);
          const f_hDx = this.ridgedFbm((f_normAlong + f_eps) * 3.8 + 1.2, f_normPerp * 3.8 - 0.7);
          const f_hDy = this.ridgedFbm(f_normAlong * 3.8 + 1.2, (f_normPerp + f_eps) * 3.8 - 0.7);

          const f_gx = (f_hDx - f_hCenter) / f_eps;
          const f_gy = (f_hDy - f_hCenter) / f_eps;
          const f_nz = 2.4;
          const f_invLen = 1 / Math.hypot(f_gx, f_gy, f_nz);
          const f_nx = -f_gx * f_invLen;
          const f_ny = -f_gy * f_invLen;
          const f_normZ = f_nz * f_invLen;

          // Directional lighting from upper-right-front.
          const f_lightDot = Math.max(0, f_nx * -0.45 + f_ny * -0.58 + f_normZ * 0.68);
          const f_spec = Math.pow(f_lightDot, 5) * 1.15;

          // Internal glowing cyan core pockets inside the arrowhead.
          const f_pocketA = Math.max(0, 1 - Math.hypot(f_normAlong + 0.15, f_normPerp + 0.04) * 1.85);
          const f_pocketB = Math.max(0, 1 - Math.hypot(f_normAlong + 0.85, f_normPerp - 0.06) * 2.4);
          const f_subsurface = Math.min(1, (f_pocketA * 0.9 + f_pocketB * 0.65) * (0.6 + f_hCenter * 0.6));

          // Sharp white frost fracture webbing.
          const f_crackVal = this.ridgedNoise(f_normAlong * 7.5 + 3.1, f_normPerp * 7.5 - 2.4);
          const f_cracks = Math.pow(f_crackVal, 7) * 0.88;

          // Bright icy rim at silhouette edges and spikes.
          const f_rim = Math.max(0, 1 - Math.abs(f_iceDist) * 10) * 0.62;

          const f_baseShade = Math.pow(Math.max(0, 0.16 + f_lightDot * 0.72 + f_hCenter * 0.28), 1.35);
          f_iceR = 3 + f_baseShade * 28 + f_subsurface * 46 + (f_spec + f_cracks + f_rim) * 235;
          f_iceG = 14 + f_baseShade * 96 + f_subsurface * 185 + (f_spec + f_cracks + f_rim) * 238;
          f_iceB = 28 + f_baseShade * 148 + f_subsurface * 210 + (f_spec + f_cracks + f_rim) * 205;
        }

        // 3. Composite ice arrow over vortex, letting foreground mist partially wrap the rear shaft.
        const f_rearMistWrap =
          f_normAlong > 0.85 ? Math.min(0.62, ((f_normAlong - 0.85) / 1.8) * f_vortexAlpha * 0.72) : 0;

        const f_baseR = f_iceR * f_iceAlpha + f_vortexR * f_vortexAlpha * (1 - f_iceAlpha);
        const f_baseG = f_iceG * f_iceAlpha + f_vortexG * f_vortexAlpha * (1 - f_iceAlpha);
        const f_baseB = f_iceB * f_iceAlpha + f_vortexB * f_vortexAlpha * (1 - f_iceAlpha);
        const f_baseA = f_iceAlpha + f_vortexAlpha * (1 - f_iceAlpha);

        const f_outA = f_baseA + f_rearMistWrap * (1 - f_baseA);
        if (f_outA <= 0.005) {
          a_data[i_offset + 3] = 0;
          continue;
        }

        const f_outR = f_baseR * (1 - f_rearMistWrap) + f_vortexR * f_rearMistWrap;
        const f_outG = f_baseG * (1 - f_rearMistWrap) + f_vortexG * f_rearMistWrap;
        const f_outB = f_baseB * (1 - f_rearMistWrap) + f_vortexB * f_rearMistWrap;

        a_data[i_offset] = Math.min(255, Math.round(f_outR));
        a_data[i_offset + 1] = Math.min(255, Math.round(f_outG));
        a_data[i_offset + 2] = Math.min(255, Math.round(f_outB));
        a_data[i_offset + 3] = Math.min(255, Math.round(f_outA * 255));
      }
    }

    this.o_offCtx.putImageData(this.o_imageData, 0, 0);

    // Subtle cold cyan glow behind the crystal blade.
    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';
    const f_glowR = f_radius * 2.1;
    const o_glow = o_ctx.createRadialGradient(f_cx, f_cy, f_radius * 0.1, f_cx, f_cy, f_glowR);
    o_glow.addColorStop(0, 'rgba(65, 210, 255, 0.24)');
    o_glow.addColorStop(0.55, 'rgba(20, 120, 215, 0.12)');
    o_glow.addColorStop(1, 'rgba(10, 60, 140, 0)');
    o_ctx.fillStyle = o_glow;
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_glowR, 0, Math.PI * 2);
    o_ctx.fill();
    o_ctx.restore();

    o_ctx.save();
    o_ctx.imageSmoothingEnabled = true;
    o_ctx.imageSmoothingQuality = 'high';
    o_ctx.drawImage(this.o_offCanvas, 0, 0, f_viewW, f_viewH);
    o_ctx.restore();

    this.drawHiResIceDetails(o_ctx, f_cx, f_cy, f_radius, f_angle, f_tailLength, f_time);
  }

  private drawHiResIceDetails(
    o_ctx: CanvasRenderingContext2D,
    f_cx: number,
    f_cy: number,
    f_radius: number,
    f_angle: number,
    f_tailLength: number,
    f_time: number
  ): void {
    o_ctx.save();
    o_ctx.translate(f_cx, f_cy);
    o_ctx.rotate(f_angle);

    // 1. Crisp 3D crystal crown spikes along upper/lower flanks and base collar.
    const a_spikes: [number, number, number, number, number][] = [
      [f_radius * 0.95, -f_radius * 0.26, f_radius * 0.55, -f_radius * 0.56, f_radius * 0.14],
      [f_radius * 0.52, -f_radius * 0.38, f_radius * 0.08, -f_radius * 0.78, f_radius * 0.18],
      [-f_radius * 0.08, -f_radius * 0.45, -f_radius * 0.48, -f_radius * 0.92, f_radius * 0.2],
      [-f_radius * 0.48, -f_radius * 0.3, -f_radius * 0.78, -f_radius * 0.54, f_radius * 0.14],
      [f_radius * 0.92, f_radius * 0.24, f_radius * 0.48, f_radius * 0.52, f_radius * 0.13],
      [f_radius * 0.45, f_radius * 0.36, -f_radius * 0.02, f_radius * 0.76, f_radius * 0.17],
      [-f_radius * 0.12, f_radius * 0.42, -f_radius * 0.52, f_radius * 0.88, f_radius * 0.19],
      [-f_radius * 0.48, f_radius * 0.28, -f_radius * 0.76, f_radius * 0.48, f_radius * 0.13],
    ];

    for (const [f_bx, f_by, f_tx, f_ty, f_w] of a_spikes) {
      // Dark shadow half of the crystal spike.
      o_ctx.fillStyle = 'rgba(7, 28, 56, 0.78)';
      o_ctx.beginPath();
      o_ctx.moveTo(f_tx, f_ty);
      o_ctx.lineTo(f_bx + f_w * 0.7, f_by);
      o_ctx.lineTo(f_bx, f_by);
      o_ctx.closePath();
      o_ctx.fill();

      // Bright lit crystal facet.
      o_ctx.fillStyle = 'rgba(135, 224, 255, 0.52)';
      o_ctx.beginPath();
      o_ctx.moveTo(f_tx, f_ty);
      o_ctx.lineTo(f_bx - f_w * 0.7, f_by);
      o_ctx.lineTo(f_bx, f_by);
      o_ctx.closePath();
      o_ctx.fill();

      // Razor-sharp specular edge.
      o_ctx.strokeStyle = 'rgba(232, 252, 255, 0.88)';
      o_ctx.lineWidth = 1.05;
      o_ctx.beginPath();
      o_ctx.moveTo(f_bx - f_w * 0.7, f_by);
      o_ctx.lineTo(f_tx, f_ty);
      o_ctx.stroke();
    }

    // 2. Fine internal fracture webbing and bright spine glint.
    o_ctx.strokeStyle = 'rgba(225, 249, 255, 0.55)';
    o_ctx.lineWidth = 0.85;
    const a_web: [number, number, number, number][] = [
      [f_radius * 1.7, 0, f_radius * 0.45, -f_radius * 0.08],
      [f_radius * 1.35, -f_radius * 0.04, f_radius * 0.72, -f_radius * 0.36],
      [f_radius * 1.1, f_radius * 0.06, f_radius * 0.32, f_radius * 0.34],
      [f_radius * 0.65, -f_radius * 0.14, -f_radius * 0.25, -f_radius * 0.46],
      [f_radius * 0.42, f_radius * 0.1, -f_radius * 0.35, f_radius * 0.32],
      [f_radius * 0.05, -f_radius * 0.22, -f_radius * 0.65, -f_radius * 0.05],
      [-f_radius * 0.2, f_radius * 0.14, -f_radius * 1.35, f_radius * 0.04],
    ];
    o_ctx.beginPath();
    for (const [f_ax, f_ay, f_bx, f_by] of a_web) {
      o_ctx.moveTo(f_ax, f_ay);
      o_ctx.lineTo(f_bx, f_by);
    }
    o_ctx.stroke();

    // Specular spine highlight toward the tip.
    o_ctx.globalCompositeOperation = 'lighter';
    o_ctx.strokeStyle = 'rgba(240, 253, 255, 0.85)';
    o_ctx.lineWidth = 1.6;
    o_ctx.beginPath();
    o_ctx.moveTo(f_radius * 1.72, 0);
    o_ctx.lineTo(f_radius * 0.55, -f_radius * 0.18);
    o_ctx.stroke();

    // 3. Trailing helical frost ribbons streaming behind the arrow.
    const i_ribbons = 3;
    const i_steps = 20;
    const f_ribbonLen = Math.max(f_radius * 2.4, f_tailLength * 0.92);
    for (let i_rib = 0; i_rib < i_ribbons; i_rib += 1) {
      const f_phaseOffset = (i_rib / i_ribbons) * Math.PI * 2;
      const o_grad = o_ctx.createLinearGradient(0, 0, -f_ribbonLen, 0);
      o_grad.addColorStop(0, 'rgba(205, 246, 255, 0.48)');
      o_grad.addColorStop(0.45, 'rgba(95, 205, 255, 0.28)');
      o_grad.addColorStop(1, 'rgba(40, 140, 230, 0)');

      o_ctx.strokeStyle = o_grad;
      o_ctx.lineWidth = 2.0 - i_rib * 0.35;
      o_ctx.beginPath();
      for (let i_step = 0; i_step <= i_steps; i_step += 1) {
        const f_t = i_step / i_steps;
        const f_rx = -f_radius * 0.15 - f_t * f_ribbonLen;
        const f_amp = f_radius * (0.24 + f_t * 0.65);
        const f_ry = Math.sin(f_t * 7.2 + f_time * 5.2 + f_phaseOffset) * f_amp;
        if (i_step === 0) {
          o_ctx.moveTo(f_rx, f_ry);
        } else {
          o_ctx.lineTo(f_rx, f_ry);
        }
      }
      o_ctx.stroke();
    }

    o_ctx.restore();
  }

  private sampleIceArrowSdf(f_normAlong: number, f_normPerp: number): number {
    const f_absPerp = Math.abs(f_normPerp);
    let f_dist = 10;

    // 1. Spiked arrowhead region: tip at -1.75, base flare at +0.55.
    if (f_normAlong >= -1.85 && f_normAlong <= 0.72) {
      const f_t = Math.max(0, Math.min(1, (f_normAlong + 1.75) / 2.25));
      const f_baseHalfW = Math.pow(f_t, 0.85) * 0.56 * (f_normAlong > 0.25 ? Math.max(0.25, 1 - (f_normAlong - 0.25) * 1.45) : 1);

      const f_sideSign = f_normPerp >= 0 ? 1 : -1;
      const f_spikeWave = Math.pow(
        Math.abs(Math.sin(f_normAlong * 13.5 + f_sideSign * 0.9)),
        2.6
      );
      const f_spikeNoise = this.valueNoise(f_normAlong * 6.4 + 2.1, f_sideSign * 3.7);
      const f_spikeAmp = f_t > 0.12 ? (0.14 + f_t * 0.26) * f_spikeWave * (0.65 + f_spikeNoise * 0.75) : 0;

      const f_targetW = f_baseHalfW + f_spikeAmp;
      const f_distSide = f_absPerp - f_targetW;
      const f_distTip = -1.75 - f_normAlong;
      const f_distBase = f_normAlong - 0.58;
      f_dist = Math.min(f_dist, Math.max(f_distSide, f_distTip, f_distBase));
    }

    // 2. Tapered jagged shaft region: from +0.25 to +2.85.
    if (f_normAlong >= 0.2 && f_normAlong <= 2.95) {
      const f_shaftT = Math.max(0, Math.min(1, (f_normAlong - 0.25) / 2.6));
      const f_shaftHalfW = 0.21 * (1 - f_shaftT * 0.68);
      const f_rough = (this.valueNoise(f_normAlong * 7.2, f_normPerp * 5.1) - 0.5) * 0.09;
      const f_shaftDist = Math.max(
        f_absPerp - (f_shaftHalfW + f_rough),
        0.25 - f_normAlong,
        f_normAlong - 2.85
      );
      f_dist = Math.min(f_dist, f_shaftDist);
    }

    return f_dist;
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

  private ridgedNoise(f_x: number, f_y: number): number {
    return 1 - Math.abs(this.valueNoise(f_x, f_y) * 2 - 1);
  }

  private ridgedFbm(f_x: number, f_y: number): number {
    let f_sum = 0;
    let f_amp = 0.5;
    let f_freq = 1;
    for (let i_oct = 0; i_oct < 3; i_oct += 1) {
      f_sum += f_amp * this.ridgedNoise(f_x * f_freq, f_y * f_freq);
      f_freq *= 2.05;
      f_amp *= 0.5;
    }
    return f_sum;
  }
}
