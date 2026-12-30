import '@babylonjs/core/Meshes/thinInstanceMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { GlbModelLoader, GlbProgressCallback } from '../core/GlbModelLoader';
import { ChunkedThinInstanceLayer } from './ChunkedThinInstanceLayer';
import { IMapLayoutData } from './MapLayout';
import { MeshColorHelper } from './MeshColorHelper';

const S_TREE_MODEL_ROOT_URL = '/assets/models/landscape/';
const S_TREE_MODEL_FILE_NAME = 'Pine_Tree_1.glb';
const F_TREE_TARGET_HEIGHT = 4.85;
const I_SHADOW_ONLY_LAYER_MASK = 0x20000000;
const I_TREE_CHUNK_GRID_DIVISIONS = 6;

/**
 * Builds and updates instanced trees and rocks from MapLayout data, plus procedural grass tufts.
 */
export class VegetationScatterer {
  public static createTreeMesh(o_scene: Scene, o_layoutData: IMapLayoutData): Mesh | null {
    const o_trunk = MeshBuilder.CreateCylinder(
      'tree_proto_trunk',
      { diameterTop: 0.4, diameterBottom: 0.65, height: 1.8, tessellation: 5 },
      o_scene
    );
    o_trunk.position.y = 0.9;
    o_trunk.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_trunk, 0.44, 0.29, 0.18);

