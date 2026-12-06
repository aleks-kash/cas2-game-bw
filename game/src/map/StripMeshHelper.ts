import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IMapPoint, ISideWidths } from './MapLayout';

interface ISmoothedPoint {
  f_x: number;
  f_z: number;
  f_left: number;
  f_right: number;
}

function smoothPolyline(
  a_points: readonly IMapPoint[],
  f_defaultHalfWidth: number,
  a_sideWidths: readonly ISideWidths[] | undefined,
  i_iterations: number
): ISmoothedPoint[] {
  let a_curr: ISmoothedPoint[] = a_points.map((o_pt, i_idx) => ({
    f_x: o_pt.f_x,
    f_z: o_pt.f_z,
    f_left: a_sideWidths && i_idx < a_sideWidths.length ? a_sideWidths[i_idx].f_left : f_defaultHalfWidth,
    f_right: a_sideWidths && i_idx < a_sideWidths.length ? a_sideWidths[i_idx].f_right : f_defaultHalfWidth,
  }));

  for (let i_pass = 0; i_pass < i_iterations; i_pass++) {
    if (a_curr.length < 3) {
      break;
    }
    const a_next: ISmoothedPoint[] = [a_curr[0]];
    for (let i_idx = 0; i_idx < a_curr.length - 1; i_idx++) {
      const o_pA = a_curr[i_idx];
      const o_pB = a_curr[i_idx + 1];
      if (i_idx > 0) {
        a_next.push({
          f_x: o_pA.f_x * 0.75 + o_pB.f_x * 0.25,
          f_z: o_pA.f_z * 0.75 + o_pB.f_z * 0.25,
          f_left: o_pA.f_left * 0.75 + o_pB.f_left * 0.25,
          f_right: o_pA.f_right * 0.75 + o_pB.f_right * 0.25,
        });
      }
      if (i_idx < a_curr.length - 2) {
        a_next.push({
          f_x: o_pA.f_x * 0.25 + o_pB.f_x * 0.75,
          f_z: o_pA.f_z * 0.25 + o_pB.f_z * 0.75,
          f_left: o_pA.f_left * 0.25 + o_pB.f_left * 0.75,
          f_right: o_pA.f_right * 0.25 + o_pB.f_right * 0.75,
        });
      }
    }
    a_next.push(a_curr[a_curr.length - 1]);
    a_curr = a_next;
  }
  return a_curr;
}

/**
 * Shared helper for building flat ground-hugging ribbon strips from 2D polylines with independent left/right widths.
 */
export class StripMeshHelper {
  public static createStrip(
    s_name: string,
    a_points: readonly IMapPoint[],
    f_width: number,
    f_heightY: number,
    o_scene: Scene,
    a_sideWidths?: readonly ISideWidths[]
  ): Mesh {
    if (a_points.length < 2) {
      return new Mesh(s_name, o_scene);
    }

    const a_smoothed = smoothPolyline(a_points, f_width * 0.5, a_sideWidths, 2);
    const a_parts: Mesh[] = [];
    let f_prevNx = 0;
    let f_prevNz = 0;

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
        new Vector3(o_curr.f_x + f_nx * o_curr.f_left, f_heightY, o_curr.f_z + f_nz * o_curr.f_left),
        new Vector3(o_next.f_x + f_nx * o_next.f_left, f_heightY, o_next.f_z + f_nz * o_next.f_left),
      ];
      const a_rightPath = [
        new Vector3(o_curr.f_x - f_nx * o_curr.f_right, f_heightY, o_curr.f_z - f_nz * o_curr.f_right),
        new Vector3(o_next.f_x - f_nx * o_next.f_right, f_heightY, o_next.f_z - f_nz * o_next.f_right),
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
        const o_center = new Vector3(o_curr.f_x, f_heightY, o_curr.f_z);
        const o_leftGap = MeshBuilder.CreateRibbon(
          `${s_name}_lgap_${i_idx}`,
          {
            pathArray: [
              [
                o_center,
                new Vector3(o_curr.f_x + f_prevNx * o_curr.f_left, f_heightY, o_curr.f_z + f_prevNz * o_curr.f_left),
              ],
              [
                o_center,
                new Vector3(o_curr.f_x + f_nx * o_curr.f_left, f_heightY, o_curr.f_z + f_nz * o_curr.f_left),
              ],
            ],
            sideOrientation: Mesh.DOUBLESIDE,
          },
          o_scene
        );
        const o_rightGap = MeshBuilder.CreateRibbon(
          `${s_name}_rgap_${i_idx}`,
          {
            pathArray: [
              [
                o_center,
                new Vector3(o_curr.f_x - f_prevNx * o_curr.f_right, f_heightY, o_curr.f_z - f_prevNz * o_curr.f_right),
              ],
              [
                o_center,
                new Vector3(o_curr.f_x - f_nx * o_curr.f_right, f_heightY, o_curr.f_z - f_nz * o_curr.f_right),
              ],
            ],
            sideOrientation: Mesh.DOUBLESIDE,
          },
          o_scene
        );
        a_parts.push(o_leftGap, o_rightGap);
      }

      f_prevNx = f_nx;
      f_prevNz = f_nz;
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
