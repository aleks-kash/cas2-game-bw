import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IMapPoint } from './MapLayout';

function smoothPolyline(a_points: readonly IMapPoint[], i_iterations: number): IMapPoint[] {
  let a_curr: IMapPoint[] = a_points.map((o_pt) => ({ f_x: o_pt.f_x, f_z: o_pt.f_z }));
  for (let i_pass = 0; i_pass < i_iterations; i_pass++) {
    if (a_curr.length < 3) {
      break;
    }
    const a_next: IMapPoint[] = [a_curr[0]];
    for (let i_idx = 0; i_idx < a_curr.length - 1; i_idx++) {
      const o_pA = a_curr[i_idx];
      const o_pB = a_curr[i_idx + 1];
      if (i_idx > 0) {
        a_next.push({
          f_x: o_pA.f_x * 0.75 + o_pB.f_x * 0.25,
          f_z: o_pA.f_z * 0.75 + o_pB.f_z * 0.25,
        });
      }
      if (i_idx < a_curr.length - 2) {
        a_next.push({
          f_x: o_pA.f_x * 0.25 + o_pB.f_x * 0.75,
          f_z: o_pA.f_z * 0.25 + o_pB.f_z * 0.75,
        });
      }
    }
    a_next.push(a_curr[a_curr.length - 1]);
    a_curr = a_next;
  }
  return a_curr;
}

/**
 * Shared helper for building flat ground-hugging ribbon strips from 2D polylines without corner twisting.
 */
export class StripMeshHelper {
  public static createStrip(
    s_name: string,
    a_points: readonly IMapPoint[],
    f_width: number,
    f_heightY: number,
    o_scene: Scene
  ): Mesh {
    if (a_points.length < 2) {
      return new Mesh(s_name, o_scene);
    }

    const a_smoothed = smoothPolyline(a_points, 2);
    const f_halfWidth = f_width * 0.5;
    const a_parts: Mesh[] = [];

    for (let i_idx = 0; i_idx < a_smoothed.length - 1; i_idx++) {
      const o_curr = a_smoothed[i_idx];
      const o_next = a_smoothed[i_idx + 1];
      const f_tx = o_next.f_x - o_curr.f_x;
      const f_tz = o_next.f_z - o_curr.f_z;
      const f_len = Math.hypot(f_tx, f_tz);
      if (f_len < 0.01) {
        continue;
      }

      const f_nx = -f_tz / f_len;
      const f_nz = f_tx / f_len;

      const a_leftPath = [
        new Vector3(o_curr.f_x + f_nx * f_halfWidth, f_heightY, o_curr.f_z + f_nz * f_halfWidth),
        new Vector3(o_next.f_x + f_nx * f_halfWidth, f_heightY, o_next.f_z + f_nz * f_halfWidth),
      ];
      const a_rightPath = [
        new Vector3(o_curr.f_x - f_nx * f_halfWidth, f_heightY, o_curr.f_z - f_nz * f_halfWidth),
        new Vector3(o_next.f_x - f_nx * f_halfWidth, f_heightY, o_next.f_z - f_nz * f_halfWidth),
      ];

      const o_seg = MeshBuilder.CreateRibbon(
        `${s_name}_seg_${i_idx}`,
        {
          pathArray: [a_leftPath, a_rightPath],
          sideOrientation: Mesh.DOUBLESIDE,
        },
        o_scene
      );
      a_parts.push(o_seg);

      if (i_idx > 0) {
        const o_joint = MeshBuilder.CreateDisc(
          `${s_name}_joint_${i_idx}`,
          { radius: f_halfWidth, tessellation: 14 },
          o_scene
        );
        o_joint.rotation.x = Math.PI * 0.5;
        o_joint.position.set(o_curr.f_x, f_heightY, o_curr.f_z);
        o_joint.bakeCurrentTransformIntoVertices();
        a_parts.push(o_joint);
      }
    }

    if (a_parts.length === 0) {
      return new Mesh(s_name, o_scene);
    }

    if (a_parts.length === 1) {
      a_parts[0].name = s_name;
      return a_parts[0];
    }

    const o_merged = Mesh.MergeMeshes(a_parts, true, true, undefined, false, false);
    if (!o_merged) {
      return new Mesh(s_name, o_scene);
    }
    o_merged.name = s_name;
    return o_merged;
  }
}
