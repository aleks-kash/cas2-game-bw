import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { MapLayout } from '../../map/MapLayout';
import { FootmanView } from '../../mob/FootmanView';
import {
  collectImpassableEntityObstacles,
  IEntityObstacleSource,
} from '../../mob/EntityObstacleHelper';

export type { IEntityObstacleSource };

/**
 * Computes impassable entity obstacles for placed/spawned units.
 */
export class MobSimulationController {
  private readonly a_entityObstaclesBuffer: { f_x: number; f_z: number; f_radius: number }[] = [];
  private readonly a_collisionDebugMeshes: Mesh[] = [];
  private o_collisionDebugMat: StandardMaterial | null = null;
  private o_selectedMobPathLine: LinesMesh | null = null;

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

  public attachSpawnTimerLabel(o_scene: Scene, o_marker: Mesh, i_intervalSec: number): void {
    const o_plane = MeshBuilder.CreatePlane(
      `${o_marker.name}_timer_label`,
      { width: 4.0, height: 2.0 },
      o_scene
    );
    o_plane.parent = o_marker;
    o_plane.position.set(0, 3.4, 0);
    o_plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
    o_plane.isPickable = false;

    const o_tex = new DynamicTexture(
      `${o_marker.name}_timer_tex`,
      { width: 256, height: 128 },
      o_scene,
      false
    );
    o_tex.hasAlpha = true;

    const o_mat = new StandardMaterial(`${o_marker.name}_timer_mat`, o_scene);
    o_mat.diffuseTexture = o_tex;
    o_mat.emissiveTexture = o_tex;
    o_mat.opacityTexture = o_tex;
    o_mat.disableLighting = true;
    o_mat.backFaceCulling = false;
    o_plane.material = o_mat;

    o_marker.metadata = {
      ...(o_marker.metadata || {}),
      o_timerTex: o_tex,
      i_intervalSec,
      i_remainingSec: i_intervalSec,
    };
    this.updateSpawnTimerLabel(o_marker, i_intervalSec);
  }

  public updateSpawnTimerLabel(o_marker: Mesh, x_label: number | string): void {
    const o_tex = o_marker.metadata?.o_timerTex as DynamicTexture | undefined;
    if (!o_tex) {
      return;
    }
    const text_label = String(x_label);
    const o_ctx = o_tex.getContext() as unknown as CanvasRenderingContext2D;
    o_ctx.clearRect(0, 0, 256, 128);
    o_ctx.font = 'bold 104px sans-serif';
    o_ctx.textAlign = 'center';
    o_ctx.textBaseline = 'middle';
    o_ctx.lineWidth = 12;
    o_ctx.strokeStyle = 'rgba(10, 16, 24, 0.9)';
    o_ctx.strokeText(text_label, 128, 64);
    o_ctx.fillStyle = '#ffffff';
    o_ctx.fillText(text_label, 128, 64);
    o_tex.update();
  }

  public updateSelectedMobDebug(
    o_scene: Scene,
    is_visible: boolean,
    i_selectedEntityIdx: number,
    a_placedEntities: readonly {
      f_x: number;
      f_z: number;
      a_waypoints?: { f_x: number; f_z: number }[];
      i_waypointIdx?: number;
    }[],
    o_entitySelectRingMesh: Mesh
  ): void {
    if (this.o_selectedMobPathLine) {
      this.o_selectedMobPathLine.dispose();
      this.o_selectedMobPathLine = null;
    }
    if (!is_visible || i_selectedEntityIdx < 0 || i_selectedEntityIdx >= a_placedEntities.length) {
      return;
    }
    const o_sel = a_placedEntities[i_selectedEntityIdx];
    o_entitySelectRingMesh.position.x = o_sel.f_x;
    o_entitySelectRingMesh.position.z = o_sel.f_z;

    if (
      o_sel.a_waypoints &&
      o_sel.i_waypointIdx !== undefined &&
      o_sel.i_waypointIdx < o_sel.a_waypoints.length
    ) {
      const a_pts: Vector3[] = [new Vector3(o_sel.f_x, 0.25, o_sel.f_z)];
      for (let i_w = o_sel.i_waypointIdx; i_w < o_sel.a_waypoints.length; i_w++) {
        const o_wp = o_sel.a_waypoints[i_w];
        a_pts.push(new Vector3(o_wp.f_x, 0.25, o_wp.f_z));
      }
      const o_line = MeshBuilder.CreateLines('selected_mob_path', { points: a_pts }, o_scene);
      o_line.color = Color3.FromHexString('#38bdf8');
      o_line.isPickable = false;
      this.o_selectedMobPathLine = o_line;
    }
  }

  public getMobVisionCircles(
    is_showMobVision: boolean,
    o_layout: MapLayout,
    a_placedEntities: readonly { f_x: number; f_z: number; sid_team: string; o_view: unknown }[]
  ): {
    f_x: number;
    f_z: number;
    f_radius: number;
    sid_team: string;
    o_color: { f_r: number; f_g: number; f_b: number };
  }[] {
    if (!is_showMobVision) {
      return [];
    }
    const f_radius = o_layout.o_data.o_footmanConfig?.f_visionRadius ?? 12;
    const a_result: {
      f_x: number;
      f_z: number;
      f_radius: number;
      sid_team: string;
      o_color: { f_r: number; f_g: number; f_b: number };
    }[] = [];
    for (const o_ent of a_placedEntities) {
      if (o_ent.o_view instanceof FootmanView) {
        const sid_normTeam = o_ent.sid_team.startsWith('sid_')
          ? o_ent.sid_team
          : `sid_${o_ent.sid_team}`;
        a_result.push({
          f_x: o_ent.f_x,
          f_z: o_ent.f_z,
          f_radius,
          sid_team: sid_normTeam,
          o_color: o_layout.getTeamColor(sid_normTeam),
        });
      }
    }
    return a_result;
  }

  public getImpassableEntityObstacles(
    o_layout: MapLayout,
    a_placedEntities: readonly IEntityObstacleSource[]
  ): { f_x: number; f_z: number; f_radius: number }[] {
    return collectImpassableEntityObstacles(o_layout, a_placedEntities, this.a_entityObstaclesBuffer);
  }
}

