import { IMapPoint, MapLayout } from '../../map/MapLayout';
import { MapGeometryEditor } from './MapGeometryEditor';

/**
 * Поиск ближайших редактируемых узлов и объектов карты под курсором.
 */
export class MapTargetPicker {
  private readonly o_geometryEditor = new MapGeometryEditor();
  public findNearestExistingNode(f_x: number, f_z: number, o_layout: MapLayout, _o_widthOnlyPoints: ReadonlySet<IMapPoint>, a_widthHandles: readonly any[]): any {
    const f_maxSq = 2.5 * 2.5;
    let f_bestSq = f_maxSq;
    let o_best: any | null = null;

    const consider = (
      sid_kind: any['sid_kind'],
      i_index: number,
      i_subIndex: number,
      o_point: IMapPoint
    ): void => {
      const f_dx = f_x - o_point.f_x;
      const f_dz = f_z - o_point.f_z;
      const f_sq = f_dx * f_dx + f_dz * f_dz;
      if (f_sq < f_bestSq) {
        f_bestSq = f_sq;
        o_best = { sid_kind, i_index, i_subIndex, o_point };
      }
    };

    for (let i_campIdx = 0; i_campIdx < o_layout.o_data.a_camps.length; i_campIdx++) {
      const o_camp = o_layout.o_data.a_camps[i_campIdx];
      const f_dx = f_x - o_camp.o_position.f_x;
      const f_dz = f_z - o_camp.o_position.f_z;
      if (f_dx * f_dx + f_dz * f_dz <= 1.5 * 1.5) {
        return { sid_kind: 'camp', i_index: i_campIdx, i_subIndex: 0, o_point: o_camp.o_position };
      }
    }

    const f_widthMaxSq = 2.5 * 2.5;
    let f_bestWidthSq = f_widthMaxSq;
    for (const o_handle of a_widthHandles) {
      const f_dx = f_x - o_handle.o_point.f_x;
      const f_dz = f_z - o_handle.o_point.f_z;
      const f_distSq = f_dx * f_dx + f_dz * f_dz;
      if (f_distSq < f_bestWidthSq) {
        f_bestWidthSq = f_distSq;
        o_best = o_handle;
      }
    }
    if (o_best) {
      return o_best;
    }

    o_layout.o_data.a_camps.forEach((o_camp, i_campIdx) => {
      const f_rad = o_camp.f_radius;
      (o_camp.a_edgeSectors ?? []).forEach((o_sec, i_secIdx) => {
        consider('camp_edge_node', i_campIdx, i_secIdx * 2, {
          f_x: o_camp.o_position.f_x + Math.cos(o_sec.f_angleA) * f_rad,
          f_z: o_camp.o_position.f_z + Math.sin(o_sec.f_angleA) * f_rad,
        });
        consider('camp_edge_node', i_campIdx, i_secIdx * 2 + 1, {
          f_x: o_camp.o_position.f_x + Math.cos(o_sec.f_angleB) * f_rad,
          f_z: o_camp.o_position.f_z + Math.sin(o_sec.f_angleB) * f_rad,
        });
      });
    });
    o_layout.o_data.a_riverPoints.forEach((o_pt, i_idx) => {
      consider('river_node', i_idx, 0, o_pt);
    });
    o_layout.o_data.a_lanes.forEach((o_lane, i_laneIdx) => {
      o_lane.a_points.forEach((o_pt, i_ptIdx) => {
        consider('lane_node', i_laneIdx, i_ptIdx, o_pt);
      });
    });

    return o_best;
  }

