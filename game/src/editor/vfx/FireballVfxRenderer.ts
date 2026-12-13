/**
 * Procedural domain-warped FBM fire, boiling core, and smoke field renderer for Fireball previews.
 */
export class FireballVfxRenderer {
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
    f_tailAngle: number,
    f_tailLength: number,
    f_time: number,
    is_comet: boolean = false
  ): void {
    if (!this.o_offCtx || !this.o_imageData || f_viewW <= 0 || f_viewH <= 0 || f_radius <= 0) {
      return;
    }

    const a_data = this.o_imageData.data;
    const i_w = this.i_bufW;
    const i_h = this.i_bufH;
    const f_scaleX = f_viewW / i_w;
    const f_scaleY = f_viewH / i_h;

    const f_dirX = Math.cos(f_tailAngle);
    const f_dirY = Math.sin(f_tailAngle);
    const f_perpX = -f_dirY;
    const f_perpY = f_dirX;

    const f_invRadius = 1 / f_radius;
    const f_invTailLen = 1 / Math.max(1, f_tailLength);
    const f_minAlong = -f_radius * 2.2;
    const f_maxAlong = f_tailLength * 1.28;
    const f_maxPerp = f_radius * 2.75;

    const f_flowFire = f_time * 4.4;
    const f_flowCore = f_time * 2.9;
    const f_flowSmoke = f_time * 1.75;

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
        const f_distNorm = Math.hypot(f_normAlong, f_normPerp);
        const f_tailT = Math.max(0, Math.min(1.25, f_along * f_invTailLen));

        // 1. Soft billowing smoke plume behind and slightly above the fireball (disabled for comet, which uses world-space lingering smoke).
        let f_smokeAlpha = 0;
        if (!is_comet && f_along > -f_radius * 0.65) {
          const f_smokeLift = f_dy * f_invRadius + 0.35 * f_tailT;
          const f_smokeCoordX = f_normAlong * 0.55 - f_flowSmoke;
          const f_smokeCoordY = f_smokeLift * 0.65 + f_normPerp * 0.35;
          const f_smokeWarp = this.fbm(f_smokeCoordX * 0.8 + 4.1, f_smokeCoordY * 0.8 - 2.3);
          const f_smokeNoise = this.fbm(
            f_smokeCoordX + (f_smokeWarp - 0.5) * 2.2,
            f_smokeCoordY + (f_smokeWarp - 0.5) * 1.8 - f_time * 0.45
          );
          const f_smokeWidth = 1.05 + f_tailT * 1.35;
          const f_smokeEnvelope = Math.exp(-Math.pow(f_smokeLift / f_smokeWidth, 2) * 1.4);
          const f_smokeTailFade = Math.sin(Math.min(1, f_tailT * 0.88) * Math.PI);
          f_smokeAlpha = Math.max(
            0,
            Math.min(0.62, (f_smokeNoise - 0.34) * 1.45 * f_smokeEnvelope * (0.25 + f_smokeTailFade * 0.85))
          );
        }

        // 2. Domain-warped turbulent flame tail.
        let f_tailHeat = 0;
        const f_tailStart = is_comet ? -f_radius * 0.65 : -f_radius * 0.45;
        if (f_along > f_tailStart && f_tailT < 1.18) {
          const f_nx = f_normAlong * 0.72 - f_flowFire;
          const f_ny = f_normPerp * 0.95;

          const f_warpX = this.fbm(f_nx * 0.85 + 1.7, f_ny * 0.95 + 5.2);
          const f_warpY = this.fbm(f_nx * 0.95 + 8.3, f_ny * 1.1 - 3.4);

          const f_curlAmp = 0.45 + f_tailT * 1.55;
          const f_warpedPerp = f_normPerp + (f_warpY - 0.5) * f_curlAmp;
          const f_flameDensity = this.fbm(
            f_nx * 1.25 + (f_warpX - 0.5) * 2.1,
            f_warpedPerp * 1.35 + (f_warpY - 0.5) * 1.6
          );

          const f_coneWidth = (0.98 - f_tailT * 0.52) * (0.85 + f_warpX * 0.45);
          const f_radialFalloff = Math.max(0, 1 - Math.pow(Math.abs(f_warpedPerp) / Math.max(0.18, f_coneWidth), 1.65));
          const f_lengthFalloff = Math.pow(Math.max(0, 1 - f_tailT * 0.86), 1.15);
          const f_threshold = is_comet ? 0.20 + f_tailT * 0.24 : 0.24 + f_tailT * 0.24;
          const f_rootBoost = is_comet ? 1.4 - f_tailT * 0.4 : 1.25 - f_tailT * 0.35;

          const f_rawFlame = Math.max(0, (f_flameDensity - f_threshold) * 2.1) * f_radialFalloff * f_lengthFalloff;
          const f_tailRootT = Math.max(0, Math.min(1, (f_along - f_tailStart) / Math.max(1, f_radius * 0.6)));
          const f_tailRootFade = f_tailRootT * f_tailRootT * (3 - 2 * f_tailRootT);
          f_tailHeat = Math.min(1.2, f_rawFlame * f_rootBoost * f_tailRootFade);
        }

        // 3. Boiling molten core & leading hotspot.
        let f_coreHeat = 0;
        let f_coreDist = f_distNorm;
        let f_frontMask = 1;
        if (is_comet && f_normAlong < 3.2 && Math.abs(f_normPerp) < 1.8) {
          const f_behindT = Math.max(0, Math.min(1, (f_normAlong + 0.2) / 0.75));
          const f_smoothT = f_behindT * f_behindT * (3 - 2 * f_behindT);
          const f_coreWarp = this.fbm(f_normAlong * 1.3 - f_flowFire * 0.85, f_normPerp * 1.6 + 3.1);
          const f_alongFront = f_normAlong;
          const f_perpFront = f_normPerp * 1.18;
          const f_alongBack = f_normAlong * 0.34;
          const f_perpBack = f_normPerp + (f_coreWarp - 0.5) * (0.65 + Math.max(0, f_normAlong) * 0.55);
          const f_alongCore = f_alongFront + (f_alongBack - f_alongFront) * f_smoothT;
          const f_perpCore = f_perpFront + (f_perpBack - f_perpFront) * f_smoothT;
          f_coreDist = Math.hypot(f_alongCore, f_perpCore);
          const f_frontT = Math.max(0, Math.min(1, (0.35 - f_normAlong) / 0.7));
          f_frontMask = f_frontT * f_frontT * (3 - 2 * f_frontT);
        }

        if (f_coreDist < 1.38) {
          const f_sphereFalloff = Math.max(0, 1 - f_coreDist * f_coreDist * 0.78);
          const f_coreNoiseA = this.fbm(f_normAlong * 2.3 - f_flowCore, f_normPerp * 2.3 + 2.1);
          const f_coreNoiseB = this.fbm(
            f_normAlong * 4.1 + f_coreNoiseA * 1.8 - f_flowCore * 1.3,
            f_normPerp * 4.1 - f_coreNoiseA * 1.5
          );
          const f_veins = 0.52 + (f_coreNoiseB - 0.42) * 1.35;
          const f_hotDist = Math.hypot(f_normAlong + 0.28, f_normPerp);
          const f_hotspot = Math.max(0, 1 - f_hotDist * 1.25) * 0.65;
          const f_rim = Math.exp(-Math.pow((f_coreDist - 0.92) * 5.2, 2)) * 0.48 * f_frontMask;
          f_coreHeat = Math.max(0, f_sphereFalloff * f_veins + f_hotspot + f_rim);
        }

        const f_edgeAlongMin = Math.max(0, Math.min(1, (f_along - f_minAlong) / Math.max(1, f_radius * 0.55)));
        const f_edgeAlongMax = Math.max(0, Math.min(1, (f_maxAlong - f_along) / Math.max(1, f_tailLength * 0.22)));
        const f_edgePerp = Math.max(0, Math.min(1, (f_maxPerp - Math.abs(f_perp)) / Math.max(1, f_radius * 0.55)));
        const f_boxFade = f_edgeAlongMin * f_edgeAlongMax * f_edgePerp;

        f_smokeAlpha *= f_boxFade;
        const f_heat =
          (is_comet
            ? Math.max(f_coreHeat, f_tailHeat) + Math.min(f_coreHeat, f_tailHeat) * 0.28
            : Math.max(f_tailHeat, f_coreHeat)) * f_boxFade;

        if (f_smokeAlpha <= 0.005 && f_heat <= 0.015) {
          a_data[i_offset] = 0;
          a_data[i_offset + 1] = 0;
          a_data[i_offset + 2] = 0;
          a_data[i_offset + 3] = 0;
          continue;
        }

        // 4. Blackbody fire color ramp & smoke compositing.
        let f_fireR = 0;
        let f_fireG = 0;
        let f_fireB = 0;
        let f_fireA = 0;

        if (f_heat > 0.015) {
          const f_clamped = Math.min(1.35, f_heat);
          f_fireA = Math.min(1, f_clamped * 1.35);
          if (f_clamped < 0.28) {
            const f_t = f_clamped / 0.28;
            f_fireR = 130 + f_t * 105;
            f_fireG = 14 + f_t * 54;
            f_fireB = 4 + f_t * 8;
          } else if (f_clamped < 0.6) {
            const f_t = (f_clamped - 0.28) / 0.32;
            f_fireR = 235 + f_t * 20;
            f_fireG = 68 + f_t * 112;
            f_fireB = 12 + f_t * 24;
          } else if (f_clamped < 0.92) {
            const f_t = (f_clamped - 0.6) / 0.32;
            f_fireR = 255;
            f_fireG = 180 + f_t * 58;
            f_fireB = 36 + f_t * 105;
          } else {
            const f_t = Math.min(1, (f_clamped - 0.92) / 0.43);
            f_fireR = 255;
            f_fireG = 238 + f_t * 17;
            f_fireB = 141 + f_t * 104;
          }
        }

        const f_smokeR = 76;
        const f_smokeG = 80;
        const f_smokeB = 84;

        const f_outA = f_fireA + f_smokeAlpha * (1 - f_fireA);
        if (f_outA <= 0.004) {
          a_data[i_offset + 3] = 0;
          continue;
        }
        const f_invOutA = 1 / f_outA;
        a_data[i_offset] = Math.min(
          255,
          Math.round((f_fireR * f_fireA + f_smokeR * f_smokeAlpha * (1 - f_fireA)) * f_invOutA)
        );
        a_data[i_offset + 1] = Math.min(
          255,
          Math.round((f_fireG * f_fireA + f_smokeG * f_smokeAlpha * (1 - f_fireA)) * f_invOutA)
        );
        a_data[i_offset + 2] = Math.min(
          255,
          Math.round((f_fireB * f_fireA + f_smokeB * f_smokeAlpha * (1 - f_fireA)) * f_invOutA)
        );
        a_data[i_offset + 3] = Math.min(255, Math.round(f_outA * 255));
      }
    }

    this.o_offCtx.putImageData(this.o_imageData, 0, 0);

    // Draw soft additive optical bloom behind/over the core.
    o_ctx.save();
    o_ctx.globalCompositeOperation = 'lighter';
    const f_bloomR = f_radius * 2.55;
    const o_bloom = o_ctx.createRadialGradient(f_cx, f_cy, f_radius * 0.15, f_cx, f_cy, f_bloomR);
    o_bloom.addColorStop(0, 'rgba(255, 195, 85, 0.34)');
    o_bloom.addColorStop(0.45, 'rgba(255, 88, 18, 0.18)');
    o_bloom.addColorStop(1, 'rgba(180, 20, 5, 0)');
    o_ctx.fillStyle = o_bloom;
    o_ctx.beginPath();
    o_ctx.arc(f_cx, f_cy, f_bloomR, 0, Math.PI * 2);
    o_ctx.fill();
    o_ctx.restore();

    o_ctx.save();
    o_ctx.imageSmoothingEnabled = true;
    o_ctx.imageSmoothingQuality = 'high';
    o_ctx.drawImage(this.o_offCanvas, 0, 0, f_viewW, f_viewH);
    o_ctx.restore();
  }

  private initNoiseTables(): void {
    for (let i_idx = 0; i_idx < 256; i_idx += 1) {
      const f_s = Math.sin(i_idx * 12.9898 + 78.233) * 43758.5453;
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
    for (let i_oct = 0; i_oct < 4; i_oct += 1) {
      f_sum += f_amp * this.valueNoise(f_x * f_freq, f_y * f_freq);
      f_freq *= 2.03;
      f_amp *= 0.5;
    }
    return f_sum;
  }
}

