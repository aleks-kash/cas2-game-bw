import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Scene } from '@babylonjs/core/scene';

export interface ISplitFocusarMeshes {
  readonly o_bodyMesh: Mesh;
  readonly o_orbitersMesh: Mesh | null;
  readonly o_crystalMesh: Mesh | null;
}

interface IComponentBucket {
  readonly a_triStarts: number[];
  f_minY: number;
  f_maxY: number;
}

/**
 * Splits a single-mesh GLB into its largest static body and disconnected floating sub-parts
 * (orbiting runestones and levitating spire crystal) using triangle connectivity.
 */
export class MeshComponentSplitter {
  public static splitFocusarParts(
    o_scene: Scene,
    o_sourceMesh: Mesh,
    f_crystalMinY: number
  ): ISplitFocusarMeshes {
    const a_positions = o_sourceMesh.getVerticesData(VertexBuffer.PositionKind);
    const a_indices = o_sourceMesh.getIndices();
    if (!a_positions || !a_indices || a_indices.length < 3) {
      return { o_bodyMesh: o_sourceMesh, o_orbitersMesh: null, o_crystalMesh: null };
    }

    const a_normals = o_sourceMesh.getVerticesData(VertexBuffer.NormalKind);
    const a_uvs = o_sourceMesh.getVerticesData(VertexBuffer.UVKind);
    const a_tangents = o_sourceMesh.getVerticesData(VertexBuffer.TangentKind);

    const i_vertCount = Math.floor(a_positions.length / 3);
    const o_posKeyMap = new Map<string, number>();
    const a_uniqueVertIds = new Int32Array(i_vertCount);
    let i_uniqueCount = 0;

    for (let i_v = 0; i_v < i_vertCount; i_v += 1) {
      const i_off = i_v * 3;
      const s_key = `${Math.round(a_positions[i_off] * 500)},${Math.round(a_positions[i_off + 1] * 500)},${Math.round(a_positions[i_off + 2] * 500)}`;
      let i_id = o_posKeyMap.get(s_key);
      if (i_id === undefined) {
        i_id = i_uniqueCount;
        i_uniqueCount += 1;
        o_posKeyMap.set(s_key, i_id);
      }
      a_uniqueVertIds[i_v] = i_id;
    }

    const a_parent = new Int32Array(i_uniqueCount);
    for (let i_u = 0; i_u < i_uniqueCount; i_u += 1) {
      a_parent[i_u] = i_u;
    }

    const fn_find = (i_node: number): number => {
      let i_curr = i_node;
      while (a_parent[i_curr] !== i_curr) {
        a_parent[i_curr] = a_parent[a_parent[i_curr]];
        i_curr = a_parent[i_curr];
      }
      return i_curr;
    };

    const fn_union = (i_a: number, i_b: number): void => {
      const i_ra = fn_find(i_a);
      const i_rb = fn_find(i_b);
      if (i_ra !== i_rb) {
        a_parent[i_ra] = i_rb;
      }
    };

    for (let i_idx = 0; i_idx < a_indices.length; i_idx += 3) {
      const i_ua = a_uniqueVertIds[a_indices[i_idx]];
      const i_ub = a_uniqueVertIds[a_indices[i_idx + 1]];
      const i_uc = a_uniqueVertIds[a_indices[i_idx + 2]];
      fn_union(i_ua, i_ub);
      fn_union(i_ub, i_uc);
    }

    const o_buckets = new Map<number, IComponentBucket>();
    for (let i_idx = 0; i_idx < a_indices.length; i_idx += 3) {
      const i_va = a_indices[i_idx];
      const i_vb = a_indices[i_idx + 1];
      const i_vc = a_indices[i_idx + 2];
      const i_root = fn_find(a_uniqueVertIds[i_va]);
      let o_bucket = o_buckets.get(i_root);
      if (!o_bucket) {
        o_bucket = {
          a_triStarts: [],
          f_minY: Number.POSITIVE_INFINITY,
          f_maxY: Number.NEGATIVE_INFINITY,
        };
        o_buckets.set(i_root, o_bucket);
      }
      o_bucket.a_triStarts.push(i_idx);
      const f_ya = a_positions[i_va * 3 + 1];
      const f_yb = a_positions[i_vb * 3 + 1];
      const f_yc = a_positions[i_vc * 3 + 1];
      o_bucket.f_minY = Math.min(o_bucket.f_minY, f_ya, f_yb, f_yc);
      o_bucket.f_maxY = Math.max(o_bucket.f_maxY, f_ya, f_yb, f_yc);
    }

    const a_sorted = Array.from(o_buckets.values()).sort(
      (o_a, o_b) => o_b.a_triStarts.length - o_a.a_triStarts.length
    );
    if (a_sorted.length <= 1) {
      return { o_bodyMesh: o_sourceMesh, o_orbitersMesh: null, o_crystalMesh: null };
    }

    const a_bodyTris: number[] = [...a_sorted[0].a_triStarts];
    const a_orbiterTris: number[] = [];
    const a_crystalTris: number[] = [];

    for (let i_comp = 1; i_comp < a_sorted.length; i_comp += 1) {
      const o_comp = a_sorted[i_comp];
      if (o_comp.f_minY >= f_crystalMinY) {
        for (const i_t of o_comp.a_triStarts) {
          a_crystalTris.push(i_t);
        }
      } else {
        for (const i_t of o_comp.a_triStarts) {
          a_orbiterTris.push(i_t);
        }
      }
    }

    const o_mat = o_sourceMesh.material;
    const i_sideOrientation = o_sourceMesh.overrideMaterialSideOrientation;
    const o_bodyMesh = MeshComponentSplitter.buildSubMesh(
      o_scene,
      `${o_sourceMesh.name}_body`,
      a_bodyTris,
      a_indices,
      a_positions,
      a_normals,
      a_uvs,
      a_tangents,
      o_mat,
      i_sideOrientation
    );
    const o_orbitersMesh =
      a_orbiterTris.length > 0
        ? MeshComponentSplitter.buildSubMesh(
            o_scene,
            'focusar_orbiter_proto',
            a_orbiterTris,
            a_indices,
            a_positions,
            a_normals,
            a_uvs,
            a_tangents,
            o_mat,
            i_sideOrientation
          )
        : null;
    const o_crystalMesh =
      a_crystalTris.length > 0
        ? MeshComponentSplitter.buildSubMesh(
            o_scene,
            'focusar_crystal_proto',
            a_crystalTris,
            a_indices,
            a_positions,
            a_normals,
            a_uvs,
            a_tangents,
            o_mat,
            i_sideOrientation
          )
        : null;

    o_sourceMesh.dispose(false, false);
    return { o_bodyMesh, o_orbitersMesh, o_crystalMesh };
  }

