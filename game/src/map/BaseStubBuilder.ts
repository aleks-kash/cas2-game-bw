import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IBaseDefinition, IMapLayoutData } from './MapLayout';

function transformAndCollect(
  o_mesh: Mesh,
  f_localX: number,
  f_localY: number,
  f_localZ: number,
  f_rotY: number,
  o_base: IBaseDefinition,
  a_target: Mesh[]
): void {
  const f_cos = Math.cos(o_base.f_facingAngle);
  const f_sin = Math.sin(o_base.f_facingAngle);
  const f_worldX = o_base.o_position.f_x + f_localX * f_cos + f_localZ * f_sin;
  const f_worldZ = o_base.o_position.f_z - f_localX * f_sin + f_localZ * f_cos;

  o_mesh.position.set(f_worldX, f_localY, f_worldZ);
  o_mesh.rotation.y = o_base.f_facingAngle + f_rotY;
  o_mesh.bakeTransformIntoVertices(
    Matrix.Compose(
      Vector3.One(),
      o_mesh.rotation.toQuaternion(),
      o_mesh.position
    )
  );
  o_mesh.position.set(0, 0, 0);
  o_mesh.rotation.set(0, 0, 0);
  a_target.push(o_mesh);
}

function getOrCreateTrampledEarthMaterial(o_scene: Scene): StandardMaterial {
  const s_name = 'base_trampled_earth_mat';
  const o_existing = o_scene.getMaterialByName(s_name);
  if (o_existing instanceof StandardMaterial) {
    return o_existing;
  }

  const i_size = 256;
  const o_tex = new DynamicTexture('base_trampled_earth_tex', i_size, o_scene, false);
  const o_ctx = o_tex.getContext();
  const f_half = i_size * 0.5;

  o_ctx.clearRect(0, 0, i_size, i_size);
  const o_grad = o_ctx.createRadialGradient(f_half, f_half, f_half * 0.45, f_half, f_half, f_half);
  o_grad.addColorStop(0.0, 'rgba(115, 92, 64, 1.0)');
  o_grad.addColorStop(0.45, 'rgba(115, 92, 64, 0.92)');
  o_grad.addColorStop(0.75, 'rgba(115, 92, 64, 0.45)');
  o_grad.addColorStop(1.0, 'rgba(115, 92, 64, 0.0)');
  o_ctx.fillStyle = o_grad;
  o_ctx.fillRect(0, 0, i_size, i_size);
  o_tex.update();
  o_tex.hasAlpha = true;

  const o_mat = new StandardMaterial(s_name, o_scene);
  o_mat.diffuseTexture = o_tex;
  o_mat.useAlphaFromDiffuseTexture = true;
  o_mat.transparencyMode = Material.MATERIAL_ALPHABLEND;
  o_mat.specularColor = Color3.Black();
  o_mat.zOffset = -1;
  o_mat.freeze();
  return o_mat;
}

/**
 * Builds trampled-earth ground discs with smooth grass fade for all bases.
 */
export class BaseStubBuilder {
  public static build(o_scene: Scene, o_layout: IMapLayoutData): Mesh[] {
    const a_created: Mesh[] = [];
    const a_groundParts: Mesh[] = [];

    const o_earthMat = getOrCreateTrampledEarthMaterial(o_scene);
    const f_catW = o_layout.o_objectScales?.bases?.f_width ?? 1.0;
    const f_diameter = o_layout.f_baseStubRadius * 2;

    for (const o_base of o_layout.a_bases) {
      const f_w = o_base.o_customScale?.f_width ?? f_catW;
      const is_scaled = f_w !== 1.0;
      const i_startIdx = a_groundParts.length;

      // Trampled earth ground quad with radial alpha fade.
      const o_pad = MeshBuilder.CreateGround(
        `${o_base.sid_team}_pad`,
        { width: f_diameter, height: f_diameter, subdivisions: 1 },
        o_scene
      );
      transformAndCollect(o_pad, 0, 0.02, 0, 0, o_base, a_groundParts);

      if (is_scaled) {
        const o_scaleAroundBase = Matrix.Translation(-o_base.o_position.f_x, 0, -o_base.o_position.f_z)
          .multiply(Matrix.Scaling(f_w, 1, f_w))
          .multiply(Matrix.Translation(o_base.o_position.f_x, 0, o_base.o_position.f_z));
        for (let i_idx = i_startIdx; i_idx < a_groundParts.length; i_idx += 1) {
          a_groundParts[i_idx].bakeTransformIntoVertices(o_scaleAroundBase);
        }
      }
    }

    const o_earthMerged = Mesh.MergeMeshes(a_groundParts, true, true, undefined, false, false);
    if (o_earthMerged) {
      o_earthMerged.name = 'bases_trampled_earth_merged';
      o_earthMerged.material = o_earthMat;
      o_earthMerged.isPickable = false;
      o_earthMerged.freezeWorldMatrix();
      a_created.push(o_earthMerged);
    }
    return a_created;
  }
}
