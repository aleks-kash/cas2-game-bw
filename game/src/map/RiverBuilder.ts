import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { IMapLayoutData } from './MapLayout';
import { StripMeshHelper } from './StripMeshHelper';

/**
 * Builds the shallow walkable river and its darker riverbed bank.
 */
export class RiverBuilder {
  public static build(o_scene: Scene, o_layout: IMapLayoutData): Mesh[] {
    const a_created: Mesh[] = [];
    if (o_layout.a_riverPoints.length < 2) {
      return a_created;
    }

    const o_riverBed = StripMeshHelper.createStrip(
      'river_bed',
      o_layout.a_riverPoints,
      o_layout.f_riverWidth + 2.4,
      0.012,
      o_scene
    );
    const o_bedMat = new StandardMaterial('river_bed_mat', o_scene);
    o_bedMat.diffuseColor = new Color3(0.32, 0.36, 0.28);
    o_bedMat.specularColor = Color3.Black();
    o_bedMat.freeze();

    o_riverBed.material = o_bedMat;
    o_riverBed.isPickable = false;
    o_riverBed.freezeWorldMatrix();
    a_created.push(o_riverBed);

    const o_riverWater = StripMeshHelper.createStrip(
      'river_water',
      o_layout.a_riverPoints,
      o_layout.f_riverWidth,
      0.04,
      o_scene
    );
    const o_waterMat = new StandardMaterial('river_water_mat', o_scene);
    o_waterMat.diffuseColor = new Color3(0.24, 0.62, 0.82);
    o_waterMat.emissiveColor = new Color3(0.05, 0.14, 0.20);
    o_waterMat.specularColor = new Color3(0.35, 0.45, 0.55);
    o_waterMat.specularPower = 32;
    o_waterMat.freeze();

    o_riverWater.material = o_waterMat;
    o_riverWater.isPickable = false;
    o_riverWater.freezeWorldMatrix();
    a_created.push(o_riverWater);

    return a_created;
  }
}
