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

function getOrCreateBaseMaterial(
  o_scene: Scene,
  s_name: string,
  o_color: Color3,
  o_specular: Color3
): StandardMaterial {
  const o_existing = o_scene.getMaterialByName(s_name);
  if (o_existing instanceof StandardMaterial) {
    return o_existing;
  }
  const o_mat = new StandardMaterial(s_name, o_scene);
  o_mat.diffuseColor = o_color;
  o_mat.specularColor = o_specular;
  o_mat.freeze();
  return o_mat;
}

/**
 * Builds trampled-earth ground discs for all bases.
 */
export class BaseStubBuilder {
  public static build(o_scene: Scene, o_layout: IMapLayoutData): Mesh[] {
    const a_created: Mesh[] = [];
    const a_groundParts: Mesh[] = [];

    const o_earthMat = getOrCreateBaseMaterial(
      o_scene,
      'base_trampled_earth_mat',
      new Color3(0.45, 0.36, 0.25),
      Color3.Black()
    );

    const f_catW = o_layout.o_objectScales?.bases?.f_width ?? 1.0;

    for (const o_base of o_layout.a_bases) {
      const f_w = o_base.o_customScale?.f_width ?? f_catW;
      const is_scaled = f_w !== 1.0;
      const i_startIdx = a_groundParts.length;

      // Trampled earth disc.
      const o_pad = MeshBuilder.CreateCylinder(
        `${o_base.sid_team}_pad`,
        { diameter: o_layout.f_baseStubRadius * 2, height: 0.06, tessellation: 28 },
        o_scene
      );
      transformAndCollect(o_pad, 0, 0.03, 0, 0, o_base, a_groundParts);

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
