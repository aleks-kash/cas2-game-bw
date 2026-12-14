import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';

export interface ITerrainTextureSet {
  readonly o_grassTex: Texture;
  readonly o_roadTex: Texture;
  readonly o_dirtTex: Texture;
  readonly o_macroNoiseTex: Texture;
}

function hashGrid(i_gx: number, i_gy: number, i_seed: number): number {
  let i_h = (i_gx * 374761393 + i_gy * 668265263 + i_seed * 1442695041) | 0;
  i_h = Math.imul(i_h ^ (i_h >>> 13), 1274126177);
  i_h = i_h ^ (i_h >>> 16);
  return (i_h >>> 0) / 4294967295;
}

function smoothStep(f_t: number): number {
  return f_t * f_t * (3 - 2 * f_t);
}

/**
 * Tileable 2D value noise periodic over [0, i_period).
 */
function periodicNoise(f_x: number, f_y: number, i_period: number, i_seed: number): number {
  const i_xA = Math.floor(f_x);
  const i_yA = Math.floor(f_y);
  const f_tx = smoothStep(f_x - i_xA);
  const f_ty = smoothStep(f_y - i_yA);

  const i_pxA = ((i_xA % i_period) + i_period) % i_period;
  const i_pyA = ((i_yA % i_period) + i_period) % i_period;
  const i_pxB = (i_pxA + 1) % i_period;
  const i_pyB = (i_pyA + 1) % i_period;

  const f_vAA = hashGrid(i_pxA, i_pyA, i_seed);
  const f_vBA = hashGrid(i_pxB, i_pyA, i_seed);
  const f_vAB = hashGrid(i_pxA, i_pyB, i_seed);
  const f_vBB = hashGrid(i_pxB, i_pyB, i_seed);

  const f_top = f_vAA + (f_vBA - f_vAA) * f_tx;
  const f_bot = f_vAB + (f_vBB - f_vAB) * f_tx;
  return f_top + (f_bot - f_top) * f_ty;
}

/**
 * Tileable multi-octave FBM noise in [0, 1].
 */
function periodicFbm(
  f_u: number,
  f_v: number,
  i_baseFreq: number,
  i_octaves: number,
  i_seed: number
): number {
  let f_sum = 0;
  let f_amp = 0.5;
  let f_norm = 0;
  let i_freq = i_baseFreq;
  for (let i_oct = 0; i_oct < i_octaves; i_oct++) {
    f_sum += periodicNoise(f_u * i_freq, f_v * i_freq, i_freq, i_seed + i_oct * 31) * f_amp;
    f_norm += f_amp;
    f_amp *= 0.5;
    i_freq *= 2;
  }
  return f_sum / f_norm;
}

function clampByte(f_val: number): number {
  if (f_val <= 0) return 0;
  if (f_val >= 255) return 255;
  return Math.round(f_val);
}

function createTiledRgbaTexture(
  s_name: string,
  a_data: Uint8Array,
  i_size: number,
  o_scene: Scene
): RawTexture {
  const o_tex = new RawTexture(
    a_data,
    i_size,
    i_size,
    Engine.TEXTUREFORMAT_RGBA,
    o_scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE
  );
  o_tex.name = s_name;
  o_tex.wrapU = Texture.WRAP_ADDRESSMODE;
  o_tex.wrapV = Texture.WRAP_ADDRESSMODE;
  o_tex.anisotropicFilteringLevel = 8;
  return o_tex;
}

/**
 * Generates seamless tileable procedural stylized textures (RGB = albedo, A = heightmap)
 * for grass, sandy road, trampled dirt, and low-frequency macro variation.
 */
export class TerrainTextureGenerator {
  public static createAll(o_scene: Scene): ITerrainTextureSet {
    return {
      o_grassTex: TerrainTextureGenerator.createGrassTexture(o_scene, 256),
      o_roadTex: TerrainTextureGenerator.createRoadTexture(o_scene, 256),
      o_dirtTex: TerrainTextureGenerator.createDirtTexture(o_scene, 256),
      o_macroNoiseTex: TerrainTextureGenerator.createMacroNoiseTexture(o_scene, 128),
    };
  }

