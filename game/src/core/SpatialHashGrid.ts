/**
 * Uniform 2D spatial hash grid for fast radius queries with zero per-frame allocations.
 * Each item is stored in the single cell containing its center; queries expand by the
 * maximum inserted item radius so every candidate is returned at most once.
 */
export class SpatialHashGrid<T> {
  private readonly f_invCellSize: number;
  private readonly o_cells = new Map<number, T[]>();
  private readonly a_usedKeys: number[] = [];
  private f_maxItemRadius = 0;

  public constructor(f_cellSize: number) {
    this.f_invCellSize = 1 / Math.max(0.1, f_cellSize);
  }

  public clear(): void {
    for (let i_idx = 0; i_idx < this.a_usedKeys.length; i_idx += 1) {
      const a_bucket = this.o_cells.get(this.a_usedKeys[i_idx]);
      if (a_bucket) {
        a_bucket.length = 0;
      }
    }
    this.a_usedKeys.length = 0;
    this.f_maxItemRadius = 0;
  }

  public insert(f_x: number, f_z: number, f_radius: number, o_item: T): void {
    if (f_radius > this.f_maxItemRadius) {
      this.f_maxItemRadius = f_radius;
    }
    const i_cx = Math.floor(f_x * this.f_invCellSize);
    const i_cz = Math.floor(f_z * this.f_invCellSize);
    const i_key = SpatialHashGrid.packKey(i_cx, i_cz);
    let a_bucket = this.o_cells.get(i_key);
    if (!a_bucket) {
      a_bucket = [];
      this.o_cells.set(i_key, a_bucket);
    }
    if (a_bucket.length === 0) {
      this.a_usedKeys.push(i_key);
    }
    a_bucket.push(o_item);
  }

  /**
   * Collects all items whose cell overlaps the query circle expanded by the max item radius.
   * Writes into caller-owned buffer `a_out` to avoid allocations.
   */
  public queryRadius(f_x: number, f_z: number, f_radius: number, a_out: T[]): void {
    a_out.length = 0;
    const f_searchRadius = f_radius + this.f_maxItemRadius;
    const i_minCx = Math.floor((f_x - f_searchRadius) * this.f_invCellSize);
    const i_maxCx = Math.floor((f_x + f_searchRadius) * this.f_invCellSize);
    const i_minCz = Math.floor((f_z - f_searchRadius) * this.f_invCellSize);
    const i_maxCz = Math.floor((f_z + f_searchRadius) * this.f_invCellSize);

    for (let i_cx = i_minCx; i_cx <= i_maxCx; i_cx += 1) {
      for (let i_cz = i_minCz; i_cz <= i_maxCz; i_cz += 1) {
        const a_bucket = this.o_cells.get(SpatialHashGrid.packKey(i_cx, i_cz));
        if (!a_bucket || a_bucket.length === 0) {
          continue;
        }
        for (let i_idx = 0; i_idx < a_bucket.length; i_idx += 1) {
          a_out.push(a_bucket[i_idx]);
        }
      }
    }
  }

  private static packKey(i_cx: number, i_cz: number): number {
    return (i_cx + 32768) * 65536 + (i_cz + 32768);
  }
}

