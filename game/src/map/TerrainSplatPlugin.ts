import { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Material } from '@babylonjs/core/Materials/material';
import { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import { Scene } from '@babylonjs/core/scene';
import { ITerrainTextureSet } from './TerrainTextureGenerator';

/**
 * StandardMaterial plugin that performs height-blended 3-layer terrain splatting
 * (grass, sandy road, trampled dirt) with macro color variation and micro-relief shading,
 * while preserving native Babylon.js directional lighting, soft PCF shadows, and fog.
 */
export class TerrainSplatPlugin extends MaterialPluginBase {
  private readonly o_textures: ITerrainTextureSet;
  private readonly f_tileScale: number;

  public constructor(
    o_material: Material,
    o_textures: ITerrainTextureSet,
    f_tileScale = 24.0
  ) {
    super(o_material, 'TerrainSplatPlugin', 200, { TERRAIN_SPLAT: true });
    this.o_textures = o_textures;
    this.f_tileScale = f_tileScale;
    this._enable(true);
  }

  public override getClassName(): string {
    return 'TerrainSplatPlugin';
  }

  public override prepareDefines(o_defines: MaterialDefines): void {
    o_defines['TERRAIN_SPLAT'] = true;
  }

  public override getSamplers(a_samplers: string[]): void {
    a_samplers.push('u_grassTex', 'u_roadTex', 'u_dirtTex', 'u_macroNoiseTex');
  }

  public override getUniforms(): {
    ubo: { name: string; size: number; type: string }[];
    fragment: string;
  } {
    return {
      ubo: [{ name: 'u_tileScale', size: 1, type: 'float' }],
      fragment: `#ifdef TERRAIN_SPLAT
        uniform float u_tileScale;
      #endif`,
    };
  }

  public override bindForSubMesh(
    o_uniformBuffer: UniformBuffer,
    _o_scene: Scene,
    _o_engine: AbstractEngine,
    _o_subMesh: SubMesh
  ): void {
    o_uniformBuffer.updateFloat('u_tileScale', this.f_tileScale);
    o_uniformBuffer.setTexture('u_grassTex', this.o_textures.o_grassTex);
    o_uniformBuffer.setTexture('u_roadTex', this.o_textures.o_roadTex);
    o_uniformBuffer.setTexture('u_dirtTex', this.o_textures.o_dirtTex);
    o_uniformBuffer.setTexture('u_macroNoiseTex', this.o_textures.o_macroNoiseTex);
  }

  public override getCustomCode(s_shaderType: string): { [s_point: string]: string } | null {
    if (s_shaderType !== 'fragment') {
      return null;
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        #ifdef TERRAIN_SPLAT
          uniform sampler2D u_grassTex;
          uniform sampler2D u_roadTex;
          uniform sampler2D u_dirtTex;
          uniform sampler2D u_macroNoiseTex;
        #endif
      `,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
        #ifdef TERRAIN_SPLAT
          vec4 splatWeights = baseColor;
          vec2 tileUv = vDiffuseUV * u_tileScale;
          vec2 macroUv = vDiffuseUV * 4.5;

          vec4 grassSample = texture2D(u_grassTex, tileUv);
          vec4 roadSample  = texture2D(u_roadTex, tileUv * 1.05);
          vec4 dirtSample  = texture2D(u_dirtTex, tileUv * 0.92);
          vec4 macroSample = texture2D(u_macroNoiseTex, macroUv);

          // Height-blending so grass tufts and pebbles break through edges organically.
          float hGrass = grassSample.a + splatWeights.r * 1.20;
          float hRoad  = roadSample.a  + splatWeights.g * 1.20;
          float hDirt  = dirtSample.a  + splatWeights.b * 1.20;

          float hMax = max(hGrass, max(hRoad, hDirt)) - 0.16;
          float wGrass = max(hGrass - hMax, 0.0);
          float wRoad  = max(hRoad  - hMax, 0.0);
          float wDirt  = max(hDirt  - hMax, 0.0);
          float wSum   = max(wGrass + wRoad + wDirt, 0.0001);

          vec3 terrainColor = (grassSample.rgb * wGrass + roadSample.rgb * wRoad + dirtSample.rgb * wDirt) / wSum;
          float terrainHeight = (grassSample.a * wGrass + roadSample.a * wRoad + dirtSample.a * wDirt) / wSum;

          // Subtle macro brightness and warmth variation to eliminate visible tiling.
          float macroShade = 0.88 + macroSample.r * 0.24;
          vec3 macroTint = mix(vec3(0.95, 1.02, 0.96), vec3(1.05, 0.99, 0.92), macroSample.g);
          baseColor = vec4(terrainColor * macroShade * macroTint, 1.0);
        #endif
      `,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
        #ifdef TERRAIN_SPLAT
          // Subtle screen-space micro-bump from blended heightmap so sunlight catches pebbles & grass tufts.
          float dHx = dFdx(terrainHeight);
          float dHy = dFdy(terrainHeight);
          normalW = normalize(normalW + vec3(-dHx * 1.6, 0.0, -dHy * 1.6));
        #endif
      `,
    };
  }
}

