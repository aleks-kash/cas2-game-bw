import '@babylonjs/core/Meshes/thinInstanceMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { GlbModelLoader, GlbProgressCallback } from '../core/GlbModelLoader';
import { TextureTeamRecolorHelper } from '../core/TextureTeamRecolorHelper';
import { ChunkedThinInstanceLayer, IChunkedInstancePosition } from './ChunkedThinInstanceLayer';
import { IMapLayoutData } from './MapLayout';
import { MeshColorHelper } from './MeshColorHelper';
import { A_TOWER_TEAM_IDS, ITowerInstanceBatch } from './TowerBuilder';

const S_FOCUSAR_MODEL_ROOT_URL = '/assets/models/buildings/faction_humans/';
const S_FOCUSAR_MODEL_FILE_NAME = 'Mage_Tower.glb';
export const F_FOCUSAR_TARGET_HEIGHT = 12.1;
const F_FOCUSAR_ROOF_MIN_Y_RATIO = 0.42;
const I_SHADOW_ONLY_LAYER_MASK = 0x20000000;
const I_FOCUSAR_CHUNK_GRID_DIVISIONS = 4;

/**
 * Builds and updates Focusar (main mage tower) buildings with per-faction GLB models,
 * chunked frustum culling, procedural fallback, and a lightweight shadow proxy.
 */
export class FocusarBuilder {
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
  ): Promise<Map<string, Mesh> | null> {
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
    const o_result = new Map<string, Mesh>();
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

    const o_blueMat = o_teamMaterials.get('sid_blue');
    if (o_blueMat) {
      o_blueProto.material = o_blueMat;
    }
    o_result.set('sid_blue', o_blueProto);

    for (const o_variant of a_variants) {
      if (o_variant.sid_team === 'sid_blue') {
        continue;
      }
      const o_clone = o_blueProto.clone(`focusar_towers_${o_variant.sid_team}`, null, true);
      if (!o_clone) {
        continue;
      }
      o_clone.receiveShadows = false;
      const o_recoloredMat = o_teamMaterials.get(o_variant.sid_team);
      if (o_recoloredMat) {
        o_clone.material = o_recoloredMat;
      }
      o_result.set(o_variant.sid_team, o_clone);
    }

    return o_result;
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
