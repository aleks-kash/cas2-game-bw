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
 * Builds stub geometry for all three bases (walls, gate, towers, citadel, barracks, forge, mine).
 */
export class BaseStubBuilder {
  public static build(o_scene: Scene, o_layout: IMapLayoutData): Mesh[] {
    const a_created: Mesh[] = [];
    const a_stoneParts: Mesh[] = [];

    const o_stoneMat = getOrCreateBaseMaterial(
      o_scene,
      'base_stone_mat',
      new Color3(0.55, 0.56, 0.58),
      Color3.Black()
    );

    const f_catW = o_layout.o_objectScales?.bases?.f_width ?? 1.0;
    const f_catH = o_layout.o_objectScales?.bases?.f_height ?? 1.0;

    for (const o_base of o_layout.a_bases) {
      const f_w = o_base.o_customScale?.f_width ?? f_catW;
      const f_h = o_base.o_customScale?.f_height ?? f_catH;
      const is_scaled = f_w !== 1.0 || f_h !== 1.0;
      const a_teamParts: Mesh[] = [];
      const i_stoneStartIdx = a_stoneParts.length;

      // Base platform disc.
      const o_pad = MeshBuilder.CreateCylinder(
        `${o_base.sid_team}_pad`,
        { diameter: o_layout.f_baseStubRadius * 2, height: 0.16, tessellation: 18 },
        o_scene
      );
      transformAndCollect(o_pad, 0, 0.08, 0, 0, o_base, a_stoneParts);

      // Central citadel: stone base + team-colored roof spire.
      const o_citadelBody = MeshBuilder.CreateCylinder(
        `${o_base.sid_team}_citadel_body`,
        { diameter: 4.8, height: 3.4, tessellation: 10 },
        o_scene
      );
      transformAndCollect(o_citadelBody, 0, 1.7, 0, 0, o_base, a_stoneParts);

      const o_citadelRoof = MeshBuilder.CreateCylinder(
        `${o_base.sid_team}_citadel_roof`,
        { diameterTop: 0.4, diameterBottom: 5.4, height: 3.0, tessellation: 10 },
        o_scene
      );
      transformAndCollect(o_citadelRoof, 0, 4.9, 0, 0, o_base, a_teamParts);

      // Ring of perimeter walls with a front gate opening toward map center (+Z in local space).
      const i_wallSegments = 12;
      const f_wallRadius = 12.6;
      for (let i_seg = 0; i_seg < i_wallSegments; i_seg++) {
        const f_angle = (i_seg / i_wallSegments) * Math.PI * 2;
        const f_lx = Math.sin(f_angle) * f_wallRadius;
        const f_lz = Math.cos(f_angle) * f_wallRadius;

        // Leave front gate arc open around angle 0 (+Z facing center).
        if (f_lz > 9.8 && Math.abs(f_lx) < 3.6) {
          continue;
        }

        const o_wall = MeshBuilder.CreateBox(
          `${o_base.sid_team}_wall_${i_seg}`,
          { width: 5.4, height: 2.0, depth: 1.2 },
          o_scene
        );
        transformAndCollect(o_wall, f_lx, 1.0, f_lz, f_angle, o_base, a_stoneParts);
      }

      // Gate arch bar + two flanking gate towers.
      const o_gateBar = MeshBuilder.CreateBox(
        `${o_base.sid_team}_gate_bar`,
        { width: 5.2, height: 0.9, depth: 0.9 },
        o_scene
      );
      transformAndCollect(o_gateBar, 0, 2.2, 12.6, 0, o_base, a_teamParts);

      const a_gateOffsets = [-3.4, 3.4];
      for (const f_gx of a_gateOffsets) {
        const o_gateTower = MeshBuilder.CreateCylinder(
          `${o_base.sid_team}_gate_tower`,
          { diameter: 2.2, height: 3.4, tessellation: 8 },
          o_scene
        );
        transformAndCollect(o_gateTower, f_gx, 1.7, 12.2, 0, o_base, a_stoneParts);

        const o_gateCap = MeshBuilder.CreateCylinder(
          `${o_base.sid_team}_gate_cap`,
          { diameterTop: 0.2, diameterBottom: 2.6, height: 1.6, tessellation: 8 },
          o_scene
        );
        transformAndCollect(o_gateCap, f_gx, 4.2, 12.2, 0, o_base, a_teamParts);
      }

      // Auxiliary buildings: Barracks, Forge, Mine.
      const o_barracks = MeshBuilder.CreateBox(
        `${o_base.sid_team}_barracks`,
        { width: 3.8, height: 2.2, depth: 3.0 },
        o_scene
      );
      transformAndCollect(o_barracks, -6.2, 1.1, 4.2, 0.3, o_base, a_teamParts);

      const o_forge = MeshBuilder.CreateBox(
        `${o_base.sid_team}_forge`,
        { width: 3.2, height: 2.0, depth: 3.2 },
        o_scene
      );
      transformAndCollect(o_forge, 6.2, 1.0, 4.2, -0.3, o_base, a_teamParts);

      const o_mine = MeshBuilder.CreateCylinder(
        `${o_base.sid_team}_mine`,
        { diameterTop: 2.6, diameterBottom: 3.4, height: 2.2, tessellation: 8 },
        o_scene
      );
      transformAndCollect(o_mine, 0, 1.1, -6.8, 0, o_base, a_teamParts);

      if (is_scaled) {
        const o_scaleAroundBase = Matrix.Translation(-o_base.o_position.f_x, 0, -o_base.o_position.f_z)
          .multiply(Matrix.Scaling(f_w, f_h, f_w))
          .multiply(Matrix.Translation(o_base.o_position.f_x, 0, o_base.o_position.f_z));
        for (const o_part of a_teamParts) {
          o_part.bakeTransformIntoVertices(o_scaleAroundBase);
        }
        for (let i_idx = i_stoneStartIdx; i_idx < a_stoneParts.length; i_idx += 1) {
          a_stoneParts[i_idx].bakeTransformIntoVertices(o_scaleAroundBase);
        }
      }

      const o_teamMerged = Mesh.MergeMeshes(a_teamParts, true, true, undefined, false, false);
      if (o_teamMerged) {
        const o_teamMat = getOrCreateBaseMaterial(
          o_scene,
          `${o_base.sid_team}_mat`,
          new Color3(o_base.o_color.f_r, o_base.o_color.f_g, o_base.o_color.f_b),
          new Color3(0.08, 0.08, 0.08)
        );

        o_teamMerged.name = `${o_base.sid_team}_buildings`;
        o_teamMerged.material = o_teamMat;
        o_teamMerged.isPickable = false;
        o_teamMerged.freezeWorldMatrix();
        a_created.push(o_teamMerged);
      }
    }

    const o_stoneMerged = Mesh.MergeMeshes(a_stoneParts, true, true, undefined, false, false);
    if (o_stoneMerged) {
      o_stoneMerged.name = 'bases_stone_merged';
      o_stoneMerged.material = o_stoneMat;
      o_stoneMerged.isPickable = false;
      o_stoneMerged.freezeWorldMatrix();
      a_created.push(o_stoneMerged);
    }
    return a_created;
  }
}
