import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Constants } from '@babylonjs/core/Engines/constants';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { GlbModelLoader, GlbProgressCallback } from '../core/GlbModelLoader';
import { IOrbiterDiscMetrics, MeshComponentSplitter } from '../core/MeshComponentSplitter';
import { TextureTeamRecolorHelper } from '../core/TextureTeamRecolorHelper';
import { ChunkedThinInstanceLayer, IChunkedInstancePosition } from './ChunkedThinInstanceLayer';
import { IMapLayoutData } from './MapLayout';
import { MeshColorHelper } from './MeshColorHelper';
import { A_TOWER_TEAM_IDS, ITowerInstanceBatch } from './TowerBuilder';

const S_FOCUSAR_MODEL_ROOT_URL = '/assets/models/buildings/faction_humans/';
const S_FOCUSAR_MODEL_FILE_NAME = 'Mage_Tower.glb';
export const F_FOCUSAR_TARGET_HEIGHT = 12.1;
const F_FOCUSAR_ROOF_MIN_Y_RATIO = 0.42;
const F_FOCUSAR_CRYSTAL_MIN_Y_RATIO = 0.78;
const I_SHADOW_ONLY_LAYER_MASK = 0x20000000;
const I_FOCUSAR_CHUNK_GRID_DIVISIONS = 4;
const I_FOCUSAR_ORBITER_COUNT = 4;
const F_ORBITER_STEP_RAD = (Math.PI * 2) / I_FOCUSAR_ORBITER_COUNT;

const A_ORBITER_SLOT_BOB: readonly {
  readonly f_freq: number;
  readonly f_phase: number;
  readonly f_amp: number;
}[] = [
  { f_freq: 1.55, f_phase: 0.0, f_amp: 0.3 },
  { f_freq: 1.92, f_phase: 1.75, f_amp: 0.27 },
  { f_freq: 1.41, f_phase: 3.45, f_amp: 0.32 },
  { f_freq: 1.74, f_phase: 5.05, f_amp: 0.28 },
];

export interface IFocusarTeamPrototypes {
  readonly o_bodyProto: Mesh;
  readonly o_orbitersProto: Mesh | null;
  readonly o_orbiterGlowProto: Mesh | null;
  readonly o_crystalProto: Mesh | null;
  readonly o_crystalGlowProto: Mesh | null;
  readonly o_crystalRibbonProto: Mesh | null;
}

export interface IFocusarAnimatedPartConfig {
  readonly f_yawSpeed: number;
  readonly f_bobAmplitude: number;
  readonly f_bobFrequency: number;
  readonly f_bobPhase: number;
}

export interface IFocusarAnimatedPartBatchResult {
  readonly a_matrices: Float32Array;
  readonly i_count: number;
  readonly is_bufferReallocated: boolean;
}

/**
 * Builds and updates Focusar (main mage tower) buildings with per-faction GLB models,
 * chunked frustum culling, procedural fallback, and a lightweight shadow proxy.
 */
export class FocusarBuilder {
  private static readonly o_scratchScale = new Vector3();
  private static readonly o_scratchRot = Quaternion.Identity();
  private static readonly o_scratchPos = new Vector3();
  private static readonly o_scratchDir = new Vector3();
  private static readonly o_scratchMatrix = new Matrix();

  public static createMesh(o_scene: Scene, o_layout: IMapLayoutData): Mesh | null {
    const o_pedestal = MeshBuilder.CreateCylinder(
      'focusar_proto_pedestal',
      { diameterTop: 2.3, diameterBottom: 2.9, height: 1.2, tessellation: 8 },
      o_scene
    );
    o_pedestal.position.y = 0.6;
    o_pedestal.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_pedestal, 0.58, 0.58, 0.64);