  private static createGrassTexture(o_scene: Scene, i_size: number): RawTexture {
    const a_data = new Uint8Array(i_size * i_size * 4);
    for (let i_y = 0; i_y < i_size; i_y++) {
      const f_v = i_y / i_size;
      for (let i_x = 0; i_x < i_size; i_x++) {
        const f_u = i_x / i_size;

        const f_macro = periodicFbm(f_u, f_v, 4, 3, 101);
        const f_tufts = periodicFbm(f_u, f_v, 14, 3, 211);
        // Directional blade streaks (slightly stretched vertically for stylized grass texture).
        const f_bladesA = periodicNoise(f_u * 42, f_v * 18, 42, 307);
        const f_bladesB = periodicNoise(f_u * 26 + 0.3, f_v * 52, 52, 419);
        const f_blade = Math.max(f_bladesA, f_bladesB);

        const f_soilHint = Math.max(0, 0.36 - f_macro) * 1.4;
        const f_height = Math.min(1, Math.max(0, f_tufts * 0.55 + f_blade * 0.45 - f_soilHint * 0.4));

        // Stylized warm-rich meadow green (matching reference palette).
        let f_r = 74 + f_macro * 32 + f_blade * 24 + f_soilHint * 28;
        let f_g = 114 + f_macro * 38 + f_blade * 28 - f_soilHint * 20;
        let f_b = 42 + f_macro * 16 + f_blade * 8;

        // Subtle sunlit tips on tall blades.
        if (f_blade > 0.78) {
          const f_tip = (f_blade - 0.78) * 3.0;
          f_r += f_tip * 28;
          f_g += f_tip * 24;
        }

        const i_off = (i_y * i_size + i_x) * 4;
        a_data[i_off] = clampByte(f_r);
        a_data[i_off + 1] = clampByte(f_g);
        a_data[i_off + 2] = clampByte(f_b);
        a_data[i_off + 3] = clampByte(f_height * 255);
      }
    }
    return createTiledRgbaTexture('terrain_grass_albedo_h', a_data, i_size, o_scene);
  }

  private static createRoadTexture(o_scene: Scene, i_size: number): RawTexture {
    const a_data = new Uint8Array(i_size * i_size * 4);
    for (let i_y = 0; i_y < i_size; i_y++) {
      const f_v = i_y / i_size;
      for (let i_x = 0; i_x < i_size; i_x++) {
        const f_u = i_x / i_size;

        const f_broad = periodicFbm(f_u, f_v, 4, 3, 503);
        const f_grain = periodicFbm(f_u, f_v, 18, 3, 613);
        const f_pebbleRaw = periodicNoise(f_u * 38, f_v * 38, 38, 709);
        const f_pebble = f_pebbleRaw > 0.82 ? (f_pebbleRaw - 0.82) / 0.18 : 0;

        // Fine dry cracks.
        const f_crackWave = Math.abs(periodicFbm(f_u, f_v, 10, 2, 811) - 0.5);
        const f_crack = f_crackWave < 0.025 ? (0.025 - f_crackWave) / 0.025 : 0;

        // Warm packed sand/clay road (like reference #c9ad7c).
        let f_r = 186 + (f_broad - 0.5) * 36 + (f_grain - 0.5) * 26;
        let f_g = 158 + (f_broad - 0.5) * 32 + (f_grain - 0.5) * 22;
        let f_b = 112 + (f_broad - 0.5) * 24 + (f_grain - 0.5) * 18;

        // Small stones slightly lighter/greyer, cracks darker.
        f_r = f_r * (1 - f_crack * 0.24) + f_pebble * 18;
        f_g = f_g * (1 - f_crack * 0.24) + f_pebble * 18;
        f_b = f_b * (1 - f_crack * 0.22) + f_pebble * 20;

        const f_height = Math.min(
          1,
          Math.max(0, 0.42 + (f_grain - 0.5) * 0.35 + f_pebble * 0.42 - f_crack * 0.30)
        );

        const i_off = (i_y * i_size + i_x) * 4;
        a_data[i_off] = clampByte(f_r);
        a_data[i_off + 1] = clampByte(f_g);
        a_data[i_off + 2] = clampByte(f_b);
        a_data[i_off + 3] = clampByte(f_height * 255);
      }
    }
    return createTiledRgbaTexture('terrain_road_albedo_h', a_data, i_size, o_scene);
  }

