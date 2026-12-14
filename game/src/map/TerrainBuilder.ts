import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { SeededRandom } from '../core/SeededRandom';
import { IMapLayoutData } from './MapLayout';
import { TerrainSplatPlugin } from './TerrainSplatPlugin';
import { TerrainSplatmapGenerator } from './TerrainSplatmapGenerator';
import { TerrainTextureGenerator } from './TerrainTextureGenerator';

/**
 * Builds the unified splatmapped terrain ground plane with height-blended grass,
 * sandy roads, and trampled earth bases.
 */
export class TerrainBuilder {
  public static build(
    o_scene: Scene,
    o_layout: IMapLayoutData,
    _o_rng: SeededRandom
  ): TerrainSplatmapGenerator {
    const o_ground = MeshBuilder.CreateGround(
      'terrain_ground',
      {
        width: o_layout.f_mapSize,
        height: o_layout.f_mapSize,
        subdivisions: 4,
      },
      o_scene
    );

    const o_textures = TerrainTextureGenerator.createAll(o_scene);
    const o_splatmap = new TerrainSplatmapGenerator(o_scene, 512);
    o_splatmap.update(o_layout);

    const o_mat = new StandardMaterial('terrain_mat', o_scene);
    o_mat.diffuseTexture = o_splatmap.getTexture();
    o_mat.specularColor = Color3.Black();

    const f_tileScale = Math.max(12, o_layout.f_mapSize / 9.5);
    new TerrainSplatPlugin(o_mat, o_textures, f_tileScale);

    o_ground.material = o_mat;
    o_ground.isPickable = true;
    o_ground.receiveShadows = true;
    o_ground.freezeWorldMatrix();

    return o_splatmap;
  }
}