  private static buildSubMesh(
    o_scene: Scene,
    s_name: string,
    a_triStarts: readonly number[],
    a_sourceIndices: ArrayLike<number>,
    a_sourcePos: ArrayLike<number>,
    a_sourceNorm: ArrayLike<number> | null,
    a_sourceUv: ArrayLike<number> | null,
    a_sourceTan: ArrayLike<number> | null,
    o_material: Mesh['material'],
    i_overrideSideOrientation: Mesh['overrideMaterialSideOrientation']
  ): Mesh {
    const o_remap = new Map<number, number>();
    const a_usedVerts: number[] = [];
    const a_newIndices: number[] = new Array<number>(a_triStarts.length * 3);

    for (let i_t = 0; i_t < a_triStarts.length; i_t += 1) {
      const i_srcTri = a_triStarts[i_t];
      for (let i_corner = 0; i_corner < 3; i_corner += 1) {
        const i_oldVert = a_sourceIndices[i_srcTri + i_corner];
        let i_newVert = o_remap.get(i_oldVert);
        if (i_newVert === undefined) {
          i_newVert = a_usedVerts.length;
          o_remap.set(i_oldVert, i_newVert);
          a_usedVerts.push(i_oldVert);
        }
        a_newIndices[i_t * 3 + i_corner] = i_newVert;
      }
    }

    const i_newVertCount = a_usedVerts.length;
    const a_pos = new Float32Array(i_newVertCount * 3);
    const a_norm = a_sourceNorm ? new Float32Array(i_newVertCount * 3) : null;
    const a_uv = a_sourceUv ? new Float32Array(i_newVertCount * 2) : null;
    const a_tan = a_sourceTan ? new Float32Array(i_newVertCount * 4) : null;

    for (let i_new = 0; i_new < i_newVertCount; i_new += 1) {
      const i_old = a_usedVerts[i_new];
      const i_pNew = i_new * 3;
      const i_pOld = i_old * 3;
      a_pos[i_pNew] = a_sourcePos[i_pOld];
      a_pos[i_pNew + 1] = a_sourcePos[i_pOld + 1];
      a_pos[i_pNew + 2] = a_sourcePos[i_pOld + 2];

      if (a_norm && a_sourceNorm) {
        a_norm[i_pNew] = a_sourceNorm[i_pOld];
        a_norm[i_pNew + 1] = a_sourceNorm[i_pOld + 1];
        a_norm[i_pNew + 2] = a_sourceNorm[i_pOld + 2];
      }
      if (a_uv && a_sourceUv) {
        const i_uNew = i_new * 2;
        const i_uOld = i_old * 2;
        a_uv[i_uNew] = a_sourceUv[i_uOld];
        a_uv[i_uNew + 1] = a_sourceUv[i_uOld + 1];
      }
      if (a_tan && a_sourceTan) {
        const i_tNew = i_new * 4;
        const i_tOld = i_old * 4;
        a_tan[i_tNew] = a_sourceTan[i_tOld];
        a_tan[i_tNew + 1] = a_sourceTan[i_tOld + 1];
        a_tan[i_tNew + 2] = a_sourceTan[i_tOld + 2];
        a_tan[i_tNew + 3] = a_sourceTan[i_tOld + 3];
      }
    }

    const o_mesh = new Mesh(s_name, o_scene);
    const o_vertexData = new VertexData();
    o_vertexData.positions = a_pos;
    o_vertexData.indices = a_newIndices;
    if (a_norm) {
      o_vertexData.normals = a_norm;
    }
    if (a_uv) {
      o_vertexData.uvs = a_uv;
    }
    if (a_tan) {
      o_vertexData.tangents = a_tan;
    }
    o_vertexData.applyToMesh(o_mesh, false);

    o_mesh.material = o_material;
    o_mesh.overrideMaterialSideOrientation = i_overrideSideOrientation;
    o_mesh.isPickable = false;
    o_mesh.receiveShadows = false;
    o_mesh.refreshBoundingInfo(false, false);
    return o_mesh;
  }
}