  private static createDirtTexture(o_scene: Scene, i_size: number): RawTexture {
    const a_data = new Uint8Array(i_size * i_size * 4);
    for (let i_y = 0; i_y < i_size; i_y++) {
      const f_v = i_y / i_size;
      for (let i_x = 0; i_x < i_size; i_x++) {
        const f_u = i_x / i_size;

        const f_broad = periodicFbm(f_u, f_v, 4, 4, 907);
        // Stretched mud/wheel rut streaks.
        const f_ruts = periodicFbm(f_u * 0.5, f_v * 1.5, 6, 3, 1013);
        const f_clumps = periodicFbm(f_u, f_v, 16, 3, 1103);
        const f_pebbleRaw = periodicNoise(f_u * 34, f_v * 34, 34, 1217);
        const f_pebble = f_pebbleRaw > 0.84 ? (f_pebbleRaw - 0.84) / 0.16 : 0;

        // Rich trampled earth / muddy brown (like reference crossroads & base).
        let f_r = 122 + (f_broad - 0.5) * 34 + (f_ruts - 0.5) * 24 + (f_clumps - 0.5) * 18;
        let f_g = 94 + (f_broad - 0.5) * 28 + (f_ruts - 0.5) * 20 + (f_clumps - 0.5) * 14;
        let f_b = 64 + (f_broad - 0.5) * 20 + (f_ruts - 0.5) * 14 + (f_clumps - 0.5) * 10;

        // Scattered greyish pebbles in mud.
        f_r += f_pebble * 38;
        f_g += f_pebble * 38;
        f_b += f_pebble * 36;

        const f_height = Math.min(
          1,
          Math.max(0, 0.36 + (f_clumps - 0.5) * 0.40 + (f_ruts - 0.5) * 0.25 + f_pebble * 0.45)
        );

        const i_off = (i_y * i_size + i_x) * 4;
        a_data[i_off] = clampByte(f_r);
        a_data[i_off + 1] = clampByte(f_g);
        a_data[i_off + 2] = clampByte(f_b);
        a_data[i_off + 3] = clampByte(f_height * 255);
      }
    }
    return createTiledRgbaTexture('terrain_dirt_albedo_h', a_data, i_size, o_scene);
  }

  private static createMacroNoiseTexture(o_scene: Scene, i_size: number): RawTexture {
    const a_data = new Uint8Array(i_size * i_size * 4);
    for (let i_y = 0; i_y < i_size; i_y++) {
      const f_v = i_y / i_size;
      for (let i_x = 0; i_x < i_size; i_x++) {
        const f_u = i_x / i_size;
        const f_nA = periodicFbm(f_u, f_v, 4, 3, 1301);
        const f_nB = periodicFbm(f_u, f_v, 7, 2, 1423);
        const i_off = (i_y * i_size + i_x) * 4;
        a_data[i_off] = clampByte(f_nA * 255);
        a_data[i_off + 1] = clampByte(f_nB * 255);
        a_data[i_off + 2] = clampByte(((f_nA + f_nB) * 0.5) * 255);
        a_data[i_off + 3] = 255;
      }
    }
    return createTiledRgbaTexture('terrain_macro_noise', a_data, i_size, o_scene);
  }
}

