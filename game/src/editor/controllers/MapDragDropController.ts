import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { IMapPoint, MapLayout } from '../../map/MapLayout';
import { MapLayerKind, MapWorld } from '../../map/MapWorld';
import { MapEditorOverlay } from '../overlays/MapEditorOverlay';

export interface IDragEditableTarget {
  readonly sid_kind:
    | 'base'
    | 'base_anchor'
    | 'lane_node'
    | 'river_node'
    | 'camp_edge_node'
    | 'width_handle'
    | 'tower'
    | 'camp'
    | 'tree'
    | 'rock'
    | 'center_plaza';
  readonly i_index: number;
  readonly i_subIndex: number;
  readonly o_point: IMapPoint;
  readonly sid_widthOwner?: 'lane' | 'river' | 'camp' | 'camp_radius';
  readonly sid_widthSide?: 'left' | 'right';
}

export interface IMapDragDropDeps {
  readonly o_layout: MapLayout;
  readonly o_mapWorld: MapWorld;
  readonly o_overlay: MapEditorOverlay;
  readonly o_selectedNodeMesh: Mesh;
  readonly fn_getLayerForTarget: (sid_kind: IDragEditableTarget['sid_kind']) => MapLayerKind;
  readonly fn_isNodeTarget: (sid_kind: IDragEditableTarget['sid_kind']) => boolean;
  readonly fn_isNearSameObjectNode: (
    f_x: number,
    f_z: number,
    o_exclude: IMapPoint,
    a_points: readonly IMapPoint[]
  ) => boolean;
  readonly fn_applyWidthHandleMove: (o_target: IDragEditableTarget, f_x: number, f_z: number) => void;
  readonly fn_moveAttachedNodes: (
    f_oldX: number,
    f_oldZ: number,
    f_newX: number,
    f_newZ: number,
    o_exclude?: IMapPoint
  ) => void;
  readonly fn_refreshNodeMarkers: () => void;
  readonly fn_refreshAnchorMarkers: () => void;
  readonly fn_showGrabbedOutline: (o_hit: IDragEditableTarget) => void;
  readonly fn_hideGrabbedOutline: () => void;
  readonly fn_clearSelection: () => void;
}

/**
 * Обрабатывает завершение перетаскивания (drop) и отцепление узлов карты по двойному клику.
 */
export class MapDragDropController {
  private readonly o_deps: IMapDragDropDeps;

  public constructor(o_deps: IMapDragDropDeps) {
    this.o_deps = o_deps;
  }

