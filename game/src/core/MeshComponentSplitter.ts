import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Scene } from '@babylonjs/core/scene';

export interface IOrbiterDiscMetrics {
  readonly f_radius: number;
  readonly f_innerRadius: number;
  readonly f_centerY: number;
  readonly f_width: number;
  readonly f_height: number;
}

export interface ISplitFocusarMeshes {
  readonly o_bodyMesh: Mesh;
  readonly o_orbiterMesh: Mesh | null;
  readonly o_orbiterMetrics: IOrbiterDiscMetrics | null;
  readonly o_crystalMesh: Mesh | null;
  readonly o_crystalRibbonMesh: Mesh | null;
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
      return {
        o_bodyMesh: o_sourceMesh,
        o_orbiterMesh: null,
        o_orbiterMetrics: null,
        o_crystalMesh: null,
        o_crystalRibbonMesh: null,
      };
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
      return {
        o_bodyMesh: o_sourceMesh,
        o_orbiterMesh: null,
        o_orbiterMetrics: null,
        o_crystalMesh: null,
        o_crystalRibbonMesh: null,
      };
    }

    const a_bodyTris: number[] = [...a_sorted[0].a_triStarts];
    const a_orbiterBuckets: IComponentBucket[] = [];
    const a_spireBuckets: IComponentBucket[] = [];

    for (let i_comp = 1; i_comp < a_sorted.length; i_comp += 1) {
      const o_comp = a_sorted[i_comp];
      if (o_comp.f_minY >= f_crystalMinY) {
        a_spireBuckets.push(o_comp);
      } else {
        a_orbiterBuckets.push(o_comp);
      }
    }

    const a_crystalTris: number[] = [];
    const a_ribbonTris: number[] = [];
    if (a_spireBuckets.length === 1) {
      for (const i_t of a_spireBuckets[0].a_triStarts) {
        a_crystalTris.push(i_t);
      }
    } else if (a_spireBuckets.length >= 2) {
      // Tallest spire component is the central crystal; remaining spire components form the orbiting ribbon.
      let i_crystalBucketIdx = 0;
      let f_bestHeight = -1;
      for (let i_b = 0; i_b < a_spireBuckets.length; i_b += 1) {
        const f_span = a_spireBuckets[i_b].f_maxY - a_spireBuckets[i_b].f_minY;
        if (f_span > f_bestHeight) {
          f_bestHeight = f_span;
          i_crystalBucketIdx = i_b;
        }
      }
      for (let i_b = 0; i_b < a_spireBuckets.length; i_b += 1) {
        const a_target = i_b === i_crystalBucketIdx ? a_crystalTris : a_ribbonTris;
        for (const i_t of a_spireBuckets[i_b].a_triStarts) {
          a_target.push(i_t);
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
      i_sideOrientation,
      0
    );

    let o_orbiterMesh: Mesh | null = null;
    let o_orbiterMetrics: IOrbiterDiscMetrics | null = null;
    if (a_orbiterBuckets.length > 0) {
      const o_primaryDisc = a_orbiterBuckets[0];
      const o_alignment = MeshComponentSplitter.measureAndComputeAlignment(
        o_primaryDisc.a_triStarts,
        a_indices,
        a_positions
      );
      o_orbiterMetrics = o_alignment.o_metrics;
      o_orbiterMesh = MeshComponentSplitter.buildSubMesh(
        o_scene,
        'focusar_orbiter_proto',
        o_primaryDisc.a_triStarts,
        a_indices,
        a_positions,
        a_normals,
        a_uvs,
        a_tangents,
        o_mat,
        i_sideOrientation,
        -o_alignment.f_centroidAngle
      );
    }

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
            i_sideOrientation,
            0
          )
        : null;

    const o_crystalRibbonMesh =
      a_ribbonTris.length > 0
        ? MeshComponentSplitter.buildSubMesh(
            o_scene,
            'focusar_crystal_ribbon_proto',
            a_ribbonTris,
            a_indices,
            a_positions,
            a_normals,
            a_uvs,
            a_tangents,
            o_mat,
            i_sideOrientation,
            0,
            true
          )
        : null;

    o_sourceMesh.dispose(false, false);
    return { o_bodyMesh, o_orbiterMesh, o_orbiterMetrics, o_crystalMesh, o_crystalRibbonMesh };
  }

  private static measureAndComputeAlignment(
    a_triStarts: readonly number[],
    a_sourceIndices: ArrayLike<number>,
    a_sourcePos: ArrayLike<number>
  ): { readonly f_centroidAngle: number; readonly o_metrics: IOrbiterDiscMetrics } {
    const o_uniqueVerts = new Set<number>();
    for (let i_t = 0; i_t < a_triStarts.length; i_t += 1) {
      const i_srcTri = a_triStarts[i_t];
      o_uniqueVerts.add(a_sourceIndices[i_srcTri]);
      o_uniqueVerts.add(a_sourceIndices[i_srcTri + 1]);
      o_uniqueVerts.add(a_sourceIndices[i_srcTri + 2]);
    }

    let f_sumX = 0;
    let f_sumY = 0;
    let f_sumZ = 0;
    for (const i_v of o_uniqueVerts) {
      const i_off = i_v * 3;
      f_sumX += a_sourcePos[i_off];
      f_sumY += a_sourcePos[i_off + 1];
      f_sumZ += a_sourcePos[i_off + 2];
    }
    const f_invCount = 1 / Math.max(1, o_uniqueVerts.size);
    const f_cx = f_sumX * f_invCount;
    const f_cy = f_sumY * f_invCount;
    const f_cz = f_sumZ * f_invCount;
    const f_centroidAngle = Math.atan2(f_cz, f_cx);

    const f_cos = Math.cos(-f_centroidAngle);
    const f_sin = Math.sin(-f_centroidAngle);
    let f_minR = Number.POSITIVE_INFINITY;
    let f_minT = Number.POSITIVE_INFINITY;
    let f_maxT = Number.NEGATIVE_INFINITY;
    let f_minY = Number.POSITIVE_INFINITY;
    let f_maxY = Number.NEGATIVE_INFINITY;

    for (const i_v of o_uniqueVerts) {
      const i_off = i_v * 3;
      const f_x = a_sourcePos[i_off];
      const f_y = a_sourcePos[i_off + 1];
      const f_z = a_sourcePos[i_off + 2];
      const f_rx = f_x * f_cos - f_z * f_sin;
      const f_rz = f_x * f_sin + f_z * f_cos;
      if (f_rx < f_minR) f_minR = f_rx;
      if (f_rz < f_minT) f_minT = f_rz;
      if (f_rz > f_maxT) f_maxT = f_rz;
      if (f_y < f_minY) f_minY = f_y;
      if (f_y > f_maxY) f_maxY = f_y;
    }

    return {
      f_centroidAngle,
      o_metrics: {
        f_radius: Math.hypot(f_cx, f_cz),
        f_innerRadius: f_minR,
        f_centerY: f_cy,
        f_width: Math.max(0.2, f_maxT - f_minT),
        f_height: Math.max(0.2, f_maxY - f_minY),
      },
    };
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
    i_overrideSideOrientation: Mesh['overrideMaterialSideOrientation'],
    f_rotateYRad: number,
    is_generateSeamlessUvs: boolean = false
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
    const a_uv = is_generateSeamlessUvs || a_sourceUv ? new Float32Array(i_newVertCount * 2) : null;
    const a_tan = !is_generateSeamlessUvs && a_sourceTan ? new Float32Array(i_newVertCount * 4) : null;

    const is_rotated = Math.abs(f_rotateYRad) > 1e-6;
    const f_cos = is_rotated ? Math.cos(f_rotateYRad) : 1;
    const f_sin = is_rotated ? Math.sin(f_rotateYRad) : 0;

    for (let i_new = 0; i_new < i_newVertCount; i_new += 1) {
      const i_old = a_usedVerts[i_new];
      const i_pNew = i_new * 3;
      const i_pOld = i_old * 3;
      const f_px = a_sourcePos[i_pOld];
      const f_py = a_sourcePos[i_pOld + 1];
      const f_pz = a_sourcePos[i_pOld + 2];
      a_pos[i_pNew] = is_rotated ? f_px * f_cos - f_pz * f_sin : f_px;
      a_pos[i_pNew + 1] = f_py;
      a_pos[i_pNew + 2] = is_rotated ? f_px * f_sin + f_pz * f_cos : f_pz;

      if (a_norm && a_sourceNorm) {
        const f_nx = a_sourceNorm[i_pOld];
        const f_ny = a_sourceNorm[i_pOld + 1];
        const f_nz = a_sourceNorm[i_pOld + 2];
        a_norm[i_pNew] = is_rotated ? f_nx * f_cos - f_nz * f_sin : f_nx;
        a_norm[i_pNew + 1] = f_ny;
        a_norm[i_pNew + 2] = is_rotated ? f_nx * f_sin + f_nz * f_cos : f_nz;
      }
      if (a_uv) {
        const i_uNew = i_new * 2;
        if (is_generateSeamlessUvs) {
          a_uv[i_uNew] = f_px * 0.55 + f_pz * 0.55;
          a_uv[i_uNew + 1] = f_py * 0.85 + f_px * 0.2 - f_pz * 0.2;
        } else if (a_sourceUv) {
          const i_uOld = i_old * 2;
          a_uv[i_uNew] = a_sourceUv[i_uOld];
          a_uv[i_uNew + 1] = a_sourceUv[i_uOld + 1];
        }
      }
      if (a_tan && a_sourceTan) {
        const i_tNew = i_new * 4;
        const i_tOld = i_old * 4;
        const f_tx = a_sourceTan[i_tOld];
        const f_ty = a_sourceTan[i_tOld + 1];
        const f_tz = a_sourceTan[i_tOld + 2];
        a_tan[i_tNew] = is_rotated ? f_tx * f_cos - f_tz * f_sin : f_tx;
        a_tan[i_tNew + 1] = f_ty;
        a_tan[i_tNew + 2] = is_rotated ? f_tx * f_sin + f_tz * f_cos : f_tz;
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