    const o_shaft = MeshBuilder.CreateCylinder(
      'focusar_proto_shaft',
      { diameterTop: 1.3, diameterBottom: 2.1, height: 6.2, tessellation: 8 },
      o_scene
    );
    o_shaft.position.y = 4.3;
    o_shaft.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_shaft, 0.72, 0.72, 0.78);

    const o_collar = MeshBuilder.CreateCylinder(
      'focusar_proto_collar',
      { diameterTop: 2.3, diameterBottom: 1.7, height: 0.8, tessellation: 8 },
      o_scene
    );
    o_collar.position.y = 7.8;
    o_collar.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_collar, 0.88, 0.88, 0.94);

    const o_spire = MeshBuilder.CreateCylinder(
      'focusar_proto_spire',
      { diameterTop: 0.16, diameterBottom: 2.4, height: 2.5, tessellation: 8 },
      o_scene
    );
    o_spire.position.y = 9.45;
    o_spire.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_spire, 1, 1, 1);

    const o_crystal = MeshBuilder.CreatePolyhedron(
      'focusar_proto_crystal',
      { type: 1, size: 0.65 },
      o_scene
    );
    o_crystal.scaling.set(0.75, 1.45, 0.75);
    o_crystal.position.y = 11.45;
    o_crystal.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_crystal, 1, 1, 1);

    const o_focusarProto = Mesh.MergeMeshes(
      [o_pedestal, o_shaft, o_collar, o_spire, o_crystal],
      true,
      true,
      undefined,
      false,
      false
    );
    if (!o_focusarProto) {
      return null;
    }

    o_focusarProto.name = 'focusar_towers';
    o_focusarProto.isPickable = false;
    o_focusarProto.receiveShadows = false;

    const o_focusarMat = new StandardMaterial('focusar_mat', o_scene);
    o_focusarMat.diffuseColor = Color3.White();
    o_focusarMat.emissiveColor = new Color3(0.08, 0.08, 0.12);
    o_focusarMat.specularColor = new Color3(0.2, 0.2, 0.25);
    o_focusarMat.freeze();
    o_focusarProto.material = o_focusarMat;
    o_focusarProto.alwaysSelectAsActiveMesh = true;
    o_focusarProto.freezeWorldMatrix();

    FocusarBuilder.updateInstances(o_focusarProto, o_layout);
    return o_focusarProto;
  }

  public static createTeamChunkLayers(
    o_scene: Scene,
    o_layout: IMapLayoutData
  ): Map<string, ChunkedThinInstanceLayer> {
    const o_layers = new Map<string, ChunkedThinInstanceLayer>();
    for (const sid_team of A_TOWER_TEAM_IDS) {
      const o_proto = FocusarBuilder.createMesh(o_scene, o_layout);
      if (!o_proto) {
        continue;
      }
      o_proto.name = `focusar_towers_${sid_team}`;
      const o_layer = new ChunkedThinInstanceLayer(o_proto, {
        f_halfMap: o_layout.f_halfMap,
        i_gridDivisions: I_FOCUSAR_CHUNK_GRID_DIVISIONS,
        s_chunkNamePrefix: `focusar_chunk_${sid_team}`,
        is_pickable: false,
        is_receiveShadows: false,
      });
      const o_batch = FocusarBuilder.buildBatchForTeam(o_layout, sid_team);
      o_layer.updateInstances(o_batch.a_matrices, o_batch.a_positions);
      o_layers.set(sid_team, o_layer);
    }
    return o_layers;
  }

  public static async loadTeamPrototypeMeshes(
    o_scene: Scene,
    fn_onProgress?: GlbProgressCallback
  ): Promise<Map<string, IFocusarTeamPrototypes> | null> {
    const o_blueProto = await GlbModelLoader.loadNormalizedPrototype(o_scene, {
      s_rootUrl: S_FOCUSAR_MODEL_ROOT_URL,
      s_fileName: S_FOCUSAR_MODEL_FILE_NAME,
      s_meshName: 'focusar_towers_sid_blue',
      f_targetHeight: F_FOCUSAR_TARGET_HEIGHT,
      is_pickable: false,
      fn_onProgress,
    });
    if (!o_blueProto) {
      return null;
    }

    o_blueProto.receiveShadows = false;
    const o_result = new Map<string, IFocusarTeamPrototypes>();
    const f_roofMinY = F_FOCUSAR_TARGET_HEIGHT * F_FOCUSAR_ROOF_MIN_Y_RATIO;

    const a_variants: readonly {
      readonly sid_team: string;
      readonly f_hueDeg: number | null;
      readonly f_satScale: number;
      readonly f_lightScale: number;
      readonly is_recolorWindows: boolean;
    }[] = [
      {
        sid_team: 'sid_blue',
        f_hueDeg: null,
        f_satScale: 1.08,
        f_lightScale: 1.32,
        is_recolorWindows: false,
      },
      {
        sid_team: 'sid_red',
        f_hueDeg: 4,
        f_satScale: 1.12,
        f_lightScale: 1.3,
        is_recolorWindows: true,
      },
      {
        sid_team: 'sid_green',
        f_hueDeg: 132,
        f_satScale: 1.06,
        f_lightScale: 1.26,
        is_recolorWindows: true,
      },
    ];

    const o_teamMaterials = new Map<
      string,
      Awaited<ReturnType<typeof TextureTeamRecolorHelper.createRoofRecoloredMaterial>>
    >();
    for (const o_variant of a_variants) {
      const o_mat = await TextureTeamRecolorHelper.createRoofRecoloredMaterial(
        o_scene,
        o_blueProto,
        {
          f_minWorldY: f_roofMinY,
          f_targetHueDeg: o_variant.f_hueDeg,
          f_saturationScale: o_variant.f_satScale,
          f_lightnessScale: o_variant.f_lightScale,
          is_recolorWindows: o_variant.is_recolorWindows,
          f_windowSaturationScale: 0.58,
          f_windowLightnessScale: 0.78,
          is_neutralizeStone: true,
          s_materialName: `focusar_roof_${o_variant.sid_team}_mat`,
        }
      );
      o_teamMaterials.set(o_variant.sid_team, o_mat);
    }

    const o_split = MeshComponentSplitter.splitFocusarParts(
      o_scene,
      o_blueProto,
      F_FOCUSAR_TARGET_HEIGHT * F_FOCUSAR_CRYSTAL_MIN_Y_RATIO
    );
    const o_blueBody = o_split.o_bodyMesh;
    const o_blueOrbiters = o_split.o_orbiterMesh;
    const o_orbiterMetrics = o_split.o_orbiterMetrics;
    const o_blueCrystal = o_split.o_crystalMesh;
    const o_blueRibbon = o_split.o_crystalRibbonMesh;

    o_blueBody.name = 'focusar_towers_sid_blue';
    o_blueBody.receiveShadows = false;
    o_blueBody.isPickable = false;

    const o_blueMat = o_teamMaterials.get('sid_blue');
    if (o_blueMat) {
      o_blueBody.material = o_blueMat;
    }

    if (o_blueOrbiters) {
      FocusarBuilder.configureAnimatedPartMesh(
        o_blueOrbiters,
        'focusar_orbiter_sid_blue',
        o_blueMat ?? o_blueBody.material
      );
    }
    if (o_blueCrystal) {
      FocusarBuilder.configureAnimatedPartMesh(
        o_blueCrystal,
        'focusar_crystal_sid_blue',
        o_blueMat ?? o_blueBody.material
      );
    }
    const o_lavaRibbonMat =
      o_blueRibbon !== null ? FocusarBuilder.createLavaRibbonMaterial(o_scene) : null;

    if (o_blueRibbon) {
      FocusarBuilder.configureAnimatedPartMesh(
        o_blueRibbon,
        'focusar_crystal_ribbon_sid_blue',
        o_lavaRibbonMat ?? o_blueMat ?? o_blueBody.material
      );
    }

    const o_sharedGlowTexture =
      o_orbiterMetrics !== null || o_blueCrystal !== null
        ? FocusarBuilder.createOrbiterGlowTexture(o_scene)
        : null;
    const o_blueGlow =
      o_orbiterMetrics && o_sharedGlowTexture
        ? FocusarBuilder.createOrbiterInnerGlowMesh(
            o_scene,
            'sid_blue',
            o_orbiterMetrics,
            o_sharedGlowTexture
          )
        : null;
    const o_blueCrystalGlow =
      o_blueCrystal && o_sharedGlowTexture
        ? FocusarBuilder.createCrystalGlowMesh(
            o_scene,
            'sid_blue',
            o_blueCrystal,
            o_sharedGlowTexture
          )
        : null;

    o_result.set('sid_blue', {
      o_bodyProto: o_blueBody,
      o_orbitersProto: o_blueOrbiters,
      o_orbiterGlowProto: o_blueGlow,
      o_crystalProto: o_blueCrystal,
      o_crystalGlowProto: o_blueCrystalGlow,
      o_crystalRibbonProto: o_blueRibbon,
    });

    for (const o_variant of a_variants) {
      if (o_variant.sid_team === 'sid_blue') {
        continue;
      }
      const o_bodyClone = o_blueBody.clone(`focusar_towers_${o_variant.sid_team}`, null, true);
      if (!o_bodyClone) {
        continue;
      }
      const o_recoloredMat = o_teamMaterials.get(o_variant.sid_team) ?? o_blueBody.material;
      o_bodyClone.receiveShadows = false;
      o_bodyClone.isPickable = false;
      o_bodyClone.material = o_recoloredMat;

      let o_orbitersClone: Mesh | null = null;
      if (o_blueOrbiters) {
        o_orbitersClone = o_blueOrbiters.clone(`focusar_orbiter_${o_variant.sid_team}`, null, true);
        if (o_orbitersClone) {
          o_orbitersClone.makeGeometryUnique();
          FocusarBuilder.configureAnimatedPartMesh(
            o_orbitersClone,
            `focusar_orbiter_${o_variant.sid_team}`,
            o_recoloredMat
          );
        }
      }

      const o_teamGlow =
        o_orbiterMetrics && o_sharedGlowTexture
          ? FocusarBuilder.createOrbiterInnerGlowMesh(
              o_scene,
              o_variant.sid_team,
              o_orbiterMetrics,
              o_sharedGlowTexture
            )
          : null;

      let o_crystalClone: Mesh | null = null;
      if (o_blueCrystal) {
        o_crystalClone = o_blueCrystal.clone(`focusar_crystal_${o_variant.sid_team}`, null, true);
        if (o_crystalClone) {
          o_crystalClone.makeGeometryUnique();
          FocusarBuilder.configureAnimatedPartMesh(
            o_crystalClone,
            `focusar_crystal_${o_variant.sid_team}`,
            o_recoloredMat
          );
        }
      }

      const o_teamCrystalGlow =
        o_blueCrystal && o_sharedGlowTexture
          ? FocusarBuilder.createCrystalGlowMesh(
              o_scene,
              o_variant.sid_team,
              o_blueCrystal,
              o_sharedGlowTexture
            )
          : null;

      let o_ribbonClone: Mesh | null = null;
      if (o_blueRibbon) {
        o_ribbonClone = o_blueRibbon.clone(
          `focusar_crystal_ribbon_${o_variant.sid_team}`,
          null,
          true
        );
        if (o_ribbonClone) {
          o_ribbonClone.makeGeometryUnique();
          FocusarBuilder.configureAnimatedPartMesh(
            o_ribbonClone,
            `focusar_crystal_ribbon_${o_variant.sid_team}`,
            o_lavaRibbonMat ?? o_recoloredMat
          );
        }
      }

      o_result.set(o_variant.sid_team, {
        o_bodyProto: o_bodyClone,
        o_orbitersProto: o_orbitersClone,
        o_orbiterGlowProto: o_teamGlow,
        o_crystalProto: o_crystalClone,
        o_crystalGlowProto: o_teamCrystalGlow,
        o_crystalRibbonProto: o_ribbonClone,
      });
    }

    return o_result;
  }

  private static createOrbiterGlowTexture(o_scene: Scene): DynamicTexture {
    const i_size = 128;
    const o_tex = new DynamicTexture('focusar_orbiter_glow_tex', i_size, o_scene, true);
    const o_ctx = o_tex.getContext();
    const f_half = i_size * 0.5;
    o_ctx.clearRect(0, 0, i_size, i_size);
    const o_grad = o_ctx.createRadialGradient(f_half, f_half, 2, f_half, f_half, f_half);
    o_grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.68)');
    o_grad.addColorStop(0.42, 'rgba(255, 255, 255, 0.32)');
    o_grad.addColorStop(0.76, 'rgba(255, 255, 255, 0.08)');
    o_grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    o_ctx.fillStyle = o_grad;
    o_ctx.fillRect(0, 0, i_size, i_size);
    o_tex.hasAlpha = true;
    o_tex.update();
    return o_tex;
  }

  private static getTeamGlowColor(sid_team: string): Color3 {
    if (sid_team === 'sid_red') {
      return new Color3(1.0, 0.56, 0.66);
    }
    if (sid_team === 'sid_green') {
      return new Color3(0.56, 1.0, 0.72);
    }
    return new Color3(0.54, 0.84, 1.0);
  }

  /**
   * Builds a subtle layered soft glow positioned snug against the inner (tower-facing) side of a disc.
   */
  private static createOrbiterInnerGlowMesh(
    o_scene: Scene,
    sid_team: string,
    o_metrics: IOrbiterDiscMetrics,
    o_glowTexture: DynamicTexture
  ): Mesh | null {
    const f_glowW = o_metrics.f_width * 0.88;
    const f_glowH = o_metrics.f_height * 1.15;
    const f_innerX = (o_metrics.f_innerRadius + o_metrics.f_radius) * 0.5 + 0.02;

    const o_verticalGlow = MeshBuilder.CreatePlane(
      `focusar_orbiter_glow_v_${sid_team}`,
      { width: f_glowW, height: f_glowH, sideOrientation: Mesh.DOUBLESIDE },
      o_scene
    );
    o_verticalGlow.rotation.y = Math.PI * 0.5;
    o_verticalGlow.position.set(f_innerX, o_metrics.f_centerY, 0);
    o_verticalGlow.bakeCurrentTransformIntoVertices();

    const o_angledGlow = MeshBuilder.CreatePlane(
      `focusar_orbiter_glow_a_${sid_team}`,
      { width: f_glowW * 0.92, height: f_glowH * 0.82, sideOrientation: Mesh.DOUBLESIDE },
      o_scene
    );
    o_angledGlow.rotation.y = Math.PI * 0.5;
    o_angledGlow.rotation.x = 0.72;
    o_angledGlow.position.set(f_innerX - 0.03, o_metrics.f_centerY, 0);
    o_angledGlow.bakeCurrentTransformIntoVertices();

    const o_glowMesh = Mesh.MergeMeshes(
      [o_verticalGlow, o_angledGlow],
      true,
      true,
      undefined,
      false,
      false
    );
    if (!o_glowMesh) {
      return null;
    }

    const o_glowMat = new StandardMaterial(`focusar_orbiter_glow_${sid_team}_mat`, o_scene);
    o_glowMat.disableLighting = true;
    o_glowMat.diffuseColor = Color3.Black();
    o_glowMat.specularColor = Color3.Black();
    o_glowMat.emissiveColor = FocusarBuilder.getTeamGlowColor(sid_team);
    o_glowMat.opacityTexture = o_glowTexture;
    o_glowMat.alpha = 0.58;
    o_glowMat.alphaMode = Constants.ALPHA_ADD;
    o_glowMat.backFaceCulling = false;
    o_glowMat.disableDepthWrite = true;
    o_glowMat.freeze();

    FocusarBuilder.configureAnimatedPartMesh(
      o_glowMesh,
      `focusar_orbiter_glow_${sid_team}`,
      o_glowMat
    );
    return o_glowMesh;
  }

  /**
   * Creates a glowing molten-lava procedural material for the spire's orbiting ribbon.
   */
  private static createLavaRibbonMaterial(o_scene: Scene): StandardMaterial {
    const i_size = 256;
    const o_tex = new DynamicTexture('focusar_ribbon_lava_tex', i_size, o_scene, true);
    const o_ctx = o_tex.getContext();

    const o_bgGrad = o_ctx.createLinearGradient(0, 0, i_size, i_size);
    o_bgGrad.addColorStop(0.0, '#3a0903');
    o_bgGrad.addColorStop(0.5, '#5c1204');
    o_bgGrad.addColorStop(1.0, '#3a0903');
    o_ctx.fillStyle = o_bgGrad;
    o_ctx.fillRect(0, 0, i_size, i_size);

    const a_embers: readonly [number, number, number, string][] = [
      [42, 60, 58, 'rgba(255, 72, 0, 0.65)'],
      [148, 38, 66, 'rgba(255, 110, 0, 0.60)'],
      [210, 145, 62, 'rgba(255, 58, 0, 0.65)'],
      [96, 196, 70, 'rgba(255, 128, 12, 0.62)'],
      [24, 215, 50, 'rgba(255, 78, 0, 0.58)'],
      [190, 230, 52, 'rgba(255, 92, 0, 0.60)'],
    ];
    for (const [f_x, f_y, f_r, s_col] of a_embers) {
      const o_g = o_ctx.createRadialGradient(f_x, f_y, 2, f_x, f_y, f_r);
      o_g.addColorStop(0, s_col);
      o_g.addColorStop(1, 'rgba(90, 10, 0, 0)');
      o_ctx.fillStyle = o_g;
      o_ctx.fillRect(0, 0, i_size, i_size);
    }

    const a_veins: readonly {
      readonly f_baseY: number;
      readonly f_amp: number;
      readonly f_freq: number;
      readonly f_phase: number;
      readonly f_width: number;
      readonly s_outer: string;
      readonly s_core: string;
    }[] = [
      { f_baseY: 36, f_amp: 14, f_freq: 2, f_phase: 0.4, f_width: 14, s_outer: '#ff4800', s_core: '#ffe066' },
      { f_baseY: 96, f_amp: 18, f_freq: 1, f_phase: 1.8, f_width: 18, s_outer: '#ff3300', s_core: '#ffd24d' },
      { f_baseY: 158, f_amp: 15, f_freq: 2, f_phase: 3.1, f_width: 15, s_outer: '#ff5500', s_core: '#ffeb85' },
      { f_baseY: 218, f_amp: 12, f_freq: 1, f_phase: 5.0, f_width: 13, s_outer: '#ff3d00', s_core: '#ffd95e' },
    ];

    const fn_drawWave = (
      f_baseY: number,
      f_amp: number,
      f_freq: number,
      f_phase: number,
      f_lineW: number,
      s_stroke: string,
      f_blur: number
    ): void => {
      o_ctx.save();
      o_ctx.beginPath();
      for (let i_x = -8; i_x <= i_size + 8; i_x += 6) {
        const f_t = (i_x / i_size) * Math.PI * 2 * f_freq + f_phase;
        const f_y = f_baseY + Math.sin(f_t) * f_amp;
        if (i_x === -8) {
          o_ctx.moveTo(i_x, f_y);
        } else {
          o_ctx.lineTo(i_x, f_y);
        }
      }
      o_ctx.strokeStyle = s_stroke;
      o_ctx.lineWidth = f_lineW;
      o_ctx.lineCap = 'round';
      o_ctx.shadowColor = s_stroke;
      o_ctx.shadowBlur = f_blur;
      o_ctx.stroke();
      o_ctx.restore();
    };

    for (const o_v of a_veins) {
      fn_drawWave(o_v.f_baseY, o_v.f_amp, o_v.f_freq, o_v.f_phase, o_v.f_width, o_v.s_outer, 10);
      fn_drawWave(o_v.f_baseY, o_v.f_amp, o_v.f_freq, o_v.f_phase, o_v.f_width * 0.42, o_v.s_core, 5);
    }

    o_tex.wrapU = Texture.WRAP_ADDRESSMODE;
    o_tex.wrapV = Texture.WRAP_ADDRESSMODE;
    o_tex.update();

    const o_mat = new StandardMaterial('focusar_ribbon_lava_mat', o_scene);
    o_mat.diffuseTexture = o_tex;
    o_mat.emissiveTexture = o_tex;
    o_mat.emissiveColor = new Color3(0.42, 0.12, 0.02);
    o_mat.specularColor = new Color3(0.4, 0.18, 0.05);
    o_mat.specularPower = 32;
    return o_mat;
  }

  /**
   * Builds a single soft radial-gradient plane centered at origin (billboarded toward the camera
   * per frame) so the crystal glow never shows a 3D shell edge or cuts through the crystal.
   */
  private static createCrystalGlowMesh(
    o_scene: Scene,
    sid_team: string,
    o_crystalMesh: Mesh,
    o_glowTexture: DynamicTexture
  ): Mesh | null {
    o_crystalMesh.refreshBoundingInfo(false, false);
    const o_box = o_crystalMesh.getBoundingInfo().boundingBox;
    const f_crystalHeight = Math.max(1.0, o_box.extendSize.y * 2);
    const f_crystalWidth = Math.max(0.7, Math.max(o_box.extendSize.x, o_box.extendSize.z) * 2);
    const f_size = Math.max(f_crystalHeight * 1.45, f_crystalWidth * 2.4);

    const o_glowMesh = MeshBuilder.CreatePlane(
      `focusar_crystal_glow_${sid_team}`,
      { width: f_size, height: f_size, sideOrientation: Mesh.DOUBLESIDE },
      o_scene
    );
    o_glowMesh.metadata = {
      f_centerY: o_box.center.y,
      f_cameraPull: f_crystalWidth * 0.65,
    };

    const o_glowMat = new StandardMaterial(`focusar_crystal_glow_${sid_team}_mat`, o_scene);
    o_glowMat.disableLighting = true;
    o_glowMat.diffuseColor = Color3.Black();
    o_glowMat.specularColor = Color3.Black();
    o_glowMat.emissiveColor = FocusarBuilder.getTeamGlowColor(sid_team);
    o_glowMat.opacityTexture = o_glowTexture;
    o_glowMat.alpha = 0;
    o_glowMat.alphaMode = Constants.ALPHA_ADD;
    o_glowMat.backFaceCulling = false;
    o_glowMat.disableDepthWrite = true;

    FocusarBuilder.configureAnimatedPartMesh(
      o_glowMesh,
      `focusar_crystal_glow_${sid_team}`,
      o_glowMat
    );
    return o_glowMesh;
  }

  /**
   * Builds camera-facing billboard matrices for the crystal glow positioned slightly toward
   * the camera so it never intersects the crystal geometry.
   */
  public static buildCrystalGlowMatricesForTeam(
    o_layout: IMapLayoutData,
    sid_targetTeam: string,
    f_animTime: number,
    o_config: IFocusarAnimatedPartConfig,
    o_cameraPos: Vector3,
    f_localCenterY: number,
    f_cameraPull: number,
    a_reuseBuffer: Float32Array | null
  ): IFocusarAnimatedPartBatchResult {
    const a_towers = o_layout.a_towers;
    let i_count = 0;
    for (let i_idx = 0; i_idx < a_towers.length; i_idx += 1) {
      const o_tower = a_towers[i_idx];
      if (o_tower.sid_kind !== 'focusar') {
        continue;
      }
      const sid_norm = o_tower.sid_team.startsWith('sid_')
        ? o_tower.sid_team
        : `sid_${o_tower.sid_team}`;
      if (sid_norm === sid_targetTeam) {
        i_count += 1;
      }
    }

    const i_neededFloats = i_count * 16;
    const is_bufferReallocated = !a_reuseBuffer || a_reuseBuffer.length !== i_neededFloats;
    const a_matrices = is_bufferReallocated ? new Float32Array(i_neededFloats) : a_reuseBuffer;

    if (i_count === 0) {
      return { a_matrices, i_count: 0, is_bufferReallocated };
    }

    const o_catScale = o_layout.o_objectScales?.o_focusar;
    const f_catW = o_catScale?.f_width ?? 1.0;
    const f_catH = o_catScale?.f_height ?? 1.0;

    const o_scale = FocusarBuilder.o_scratchScale;
    const o_rot = FocusarBuilder.o_scratchRot;
    const o_pos = FocusarBuilder.o_scratchPos;
    const o_dir = FocusarBuilder.o_scratchDir;
    const o_matrix = FocusarBuilder.o_scratchMatrix;

    let i_writeIdx = 0;
    for (let i_idx = 0; i_idx < a_towers.length; i_idx += 1) {
      const o_focusar = a_towers[i_idx];
      if (o_focusar.sid_kind !== 'focusar') {
        continue;
      }
      const sid_norm = o_focusar.sid_team.startsWith('sid_')
        ? o_focusar.sid_team
        : `sid_${o_focusar.sid_team}`;
      if (sid_norm !== sid_targetTeam) {
        continue;
      }

      const f_w = o_focusar.o_customScale?.f_width ?? f_catW;
      const f_h = o_focusar.o_customScale?.f_height ?? f_catH;
      const f_bobY =
        Math.sin(f_animTime * o_config.f_bobFrequency + o_config.f_bobPhase + i_writeIdx * 1.37) *
        o_config.f_bobAmplitude *
        f_h;
      const f_worldY = f_localCenterY * f_h + f_bobY;

      o_dir.set(
        o_cameraPos.x - o_focusar.o_position.f_x,
        o_cameraPos.y - f_worldY,
        o_cameraPos.z - o_focusar.o_position.f_z
      );
      const f_len = o_dir.length();
      if (f_len > 0.001) {
        o_dir.scaleInPlace(1 / f_len);
      } else {
        o_dir.set(0, 0, -1);
      }

      const f_pull = f_cameraPull * f_w;
      o_pos.set(
        o_focusar.o_position.f_x + o_dir.x * f_pull,
        f_worldY + o_dir.y * f_pull,
        o_focusar.o_position.f_z + o_dir.z * f_pull
      );
      Quaternion.FromLookDirectionLHToRef(o_dir, Vector3.UpReadOnly, o_rot);
      o_scale.set(f_w, f_h, f_w);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_writeIdx * 16);
      i_writeIdx += 1;
    }

    return { a_matrices, i_count, is_bufferReallocated };
  }

  public static buildOrbiterMatricesForTeam(
    o_layout: IMapLayoutData,
    sid_targetTeam: string,
    f_animTime: number,
    f_yawSpeed: number,
    a_reuseBuffer: Float32Array | null
  ): IFocusarAnimatedPartBatchResult {
    const a_towers = o_layout.a_towers;
    let i_focusarCount = 0;
    for (let i_idx = 0; i_idx < a_towers.length; i_idx += 1) {
      const o_tower = a_towers[i_idx];
      if (o_tower.sid_kind !== 'focusar') {
        continue;
      }
      const sid_norm = o_tower.sid_team.startsWith('sid_')
        ? o_tower.sid_team
        : `sid_${o_tower.sid_team}`;
      if (sid_norm === sid_targetTeam) {
        i_focusarCount += 1;
      }
    }

    const i_totalDiscs = i_focusarCount * I_FOCUSAR_ORBITER_COUNT;
    const i_neededFloats = i_totalDiscs * 16;
    const is_bufferReallocated = !a_reuseBuffer || a_reuseBuffer.length !== i_neededFloats;
    const a_matrices = is_bufferReallocated ? new Float32Array(i_neededFloats) : a_reuseBuffer;

    if (i_totalDiscs === 0) {
      return { a_matrices, i_count: 0, is_bufferReallocated };
    }

    const o_catScale = o_layout.o_objectScales?.o_focusar;
    const f_catW = o_catScale?.f_width ?? 1.0;
    const f_catH = o_catScale?.f_height ?? 1.0;

    const o_scale = FocusarBuilder.o_scratchScale;
    const o_rot = FocusarBuilder.o_scratchRot;
    const o_pos = FocusarBuilder.o_scratchPos;
    const o_matrix = FocusarBuilder.o_scratchMatrix;

    const f_yawDelta = f_animTime * f_yawSpeed;
    let i_writeIdx = 0;
    let i_focusarIdx = 0;

    for (let i_idx = 0; i_idx < a_towers.length; i_idx += 1) {
      const o_focusar = a_towers[i_idx];
      if (o_focusar.sid_kind !== 'focusar') {
        continue;
      }
      const sid_norm = o_focusar.sid_team.startsWith('sid_')
        ? o_focusar.sid_team
        : `sid_${o_focusar.sid_team}`;
      if (sid_norm !== sid_targetTeam) {
        continue;
      }

      const f_w = o_focusar.o_customScale?.f_width ?? f_catW;
      const f_h = o_focusar.o_customScale?.f_height ?? f_catH;
      const f_baseYaw = (o_focusar.f_rotY ?? 0) + f_yawDelta;
      const f_focusarPhase = i_focusarIdx * 1.13;

      o_scale.set(f_w, f_h, f_w);
      for (let i_slot = 0; i_slot < I_FOCUSAR_ORBITER_COUNT; i_slot += 1) {
        const o_slotBob = A_ORBITER_SLOT_BOB[i_slot];
        const f_bobY =
          Math.sin(f_animTime * o_slotBob.f_freq + o_slotBob.f_phase + f_focusarPhase) *
          o_slotBob.f_amp *
          f_h;
        const f_discYaw = f_baseYaw + i_slot * F_ORBITER_STEP_RAD;

        Quaternion.RotationYawPitchRollToRef(f_discYaw, 0, 0, o_rot);
        o_pos.set(o_focusar.o_position.f_x, f_bobY, o_focusar.o_position.f_z);
        Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
        o_matrix.copyToArray(a_matrices, i_writeIdx * 16);
        i_writeIdx += 1;
      }
      i_focusarIdx += 1;
    }

    return { a_matrices, i_count: i_totalDiscs, is_bufferReallocated };
  }

  private static configureAnimatedPartMesh(
    o_mesh: Mesh,
    s_name: string,
    o_material: Mesh['material']
  ): void {
    o_mesh.name = s_name;
    o_mesh.material = o_material;
    o_mesh.isPickable = false;
    o_mesh.receiveShadows = false;
    o_mesh.alwaysSelectAsActiveMesh = true;
    o_mesh.setEnabled(false);
    o_mesh.freezeWorldMatrix();
  }

  public static buildAnimatedPartMatricesForTeam(
    o_layout: IMapLayoutData,
    sid_targetTeam: string,
    f_animTime: number,
    o_config: IFocusarAnimatedPartConfig,
    a_reuseBuffer: Float32Array | null
  ): IFocusarAnimatedPartBatchResult {
    const a_towers = o_layout.a_towers;
    let i_count = 0;
    for (let i_idx = 0; i_idx < a_towers.length; i_idx += 1) {
      const o_tower = a_towers[i_idx];
      if (o_tower.sid_kind !== 'focusar') {
        continue;
      }
      const sid_norm = o_tower.sid_team.startsWith('sid_')
        ? o_tower.sid_team
        : `sid_${o_tower.sid_team}`;
      if (sid_norm === sid_targetTeam) {
        i_count += 1;
      }
    }

    const i_neededFloats = i_count * 16;
    const is_bufferReallocated = !a_reuseBuffer || a_reuseBuffer.length !== i_neededFloats;
    const a_matrices = is_bufferReallocated ? new Float32Array(i_neededFloats) : a_reuseBuffer;

    if (i_count === 0) {
      return { a_matrices, i_count: 0, is_bufferReallocated };
    }

    const o_catScale = o_layout.o_objectScales?.o_focusar;
    const f_catW = o_catScale?.f_width ?? 1.0;
    const f_catH = o_catScale?.f_height ?? 1.0;

    const o_scale = FocusarBuilder.o_scratchScale;
    const o_rot = FocusarBuilder.o_scratchRot;
    const o_pos = FocusarBuilder.o_scratchPos;
    const o_matrix = FocusarBuilder.o_scratchMatrix;

    const f_yawDelta = f_animTime * o_config.f_yawSpeed;
    let i_writeIdx = 0;

    for (let i_idx = 0; i_idx < a_towers.length; i_idx += 1) {
      const o_focusar = a_towers[i_idx];
      if (o_focusar.sid_kind !== 'focusar') {
        continue;
      }
      const sid_norm = o_focusar.sid_team.startsWith('sid_')
        ? o_focusar.sid_team
        : `sid_${o_focusar.sid_team}`;
      if (sid_norm !== sid_targetTeam) {
        continue;
      }

      const f_w = o_focusar.o_customScale?.f_width ?? f_catW;
      const f_h = o_focusar.o_customScale?.f_height ?? f_catH;
      const f_bobY =
        Math.sin(f_animTime * o_config.f_bobFrequency + o_config.f_bobPhase + i_writeIdx * 1.37) *
        o_config.f_bobAmplitude *
        f_h;

      o_scale.set(f_w, f_h, f_w);
      Quaternion.RotationYawPitchRollToRef((o_focusar.f_rotY ?? 0) + f_yawDelta, 0, 0, o_rot);
      o_pos.set(o_focusar.o_position.f_x, f_bobY, o_focusar.o_position.f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_writeIdx * 16);
      i_writeIdx += 1;
    }

    return { a_matrices, i_count, is_bufferReallocated };
  }

  /**
   * Builds a lightweight shadow-only proxy (~24 triangles) hidden from the main camera via layerMask.
   */
  public static createShadowProxyMesh(o_scene: Scene, o_layout: IMapLayoutData): Mesh | null {
    const o_base = MeshBuilder.CreateCylinder(
      'focusar_shadow_proto_base',
      { diameterTop: 3.4, diameterBottom: 5.2, height: 6.4, tessellation: 6 },
      o_scene
    );
    o_base.position.y = 3.2;
    o_base.bakeCurrentTransformIntoVertices();

    const o_spire = MeshBuilder.CreateCylinder(
      'focusar_shadow_proto_spire',
      { diameterTop: 0.3, diameterBottom: 3.6, height: 5.5, tessellation: 6 },
      o_scene
    );
    o_spire.position.y = 9.0;
    o_spire.bakeCurrentTransformIntoVertices();

    const o_shadowProxy = Mesh.MergeMeshes([o_base, o_spire], true, true, undefined, false, false);
    if (!o_shadowProxy) {
      return null;
    }

    o_shadowProxy.name = 'focusar_shadow_proxy';
    o_shadowProxy.isPickable = false;
    o_shadowProxy.receiveShadows = false;
    o_shadowProxy.layerMask = I_SHADOW_ONLY_LAYER_MASK;

    const o_proxyMat = new StandardMaterial('focusar_shadow_proxy_mat', o_scene);
    o_proxyMat.disableLighting = true;
    o_proxyMat.freeze();
    o_shadowProxy.material = o_proxyMat;
    o_shadowProxy.alwaysSelectAsActiveMesh = true;
    o_shadowProxy.freezeWorldMatrix();

    const o_batch = FocusarBuilder.buildAllBatch(o_layout);
    FocusarBuilder.applyMatrices(o_shadowProxy, o_batch.a_matrices, o_batch.a_positions.length);
    return o_shadowProxy;
  }

  public static buildBatchForTeam(
    o_layout: IMapLayoutData,
    sid_targetTeam: string
  ): ITowerInstanceBatch {
    const a_focusars = o_layout.a_towers.filter((o_tower) => {
      if (o_tower.sid_kind !== 'focusar') {
        return false;
      }
      const sid_norm = o_tower.sid_team.startsWith('sid_')
        ? o_tower.sid_team
        : `sid_${o_tower.sid_team}`;
      return sid_norm === sid_targetTeam;
    });
    return FocusarBuilder.buildBatchFromFocusars(o_layout, a_focusars);
  }

  public static buildAllBatch(o_layout: IMapLayoutData): ITowerInstanceBatch {
    const a_focusars = o_layout.a_towers.filter((o_tower) => o_tower.sid_kind === 'focusar');
    return FocusarBuilder.buildBatchFromFocusars(o_layout, a_focusars);
  }

  private static buildBatchFromFocusars(
    o_layout: IMapLayoutData,
    a_focusars: IMapLayoutData['a_towers']
  ): ITowerInstanceBatch {
    const a_matrices = new Float32Array(a_focusars.length * 16);
    const a_positions: IChunkedInstancePosition[] = new Array<IChunkedInstancePosition>(
      a_focusars.length
    );

    if (a_focusars.length === 0) {
      return { a_matrices, a_positions };
    }

    const o_catScale = o_layout.o_objectScales?.o_focusar;
    const f_catW = o_catScale?.f_width ?? 1.0;
    const f_catH = o_catScale?.f_height ?? 1.0;

    const o_scale = new Vector3();
    const o_rot = Quaternion.Identity();
    const o_pos = new Vector3();
    const o_matrix = new Matrix();

    for (let i_idx = 0; i_idx < a_focusars.length; i_idx++) {
      const o_focusar = a_focusars[i_idx];
      const f_w = o_focusar.o_customScale?.f_width ?? f_catW;
      const f_h = o_focusar.o_customScale?.f_height ?? f_catH;
      o_scale.set(f_w, f_h, f_w);
      Quaternion.RotationYawPitchRollToRef(o_focusar.f_rotY ?? 0, 0, 0, o_rot);
      o_pos.set(o_focusar.o_position.f_x, 0, o_focusar.o_position.f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_idx * 16);
      a_positions[i_idx] = { f_x: o_focusar.o_position.f_x, f_z: o_focusar.o_position.f_z };
    }

    return { a_matrices, a_positions };
  }

  public static applyMatrices(
    o_focusarMesh: Mesh,
    a_matrices: Float32Array,
    i_count: number
  ): void {
    if (i_count === 0) {
      o_focusarMesh.thinInstanceCount = 0;
      o_focusarMesh.setEnabled(false);
      return;
    }
    o_focusarMesh.setEnabled(true);
    o_focusarMesh.unfreezeWorldMatrix();
    o_focusarMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_focusarMesh.thinInstanceCount = i_count;
    o_focusarMesh.computeWorldMatrix(true);
    o_focusarMesh.freezeWorldMatrix();
  }

  public static updateInstances(o_focusarMesh: Mesh, o_layout: IMapLayoutData): void {
    const o_batch = FocusarBuilder.buildAllBatch(o_layout);
    FocusarBuilder.applyMatrices(o_focusarMesh, o_batch.a_matrices, o_batch.a_positions.length);
  }
}
