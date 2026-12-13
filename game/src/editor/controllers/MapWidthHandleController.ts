import { IMapPoint, MapLayout } from '../../map/MapLayout';
import { MapLayerKind } from '../../map/MapWorld';
import { MapGeometryEditor } from '../tools/MapGeometryEditor';

export interface IWidthHandleTarget {
  readonly sid_kind: 'width_handle';
  readonly i_index: number;
  readonly i_subIndex: number;
  readonly o_point: IMapPoint;
  readonly sid_widthOwner?: 'lane' | 'river' | 'camp' | 'camp_radius';
  readonly sid_widthSide?: 'left' | 'right';
}

export interface IWidthHandleApplyResult {
  readonly sid_layer: MapLayerKind;
  readonly is_refreshAllNodes: boolean;
  readonly text_status: string;
}

/**
 * Управляет вычислением и перемещением ручек ширины лагерей, реки и дорог.
 */
export class MapWidthHandleController {
  private readonly o_geometryEditor: MapGeometryEditor;

  public constructor(o_geometryEditor: MapGeometryEditor) {
    this.o_geometryEditor = o_geometryEditor;
  }

  public getWidthHandles(o_layout: MapLayout): IWidthHandleTarget[] {
    const a_handles: IWidthHandleTarget[] = [];
    const o_data = o_layout.o_data;

    o_data.a_camps.forEach((o_camp, i_idx) => {
      const a_sectors = o_camp.a_edgeSectors ?? [];
      a_sectors.forEach((o_sec, i_secIdx) => {
        let f_delta = o_sec.f_angleB - o_sec.f_angleA;
        while (f_delta > Math.PI) f_delta -= Math.PI * 2;
        while (f_delta < -Math.PI) f_delta += Math.PI * 2;
        const f_midAngle = o_sec.f_angleA + f_delta * 0.5;
        const f_rad = o_sec.f_radius;
        a_handles.push({
          sid_kind: 'width_handle',
          sid_widthOwner: 'camp',
          i_index: i_idx,
          i_subIndex: i_secIdx,
          o_point: {
            f_x: o_camp.o_position.f_x + Math.cos(f_midAngle) * f_rad,
            f_z: o_camp.o_position.f_z + Math.sin(f_midAngle) * f_rad,
          },
        });
      });
    });

    this.appendPathSideHandles(
      a_handles,
      o_data.a_riverPoints,
      o_data.a_riverSideWidths,
      o_data.f_riverWidth * 0.5,
      'river',
      0
    );

    o_data.a_lanes.forEach((o_lane, i_laneIdx) => {
      this.appendPathSideHandles(
        a_handles,
        o_lane.a_points,
        o_lane.a_sideWidths,
        o_lane.f_width * 0.5,
        'lane',
        i_laneIdx
      );
    });

    return a_handles;
  }

