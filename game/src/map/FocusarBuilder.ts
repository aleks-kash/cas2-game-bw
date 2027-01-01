import '@babylonjs/core/Meshes/thinInstanceMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IMapLayoutData } from './MapLayout';
import { MeshColorHelper } from './MeshColorHelper';

/**
 * Builds and updates all Focusar (tall mage tower) buildings in a single draw call using thin instances.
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

  public static updateInstances(o_focusarMesh: Mesh, o_layout: IMapLayoutData): void {
    const a_focusars = o_layout.a_towers.filter((o_tower) => o_tower.sid_kind === 'focusar');
    if (a_focusars.length === 0) {
      o_focusarMesh.thinInstanceCount = 0;
      o_focusarMesh.setEnabled(false);
      return;
    }
    o_focusarMesh.setEnabled(true);

    const o_catScale = o_layout.o_objectScales?.o_focusar;
    const f_catW = o_catScale?.f_width ?? 1.0;
    const f_catH = o_catScale?.f_height ?? 1.0;

    const a_matrices = new Float32Array(a_focusars.length * 16);
    const a_colors = new Float32Array(a_focusars.length * 4);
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

      const i_colorOffset = i_idx * 4;
      a_colors[i_colorOffset] = o_focusar.o_color.f_r;
      a_colors[i_colorOffset + 1] = o_focusar.o_color.f_g;
      a_colors[i_colorOffset + 2] = o_focusar.o_color.f_b;
      a_colors[i_colorOffset + 3] = 1;
    }

    o_focusarMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_focusarMesh.thinInstanceSetBuffer('color', a_colors, 4, false);
    o_focusarMesh.thinInstanceCount = a_focusars.length;
  }
}

