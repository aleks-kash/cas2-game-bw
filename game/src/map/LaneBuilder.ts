import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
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
 * Builds the central plaza stone marker; lane surfaces are rendered directly
 * into the unified terrain splatmap.
 */
export class LaneBuilder {
  public static build(o_scene: Scene, o_layout: IMapLayoutData): Mesh[] {
    const a_created: Mesh[] = [];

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
    o_centerMarker.receiveShadows = true;
    o_centerMarker.freezeWorldMatrix();
    a_created.push(o_centerMarker);

    return a_created;
  }
}