  public applyWidthHandleMove(
    o_layout: MapLayout,
    o_target: IWidthHandleTarget,
    f_x: number,
    f_z: number
  ): IWidthHandleApplyResult | null {
    const o_data = o_layout.o_data;
    if (o_target.sid_widthOwner === 'camp_radius') {
      const o_camp = o_data.a_camps[o_target.i_index];
      const f_newRadius = Math.max(
        3,
        Math.min(18, Math.hypot(f_x - o_camp.o_position.f_x, f_z - o_camp.o_position.f_z))
      );
      o_camp.f_radius = f_newRadius;
      return {
        sid_layer: 'camps',
        is_refreshAllNodes: true,
        text_status: `Радиус лагеря: ${f_newRadius.toFixed(1)}`,
      };
    }

    if (o_target.sid_widthOwner === 'camp') {
      const o_camp = o_data.a_camps[o_target.i_index];
      const f_newRadius = Math.max(
        2,
        Math.min(22, Math.hypot(f_x - o_camp.o_position.f_x, f_z - o_camp.o_position.f_z))
      );
      const o_sec = o_camp.a_edgeSectors?.[o_target.i_subIndex];
      if (o_sec) {
        o_sec.f_radius = f_newRadius;
      }
      return {
        sid_layer: 'camps',
        is_refreshAllNodes: true,
        text_status: `Выгиб сектора лагеря: ${f_newRadius.toFixed(1)}`,
      };
    }

    if (o_target.sid_widthOwner === 'river') {
      if (!o_data.a_riverSideWidths) {
        const f_def = o_data.f_riverWidth * 0.5;
        o_data.a_riverSideWidths = o_data.a_riverPoints.map(() => ({ f_left: f_def, f_right: f_def }));
      }
      const f_halfDist = this.updatePathSideWidth(
        o_data.a_riverPoints,
        o_data.a_riverSideWidths,
        o_target.i_subIndex,
        o_target.sid_widthSide,
        f_x,
        f_z
      );
      return {
        sid_layer: 'river',
        is_refreshAllNodes: false,
        text_status: `Отступ реки: ${f_halfDist.toFixed(1)}`,
      };
    }

    if (o_target.sid_widthOwner === 'lane') {
      const o_lane = o_data.a_lanes[o_target.i_index];
      if (!o_lane.a_sideWidths) {
        const f_def = o_lane.f_width * 0.5;
        o_lane.a_sideWidths = o_lane.a_points.map(() => ({ f_left: f_def, f_right: f_def }));
      }
      const f_halfDist = this.updatePathSideWidth(
        o_lane.a_points,
        o_lane.a_sideWidths,
        o_target.i_subIndex,
        o_target.sid_widthSide,
        f_x,
        f_z
      );
      return {
        sid_layer: 'lanes',
        is_refreshAllNodes: false,
        text_status: `Отступ дороги: ${f_halfDist.toFixed(1)}`,
      };
    }

    return null;
  }

  private appendPathSideHandles(
    a_handles: IWidthHandleTarget[],
    a_points: readonly IMapPoint[],
    a_sideWidths: ReadonlyArray<{ f_left: number; f_right: number }> | undefined,
    f_defaultHalfWidth: number,
    sid_owner: 'river' | 'lane',
    i_index: number
  ): void {
    a_points.forEach((o_pt, i_ptIdx) => {
      const o_sw = a_sideWidths?.[i_ptIdx];
      const f_left = o_sw ? o_sw.f_left : f_defaultHalfWidth;
      const f_right = o_sw ? o_sw.f_right : f_defaultHalfWidth;
      const o_n = this.o_geometryEditor.getSegmentNormal(a_points, i_ptIdx);
      a_handles.push({
        sid_kind: 'width_handle',
        sid_widthOwner: sid_owner,
        sid_widthSide: 'left',
        i_index,
        i_subIndex: i_ptIdx,
        o_point: { f_x: o_pt.f_x + o_n.f_nx * f_left, f_z: o_pt.f_z + o_n.f_nz * f_left },
      });
      a_handles.push({
        sid_kind: 'width_handle',
        sid_widthOwner: sid_owner,
        sid_widthSide: 'right',
        i_index,
        i_subIndex: i_ptIdx,
        o_point: { f_x: o_pt.f_x - o_n.f_nx * f_right, f_z: o_pt.f_z - o_n.f_nz * f_right },
      });
    });
  }

  private updatePathSideWidth(
    a_points: readonly IMapPoint[],
    a_sideWidths: Array<{ f_left: number; f_right: number }>,
    i_subIndex: number,
    sid_widthSide: 'left' | 'right' | undefined,
    f_x: number,
    f_z: number
  ): number {
    const o_pt = a_points[i_subIndex];
    const o_n = this.o_geometryEditor.getSegmentNormal(a_points, i_subIndex);
    const f_sign = sid_widthSide === 'left' ? 1 : -1;
    const f_proj = (f_x - o_pt.f_x) * o_n.f_nx * f_sign + (f_z - o_pt.f_z) * o_n.f_nz * f_sign;
    const f_halfDist = Math.max(1, Math.min(16, f_proj));
    const o_sw = a_sideWidths[i_subIndex];
    if (sid_widthSide === 'left') {
      o_sw.f_left = f_halfDist;
    } else {
      o_sw.f_right = f_halfDist;
    }
    return f_halfDist;
  }
}

