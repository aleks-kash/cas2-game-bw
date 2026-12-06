import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IMapLayoutData } from './MapLayout';
import { StripMeshHelper } from './StripMeshHelper';

/**
 * Builds all lane ribbons and the central plaza stub merged into minimal draw calls.
 */
export class LaneBuilder {
  public static build(o_scene: Scene, o_layout: IMapLayoutData): Mesh[] {
    const a_created: Mesh[] = [];
    const a_parts: Mesh[] = [];

    for (const o_lane of o_layout.a_lanes) {
      const o_strip = StripMeshHelper.createStrip(
        `lane_${o_lane.sid_lane}`,
        o_lane.a_points,
        o_lane.f_width,
        0.02,
        o_scene
      );
      a_parts.push(o_strip);
    }

    const o_centerDisc = MeshBuilder.CreateDisc(
      'center_plaza_disc',
      {
        radius: o_layout.f_centerRadius,
        tessellation: 20,
      },
      o_scene
    );
    o_centerDisc.rotation.x = Math.PI * 0.5;
    o_centerDisc.position.y = 0.025;
    a_parts.push(o_centerDisc);

    const o_mergedLanes = Mesh.MergeMeshes(a_parts, true, true, undefined, false, false);
    if (o_mergedLanes) {
      const o_laneMat = new StandardMaterial('lane_mat', o_scene);
      o_laneMat.diffuseColor = new Color3(0.76, 0.67, 0.48);
      o_laneMat.specularColor = Color3.Black();
      o_laneMat.freeze();

      o_mergedLanes.name = 'merged_lanes';
      o_mergedLanes.material = o_laneMat;
      o_mergedLanes.isPickable = false;
      o_mergedLanes.freezeWorldMatrix();
      a_created.push(o_mergedLanes);
    }

    const o_centerMarker = MeshBuilder.CreateCylinder(
      'center_stub_marker',
      {
        diameterTop: 2.2,
        diameterBottom: 3.0,
        height: 0.4,
        tessellation: 12,
      },
      o_scene
    );
    o_centerMarker.position.y = 0.2;
    const o_markerMat = new StandardMaterial('center_marker_mat', o_scene);
    o_markerMat.diffuseColor = new Color3(0.72, 0.72, 0.76);
    o_markerMat.specularColor = new Color3(0.1, 0.1, 0.1);
    o_markerMat.freeze();

    o_centerMarker.material = o_markerMat;
    o_centerMarker.isPickable = false;
    o_centerMarker.freezeWorldMatrix();
    a_created.push(o_centerMarker);

    return a_created;
  }
}
