import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Scene } from '@babylonjs/core/scene';
import { ICampDefinition, IMapLayoutData } from './MapLayout';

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

    const f_catW = o_layout.o_objectScales?.camps?.f_width ?? 1.0;
    const f_catH = o_layout.o_objectScales?.camps?.f_height ?? 1.0;
    const a_pads: Mesh[] = [];
    const a_markers: Mesh[] = [];

    for (const o_camp of o_layout.a_camps) {
      const f_w = o_camp.o_customScale?.f_width ?? f_catW;
      const f_h = o_camp.o_customScale?.f_height ?? f_catH;
      const o_pad = NeutralCampBuilder.createCampPadMesh(o_camp, o_scene);
      if (f_w !== 1.0 || f_h !== 1.0) {
        const o_scaleAroundCamp = Matrix.Translation(-o_camp.o_position.f_x, 0, -o_camp.o_position.f_z)
          .multiply(Matrix.Scaling(f_w, f_h, f_w))
          .multiply(Matrix.Translation(o_camp.o_position.f_x, 0, o_camp.o_position.f_z));
        o_pad.bakeTransformIntoVertices(o_scaleAroundCamp);
      }
      a_pads.push(o_pad);

      for (let i_marker = 0; i_marker < 3; i_marker++) {
        const f_angle = (i_marker / 3) * Math.PI * 2 + 0.4;
        const f_mx = o_camp.o_position.f_x + Math.cos(f_angle) * (o_camp.f_radius * 0.55 * f_w);
        const f_mz = o_camp.o_position.f_z + Math.sin(f_angle) * (o_camp.f_radius * 0.55 * f_w);

        const o_tent = MeshBuilder.CreateCylinder(
          `${o_camp.sid_camp}_tent_${i_marker}`,
          { diameterTop: 0.15, diameterBottom: 2.0, height: 1.5, tessellation: 4 },
          o_scene
        );
        o_tent.position.set(f_mx, 0.75 * f_h, f_mz);
        o_tent.rotation.y = f_angle;
        o_tent.bakeTransformIntoVertices(
          Matrix.Compose(new Vector3(f_w, f_h, f_w), o_tent.rotation.toQuaternion(), o_tent.position)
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

  private static createCampPadMesh(o_camp: ICampDefinition, o_scene: Scene): Mesh {
    const i_segments = 36;
    const f_cx = o_camp.o_position.f_x;
    const f_cz = o_camp.o_position.f_z;
    const f_y = 0.018;
    const a_positions: number[] = [f_cx, f_y, f_cz];
    const a_indices: number[] = [];

    const a_sectors = o_camp.a_edgeSectors ?? [];
    const normalizeAngle = (f_a: number): number => {
      let f_res = f_a % (Math.PI * 2);
      if (f_res < 0) f_res += Math.PI * 2;
      return f_res;
    };

    for (let i_idx = 0; i_idx < i_segments; i_idx++) {
      const f_theta = (i_idx / i_segments) * Math.PI * 2;
      let f_r = o_camp.f_radius;

      for (const o_sec of a_sectors) {
        const f_start = normalizeAngle(o_sec.f_angleA);
        const f_end = normalizeAngle(o_sec.f_angleB);
        const f_span = normalizeAngle(f_end - f_start);
        const f_rel = normalizeAngle(f_theta - f_start);
        if (f_span > 0.001 && f_rel <= f_span) {
          const f_t = f_rel / f_span;
          const f_bulge = Math.sin(f_t * Math.PI);
          f_r += (o_sec.f_radius - o_camp.f_radius) * f_bulge;
        }
      }

      a_positions.push(f_cx + Math.cos(f_theta) * f_r, f_y, f_cz + Math.sin(f_theta) * f_r);
    }

    for (let i_idx = 1; i_idx <= i_segments; i_idx++) {
      const i_next = i_idx === i_segments ? 1 : i_idx + 1;
      a_indices.push(0, i_idx, i_next);
    }

    const a_normals: number[] = [];
    VertexData.ComputeNormals(a_positions, a_indices, a_normals);
    const o_vd = new VertexData();
    o_vd.positions = a_positions;
    o_vd.indices = a_indices;
    o_vd.normals = a_normals;

    const o_mesh = new Mesh(`${o_camp.sid_camp}_pad`, o_scene);
    o_vd.applyToMesh(o_mesh);
    return o_mesh;
  }
}
