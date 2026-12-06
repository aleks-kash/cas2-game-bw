import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { SeededRandom } from '../core/SeededRandom';
import { IMapLayoutData } from './MapLayout';

/**
 * Builds the flat grassy ground plane with a single baked procedural texture.
 */
export class TerrainBuilder {
  public static build(o_scene: Scene, o_layout: IMapLayoutData, o_rng: SeededRandom): void {
    const o_ground = MeshBuilder.CreateGround(
      'terrain_ground',
      {
        width: o_layout.f_mapSize,
        height: o_layout.f_mapSize,
        subdivisions: 4,
      },
      o_scene
    );

    const o_tex = new DynamicTexture('terrain_tex', { width: 256, height: 256 }, o_scene, false);
    const o_ctx = o_tex.getContext();
    o_ctx.fillStyle = '#4f7c42';
    o_ctx.fillRect(0, 0, 256, 256);

    for (let i_dot = 0; i_dot < 1800; i_dot++) {
      const f_px = Math.floor(o_rng.nextFloat() * 256);
      const f_py = Math.floor(o_rng.nextFloat() * 256);
      const i_size = o_rng.nextFloat() > 0.6 ? 3 : 2;
      o_ctx.fillStyle = o_rng.nextFloat() > 0.5 ? '#5b8a4b' : '#436d37';
      o_ctx.fillRect(f_px, f_py, i_size, i_size);
    }
    o_tex.update(false);
    o_tex.uScale = 14;
    o_tex.vScale = 14;
    o_tex.wrapU = 1;
    o_tex.wrapV = 1;

    const o_mat = new StandardMaterial('terrain_mat', o_scene);
    o_mat.diffuseTexture = o_tex;
    o_mat.specularColor = Color3.Black();
    o_mat.freeze();

    o_ground.material = o_mat;
    o_ground.isPickable = true;
    o_ground.freezeWorldMatrix();
  }
}

