import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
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
 * Builds the shallow walkable river and its darker riverbed bank.
 */
export class RiverBuilder {
  public static build(o_scene: Scene, o_layout: IMapLayoutData): Mesh[] {
    const a_created: Mesh[] = [];
    if (o_layout.a_riverPoints.length < 2) {
      return a_created;
    }

    const a_bedWidths = o_layout.a_riverSideWidths
      ? o_layout.a_riverSideWidths.map((o_sw) => ({
          f_left: o_sw.f_left + 1.2,
          f_right: o_sw.f_right + 1.2,
        }))
      : undefined;
    const o_riverBed = StripMeshHelper.createStrip(
      'river_bed',
      o_layout.a_riverPoints,
      o_layout.f_riverWidth + 2.4,
      0.012,
      o_scene,
      a_bedWidths
    );
    const o_bedMat = getOrCreateMaterial(o_scene, 'river_bed_mat', (o_mat) => {
      o_mat.diffuseColor = new Color3(0.32, 0.36, 0.28);
      o_mat.specularColor = Color3.Black();
    });

    o_riverBed.material = o_bedMat;
    o_riverBed.isPickable = false;
    o_riverBed.freezeWorldMatrix();
    a_created.push(o_riverBed);

    const o_riverWater = StripMeshHelper.createStrip(
      'river_water',
      o_layout.a_riverPoints,
      o_layout.f_riverWidth,
      0.04,
      o_scene,
      o_layout.a_riverSideWidths
    );
    const o_waterMat = getOrCreateMaterial(o_scene, 'river_water_mat', (o_mat) => {
      o_mat.diffuseColor = new Color3(0.24, 0.62, 0.82);
      o_mat.emissiveColor = new Color3(0.05, 0.14, 0.20);
      o_mat.specularColor = new Color3(0.35, 0.45, 0.55);
      o_mat.specularPower = 32;
    });

    o_riverWater.material = o_waterMat;
    o_riverWater.isPickable = false;
    o_riverWater.freezeWorldMatrix();
    a_created.push(o_riverWater);

    return a_created;
  }
}
