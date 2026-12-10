import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { MapLayout } from '../map/MapLayout';

export interface IEntityObstacleSource {
  sid_kind: string;
  f_x: number;
  f_z: number;
}

/**
 * Computes impassable entity obstacles for placed/spawned units.
 */
export class MobSimulationController {
  private readonly a_entityObstaclesBuffer: { f_x: number; f_z: number; f_radius: number }[] = [];
  private readonly a_collisionDebugMeshes: Mesh[] = [];
  private o_collisionDebugMat: StandardMaterial | null = null;

  public updateCollisionDebugRings(
    o_scene: Scene,
    is_visible: boolean,
    f_heroX: number,
    f_heroZ: number,
    f_heroRadius: number,
    f_mobRadius: number,
    a_placedEntities: readonly IEntityObstacleSource[],
    a_staticObs: readonly { f_x: number; f_z: number; f_radius: number }[]
  ): void {
    if (!is_visible) {
      for (const o_mesh of this.a_collisionDebugMeshes) {
        o_mesh.isVisible = false;
      }
      return;
    }

    if (!this.o_collisionDebugMat) {
      const o_mat = new StandardMaterial('collision_debug_mat', o_scene);
      o_mat.emissiveColor = Color3.FromHexString('#ff4d4d');
      o_mat.disableLighting = true;
      o_mat.alpha = 0.85;
      this.o_collisionDebugMat = o_mat;
    }

    let i_idx = 0;
    const fn_placeRing = (f_x: number, f_z: number, f_r: number): void => {
      let o_mesh = this.a_collisionDebugMeshes[i_idx];
      if (!o_mesh) {
        o_mesh = MeshBuilder.CreateTorus(
          `collision_debug_${i_idx}`,
          { diameter: 2, thickness: 0.06, tessellation: 24 },
          o_scene
        );
        o_mesh.material = this.o_collisionDebugMat;
        o_mesh.isPickable = false;
        this.a_collisionDebugMeshes.push(o_mesh);
      }
      o_mesh.isVisible = true;
      o_mesh.position.set(f_x, 0.12, f_z);
      o_mesh.scaling.set(f_r, 1, f_r);
      i_idx += 1;
    };

    fn_placeRing(f_heroX, f_heroZ, f_heroRadius);
    for (const o_ent of a_placedEntities) {
      fn_placeRing(o_ent.f_x, o_ent.f_z, f_mobRadius);
    }
    for (const o_obs of a_staticObs) {
      fn_placeRing(o_obs.f_x, o_obs.f_z, o_obs.f_radius);
    }
    for (let i_j = i_idx; i_j < this.a_collisionDebugMeshes.length; i_j++) {
      this.a_collisionDebugMeshes[i_j].isVisible = false;
    }
  }

  public getImpassableEntityObstacles(
    o_layout: MapLayout,
    a_placedEntities: readonly IEntityObstacleSource[]
  ): { f_x: number; f_z: number; f_radius: number }[] {
    this.a_entityObstaclesBuffer.length = 0;
    const o_heroCfg = o_layout.o_data.o_heroConfig;
    const o_footCfg = o_layout.o_data.o_footmanConfig;
    for (const o_ent of a_placedEntities) {
      const is_impassable =
        o_ent.sid_kind === 'hero'
          ? (o_heroCfg?.is_impassable ?? true)
          : (o_footCfg?.is_impassable ?? true);
      if (is_impassable) {
        const f_width =
          o_ent.sid_kind === 'hero' ? (o_heroCfg?.f_width ?? 1.0) : (o_footCfg?.f_width ?? 0.9);
        this.a_entityObstaclesBuffer.push({
          f_x: o_ent.f_x,
          f_z: o_ent.f_z,
          f_radius: 0.95 * f_width,
        });
      }
    }
    return this.a_entityObstaclesBuffer;
  }
}

