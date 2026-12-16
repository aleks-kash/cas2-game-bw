import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { MobWaypointHelper } from '../../mob/MobWaypointHelper';

/**
 * Manages editor 3D route/waypoint visuals.
 */
export class EditorVisualsManager {
  private readonly o_scene: Scene;
  private a_eventWaypointMeshes: Mesh[] = [];
  private o_eventRouteLine: LinesMesh | null = null;

  public constructor(o_scene: Scene) {
    this.o_scene = o_scene;
  }

  public clearEventRouteVisuals(): void {
    for (const o_mesh of this.a_eventWaypointMeshes) {
      o_mesh.dispose(false, true);
    }
    this.a_eventWaypointMeshes = [];
    if (this.o_eventRouteLine) {
      this.o_eventRouteLine.dispose(false, true);
      this.o_eventRouteLine = null;
    }
  }

  public rebuildEventRouteVisuals(
    is_visible: boolean,
    o_spawnCoords: { f_x: number; f_z: number } | undefined,
    a_waypoints: readonly { f_x: number; f_z: number }[],
    f_waypointRadius?: number
  ): void {
    this.clearEventRouteVisuals();
    if (!is_visible) {
      return;
    }

    const a_linePoints: Vector3[] = [];
    if (o_spawnCoords) {
      a_linePoints.push(new Vector3(o_spawnCoords.f_x, 0.2, o_spawnCoords.f_z));
    }

    const f_effectiveRadius = MobWaypointHelper.getEffectiveArrivalRadius(f_waypointRadius);

    const o_wpMat = new StandardMaterial('event_wp_mat', this.o_scene);
    o_wpMat.diffuseColor = new Color3(0.05, 0.05, 0.05);
    o_wpMat.emissiveColor = new Color3(0.02, 0.02, 0.02);

    const o_ringMat = new StandardMaterial('event_wp_radius_mat', this.o_scene);
    o_ringMat.diffuseColor = new Color3(0.22, 0.74, 0.97);
    o_ringMat.emissiveColor = new Color3(0.15, 0.6, 0.9);
    o_ringMat.alpha = 0.7;

    a_waypoints.forEach((o_wp, i_idx) => {
      const o_wpMesh = MeshBuilder.CreateCylinder(
        `event_wp_${i_idx}`,
        { diameter: 1.1, height: 0.22, tessellation: 16 },
        this.o_scene
      );
      o_wpMesh.position.set(o_wp.f_x, 0.12, o_wp.f_z);
      o_wpMesh.material = o_wpMat;
      o_wpMesh.isPickable = false;
      this.a_eventWaypointMeshes.push(o_wpMesh);

      const o_radiusRing = MeshBuilder.CreateTorus(
        `event_wp_radius_${i_idx}`,
        { diameter: f_effectiveRadius * 2, thickness: 0.14, tessellation: 40 },
        this.o_scene
      );
      o_radiusRing.position.set(o_wp.f_x, 0.1, o_wp.f_z);
      o_radiusRing.material = o_ringMat;
      o_radiusRing.isPickable = false;
      this.a_eventWaypointMeshes.push(o_radiusRing);

      a_linePoints.push(new Vector3(o_wp.f_x, 0.2, o_wp.f_z));
    });

    if (a_linePoints.length >= 2) {
      const o_dashed = MeshBuilder.CreateDashedLines(
        'event_route_line',
        { points: a_linePoints, dashSize: 2, gapSize: 1, dashNb: 80 },
        this.o_scene
      );
      o_dashed.color = new Color3(0.05, 0.05, 0.05);
      o_dashed.isPickable = false;
      this.o_eventRouteLine = o_dashed;
    }
  }
}