  public findNearestEditable(f_x: number, f_z: number, o_layout: MapLayout, _o_widthOnlyPoints: ReadonlySet<IMapPoint>, a_widthHandles: readonly any[]): any {
    const f_maxRadiusSq = 3.5 * 3.5;
    let f_bestSq = f_maxRadiusSq;
    let o_best: any | null = null;

    const consider = (
      sid_kind: any['sid_kind'],
      i_index: number,
      i_subIndex: number,
      o_point: IMapPoint
    ): void => {
      const f_dx = f_x - o_point.f_x;
      const f_dz = f_z - o_point.f_z;
      const f_distSq = f_dx * f_dx + f_dz * f_dz;
      if (f_distSq < f_bestSq) {
        f_bestSq = f_distSq;
        o_best = { sid_kind, i_index, i_subIndex, o_point };
      }
    };

    for (let i_campIdx = 0; i_campIdx < o_layout.o_data.a_camps.length; i_campIdx++) {
      const o_camp = o_layout.o_data.a_camps[i_campIdx];
      const f_dx = f_x - o_camp.o_position.f_x;
      const f_dz = f_z - o_camp.o_position.f_z;
      if (f_dx * f_dx + f_dz * f_dz <= 1.5 * 1.5) {
        return { sid_kind: 'camp', i_index: i_campIdx, i_subIndex: 0, o_point: o_camp.o_position };
      }
    }

    const f_widthMaxSq = 2.5 * 2.5;
    let f_bestWidthSq = f_widthMaxSq;
    for (const o_handle of a_widthHandles) {
      const f_dx = f_x - o_handle.o_point.f_x;
      const f_dz = f_z - o_handle.o_point.f_z;
      const f_distSq = f_dx * f_dx + f_dz * f_dz;
      if (f_distSq < f_bestWidthSq) {
        f_bestWidthSq = f_distSq;
        o_best = o_handle;
      }
    }
    if (o_best) {
      return o_best;
    }

    o_layout.o_data.a_camps.forEach((o_camp, i_campIdx) => {
      const f_rad = o_camp.f_radius;
      (o_camp.a_edgeSectors ?? []).forEach((o_sec, i_secIdx) => {
        consider('camp_edge_node', i_campIdx, i_secIdx * 2, {
          f_x: o_camp.o_position.f_x + Math.cos(o_sec.f_angleA) * f_rad,
          f_z: o_camp.o_position.f_z + Math.sin(o_sec.f_angleA) * f_rad,
        });
        consider('camp_edge_node', i_campIdx, i_secIdx * 2 + 1, {
          f_x: o_camp.o_position.f_x + Math.cos(o_sec.f_angleB) * f_rad,
          f_z: o_camp.o_position.f_z + Math.sin(o_sec.f_angleB) * f_rad,
        });
      });
    });
    const f_wallRadius = 12.6;
    o_layout.o_data.a_bases.forEach((o_base, i_baseIdx) => {
      o_base.a_anchorAngles.forEach((f_offset, i_ancIdx) => {
        const f_ang = o_base.f_facingAngle + f_offset;
        consider('base_anchor', i_baseIdx, i_ancIdx, {
          f_x: o_base.o_position.f_x + Math.sin(f_ang) * f_wallRadius,
          f_z: o_base.o_position.f_z + Math.cos(f_ang) * f_wallRadius,
        });
      });
    });
    o_layout.o_data.a_riverPoints.forEach((o_pt, i_idx) => {
      consider('river_node', i_idx, 0, o_pt);
    });
    o_layout.o_data.a_lanes.forEach((o_lane, i_laneIdx) => {
      o_lane.a_points.forEach((o_pt, i_ptIdx) => {
        consider('lane_node', i_laneIdx, i_ptIdx, o_pt);
      });
    });
    o_layout.o_data.a_towers.forEach((o_tower, i_idx) => {
      consider('tower', i_idx, 0, o_tower.o_position);
    });
    o_layout.o_data.a_camps.forEach((o_camp, i_idx) => {
      consider('camp', i_idx, 0, o_camp.o_position);
    });
    o_layout.o_data.a_trees.forEach((o_tree, i_idx) => {
      consider('tree', i_idx, 0, o_tree);
    });
    o_layout.o_data.a_rocks.forEach((o_rock, i_idx) => {
      consider('rock', i_idx, 0, o_rock);
    });

    if (o_best) {
      return o_best;
    }

    // Fallback: allow clicking anywhere on a base, center plaza, river body, or lane body.
    const f_baseRadius = o_layout.o_data.f_baseStubRadius;
    for (let i_baseIdx = 0; i_baseIdx < o_layout.o_data.a_bases.length; i_baseIdx++) {
      const o_base = o_layout.o_data.a_bases[i_baseIdx];
      if (Math.hypot(f_x - o_base.o_position.f_x, f_z - o_base.o_position.f_z) <= f_baseRadius) {
        return { sid_kind: 'base', i_index: i_baseIdx, i_subIndex: 0, o_point: o_base.o_position };
      }
    }

    const f_riverHalf = o_layout.o_data.f_riverWidth * 0.5 + 0.5;
    if (this.o_geometryEditor.distanceToPoints(f_x, f_z, o_layout.o_data.a_riverPoints) <= f_riverHalf) {
      const i_nearestIdx = this.o_geometryEditor.findNearestPointIndex(f_x, f_z, o_layout.o_data.a_riverPoints);
      return {
        sid_kind: 'river_node',
        i_index: i_nearestIdx,
        i_subIndex: 0,
        o_point: o_layout.o_data.a_riverPoints[i_nearestIdx],
      };
    }

    for (let i_laneIdx = 0; i_laneIdx < o_layout.o_data.a_lanes.length; i_laneIdx++) {
      const o_lane = o_layout.o_data.a_lanes[i_laneIdx];
      if (this.o_geometryEditor.distanceToPoints(f_x, f_z, o_lane.a_points) <= o_lane.f_width * 0.5 + 0.5) {
        const i_nearestPt = this.o_geometryEditor.findNearestPointIndex(f_x, f_z, o_lane.a_points);
        return {
          sid_kind: 'lane_node',
          i_index: i_laneIdx,
          i_subIndex: i_nearestPt,
          o_point: o_lane.a_points[i_nearestPt],
        };
      }
    }

    return null;
  }

}
