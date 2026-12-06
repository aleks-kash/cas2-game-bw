import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IMapPoint } from './MapLayout';

/**
 * Shared helper for building flat ground-hugging ribbon strips from 2D polylines.
 */
export class StripMeshHelper {
  public static createStrip(
    s_name: string,
    a_points: readonly IMapPoint[],
    f_width: number,
    f_heightY: number,
    o_scene: Scene
  ): Mesh {
    const f_halfWidth = f_width * 0.5;
    const a_leftPath: Vector3[] = [];
    const a_rightPath: Vector3[] = [];

    for (let i_idx = 0; i_idx < a_points.length; i_idx++) {
      const o_curr = a_points[i_idx];
      const o_prev = a_points[Math.max(0, i_idx - 1)];
      const o_next = a_points[Math.min(a_points.length - 1, i_idx + 1)];

      const f_tx = o_next.f_x - o_prev.f_x;
      const f_tz = o_next.f_z - o_prev.f_z;
      const f_len = Math.hypot(f_tx, f_tz) || 1;
      const f_nx = -f_tz / f_len;
      const f_nz = f_tx / f_len;

      a_leftPath.push(
        new Vector3(o_curr.f_x + f_nx * f_halfWidth, f_heightY, o_curr.f_z + f_nz * f_halfWidth)
      );
      a_rightPath.push(
        new Vector3(o_curr.f_x - f_nx * f_halfWidth, f_heightY, o_curr.f_z - f_nz * f_halfWidth)
      );
    }

    return MeshBuilder.CreateRibbon(
      s_name,
      {
        pathArray: [a_leftPath, a_rightPath],
        sideOrientation: Mesh.DOUBLESIDE,
      },
      o_scene
    );
  }
}

