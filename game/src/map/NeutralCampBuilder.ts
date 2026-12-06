import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IMapLayoutData } from './MapLayout';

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
 * Builds stub visuals for neutral jungle camps between lanes.
 */
export class NeutralCampBuilder {
  public static build(o_scene: Scene, o_layout: IMapLayoutData): Mesh[] {
    const a_created: Mesh[] = [];
    if (o_layout.a_camps.length === 0) {
      return a_created;
    }

    const a_pads: Mesh[] = [];
    const a_markers: Mesh[] = [];

    for (const o_camp of o_layout.a_camps) {
      const o_pad = MeshBuilder.CreateDisc(
        `${o_camp.sid_camp}_pad`,
        { radius: o_camp.f_radius, tessellation: 16 },
        o_scene
      );
      o_pad.rotation.x = Math.PI * 0.5;
      o_pad.position.set(o_camp.o_position.f_x, 0.018, o_camp.o_position.f_z);
      o_pad.bakeTransformIntoVertices(
        Matrix.Compose(Vector3.One(), o_pad.rotation.toQuaternion(), o_pad.position)
      );
      o_pad.position.set(0, 0, 0);
      o_pad.rotation.set(0, 0, 0);
      a_pads.push(o_pad);

      for (let i_marker = 0; i_marker < 3; i_marker++) {
        const f_angle = (i_marker / 3) * Math.PI * 2 + 0.4;
        const f_mx = o_camp.o_position.f_x + Math.cos(f_angle) * (o_camp.f_radius * 0.55);
        const f_mz = o_camp.o_position.f_z + Math.sin(f_angle) * (o_camp.f_radius * 0.55);

        const o_tent = MeshBuilder.CreateCylinder(
          `${o_camp.sid_camp}_tent_${i_marker}`,
          { diameterTop: 0.15, diameterBottom: 2.0, height: 1.5, tessellation: 4 },
          o_scene
        );
        o_tent.position.set(f_mx, 0.75, f_mz);
        o_tent.rotation.y = f_angle;
        o_tent.bakeTransformIntoVertices(
          Matrix.Compose(Vector3.One(), o_tent.rotation.toQuaternion(), o_tent.position)
        );
        o_tent.position.set(0, 0, 0);
        o_tent.rotation.set(0, 0, 0);
        a_markers.push(o_tent);
      }
    }

    const o_mergedPads = Mesh.MergeMeshes(a_pads, true, true, undefined, false, false);
    if (o_mergedPads) {
      const o_padMat = getOrCreateMaterial(o_scene, 'camp_pad_mat', (o_mat) => {
        o_mat.diffuseColor = new Color3(0.45, 0.41, 0.30);
        o_mat.specularColor = Color3.Black();
      });

      o_mergedPads.name = 'neutral_camp_pads';
      o_mergedPads.material = o_padMat;
      o_mergedPads.isPickable = false;
      o_mergedPads.freezeWorldMatrix();
      a_created.push(o_mergedPads);
    }

    const o_mergedMarkers = Mesh.MergeMeshes(a_markers, true, true, undefined, false, false);
    if (o_mergedMarkers) {
      const o_markerMat = getOrCreateMaterial(o_scene, 'camp_marker_mat', (o_mat) => {
        o_mat.diffuseColor = new Color3(0.62, 0.46, 0.32);
        o_mat.specularColor = Color3.Black();
      });

      o_mergedMarkers.name = 'neutral_camp_markers';
      o_mergedMarkers.material = o_markerMat;
      o_mergedMarkers.isPickable = false;
      o_mergedMarkers.freezeWorldMatrix();
      a_created.push(o_mergedMarkers);
    }

    return a_created;
  }
}
