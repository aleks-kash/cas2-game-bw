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
    a_samplers.push('u_grassTex', 'u_roadTex', 'u_dirtTex', 'u_forestTex', 'u_macroNoiseTex');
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
    o_uniformBuffer.setTexture('u_forestTex', this.o_textures.o_forestTex);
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
          uniform sampler2D u_forestTex;
          uniform sampler2D u_macroNoiseTex;
        #endif
      `,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
        #ifdef TERRAIN_SPLAT
          vec4 splatWeights = baseColor;
          vec2 tileUv = vDiffuseUV * u_tileScale;
          vec2 macroUvA = vDiffuseUV * 2.4;
          vec2 macroUvB = vDiffuseUV * 6.8 + vec2(0.37, 0.61);
          vec2 macroUvC = vDiffuseUV * 13.5 + vec2(0.71, 0.19);

          // Rotated dual-scale sampling eliminates visible tiling across large open areas.
          mat2 rotMat = mat2(0.7986, -0.6018, 0.6018, 0.7986);
          vec2 tileUvRot = (rotMat * tileUv) * 0.61 + vec2(0.19, 0.43);

          vec4 macroA = texture2D(u_macroNoiseTex, macroUvA);
          vec4 macroB = texture2D(u_macroNoiseTex, macroUvB);
          vec4 macroC = texture2D(u_macroNoiseTex, macroUvC);

          vec4 grassA = texture2D(u_grassTex, tileUv);
          vec4 grassB = texture2D(u_grassTex, tileUvRot);
          vec4 grassSample = mix(grassA, grassB, macroB.r);

          vec4 roadA = texture2D(u_roadTex, tileUv * 1.05);
          vec4 roadB = texture2D(u_roadTex, tileUvRot * 1.15);
          vec4 roadSample = mix(roadA, roadB, macroB.g * 0.55);

          vec4 dirtSample = texture2D(u_dirtTex, tileUv * 0.92);
          vec4 forestSample = texture2D(u_forestTex, tileUv * 1.08);

          // Expressive natural meadow zones: sunlit golden clearings, deep emerald hollows,
          // clover/moss pockets, and occasional dry soil patches.
          vec3 deepMeadow = vec3(0.64, 0.86, 0.68);
          vec3 goldenClearing = vec3(1.22, 1.14, 0.78);
          vec3 cloverMoss = vec3(0.78, 1.06, 0.74);

          vec3 grassVaried = grassSample.rgb * mix(deepMeadow, goldenClearing, smoothstep(0.20, 0.80, macroA.r));
          grassVaried *= mix(vec3(1.0), cloverMoss, smoothstep(0.42, 0.82, macroB.g) * 0.70);

          // Scattered worn earth & dry grass pockets peeking through open meadows.
          float dryPatch = smoothstep(0.60, 0.84, macroA.b * 0.55 + macroB.b * 0.30 + macroC.r * 0.15) * 0.52;
          grassVaried = mix(grassVaried, dirtSample.rgb * 1.18, dryPatch);

          // Subtle tonal variation on roads and forest floor too.
          vec3 roadVaried = roadSample.rgb * mix(vec3(0.90, 0.87, 0.84), vec3(1.08, 1.05, 0.98), macroB.r);
          vec3 forestVaried = forestSample.rgb * mix(vec3(0.84, 0.86, 0.82), vec3(1.10, 1.06, 0.96), macroC.g);

          // 4-layer height-blending: grass (R), road (G), trampled dirt (B), forest floor (A).
          float hGrass  = grassSample.a  + splatWeights.r * 1.22;
          float hRoad   = roadSample.a   + splatWeights.g * 1.22;
          float hDirt   = dirtSample.a   + splatWeights.b * 1.22;
          float hForest = forestSample.a + splatWeights.a * 1.22;

          float hMax = max(max(hGrass, hRoad), max(hDirt, hForest)) - 0.16;
          float wGrass  = max(hGrass  - hMax, 0.0);
          float wRoad   = max(hRoad   - hMax, 0.0);
          float wDirt   = max(hDirt   - hMax, 0.0);
          float wForest = max(hForest - hMax, 0.0);
          float wSum    = max(wGrass + wRoad + wDirt + wForest, 0.0001);

          vec3 terrainColor = (
            grassVaried  * wGrass +
            roadVaried   * wRoad +
            dirtSample.rgb * wDirt +
            forestVaried * wForest
          ) / wSum;

          float terrainHeight = (
            grassSample.a  * wGrass +
            roadSample.a   * wRoad +
            dirtSample.a   * wDirt +
            forestSample.a * wForest
          ) / wSum;

          float macroShade = 0.88 + macroA.g * 0.24;
          baseColor = vec4(terrainColor * macroShade, 1.0);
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

