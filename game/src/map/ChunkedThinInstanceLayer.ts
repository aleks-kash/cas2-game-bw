import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';

export interface IChunkedInstancePosition {
  readonly f_x: number;
  readonly f_z: number;
}

export interface IChunkedLayerOptions {
  readonly f_halfMap: number;
  readonly i_gridDivisions: number;
  readonly s_chunkNamePrefix: string;
  readonly is_pickable: boolean;
  readonly is_receiveShadows: boolean;
}

/**
 * Manages a spatial grid of thin-instanced chunk meshes cloned from a shared prototype
 * so Babylon.js frustum culling skips off-screen chunks without duplicating geometry or materials.
 */
export class ChunkedThinInstanceLayer {
  private readonly f_halfMap: number;
  private readonly i_gridDivisions: number;
  private readonly s_chunkNamePrefix: string;
  private readonly is_pickable: boolean;
  private readonly is_receiveShadows: boolean;
  private readonly a_chunks: (Mesh | null)[];
  private readonly a_chunkMatrices: (Float32Array | null)[];
  private o_prototype: Mesh;

  public constructor(o_prototype: Mesh, o_options: IChunkedLayerOptions) {
    this.f_halfMap = Math.max(o_options.f_halfMap, 1);
    this.i_gridDivisions = Math.max(1, Math.floor(o_options.i_gridDivisions));
    this.s_chunkNamePrefix = o_options.s_chunkNamePrefix;
    this.is_pickable = o_options.is_pickable;
    this.is_receiveShadows = o_options.is_receiveShadows;
    const i_totalCells = this.i_gridDivisions * this.i_gridDivisions;
    this.a_chunks = new Array<Mesh | null>(i_totalCells).fill(null);
    this.a_chunkMatrices = new Array<Float32Array | null>(i_totalCells).fill(null);

    this.o_prototype = o_prototype;
    this.preparePrototype(this.o_prototype);
  }

  public updateInstances(
    a_matrices: Float32Array,
    a_positions: readonly IChunkedInstancePosition[]
  ): void {
    const i_cellCount = this.i_gridDivisions * this.i_gridDivisions;
    const a_buckets: number[][] = new Array<number[]>(i_cellCount);
    for (let i_cell = 0; i_cell < i_cellCount; i_cell++) {
      a_buckets[i_cell] = [];
    }

    const f_span = this.f_halfMap * 2;
    const i_count = a_positions.length;
    for (let i_idx = 0; i_idx < i_count; i_idx++) {
      const o_pos = a_positions[i_idx];
      const f_normX = (o_pos.f_x + this.f_halfMap) / f_span;
      const f_normZ = (o_pos.f_z + this.f_halfMap) / f_span;
      const i_col = Math.max(
        0,
        Math.min(this.i_gridDivisions - 1, Math.floor(f_normX * this.i_gridDivisions))
      );
      const i_row = Math.max(
        0,
        Math.min(this.i_gridDivisions - 1, Math.floor(f_normZ * this.i_gridDivisions))
      );
      a_buckets[i_row * this.i_gridDivisions + i_col].push(i_idx);
    }

    for (let i_cell = 0; i_cell < i_cellCount; i_cell++) {
      const a_bucket = a_buckets[i_cell];
      if (a_bucket.length === 0) {
        const o_existingChunk = this.a_chunks[i_cell];
        if (o_existingChunk) {
          o_existingChunk.thinInstanceCount = 0;
          o_existingChunk.setEnabled(false);
        }
        continue;
      }

      const o_chunk = this.getOrCreateChunk(i_cell);
      const i_neededFloats = a_bucket.length * 16;
      const o_cachedMatrices = this.a_chunkMatrices[i_cell];
      const is_sameBufferSize =
        o_cachedMatrices !== null &&
        o_cachedMatrices.length === i_neededFloats &&
        o_chunk.thinInstanceCount === a_bucket.length;

      const a_chunkMatrices = is_sameBufferSize
        ? o_cachedMatrices
        : new Float32Array(i_neededFloats);

      for (let i_local = 0; i_local < a_bucket.length; i_local++) {
        const i_srcOffset = a_bucket[i_local] * 16;
        a_chunkMatrices.set(
          a_matrices.subarray(i_srcOffset, i_srcOffset + 16),
          i_local * 16
        );
      }

      o_chunk.setEnabled(true);
      o_chunk.isVisible = true;
      o_chunk.unfreezeWorldMatrix();
      if (is_sameBufferSize) {
        o_chunk.thinInstanceBufferUpdated('matrix');
      } else {
        this.a_chunkMatrices[i_cell] = a_chunkMatrices;
        o_chunk.thinInstanceSetBuffer('matrix', a_chunkMatrices, 16, false);
        o_chunk.thinInstanceCount = a_bucket.length;
      }
      o_chunk.computeWorldMatrix(true);
      o_chunk.thinInstanceRefreshBoundingInfo(false);
      const o_chunkBounds = o_chunk.getBoundingInfo();
      for (const o_subMesh of o_chunk.subMeshes) {
        o_subMesh.setBoundingInfo(o_chunkBounds);
      }
      o_chunk.freezeWorldMatrix();
    }
  }

  public replacePrototype(
    o_newPrototype: Mesh,
    a_matrices: Float32Array,
    a_positions: readonly IChunkedInstancePosition[]
  ): void {
    this.disposeChunksOnly();
    const o_oldPrototype = this.o_prototype;
    this.o_prototype = o_newPrototype;
    this.preparePrototype(this.o_prototype);
    this.updateInstances(a_matrices, a_positions);
    o_oldPrototype.dispose(false, true);
  }

  public dispose(): void {
    this.disposeChunksOnly();
    this.o_prototype.dispose(false, true);
  }

  private preparePrototype(o_mesh: Mesh): void {
    o_mesh.isPickable = false;
    o_mesh.receiveShadows = this.is_receiveShadows;
    o_mesh.alwaysSelectAsActiveMesh = false;
    o_mesh.thinInstanceCount = 0;
    o_mesh.setEnabled(false);
  }

  private getOrCreateChunk(i_cell: number): Mesh {
    const o_existing = this.a_chunks[i_cell];
    if (o_existing) {
      return o_existing;
    }

    const i_row = Math.floor(i_cell / this.i_gridDivisions);
    const i_col = i_cell % this.i_gridDivisions;
    const s_chunkName = `${this.s_chunkNamePrefix}_${i_row}_${i_col}`;
    const o_chunk = this.o_prototype.clone(s_chunkName, null, true);
    if (!o_chunk) {
      throw new Error(`[ChunkedThinInstanceLayer] Failed to clone chunk ${s_chunkName}`);
    }

    // Thin instances attach world0..world3 vertex buffers to Geometry, so each chunk needs its own Geometry
    // while still sharing the prototype's Material and Textures.
    o_chunk.makeGeometryUnique();
    o_chunk.isPickable = this.is_pickable;
    o_chunk.receiveShadows = this.is_receiveShadows;
    o_chunk.alwaysSelectAsActiveMesh = false;
    o_chunk.setEnabled(true);
    this.a_chunks[i_cell] = o_chunk;
    return o_chunk;
  }

  private disposeChunksOnly(): void {
    for (let i_cell = 0; i_cell < this.a_chunks.length; i_cell++) {
      const o_chunk = this.a_chunks[i_cell];
      if (o_chunk) {
        o_chunk.dispose(false, false);
        this.a_chunks[i_cell] = null;
      }
      this.a_chunkMatrices[i_cell] = null;
    }
  }
}