    const o_crownLower = MeshBuilder.CreateCylinder(
      'tree_proto_crown_lower',
      { diameterTop: 0.5, diameterBottom: 2.6, height: 2.3, tessellation: 6 },
      o_scene
    );
    o_crownLower.position.y = 2.55;
    o_crownLower.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_crownLower, 0.19, 0.48, 0.21);

    const o_crownUpper = MeshBuilder.CreateCylinder(
      'tree_proto_crown_upper',
      { diameterTop: 0.1, diameterBottom: 1.9, height: 1.9, tessellation: 6 },
      o_scene
    );
    o_crownUpper.position.y = 3.9;
    o_crownUpper.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_crownUpper, 0.24, 0.56, 0.25);

    const o_treeProto = Mesh.MergeMeshes(
      [o_trunk, o_crownLower, o_crownUpper],
      true,
      true,
      undefined,
      false,
      false
    );
    if (!o_treeProto) {
      return null;
    }

    o_treeProto.name = 'trees_instanced';
    o_treeProto.isPickable = false;
    o_treeProto.receiveShadows = false;

    const o_treeMat = new StandardMaterial('tree_mat', o_scene);
    o_treeMat.diffuseColor = Color3.White();
    o_treeMat.specularColor = Color3.Black();
    o_treeMat.freeze();
    o_treeProto.material = o_treeMat;
    o_treeProto.alwaysSelectAsActiveMesh = true;
    o_treeProto.freezeWorldMatrix();

    VegetationScatterer.updateTrees(o_treeProto, o_layoutData);
    return o_treeProto;
  }

  public static createTreeChunkLayer(
    o_scene: Scene,
    o_layoutData: IMapLayoutData
  ): ChunkedThinInstanceLayer | null {
    const o_treeProto = VegetationScatterer.createTreeMesh(o_scene, o_layoutData);
    if (!o_treeProto) {
      return null;
    }

    const o_layer = new ChunkedThinInstanceLayer(o_treeProto, {
      f_halfMap: o_layoutData.f_halfMap,
      i_gridDivisions: I_TREE_CHUNK_GRID_DIVISIONS,
      s_chunkNamePrefix: 'tree_chunk',
      is_pickable: false,
      is_receiveShadows: false,
    });
    const a_matrices = VegetationScatterer.buildTreeMatrices(o_layoutData);
    o_layer.updateInstances(a_matrices, o_layoutData.a_trees);
    return o_layer;
  }

  public static async loadTreePrototypeMesh(
    o_scene: Scene,
    fn_onProgress?: GlbProgressCallback
  ): Promise<Mesh | null> {
    const o_treeProto = await GlbModelLoader.loadNormalizedPrototype(o_scene, {
      s_rootUrl: S_TREE_MODEL_ROOT_URL,
      s_fileName: S_TREE_MODEL_FILE_NAME,
      s_meshName: 'trees_instanced',
      f_targetHeight: F_TREE_TARGET_HEIGHT,
      is_pickable: false,
      fn_onProgress,
    });
    if (!o_treeProto) {
      return null;
    }

    o_treeProto.receiveShadows = false;
    return o_treeProto;
  }

  public static async loadTreeModelMesh(
    o_scene: Scene,
    o_layoutData: IMapLayoutData,
    fn_onProgress?: GlbProgressCallback
  ): Promise<Mesh | null> {
    const o_treeProto = await VegetationScatterer.loadTreePrototypeMesh(o_scene, fn_onProgress);
    if (!o_treeProto) {
      return null;
    }

    VegetationScatterer.updateTrees(o_treeProto, o_layoutData);
    return o_treeProto;
  }

  /**
   * Builds a lightweight shadow-only proxy (~24 triangles) hidden from the main camera via layerMask.
   */
  public static createTreeShadowProxyMesh(
    o_scene: Scene,
    o_layoutData: IMapLayoutData
  ): Mesh | null {
    const o_trunk = MeshBuilder.CreateCylinder(
      'tree_shadow_proto_trunk',
      { diameterTop: 0.35, diameterBottom: 0.55, height: 1.6, tessellation: 4 },
      o_scene
    );
    o_trunk.position.y = 0.8;
    o_trunk.bakeCurrentTransformIntoVertices();

    const o_crown = MeshBuilder.CreateCylinder(
      'tree_shadow_proto_crown',
      { diameterTop: 0.08, diameterBottom: 2.1, height: 3.3, tessellation: 6 },
      o_scene
    );
    o_crown.position.y = 3.05;
    o_crown.bakeCurrentTransformIntoVertices();

    const o_shadowProxy = Mesh.MergeMeshes(
      [o_trunk, o_crown],
      true,
      true,
      undefined,
      false,
      false
    );
    if (!o_shadowProxy) {
      return null;
    }

    o_shadowProxy.name = 'tree_shadow_proxy';
    o_shadowProxy.isPickable = false;
    o_shadowProxy.receiveShadows = false;
    o_shadowProxy.layerMask = I_SHADOW_ONLY_LAYER_MASK;

    const o_proxyMat = new StandardMaterial('tree_shadow_proxy_mat', o_scene);
    o_proxyMat.disableLighting = true;
    o_proxyMat.freeze();
    o_shadowProxy.material = o_proxyMat;
    o_shadowProxy.alwaysSelectAsActiveMesh = true;
    o_shadowProxy.freezeWorldMatrix();

    VegetationScatterer.updateTrees(o_shadowProxy, o_layoutData);
    return o_shadowProxy;
  }

  public static buildTreeMatrices(o_layoutData: IMapLayoutData): Float32Array {
    const a_trees = o_layoutData.a_trees;
    const a_matrices = new Float32Array(a_trees.length * 16);
    if (a_trees.length === 0) {
      return a_matrices;
    }

    const o_catScale = o_layoutData.o_objectScales?.trees;
    const f_catW = o_catScale?.f_width ?? 1.0;
    const f_catH = o_catScale?.f_height ?? 1.0;

    const o_scale = new Vector3();
    const o_rot = new Quaternion();
    const o_pos = new Vector3();
    const o_matrix = new Matrix();

    for (let i_idx = 0; i_idx < a_trees.length; i_idx++) {
      const o_tree = a_trees[i_idx];
      const f_w = o_tree.o_customScale?.f_width ?? f_catW;
      const f_h = o_tree.o_customScale?.f_height ?? f_catH;
      o_scale.set(o_tree.f_scale * f_w, o_tree.f_scaleY * f_h, o_tree.f_scale * f_w);
      Quaternion.RotationYawPitchRollToRef(o_tree.f_rotY, 0, 0, o_rot);
      o_pos.set(o_tree.f_x, 0, o_tree.f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_idx * 16);
    }

    return a_matrices;
  }

  public static applyTreeMatrices(
    o_treeMesh: Mesh,
    a_matrices: Float32Array,
    i_treeCount: number
  ): void {
    if (i_treeCount === 0) {
      o_treeMesh.thinInstanceCount = 0;
      o_treeMesh.setEnabled(false);
      return;
    }
    o_treeMesh.setEnabled(true);
    o_treeMesh.unfreezeWorldMatrix();
    o_treeMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_treeMesh.thinInstanceCount = i_treeCount;
    o_treeMesh.computeWorldMatrix(true);
    o_treeMesh.freezeWorldMatrix();
  }

  public static updateTrees(o_treeMesh: Mesh, o_layoutData: IMapLayoutData): void {
    const a_matrices = VegetationScatterer.buildTreeMatrices(o_layoutData);
    VegetationScatterer.applyTreeMatrices(o_treeMesh, a_matrices, o_layoutData.a_trees.length);
  }

  public static createRockMesh(o_scene: Scene, o_layoutData: IMapLayoutData): Mesh {
    const o_rockProto = MeshBuilder.CreateIcoSphere(
      'rock_proto',
      { radius: 0.75, subdivisions: 1, flat: true },
      o_scene
    );
    o_rockProto.name = 'rocks_instanced';
    o_rockProto.isPickable = false;

    const o_rockMat = new StandardMaterial('rock_mat', o_scene);
    o_rockMat.diffuseColor = new Color3(0.50, 0.51, 0.50);
    o_rockMat.specularColor = Color3.Black();
    o_rockMat.freeze();
    o_rockProto.material = o_rockMat;
    o_rockProto.alwaysSelectAsActiveMesh = true;
    o_rockProto.freezeWorldMatrix();

    VegetationScatterer.updateRocks(o_rockProto, o_layoutData);
    return o_rockProto;
  }

  public static updateRocks(o_rockMesh: Mesh, o_layoutData: IMapLayoutData): void {
    const a_rocks = o_layoutData.a_rocks;
    if (a_rocks.length === 0) {
      o_rockMesh.thinInstanceCount = 0;
      o_rockMesh.setEnabled(false);
      return;
    }
    o_rockMesh.setEnabled(true);

    const o_catScale = o_layoutData.o_objectScales?.rocks;
    const f_catW = o_catScale?.f_width ?? 1.0;
    const f_catH = o_catScale?.f_height ?? 1.0;

    const a_matrices = new Float32Array(a_rocks.length * 16);
    const o_scale = new Vector3();
    const o_rot = new Quaternion();
    const o_pos = new Vector3();
    const o_matrix = new Matrix();

    for (let i_idx = 0; i_idx < a_rocks.length; i_idx++) {
      const o_rock = a_rocks[i_idx];
      const f_w = o_rock.o_customScale?.f_width ?? f_catW;
      const f_h = o_rock.o_customScale?.f_height ?? f_catH;
      o_scale.set(o_rock.f_scaleX * f_w, o_rock.f_scaleY * f_h, o_rock.f_scaleZ * f_w);
      Quaternion.RotationYawPitchRollToRef(o_rock.f_rotY, 0, 0, o_rot);
      o_pos.set(o_rock.f_x, o_rock.f_scaleY * f_h * 0.28, o_rock.f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_idx * 16);
    }

    o_rockMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_rockMesh.thinInstanceCount = a_rocks.length;
  }

  public static createGrassMesh(o_scene: Scene, o_layoutData: IMapLayoutData): Mesh | null {
    const o_bladeA = MeshBuilder.CreatePlane('grass_blade_a', { width: 0.7, height: 0.45 }, o_scene);
    o_bladeA.position.y = 0.22;
    o_bladeA.bakeCurrentTransformIntoVertices();

    const o_bladeB = MeshBuilder.CreatePlane('grass_blade_b', { width: 0.7, height: 0.45 }, o_scene);
    o_bladeB.position.y = 0.22;
    o_bladeB.rotation.y = Math.PI * 0.5;
    o_bladeB.bakeCurrentTransformIntoVertices();

    const o_grassProto = Mesh.MergeMeshes([o_bladeA, o_bladeB], true, true, undefined, false, false);
    if (!o_grassProto) {
      return null;
    }

    o_grassProto.name = 'grass_instanced';
    o_grassProto.isPickable = false;

    const o_grassMat = new StandardMaterial('grass_mat', o_scene);
    o_grassMat.diffuseColor = new Color3(0.26, 0.52, 0.22);
    o_grassMat.specularColor = Color3.Black();
    o_grassMat.backFaceCulling = false;
    o_grassMat.freeze();
    o_grassProto.material = o_grassMat;
    o_grassProto.alwaysSelectAsActiveMesh = true;
    o_grassProto.freezeWorldMatrix();

    VegetationScatterer.updateGrass(o_grassProto, o_layoutData);
    return o_grassProto;
  }

  public static updateGrass(o_grassMesh: Mesh, o_layoutData: IMapLayoutData): void {
    const a_grass = o_layoutData.a_grass;
    if (a_grass.length === 0) {
      o_grassMesh.thinInstanceCount = 0;
      o_grassMesh.setEnabled(false);
      return;
    }
    o_grassMesh.setEnabled(true);

    const o_catScale = o_layoutData.o_objectScales?.grass;
    const f_catW = o_catScale?.f_width ?? 1.0;
    const f_catH = o_catScale?.f_height ?? 1.0;

    const a_matrices = new Float32Array(a_grass.length * 16);
    const o_scale = new Vector3();
    const o_rot = new Quaternion();
    const o_pos = new Vector3();
    const o_matrix = new Matrix();

    for (let i_idx = 0; i_idx < a_grass.length; i_idx++) {
      const o_grass = a_grass[i_idx];
      const f_w = o_grass.o_customScale?.f_width ?? f_catW;
      const f_h = o_grass.o_customScale?.f_height ?? f_catH;
      o_scale.set(o_grass.f_widthScale * f_w, o_grass.f_heightScale * f_h, o_grass.f_widthScale * f_w);
      Quaternion.RotationYawPitchRollToRef(o_grass.f_rotY, 0, 0, o_rot);
      o_pos.set(o_grass.f_x, 0, o_grass.f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_idx * 16);
    }

    o_grassMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_grassMesh.thinInstanceCount = a_grass.length;
  }
}
