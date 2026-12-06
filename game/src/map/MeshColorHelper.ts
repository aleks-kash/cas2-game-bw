import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';

/**
 * Assigns a uniform RGBA vertex color buffer to a mesh prior to merging.
 */
export class MeshColorHelper {
  public static paintUniformColor(
    o_mesh: Mesh,
    f_r: number,
    f_g: number,
    f_b: number
  ): void {
    const i_vertexCount = o_mesh.getTotalVertices();
    const a_colors = new Float32Array(i_vertexCount * 4);
    for (let i_idx = 0; i_idx < i_vertexCount; i_idx++) {
      const i_offset = i_idx * 4;
      a_colors[i_offset] = f_r;
      a_colors[i_offset + 1] = f_g;
      a_colors[i_offset + 2] = f_b;
      a_colors[i_offset + 3] = 1;
    }
    o_mesh.setVerticesData(VertexBuffer.ColorKind, a_colors, false);
  }
}