  public finishDrag(
    o_finishedTarget: IDragEditableTarget,
    f_nextX: number,
    f_nextZ: number
  ): void {
    const o_d = this.o_deps;
    const sid_layer = o_d.fn_getLayerForTarget(o_finishedTarget.sid_kind);
    const f_prevX = o_finishedTarget.o_point.f_x;
    const f_prevZ = o_finishedTarget.o_point.f_z;
    const is_moved = f_prevX !== f_nextX || f_prevZ !== f_nextZ;

    if (!is_moved) {
      if (!o_d.fn_isNodeTarget(o_finishedTarget.sid_kind)) {
        o_d.fn_hideGrabbedOutline();
      }
      return;
    }

    if (o_finishedTarget.sid_kind === 'lane_node' || o_finishedTarget.sid_kind === 'river_node') {
      const a_ownPoints =
        o_finishedTarget.sid_kind === 'river_node'
          ? o_d.o_layout.o_data.a_riverPoints
          : o_d.o_layout.o_data.a_lanes[o_finishedTarget.i_index].a_points;
      if (
        a_ownPoints.length > 2 &&
        o_d.fn_isNearSameObjectNode(f_nextX, f_nextZ, o_finishedTarget.o_point, a_ownPoints)
      ) {
        const i_removeIdx = a_ownPoints.indexOf(o_finishedTarget.o_point);
        if (i_removeIdx !== -1) {
          a_ownPoints.splice(i_removeIdx, 1);
          o_d.fn_clearSelection();
          o_d.o_mapWorld.rebuildLayer(sid_layer);
          o_d.fn_refreshNodeMarkers();
          o_d.o_overlay.setStatus('Узел удалён при наложении');
          return;
        }
      }
    }

    if (o_finishedTarget.sid_kind === 'width_handle') {
      o_d.fn_applyWidthHandleMove(o_finishedTarget, f_nextX, f_nextZ);
      o_d.fn_hideGrabbedOutline();
      return;
    }

    if (o_finishedTarget.sid_kind === 'camp_edge_node') {
      const o_camp = o_d.o_layout.o_data.a_camps[o_finishedTarget.i_index];
      const i_secIdx = Math.floor(o_finishedTarget.i_subIndex / 2);
      const i_endIdx = o_finishedTarget.i_subIndex % 2;
      const o_sec = o_camp?.a_edgeSectors?.[i_secIdx];
      if (o_sec && o_camp?.a_edgeSectors) {
        const f_oldAng = i_endIdx === 0 ? o_sec.f_angleA : o_sec.f_angleB;
        const f_ang = Math.atan2(f_nextZ - o_camp.o_position.f_z, f_nextX - o_camp.o_position.f_x);
        for (const o_otherSec of o_camp.a_edgeSectors) {
          if (Math.abs(o_otherSec.f_angleA - f_oldAng) < 0.01) {
            o_otherSec.f_angleA = f_ang;
          }
          if (Math.abs(o_otherSec.f_angleB - f_oldAng) < 0.01) {
            o_otherSec.f_angleB = f_ang;
          }
        }
        o_d.o_mapWorld.rebuildLayer('camps');
        o_d.fn_refreshNodeMarkers();
        o_d.o_overlay.setStatus('Узел лагеря перемещён по радиусу');
      }
      o_d.fn_hideGrabbedOutline();
      return;
    }

    if (o_finishedTarget.sid_kind === 'base_anchor') {
      const o_base = o_d.o_layout.o_data.a_bases[o_finishedTarget.i_index];
      const f_wallRadius = 12.6;
      const f_oldAng = o_base.f_facingAngle + o_base.a_anchorAngles[o_finishedTarget.i_subIndex];
      const f_oldX = o_base.o_position.f_x + Math.sin(f_oldAng) * f_wallRadius;
      const f_oldZ = o_base.o_position.f_z + Math.cos(f_oldAng) * f_wallRadius;

      const f_dx = f_nextX - o_base.o_position.f_x;
      const f_dz = f_nextZ - o_base.o_position.f_z;
      o_base.a_anchorAngles[o_finishedTarget.i_subIndex] = Math.atan2(f_dx, f_dz) - o_base.f_facingAngle;

      o_d.fn_moveAttachedNodes(f_oldX, f_oldZ, f_nextX, f_nextZ);
      o_d.fn_refreshAnchorMarkers();
      o_d.fn_refreshNodeMarkers();
      o_d.fn_hideGrabbedOutline();
      o_d.o_overlay.setStatus('Пипка базы и привязанные узлы перемещены');
      return;
    }

    if (o_finishedTarget.sid_kind === 'base') {
      const o_base = o_d.o_layout.o_data.a_bases[o_finishedTarget.i_index];
      const f_wallRadius = 12.6;
      const a_oldAnchors = o_base.a_anchorAngles.map((f_offset) => {
        const f_ang = o_base.f_facingAngle + f_offset;
        return {
          f_x: o_base.o_position.f_x + Math.sin(f_ang) * f_wallRadius,
          f_z: o_base.o_position.f_z + Math.cos(f_ang) * f_wallRadius,
        };
      });

      o_finishedTarget.o_point.f_x = f_nextX;
      o_finishedTarget.o_point.f_z = f_nextZ;
      const o_center = o_d.o_layout.o_data.o_centerPosition;
      o_base.f_facingAngle = Math.atan2(
        o_center.f_x - o_base.o_position.f_x,
        o_center.f_z - o_base.o_position.f_z
      );

      o_base.a_anchorAngles.forEach((f_offset, i_ancIdx) => {
        const f_ang = o_base.f_facingAngle + f_offset;
        const f_newX = o_base.o_position.f_x + Math.sin(f_ang) * f_wallRadius;
        const f_newZ = o_base.o_position.f_z + Math.cos(f_ang) * f_wallRadius;
        o_d.fn_moveAttachedNodes(
          a_oldAnchors[i_ancIdx].f_x,
          a_oldAnchors[i_ancIdx].f_z,
          f_newX,
          f_newZ
        );
      });
    } else {
      o_finishedTarget.o_point.f_x = f_nextX;
      o_finishedTarget.o_point.f_z = f_nextZ;
      o_d.fn_moveAttachedNodes(f_prevX, f_prevZ, f_nextX, f_nextZ, o_finishedTarget.o_point);
    }

    o_d.o_mapWorld.rebuildLayer(sid_layer);
    if (o_d.fn_isNodeTarget(o_finishedTarget.sid_kind) || o_finishedTarget.sid_kind === 'camp') {
      o_d.fn_refreshNodeMarkers();
      o_d.fn_refreshAnchorMarkers();
      o_d.o_selectedNodeMesh.position.x = f_nextX;
      o_d.o_selectedNodeMesh.position.z = f_nextZ;
      o_d.fn_showGrabbedOutline(o_finishedTarget);
    } else {
      o_d.fn_hideGrabbedOutline();
    }
    o_d.o_overlay.setStatus('Объект перемещён (не забудьте сохранить)');
  }

  public detachNodeOnDoubleClick(
    o_target: IDragEditableTarget,
    f_clickX: number,
    f_clickZ: number
  ): void {
    const o_d = this.o_deps;
    if (
      o_target.sid_kind !== 'lane_node' &&
      o_target.sid_kind !== 'river_node' &&
      o_target.sid_kind !== 'center_plaza'
    ) {
      return;
    }
    const f_dx = f_clickX - o_target.o_point.f_x;
    const f_dz = f_clickZ - o_target.o_point.f_z;
    if (f_dx * f_dx + f_dz * f_dz > 3.5 * 3.5) {
      return;
    }

    o_target.o_point.f_x += 2.5;
    o_target.o_point.f_z += 2.5;
    const sid_layer = o_d.fn_getLayerForTarget(o_target.sid_kind);
    o_d.o_mapWorld.rebuildLayer(sid_layer);
    o_d.fn_refreshNodeMarkers();
    o_d.o_selectedNodeMesh.position.x = o_target.o_point.f_x;
    o_d.o_selectedNodeMesh.position.z = o_target.o_point.f_z;
    o_d.fn_showGrabbedOutline(o_target);
    o_d.o_overlay.setStatus('Узел отцеплен (не забудьте сохранить)');
  }
}

