import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IMapLayoutData } from './MapLayout';
import { StripMeshHelper } from './StripMeshHelper';

function getOrCreateMaterial(
  o_scene: Scene,
  s_name: string,
  fn_init: (o_mat: StandardMaterial) => void
): StandardMaterial {
  const o_existing = o_scene.getMaterialByName(s_name);
  if (o_existing instanceof StandardMaterial) {
    return o_existing;
  }
  const o_mat = new StandardMaterial(s_name, o_scene);
  fn_init(o_mat);
  o_mat.freeze();
  return o_mat;
}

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
        o_scene,
        o_lane.a_sideWidths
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
    o_centerDisc.position.set(
      o_layout.o_centerPosition.f_x,
      0.025,
      o_layout.o_centerPosition.f_z
    );
    a_parts.push(o_centerDisc);

    const o_mergedLanes = Mesh.MergeMeshes(a_parts, true, true, undefined, false, false);
    if (o_mergedLanes) {
      const o_laneMat = getOrCreateMaterial(o_scene, 'lane_mat', (o_mat) => {
        o_mat.diffuseColor = new Color3(0.76, 0.67, 0.48);
        o_mat.specularColor = Color3.Black();
      });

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
    o_centerMarker.position.set(
      o_layout.o_centerPosition.f_x,
      0.2,
      o_layout.o_centerPosition.f_z
    );
    const o_markerMat = getOrCreateMaterial(o_scene, 'center_marker_mat', (o_mat) => {
      o_mat.diffuseColor = new Color3(0.72, 0.72, 0.76);
      o_mat.specularColor = new Color3(0.1, 0.1, 0.1);
    });

    o_centerMarker.material = o_markerMat;
    o_centerMarker.isPickable = false;
    o_centerMarker.freezeWorldMatrix();
    a_created.push(o_centerMarker);

    return a_created;
  }
}
