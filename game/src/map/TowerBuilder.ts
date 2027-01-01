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

const S_TOWER_MODEL_ROOT_URL = '/assets/models/buildings/faction_humans/';
const S_TOWER_MODEL_FILE_NAME = 'Defense_Tower_1.glb';
export const F_TOWER_TARGET_HEIGHT = 4.9;
const F_TOWER_ROOF_MIN_Y_RATIO = 0.64;
const I_SHADOW_ONLY_LAYER_MASK = 0x20000000;
const I_TOWER_CHUNK_GRID_DIVISIONS = 6;
export const A_TOWER_TEAM_IDS: readonly string[] = ['sid_blue', 'sid_red', 'sid_green'];

export interface ITowerInstanceBatch {
  readonly a_matrices: Float32Array;
  readonly a_positions: IChunkedInstancePosition[];
}

/**
 * Builds and updates lane outpost towers (chunked GLB with procedural fallback + lightweight shadow proxy)
 * and tower vision rings.
 */
export class TowerBuilder {
  public static createMesh(o_scene: Scene, o_layout: IMapLayoutData): Mesh | null {
    const o_body = MeshBuilder.CreateCylinder(
      'tower_proto_body',
      { diameterTop: 1.5, diameterBottom: 2.0, height: 3.4, tessellation: 8 },
      o_scene
    );
    o_body.position.y = 1.7;
    o_body.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_body, 0.72, 0.72, 0.75);

