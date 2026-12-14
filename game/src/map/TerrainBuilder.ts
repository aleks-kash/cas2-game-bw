import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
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
 * Builds the unified circular splatmapped terrain disc with height-blended grass,
 * sandy roads, trampled earth bases, and a grounded earth rim.
 */
export class TerrainBuilder {
  public static build(
    o_scene: Scene,
    o_layout: IMapLayoutData,
    _o_rng: SeededRandom
  ): TerrainSplatmapGenerator {
    const f_radius = o_layout.f_halfMap;
    const f_mapSize = o_layout.f_mapSize;

    const o_ground = MeshBuilder.CreateDisc(
      'terrain_ground',
      {
        radius: f_radius,
        tessellation: 128,
      },
      o_scene
    );
    o_ground.rotation.x = Math.PI * 0.5;
    o_ground.bakeCurrentTransformIntoVertices();

    // Project planar world-space UVs so splatmap coordinates match CreateGround identically.
    const a_positions = o_ground.getVerticesData(VertexBuffer.PositionKind);
    if (a_positions) {
      const i_vertCount = a_positions.length / 3;
      const a_uvs = new Float32Array(i_vertCount * 2);
      for (let i_v = 0; i_v < i_vertCount; i_v++) {
        const f_wx = a_positions[i_v * 3];
        const f_wz = a_positions[i_v * 3 + 2];
        a_uvs[i_v * 2] = (f_wx + f_radius) / f_mapSize;
        a_uvs[i_v * 2 + 1] = (f_wz + f_radius) / f_mapSize;
      }
      o_ground.setVerticesData(VertexBuffer.UVKind, a_uvs, false);
    }

    const o_textures = TerrainTextureGenerator.createAll(o_scene);
    const o_splatmap = new TerrainSplatmapGenerator(o_scene, 512);
    o_splatmap.update(o_layout);

    const o_mat = new StandardMaterial('terrain_mat', o_scene);
    o_mat.diffuseTexture = o_splatmap.getTexture();
    o_mat.specularColor = Color3.Black();

    const f_tileScale = Math.max(12, f_mapSize / 9.5);
    new TerrainSplatPlugin(o_mat, o_textures, f_tileScale);

    o_ground.material = o_mat;
    o_ground.isPickable = true;
    o_ground.receiveShadows = true;
    o_ground.freezeWorldMatrix();

    // Earth/rock cliff rim underneath the circular island edge so it reads as solid terrain.
    const o_rim = MeshBuilder.CreateCylinder(
      'terrain_rim',
      {
        diameterTop: f_mapSize,
        diameterBottom: f_mapSize * 0.96,
        height: 4.5,
        tessellation: 128,
        hasRings: false,
      },
      o_scene
    );
    o_rim.position.y = -2.26;
    const o_rimMat = new StandardMaterial('terrain_rim_mat', o_scene);
    o_rimMat.diffuseColor = new Color3(0.36, 0.30, 0.24);
    o_rimMat.specularColor = Color3.Black();
    o_rimMat.freeze();
    o_rim.material = o_rimMat;
    o_rim.isPickable = false;
    o_rim.freezeWorldMatrix();

    return o_splatmap;
  }
}

