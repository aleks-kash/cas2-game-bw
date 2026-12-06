import '@babylonjs/core/Meshes/thinInstanceMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { SeededRandom } from '../core/SeededRandom';
import { IMapLayoutData, MapLayout } from './MapLayout';
import { MeshColorHelper } from './MeshColorHelper';

/**
 * Builds instanced trees and rocks from MapLayout data and scatters procedural grass tufts.
 */
export class VegetationScatterer {
  public static buildTreesAndRocks(o_scene: Scene, o_layoutData: IMapLayoutData): Mesh[] {
    const a_created: Mesh[] = [];
    const o_treeMesh = VegetationScatterer.buildTrees(o_scene, o_layoutData);
    if (o_treeMesh) {
      a_created.push(o_treeMesh);
    }
    const o_rockMesh = VegetationScatterer.buildRocks(o_scene, o_layoutData);
    if (o_rockMesh) {
      a_created.push(o_rockMesh);
    }
    return a_created;
  }

  private static buildTrees(o_scene: Scene, o_layoutData: IMapLayoutData): Mesh | null {
    const a_trees = o_layoutData.a_trees;
    if (a_trees.length === 0) {
      return null;
    }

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

    const o_treeMat = new StandardMaterial('tree_mat', o_scene);
    o_treeMat.diffuseColor = Color3.White();
    o_treeMat.specularColor = Color3.Black();
    o_treeMat.freeze();
    o_treeProto.material = o_treeMat;

    const a_matrices = new Float32Array(a_trees.length * 16);
    const o_scale = new Vector3();
    const o_rot = new Quaternion();
    const o_pos = new Vector3();
    const o_matrix = new Matrix();

    for (let i_idx = 0; i_idx < a_trees.length; i_idx++) {
      const o_tree = a_trees[i_idx];
      o_scale.set(o_tree.f_scale, o_tree.f_scaleY, o_tree.f_scale);
      Quaternion.RotationYawPitchRollToRef(o_tree.f_rotY, 0, 0, o_rot);
      o_pos.set(o_tree.f_x, 0, o_tree.f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_idx * 16);
    }

    o_treeProto.thinInstanceSetBuffer('matrix', a_matrices, 16, true);
    o_treeProto.alwaysSelectAsActiveMesh = true;
    o_treeProto.freezeWorldMatrix();
    return o_treeProto;
  }

  private static buildRocks(o_scene: Scene, o_layoutData: IMapLayoutData): Mesh | null {
    const a_rocks = o_layoutData.a_rocks;
    if (a_rocks.length === 0) {
      return null;
    }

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

    const a_matrices = new Float32Array(a_rocks.length * 16);
    const o_scale = new Vector3();
    const o_rot = new Quaternion();
    const o_pos = new Vector3();
    const o_matrix = new Matrix();

    for (let i_idx = 0; i_idx < a_rocks.length; i_idx++) {
      const o_rock = a_rocks[i_idx];
      o_scale.set(o_rock.f_scaleX, o_rock.f_scaleY, o_rock.f_scaleZ);
      Quaternion.RotationYawPitchRollToRef(o_rock.f_rotY, 0, 0, o_rot);
      o_pos.set(o_rock.f_x, o_rock.f_scaleY * 0.28, o_rock.f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_idx * 16);
    }

    o_rockProto.thinInstanceSetBuffer('matrix', a_matrices, 16, true);
    o_rockProto.alwaysSelectAsActiveMesh = true;
    o_rockProto.freezeWorldMatrix();
    return o_rockProto;
  }

  public static scatterGrass(
    o_scene: Scene,
    o_layout: MapLayout,
    o_rng: SeededRandom
  ): Mesh[] {
    const o_bladeA = MeshBuilder.CreatePlane('grass_blade_a', { width: 0.7, height: 0.45 }, o_scene);
    o_bladeA.position.y = 0.22;
    o_bladeA.bakeCurrentTransformIntoVertices();

    const o_bladeB = MeshBuilder.CreatePlane('grass_blade_b', { width: 0.7, height: 0.45 }, o_scene);
    o_bladeB.position.y = 0.22;
    o_bladeB.rotation.y = Math.PI * 0.5;
    o_bladeB.bakeCurrentTransformIntoVertices();

    const o_grassProto = Mesh.MergeMeshes([o_bladeA, o_bladeB], true, true, undefined, false, false);
    if (!o_grassProto) {
      return [];
    }

    o_grassProto.name = 'grass_instanced';
    o_grassProto.isPickable = false;

    const o_grassMat = new StandardMaterial('grass_mat', o_scene);
    o_grassMat.diffuseColor = new Color3(0.26, 0.52, 0.22);
    o_grassMat.specularColor = Color3.Black();
    o_grassMat.backFaceCulling = false;
    o_grassMat.freeze();
    o_grassProto.material = o_grassMat;

    const i_targetCount = 2400;
    const f_halfMap = o_layout.o_data.f_halfMap;
    const a_matrices = new Float32Array(i_targetCount * 16);
    const o_scale = new Vector3();
    const o_rot = new Quaternion();
    const o_pos = new Vector3();
    const o_matrix = new Matrix();

    let i_placed = 0;
    let i_attempts = 0;

    while (i_placed < i_targetCount && i_attempts < 8000) {
      i_attempts++;
      const f_x = o_rng.nextRange(-f_halfMap + 2, f_halfMap - 2);
      const f_z = o_rng.nextRange(-f_halfMap + 2, f_halfMap - 2);

      if (o_layout.isPointBlocked(f_x, f_z, 0.3)) {
        continue;
      }

      const f_widthScale = o_rng.nextRange(0.75, 1.45);
      const f_heightScale = o_rng.nextRange(0.7, 1.35);
      o_scale.set(f_widthScale, f_heightScale, f_widthScale);
      Quaternion.RotationYawPitchRollToRef(o_rng.nextRange(0, Math.PI * 2), 0, 0, o_rot);
      o_pos.set(f_x, 0, f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_placed * 16);
      i_placed++;
    }

    const a_trimmed = i_placed === i_targetCount ? a_matrices : a_matrices.subarray(0, i_placed * 16);
    o_grassProto.thinInstanceSetBuffer('matrix', a_trimmed, 16, true);
    o_grassProto.alwaysSelectAsActiveMesh = true;
    o_grassProto.freezeWorldMatrix();
    return [o_grassProto];
  }
}
