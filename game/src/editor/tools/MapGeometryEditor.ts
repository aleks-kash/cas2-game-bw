import { IMapPoint, MapLayout } from '../../map/MapLayout';
import { MapWorld } from '../../map/MapWorld';

/**
 * Pure geometry helpers for map lane/river polylines and node picking.
 */
export class MapGeometryEditor {
  public getSegmentNormal(a_points: readonly IMapPoint[], i_idx: number): { f_nx: number; f_nz: number } {
    const o_prev = a_points[Math.max(0, i_idx - 1)];
    const o_next = a_points[Math.min(a_points.length - 1, i_idx + 1)];
    const f_tx = o_next.f_x - o_prev.f_x;
    const f_tz = o_next.f_z - o_prev.f_z;
    const f_len = Math.hypot(f_tx, f_tz) || 1;
    return { f_nx: -f_tz / f_len, f_nz: f_tx / f_len };
  }

  public distanceToPoints(f_x: number, f_z: number, a_points: readonly IMapPoint[]): number {
    let f_minSq = Number.POSITIVE_INFINITY;
    for (let i_idx = 0; i_idx < a_points.length - 1; i_idx++) {
      const o_start = a_points[i_idx];
      const o_end = a_points[i_idx + 1];
      const f_dx = o_end.f_x - o_start.f_x;
      const f_dz = o_end.f_z - o_start.f_z;
      const f_lenSq = f_dx * f_dx + f_dz * f_dz;
      let f_proj = f_lenSq === 0 ? 0 : ((f_x - o_start.f_x) * f_dx + (f_z - o_start.f_z) * f_dz) / f_lenSq;
      if (f_proj < 0) f_proj = 0;
      if (f_proj > 1) f_proj = 1;
      const f_rx = f_x - (o_start.f_x + f_proj * f_dx);
      const f_rz = f_z - (o_start.f_z + f_proj * f_dz);
      const f_sq = f_rx * f_rx + f_rz * f_rz;
      if (f_sq < f_minSq) {
        f_minSq = f_sq;
      }
    }
    return Math.sqrt(f_minSq);
  }

  public findNearestPointIndex(f_x: number, f_z: number, a_points: readonly IMapPoint[]): number {
    let i_best = 0;
    let f_bestSq = Number.POSITIVE_INFINITY;
    for (let i_idx = 0; i_idx < a_points.length; i_idx++) {
      const f_dx = f_x - a_points[i_idx].f_x;
      const f_dz = f_z - a_points[i_idx].f_z;
      const f_sq = f_dx * f_dx + f_dz * f_dz;
      if (f_sq < f_bestSq) {
        f_bestSq = f_sq;
        i_best = i_idx;
      }
    }
    return i_best;
  }

  public insertPointOnClosestSegment(
    f_x: number,
    f_z: number,
    a_points: IMapPoint[]
  ): void {
    if (a_points.length < 2) {
      a_points.push({ f_x, f_z });
      return;
    }
    let i_bestSeg = 0;
    let f_bestSq = Number.POSITIVE_INFINITY;
    for (let i_idx = 0; i_idx < a_points.length - 1; i_idx++) {
      const o_start = a_points[i_idx];
      const o_end = a_points[i_idx + 1];
      const f_dx = o_end.f_x - o_start.f_x;
      const f_dz = o_end.f_z - o_start.f_z;
      const f_lenSq = f_dx * f_dx + f_dz * f_dz;
      let f_proj = f_lenSq === 0 ? 0 : ((f_x - o_start.f_x) * f_dx + (f_z - o_start.f_z) * f_dz) / f_lenSq;
      if (f_proj < 0) f_proj = 0;
      if (f_proj > 1) f_proj = 1;
      const f_rx = f_x - (o_start.f_x + f_proj * f_dx);
      const f_rz = f_z - (o_start.f_z + f_proj * f_dz);
      const f_sq = f_rx * f_rx + f_rz * f_rz;
      if (f_sq < f_bestSq) {
        f_bestSq = f_sq;
        i_bestSeg = i_idx;
      }
    }
    a_points.splice(i_bestSeg + 1, 0, { f_x, f_z });
  }

  public isNearSameObjectNode(
    f_x: number,
    f_z: number,
    o_exclude: IMapPoint,
    a_points: readonly IMapPoint[]
  ): boolean {
    const f_snapSq = 2.2 * 2.2;
    for (const o_pt of a_points) {
      if (o_pt === o_exclude) {
        continue;
      }
      const f_dx = f_x - o_pt.f_x;
      const f_dz = f_z - o_pt.f_z;
      if (f_dx * f_dx + f_dz * f_dz <= f_snapSq) {
        return true;
      }
    }
    return false;
  }

  public moveAttachedNodes(o_layout: MapLayout, o_mapWorld: MapWorld, 
    f_oldX: number,
    f_oldZ: number,
    f_newX: number,
    f_newZ: number,
    o_exclude?: IMapPoint
  ): void {
    const f_epsSq = 0.08 * 0.08;
    let is_lanesDirty = false;
    let is_riverDirty = false;

    const tryMovePoint = (o_pt: IMapPoint): boolean => {
      if (o_pt === o_exclude) {
        return false;
      }
      const f_dx = o_pt.f_x - f_oldX;
      const f_dz = o_pt.f_z - f_oldZ;
      if (f_dx * f_dx + f_dz * f_dz <= f_epsSq) {
        o_pt.f_x = f_newX;
        o_pt.f_z = f_newZ;
        return true;
      }
      return false;
    };

    if (tryMovePoint(o_layout.o_data.o_centerPosition)) {
      is_lanesDirty = true;
    }
    for (const o_lane of o_layout.o_data.a_lanes) {
      for (const o_pt of o_lane.a_points) {
        if (tryMovePoint(o_pt)) {
          is_lanesDirty = true;
        }
      }
    }
    for (const o_pt of o_layout.o_data.a_riverPoints) {
      if (tryMovePoint(o_pt)) {
        is_riverDirty = true;
      }
    }

    if (is_lanesDirty) {
      o_mapWorld.rebuildLayer('lanes');
    }
    if (is_riverDirty) {
      o_mapWorld.rebuildLayer('river');
    }
  }


  public snapToNearestNode(f_x: number, f_z: number, o_exclude: IMapPoint | undefined, o_layout: MapLayout, fn_getBaseAnchorPoints: () => IMapPoint[]): IMapPoint {
    const f_snapRadiusSq = 2.2 * 2.2;
    let f_bestSq = f_snapRadiusSq;
    let o_best: IMapPoint | null = null;

    const considerNode = (o_pt: IMapPoint): void => {
      if (o_pt === o_exclude) {
        return;
      }
      const f_dx = f_x - o_pt.f_x;
      const f_dz = f_z - o_pt.f_z;
      const f_distSq = f_dx * f_dx + f_dz * f_dz;
      if (f_distSq < f_bestSq) {
        f_bestSq = f_distSq;
        o_best = o_pt;
      }
    };

    considerNode({ f_x: 0, f_z: 0 });
    for (const o_anchor of fn_getBaseAnchorPoints()) {
      considerNode(o_anchor);
    }
    considerNode(o_layout.o_data.o_centerPosition);
    for (const o_pt of o_layout.o_data.a_riverPoints) {
      considerNode(o_pt);
    }
    for (const o_lane of o_layout.o_data.a_lanes) {
      for (const o_pt of o_lane.a_points) {
        considerNode(o_pt);
      }
    }

    if (o_best) {
      const o_snapped = o_best as IMapPoint;
      return { f_x: o_snapped.f_x, f_z: o_snapped.f_z };
    }
    return { f_x, f_z };
  }

}