    const o_crown = MeshBuilder.CreateCylinder(
      'tower_proto_crown',
      { diameterTop: 0.25, diameterBottom: 2.1, height: 1.5, tessellation: 8 },
      o_scene
    );
    o_crown.position.y = 4.15;
    o_crown.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_crown, 1, 1, 1);

    const o_towerProto = Mesh.MergeMeshes([o_body, o_crown], true, true, undefined, false, false);
    if (!o_towerProto) {
      return null;
    }

    o_towerProto.name = 'outpost_towers';
    o_towerProto.isPickable = false;
    o_towerProto.receiveShadows = false;

    const o_towerMat = new StandardMaterial('tower_mat', o_scene);
    o_towerMat.diffuseColor = Color3.White();
    o_towerMat.specularColor = new Color3(0.1, 0.1, 0.1);
    o_towerMat.freeze();
    o_towerProto.material = o_towerMat;
    o_towerProto.alwaysSelectAsActiveMesh = true;
    o_towerProto.freezeWorldMatrix();

    TowerBuilder.updateInstances(o_towerProto, o_layout);
    return o_towerProto;
  }

  public static createTeamChunkLayers(
    o_scene: Scene,
    o_layout: IMapLayoutData
  ): Map<string, ChunkedThinInstanceLayer> {
    const o_layers = new Map<string, ChunkedThinInstanceLayer>();
    for (const sid_team of A_TOWER_TEAM_IDS) {
      const o_proto = TowerBuilder.createMesh(o_scene, o_layout);
      if (!o_proto) {
        continue;
      }
      o_proto.name = `outpost_towers_${sid_team}`;
      const o_layer = new ChunkedThinInstanceLayer(o_proto, {
        f_halfMap: o_layout.f_halfMap,
        i_gridDivisions: I_TOWER_CHUNK_GRID_DIVISIONS,
        s_chunkNamePrefix: `tower_chunk_${sid_team}`,
        is_pickable: false,
        is_receiveShadows: false,
      });
      const o_batch = TowerBuilder.buildOutpostBatchForTeam(o_layout, sid_team);
      o_layer.updateInstances(o_batch.a_matrices, o_batch.a_positions);
      o_layers.set(sid_team, o_layer);
    }
    return o_layers;
  }

  public static async loadTeamPrototypeMeshes(
    o_scene: Scene,
    fn_onProgress?: GlbProgressCallback
  ): Promise<Map<string, Mesh> | null> {
    const o_blueProto = await TowerBuilder.loadPrototypeMesh(o_scene, fn_onProgress);
    if (!o_blueProto) {
      return null;
    }

    const o_result = new Map<string, Mesh>();
    const f_roofMinY = F_TOWER_TARGET_HEIGHT * F_TOWER_ROOF_MIN_Y_RATIO;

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
        f_satScale: 1.0,
        f_lightScale: 1.0,
        is_recolorWindows: false,
      },
      {
        sid_team: 'sid_red',
        f_hueDeg: 4,
        f_satScale: 1.08,
        f_lightScale: 1.0,
        is_recolorWindows: true,
      },
      {
        sid_team: 'sid_green',
        f_hueDeg: 132,
        f_satScale: 1.02,
        f_lightScale: 0.96,
        is_recolorWindows: true,
      },
    ];

    // Generate all team materials from the untouched base prototype before replacing sid_blue's material.
    const o_teamMaterials = new Map<string, Awaited<ReturnType<typeof TextureTeamRecolorHelper.createRoofRecoloredMaterial>>>();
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
          s_materialName: `tower_roof_${o_variant.sid_team}_mat`,
        }
      );
      o_teamMaterials.set(o_variant.sid_team, o_mat);
    }

    o_blueProto.name = 'outpost_towers_sid_blue';
    const o_blueMat = o_teamMaterials.get('sid_blue');
    if (o_blueMat) {
      o_blueProto.material = o_blueMat;
    }
    o_result.set('sid_blue', o_blueProto);

    for (const o_variant of a_variants) {
      if (o_variant.sid_team === 'sid_blue') {
        continue;
      }
      const o_clone = o_blueProto.clone(`outpost_towers_${o_variant.sid_team}`, null, true);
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

  public static createChunkLayer(
    o_scene: Scene,
    o_layout: IMapLayoutData
  ): ChunkedThinInstanceLayer | null {
    const o_towerProto = TowerBuilder.createMesh(o_scene, o_layout);
    if (!o_towerProto) {
      return null;
    }

    const o_layer = new ChunkedThinInstanceLayer(o_towerProto, {
      f_halfMap: o_layout.f_halfMap,
      i_gridDivisions: I_TOWER_CHUNK_GRID_DIVISIONS,
      s_chunkNamePrefix: 'tower_chunk',
      is_pickable: false,
      is_receiveShadows: false,
    });
    const o_batch = TowerBuilder.buildOutpostBatch(o_layout);
    o_layer.updateInstances(o_batch.a_matrices, o_batch.a_positions);
    return o_layer;
  }

  public static async loadPrototypeMesh(
    o_scene: Scene,
    fn_onProgress?: GlbProgressCallback
  ): Promise<Mesh | null> {
    const o_towerProto = await GlbModelLoader.loadNormalizedPrototype(o_scene, {
      s_rootUrl: S_TOWER_MODEL_ROOT_URL,
      s_fileName: S_TOWER_MODEL_FILE_NAME,
      s_meshName: 'outpost_towers',
      f_targetHeight: F_TOWER_TARGET_HEIGHT,
      is_pickable: false,
      fn_onProgress,
    });
    if (!o_towerProto) {
      return null;
    }

    o_towerProto.receiveShadows = false;
    return o_towerProto;
  }

  /**
   * Builds a lightweight shadow-only proxy (~24 triangles) hidden from the main camera via layerMask.
   */
  public static createShadowProxyMesh(o_scene: Scene, o_layout: IMapLayoutData): Mesh | null {
    const o_body = MeshBuilder.CreateCylinder(
      'tower_shadow_proto_body',
      { diameterTop: 1.35, diameterBottom: 1.75, height: 3.3, tessellation: 6 },
      o_scene
    );
    o_body.position.y = 1.65;
    o_body.bakeCurrentTransformIntoVertices();

    const o_roof = MeshBuilder.CreateCylinder(
      'tower_shadow_proto_roof',
      { diameterTop: 0.12, diameterBottom: 1.85, height: 1.55, tessellation: 6 },
      o_scene
    );
    o_roof.position.y = 4.05;
    o_roof.bakeCurrentTransformIntoVertices();

    const o_shadowProxy = Mesh.MergeMeshes([o_body, o_roof], true, true, undefined, false, false);
    if (!o_shadowProxy) {
      return null;
    }

    o_shadowProxy.name = 'tower_shadow_proxy';
    o_shadowProxy.isPickable = false;
    o_shadowProxy.receiveShadows = false;
    o_shadowProxy.layerMask = I_SHADOW_ONLY_LAYER_MASK;

    const o_proxyMat = new StandardMaterial('tower_shadow_proxy_mat', o_scene);
    o_proxyMat.disableLighting = true;
    o_proxyMat.freeze();
    o_shadowProxy.material = o_proxyMat;
    o_shadowProxy.alwaysSelectAsActiveMesh = true;
    o_shadowProxy.freezeWorldMatrix();

    const o_batch = TowerBuilder.buildOutpostBatch(o_layout);
    TowerBuilder.applyMatrices(o_shadowProxy, o_batch.a_matrices, o_batch.a_positions.length);
    return o_shadowProxy;
  }

  public static buildOutpostBatchForTeam(
    o_layout: IMapLayoutData,
    sid_targetTeam: string
  ): ITowerInstanceBatch {
    const a_towers = o_layout.a_towers.filter((o_tower) => {
      if (o_tower.sid_kind === 'focusar') {
        return false;
      }
      const sid_norm = o_tower.sid_team.startsWith('sid_')
        ? o_tower.sid_team
        : `sid_${o_tower.sid_team}`;
      return sid_norm === sid_targetTeam;
    });
    return TowerBuilder.buildBatchFromTowers(o_layout, a_towers);
  }

  public static buildOutpostBatch(o_layout: IMapLayoutData): ITowerInstanceBatch {
    const a_towers = o_layout.a_towers.filter((o_tower) => o_tower.sid_kind !== 'focusar');
    return TowerBuilder.buildBatchFromTowers(o_layout, a_towers);
  }

  private static buildBatchFromTowers(
    o_layout: IMapLayoutData,
    a_towers: IMapLayoutData['a_towers']
  ): ITowerInstanceBatch {
    const a_matrices = new Float32Array(a_towers.length * 16);
    const a_positions: IChunkedInstancePosition[] = new Array<IChunkedInstancePosition>(
      a_towers.length
    );

    if (a_towers.length === 0) {
      return { a_matrices, a_positions };
    }

    const o_catScale = o_layout.o_objectScales?.o_tower ?? o_layout.o_objectScales?.towers;
    const f_catW = o_catScale?.f_width ?? 1.0;
    const f_catH = o_catScale?.f_height ?? 1.0;

    const o_scale = new Vector3();
    const o_rot = Quaternion.Identity();
    const o_pos = new Vector3();
    const o_matrix = new Matrix();

    for (let i_idx = 0; i_idx < a_towers.length; i_idx++) {
      const o_tower = a_towers[i_idx];
      const f_w = o_tower.o_customScale?.f_width ?? f_catW;
      const f_h = o_tower.o_customScale?.f_height ?? f_catH;
      o_scale.set(f_w, f_h, f_w);
      Quaternion.RotationYawPitchRollToRef(o_tower.f_rotY ?? 0, 0, 0, o_rot);
      o_pos.set(o_tower.o_position.f_x, 0, o_tower.o_position.f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_idx * 16);
      a_positions[i_idx] = { f_x: o_tower.o_position.f_x, f_z: o_tower.o_position.f_z };
    }

    return { a_matrices, a_positions };
  }

  public static applyMatrices(
    o_towerMesh: Mesh,
    a_matrices: Float32Array,
    i_towerCount: number
  ): void {
    if (i_towerCount === 0) {
      o_towerMesh.thinInstanceCount = 0;
      o_towerMesh.setEnabled(false);
      return;
    }
    o_towerMesh.setEnabled(true);
    o_towerMesh.unfreezeWorldMatrix();
    o_towerMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_towerMesh.thinInstanceCount = i_towerCount;
    o_towerMesh.computeWorldMatrix(true);
    o_towerMesh.freezeWorldMatrix();
  }

  public static updateInstances(o_towerMesh: Mesh, o_layout: IMapLayoutData): void {
    const o_batch = TowerBuilder.buildOutpostBatch(o_layout);
    TowerBuilder.applyMatrices(o_towerMesh, o_batch.a_matrices, o_batch.a_positions.length);
  }

  public static buildVisionRings(o_scene: Scene, o_layout: IMapLayoutData): Mesh {
    const o_mat = new StandardMaterial('tower_vision_mat', o_scene);
    o_mat.emissiveColor = Color3.White();
    o_mat.diffuseColor = Color3.White();
    o_mat.specularColor = Color3.Black();
    o_mat.disableLighting = true;
    o_mat.alpha = 0.55;
    o_mat.freeze();

    const o_visionMesh = MeshBuilder.CreateTorus(
      'tower_vision_ring',
      { diameter: 2, thickness: 0.06, tessellation: 48 },
      o_scene
    );
    o_visionMesh.material = o_mat;
    o_visionMesh.isPickable = false;
    o_visionMesh.alwaysSelectAsActiveMesh = true;
    o_visionMesh.setEnabled(false);

    TowerBuilder.updateVisionInstances(o_visionMesh, o_layout);
    return o_visionMesh;
  }

  public static updateVisionInstances(o_visionMesh: Mesh, o_layout: IMapLayoutData): void {
    const a_towers = o_layout.a_towers;
    if (a_towers.length === 0) {
      o_visionMesh.thinInstanceCount = 0;
      return;
    }

    const f_defaultTowerRadius = o_layout.o_objectScales?.o_tower?.f_visionRadius ?? 14;
    const f_defaultFocusarRadius = o_layout.o_objectScales?.o_focusar?.f_visionRadius ?? 16;
    const a_matrices = new Float32Array(a_towers.length * 16);
    const a_colors = new Float32Array(a_towers.length * 4);
    const o_scale = new Vector3(1, 1, 1);
    const o_rot = Quaternion.Identity();
    const o_pos = new Vector3();
    const o_mat = new Matrix();

    for (let i_idx = 0; i_idx < a_towers.length; i_idx++) {
      const o_tower = a_towers[i_idx];
      const f_defaultRadius =
        o_tower.sid_kind === 'focusar' ? f_defaultFocusarRadius : f_defaultTowerRadius;
      const f_radius = o_tower.o_customScale?.f_visionRadius ?? f_defaultRadius;
      o_scale.set(f_radius, 1, f_radius);
      o_pos.set(o_tower.o_position.f_x, 0.06, o_tower.o_position.f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_mat);
      o_mat.copyToArray(a_matrices, i_idx * 16);

      const i_colorOffset = i_idx * 4;
      a_colors[i_colorOffset] = o_tower.o_color.f_r;
      a_colors[i_colorOffset + 1] = o_tower.o_color.f_g;
      a_colors[i_colorOffset + 2] = o_tower.o_color.f_b;
      a_colors[i_colorOffset + 3] = 1;
    }

    o_visionMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_visionMesh.thinInstanceSetBuffer('color', a_colors, 4, false);
    o_visionMesh.thinInstanceCount = a_towers.length;
  }
}
