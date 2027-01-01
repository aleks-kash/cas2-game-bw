import { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';

export interface IRoofRecolorOptions {
  readonly f_minWorldY: number;
  readonly f_targetHueDeg: number | null;
  readonly f_saturationScale?: number;
  readonly f_lightnessScale?: number;
  readonly is_recolorWindows?: boolean;
  readonly f_windowSaturationScale?: number;
  readonly f_windowLightnessScale?: number;
  readonly is_neutralizeStone?: boolean;
  readonly s_materialName: string;
}

/**
 * Clones a GLB mesh's PBRMaterial and shifts the hue of blue texels strictly inside
 * the UV triangles above f_minWorldY (e.g. a tower roof), leaving stone walls and windows intact.
 */
export class TextureTeamRecolorHelper {
  public static async createRoofRecoloredMaterial(
    o_scene: Scene,
    o_sourceMesh: Mesh,
    o_options: IRoofRecolorOptions
  ): Promise<Material | null> {
    const o_sourceMat = o_sourceMesh.material;
    if (!(o_sourceMat instanceof PBRMaterial)) {
      return null;
    }

    const o_albedoTex = o_sourceMat.albedoTexture;
    if (!o_albedoTex) {
      return null;
    }

    await TextureTeamRecolorHelper.waitForTextureReady(o_albedoTex);
    const o_texSize = o_albedoTex.getSize();
    const i_width = o_texSize.width;
    const i_height = o_texSize.height;
    if (i_width <= 0 || i_height <= 0) {
      return null;
    }

    const o_rawBuffer = await o_albedoTex.readPixels();
    if (!o_rawBuffer) {
      return null;
    }

    const a_sourceBytes = new Uint8Array(
      o_rawBuffer.buffer,
      o_rawBuffer.byteOffset,
      o_rawBuffer.byteLength
    );
    const a_outputBytes = new Uint8Array(a_sourceBytes);
    const a_roofMask = TextureTeamRecolorHelper.buildUvHeightMask(
      o_sourceMesh,
      o_options.f_minWorldY,
      i_width,
      i_height
    );

    const f_satScale = o_options.f_saturationScale ?? 1.05;
    const f_lightScale = o_options.f_lightnessScale ?? 1.0;
    const is_recolorWindows = o_options.is_recolorWindows ?? false;
    const f_winSatScale = o_options.f_windowSaturationScale ?? 0.58;
    const f_winLightScale = o_options.f_windowLightnessScale ?? 0.78;
    const is_neutralizeStone = o_options.is_neutralizeStone ?? false;
    const i_pixelCount = i_width * i_height;

    for (let i_px = 0; i_px < i_pixelCount; i_px += 1) {
      const is_inRoof = !a_roofMask || a_roofMask[i_px * 4] > 0;
      const i_off = i_px * 4;
      const f_r = a_sourceBytes[i_off] / 255;
      const f_g = a_sourceBytes[i_off + 1] / 255;
      const f_b = a_sourceBytes[i_off + 2] / 255;

      const o_hsl = TextureTeamRecolorHelper.rgbToHsl(f_r, f_g, f_b);
      const f_minBlueSat = is_inRoof ? 0.14 : 0.2;
      const is_bluePixel =
        o_hsl.f_h >= 180 && o_hsl.f_h <= 265 && o_hsl.f_s >= f_minBlueSat && o_hsl.f_l >= 0.05;

      if (is_bluePixel) {
        if (!is_inRoof && (o_options.f_targetHueDeg === null || !is_recolorWindows)) {
          continue;
        }
        const f_hueOffset = o_hsl.f_h - 218;
        const f_newH =
          o_options.f_targetHueDeg === null
            ? o_hsl.f_h
            : (o_options.f_targetHueDeg + f_hueOffset * 0.35 + 360) % 360;
        const f_newS = Math.min(1, o_hsl.f_s * (is_inRoof ? f_satScale : f_winSatScale));
        const f_newL = Math.max(
          0,
          Math.min(1, o_hsl.f_l * (is_inRoof ? f_lightScale : f_winLightScale))
        );
        const o_rgb = TextureTeamRecolorHelper.hslToRgb(f_newH, f_newS, f_newL);
        a_outputBytes[i_off] = Math.round(o_rgb.f_r * 255);
        a_outputBytes[i_off + 1] = Math.round(o_rgb.f_g * 255);
        a_outputBytes[i_off + 2] = Math.round(o_rgb.f_b * 255);
        continue;
      }

      // Gently nudge brownish brick walls toward neutral medieval stone without washing out shading.
      if (is_neutralizeStone && !is_inRoof) {
        const is_darkWoodDoor = o_hsl.f_s >= 0.28 && o_hsl.f_l < 0.28 && o_hsl.f_h >= 12 && o_hsl.f_h <= 45;
        if (!is_darkWoodDoor && o_hsl.f_s < 0.42) {
          const f_stoneS = Math.min(0.13, o_hsl.f_s * 0.58);
          const f_stoneL = Math.min(0.9, o_hsl.f_l * 1.32 + 0.04);
          const o_stoneRgb = TextureTeamRecolorHelper.hslToRgb(o_hsl.f_h, f_stoneS, f_stoneL);
          a_outputBytes[i_off] = Math.round(o_stoneRgb.f_r * 255);
          a_outputBytes[i_off + 1] = Math.round(o_stoneRgb.f_g * 255);
          a_outputBytes[i_off + 2] = Math.round(o_stoneRgb.f_b * 255);
        }
      }
    }

    const o_recoloredTex = RawTexture.CreateRGBATexture(
      a_outputBytes,
      i_width,
      i_height,
      o_scene,
      true,
      false,
      Texture.TRILINEAR_SAMPLINGMODE
    );
    o_recoloredTex.name = `${o_options.s_materialName}_albedo`;
    o_recoloredTex.wrapU = o_albedoTex.wrapU;
    o_recoloredTex.wrapV = o_albedoTex.wrapV;

    const o_clonedMat = o_sourceMat.clone(o_options.s_materialName);
    o_clonedMat.albedoTexture = o_recoloredTex;
    return o_clonedMat;
  }

  private static waitForTextureReady(o_tex: { isReady(): boolean }): Promise<void> {
    if (o_tex.isReady()) {
      return Promise.resolve();
    }
    return new Promise<void>((fn_resolve) => {
      let i_attempts = 0;
      const fn_poll = (): void => {
        if (o_tex.isReady() || i_attempts > 120) {
          fn_resolve();
          return;
        }
        i_attempts += 1;
        window.requestAnimationFrame(fn_poll);
      };
      window.requestAnimationFrame(fn_poll);
    });
  }

  private static buildUvHeightMask(
    o_mesh: Mesh,
    f_minWorldY: number,
    i_width: number,
    i_height: number
  ): Uint8ClampedArray | null {
    const a_positions = o_mesh.getVerticesData(VertexBuffer.PositionKind);
    const a_uvs = o_mesh.getVerticesData(VertexBuffer.UVKind);
    const a_indices = o_mesh.getIndices();
    if (!a_positions || !a_uvs || !a_indices) {
      return null;
    }

    const o_canvas = document.createElement('canvas');
    o_canvas.width = i_width;
    o_canvas.height = i_height;
    const o_ctx = o_canvas.getContext('2d', { willReadFrequently: true });
    if (!o_ctx) {
      return null;
    }

    o_ctx.clearRect(0, 0, i_width, i_height);
    o_ctx.fillStyle = '#ffffff';
    o_ctx.strokeStyle = '#ffffff';
    o_ctx.lineWidth = 3;

    o_ctx.beginPath();
    for (let i_idx = 0; i_idx < a_indices.length; i_idx += 3) {
      const i_va = a_indices[i_idx];
      const i_vb = a_indices[i_idx + 1];
      const i_vc = a_indices[i_idx + 2];

      const f_avgY =
        (a_positions[i_va * 3 + 1] + a_positions[i_vb * 3 + 1] + a_positions[i_vc * 3 + 1]) / 3;
      if (f_avgY < f_minWorldY) {
        continue;
      }

      const f_ua = a_uvs[i_va * 2] * i_width;
      const f_va = a_uvs[i_va * 2 + 1] * i_height;
      const f_ub = a_uvs[i_vb * 2] * i_width;
      const f_vb = a_uvs[i_vb * 2 + 1] * i_height;
      const f_uc = a_uvs[i_vc * 2] * i_width;
      const f_vc = a_uvs[i_vc * 2 + 1] * i_height;

      o_ctx.moveTo(f_ua, f_va);
      o_ctx.lineTo(f_ub, f_vb);
      o_ctx.lineTo(f_uc, f_vc);
      o_ctx.closePath();
    }
    o_ctx.fill();
    o_ctx.stroke();

    return o_ctx.getImageData(0, 0, i_width, i_height).data;
  }

  private static rgbToHsl(
    f_r: number,
    f_g: number,
    f_b: number
  ): { f_h: number; f_s: number; f_l: number } {
    const f_max = Math.max(f_r, f_g, f_b);
    const f_min = Math.min(f_r, f_g, f_b);
    const f_l = (f_max + f_min) * 0.5;
    const f_delta = f_max - f_min;

    if (f_delta < 0.00001) {
      return { f_h: 0, f_s: 0, f_l };
    }

    const f_s = f_l > 0.5 ? f_delta / (2 - f_max - f_min) : f_delta / (f_max + f_min);
    let f_h = 0;
    if (f_max === f_r) {
      f_h = ((f_g - f_b) / f_delta + (f_g < f_b ? 6 : 0)) * 60;
    } else if (f_max === f_g) {
      f_h = ((f_b - f_r) / f_delta + 2) * 60;
    } else {
      f_h = ((f_r - f_g) / f_delta + 4) * 60;
    }
    return { f_h, f_s, f_l };
  }

  private static hslToRgb(
    f_h: number,
    f_s: number,
    f_l: number
  ): { f_r: number; f_g: number; f_b: number } {
    const f_c = (1 - Math.abs(2 * f_l - 1)) * f_s;
    const f_x = f_c * (1 - Math.abs(((f_h / 60) % 2) - 1));
    const f_m = f_l - f_c * 0.5;

    let f_r = 0;
    let f_g = 0;
    let f_b = 0;
    if (f_h < 60) {
      f_r = f_c;
      f_g = f_x;
    } else if (f_h < 120) {
      f_r = f_x;
      f_g = f_c;
    } else if (f_h < 180) {
      f_g = f_c;
      f_b = f_x;
    } else if (f_h < 240) {
      f_g = f_x;
      f_b = f_c;
    } else if (f_h < 300) {
      f_r = f_x;
      f_b = f_c;
    } else {
      f_r = f_c;
      f_b = f_x;
    }
    return { f_r: f_r + f_m, f_g: f_g + f_m, f_b: f_b + f_m };
  }
}

