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
 * Builds and updates all lane outpost towers in a single draw call using thin instances.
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

  public static updateInstances(o_towerMesh: Mesh, o_layout: IMapLayoutData): void {
    const a_towers = o_layout.a_towers.filter((o_tower) => o_tower.sid_kind !== 'focusar');
    if (a_towers.length === 0) {
      o_towerMesh.thinInstanceCount = 0;
      o_towerMesh.setEnabled(false);
      return;
    }
    o_towerMesh.setEnabled(true);

    const o_catScale = o_layout.o_objectScales?.o_tower ?? o_layout.o_objectScales?.towers;
    const f_catW = o_catScale?.f_width ?? 1.0;
    const f_catH = o_catScale?.f_height ?? 1.0;

    const a_matrices = new Float32Array(a_towers.length * 16);
    const a_colors = new Float32Array(a_towers.length * 4);
    const o_scale = new Vector3();
    const o_rot = Quaternion.Identity();
    const o_pos = new Vector3();
    const o_matrix = new Matrix();

    for (let i_idx = 0; i_idx < a_towers.length; i_idx++) {
      const o_tower = a_towers[i_idx];
      const f_w = o_tower.o_customScale?.f_width ?? f_catW;
      const f_h = o_tower.o_customScale?.f_height ?? f_catH;
      o_scale.set(f_w, f_h, f_w);
      o_pos.set(o_tower.o_position.f_x, 0, o_tower.o_position.f_z);
      Matrix.ComposeToRef(o_scale, o_rot, o_pos, o_matrix);
      o_matrix.copyToArray(a_matrices, i_idx * 16);

      const i_colorOffset = i_idx * 4;
      a_colors[i_colorOffset] = o_tower.o_color.f_r;
      a_colors[i_colorOffset + 1] = o_tower.o_color.f_g;
      a_colors[i_colorOffset + 2] = o_tower.o_color.f_b;
      a_colors[i_colorOffset + 3] = 1;
    }

    o_towerMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_towerMesh.thinInstanceSetBuffer('color', a_colors, 4, false);
    o_towerMesh.thinInstanceCount = a_towers.length;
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
