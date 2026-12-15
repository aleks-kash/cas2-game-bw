import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { IMapPoint, MapLayout } from '../../map/MapLayout';
import { MapLayerKind, MapWorld } from '../../map/MapWorld';
import { MapEditorOverlay } from '../overlays/MapEditorOverlay';

export interface IEditableTargetLike {
  sid_kind: string;
  i_index: number;
  i_subIndex?: number;
  o_point: IMapPoint;
}

export interface IMapClickContext {
  sid_mode: string;
  sid_team: string;
  is_paintingGrass: boolean;
  i_nextCampNumber: number;
  o_layout: MapLayout;
  o_mapWorld: MapWorld;
  o_overlay: MapEditorOverlay;
  o_selectedTarget: IEditableTargetLike | null;
  o_dragTarget: IEditableTargetLike | null;
  o_dragPreviewMesh: Mesh;
  o_selectedNodeMesh: Mesh;
  fn_applyGrassStroke: (f_x: number, f_z: number) => void;
  fn_insertPointOnClosestSegment: (f_x: number, f_z: number, a_points: IMapPoint[]) => void;
  fn_findNearestEditable: (f_x: number, f_z: number) => IEditableTargetLike | null;
  fn_findNearestExistingNode: (f_x: number, f_z: number) => IEditableTargetLike | null;
  fn_getLayerForTarget: (sid_kind: any) => MapLayerKind;
  fn_isNodeTarget: (sid_kind: any) => boolean;
  fn_showGrabbedOutline: (o_hit: any) => void;
  fn_handleRulerClick: (f_x: number, f_z: number, is_shift: boolean) => void;
  fn_distanceToPoints: (f_x: number, f_z: number, a_points: readonly IMapPoint[]) => number;
  fn_refreshNodeMarkers: () => void;
  fn_refreshAnchorMarkers: () => void;
  fn_clearSelection: () => void;
}

/**
 * Обрабатывает клики по карте в различных режимах редактора (добавление/удаление объектов, узлов, травы).
 */
export class MapClickHandler {
  public handleClick(f_x: number, f_z: number, o_ctx: IMapClickContext): void {
    const o_data = o_ctx.o_layout.o_data;

    if (o_ctx.sid_mode === 'grass_brush' || o_ctx.sid_mode === 'grass_erase') {
      o_ctx.is_paintingGrass = true;
      o_ctx.fn_applyGrassStroke(f_x, f_z);
      return;
    }

    if (o_ctx.sid_mode === 'move') {
      const o_prevSelected = o_ctx.o_selectedTarget;
      if (o_prevSelected) {
        const f_dx = f_x - o_prevSelected.o_point.f_x;
        const f_dz = f_z - o_prevSelected.o_point.f_z;
        if (f_dx * f_dx + f_dz * f_dz <= 3.5 * 3.5) {
          o_ctx.o_dragTarget = o_prevSelected;
          o_ctx.o_dragPreviewMesh.position.x = o_prevSelected.o_point.f_x;
          o_ctx.o_dragPreviewMesh.position.z = o_prevSelected.o_point.f_z;
          o_ctx.o_dragPreviewMesh.setEnabled(true);
          o_ctx.o_overlay.setStatus('Перетаскивание выбранного узла…');
          return;
        }
      }

      const o_hit = o_ctx.fn_findNearestEditable(f_x, f_z);
      if (o_hit) {
        const is_sameObject =
          o_prevSelected !== null &&
          o_hit.sid_kind === o_prevSelected.sid_kind &&
          o_hit.i_index === o_prevSelected.i_index;

        o_ctx.o_dragTarget = o_hit;
        if (o_ctx.fn_isNodeTarget(o_hit.sid_kind)) {
          o_ctx.o_selectedTarget = o_hit;
          o_ctx.o_selectedNodeMesh.position.x = o_hit.o_point.f_x;
          o_ctx.o_selectedNodeMesh.position.z = o_hit.o_point.f_z;
          o_ctx.o_selectedNodeMesh.setEnabled(true);
        } else {
          o_ctx.fn_clearSelection();
        }
        if (!is_sameObject) {
          o_ctx.fn_showGrabbedOutline(o_hit);
        }
        o_ctx.o_dragPreviewMesh.position.x = o_hit.o_point.f_x;
        o_ctx.o_dragPreviewMesh.position.z = o_hit.o_point.f_z;
        o_ctx.o_dragPreviewMesh.setEnabled(true);
        o_ctx.o_overlay.setStatus('Перетаскивание…');
      } else {
        o_ctx.fn_clearSelection();
        o_ctx.o_overlay.setStatus('Объект не найден рядом с курсором');
      }
      return;
    }

    if (o_ctx.sid_mode === 'delete') {
      const o_hit = o_ctx.fn_findNearestEditable(f_x, f_z);
      if (!o_hit) {
        o_ctx.o_overlay.setStatus('Нечего удалить рядом с курсором');
        return;
      }
      if (o_hit.sid_kind === 'tree') {
        o_data.a_trees.splice(o_hit.i_index, 1);
      } else if (o_hit.sid_kind === 'rock') {
        o_data.a_rocks.splice(o_hit.i_index, 1);
      } else if (o_hit.sid_kind === 'tower') {
        o_data.a_towers.splice(o_hit.i_index, 1);
      } else if (o_hit.sid_kind === 'camp') {
        o_data.a_camps.splice(o_hit.i_index, 1);
      } else if (o_hit.sid_kind === 'river_node' && o_data.a_riverPoints.length > 2) {
        o_data.a_riverPoints.splice(o_hit.i_index, 1);
      } else {
        o_ctx.o_overlay.setStatus('Нельзя удалить этот узел');
        return;
      }
      o_ctx.o_mapWorld.rebuildLayer(o_ctx.fn_getLayerForTarget(o_hit.sid_kind));
      if (o_hit.sid_kind === 'river_node') {
        o_ctx.fn_refreshNodeMarkers();
      }
      o_ctx.o_overlay.setStatus('Объект удалён');
      return;
    }

    let sid_addedLayer: MapLayerKind = 'trees';
    if (o_ctx.sid_mode === 'tree') {
      o_data.a_trees.push({
        f_x,
        f_z,
        f_scale: 1.05,
        f_scaleY: 1.1,
        f_rotY: (f_x + f_z) % (Math.PI * 2),
      });
      sid_addedLayer = 'trees';
    } else if (o_ctx.sid_mode === 'rock') {
      o_data.a_rocks.push({
        f_x,
        f_z,
        f_scaleX: 1.1,
        f_scaleY: 0.7,
        f_scaleZ: 1.1,
        f_rotY: (f_x * 0.5) % (Math.PI * 2),
      });
      sid_addedLayer = 'rocks';
    } else if (o_ctx.sid_mode === 'tower' || o_ctx.sid_mode === 'focusar') {
      o_data.a_towers.push({
        sid_team: o_ctx.sid_team,
        ...(o_ctx.sid_mode === 'focusar' ? { sid_kind: 'focusar' } : {}),
        o_position: { f_x, f_z },
        o_color: o_ctx.o_layout.getTeamColor(o_ctx.sid_team),
      });
      sid_addedLayer = 'towers';
    } else if (o_ctx.sid_mode === 'camp') {
      o_data.a_camps.push({
        sid_camp: `custom_camp_${o_ctx.i_nextCampNumber}`,
        o_position: { f_x, f_z },
        f_radius: 6.5,
      });
      o_ctx.i_nextCampNumber++;
      sid_addedLayer = 'camps';
    } else if (o_ctx.sid_mode === 'add_lane') {
      o_data.a_lanes.push({
        sid_lane: `lane_${o_data.a_lanes.length + 1}`,
        f_width: 4.5,
        a_points: [
          { f_x, f_z },
          { f_x: f_x + 4, f_z },
        ],
      });
      sid_addedLayer = 'lanes';
    } else if (o_ctx.sid_mode === 'add_river') {
      o_data.a_riverPoints.push({ f_x, f_z });
      sid_addedLayer = 'river';
    } else if (o_ctx.sid_mode === 'ruler') {
      const is_shift = (window.event as PointerEvent | undefined)?.shiftKey ?? false;
      o_ctx.fn_handleRulerClick(f_x, f_z, is_shift);
      return;
    } else if (o_ctx.sid_mode === 'add_node') {
      const o_existingNode = o_ctx.fn_findNearestExistingNode(f_x, f_z);
      if (o_existingNode) {
        o_ctx.sid_mode = 'move';
        o_ctx.o_overlay.setActiveMode('move');
        o_ctx.o_dragTarget = o_existingNode;
        o_ctx.o_selectedTarget = o_existingNode;
        o_ctx.o_selectedNodeMesh.position.x = o_existingNode.o_point.f_x;
        o_ctx.o_selectedNodeMesh.position.z = o_existingNode.o_point.f_z;
        o_ctx.o_selectedNodeMesh.setEnabled(true);
        o_ctx.fn_showGrabbedOutline(o_existingNode);
        o_ctx.o_dragPreviewMesh.position.x = o_existingNode.o_point.f_x;
        o_ctx.o_dragPreviewMesh.position.z = o_existingNode.o_point.f_z;
        o_ctx.o_dragPreviewMesh.setEnabled(true);
        o_ctx.o_overlay.setStatus('Переключено на «Переместить»');
        return;
      }

      const f_riverHalf = o_data.f_riverWidth * 0.5 + 0.8;
      if (o_ctx.fn_distanceToPoints(f_x, f_z, o_data.a_riverPoints) <= f_riverHalf) {
        o_ctx.fn_insertPointOnClosestSegment(f_x, f_z, o_data.a_riverPoints);
        sid_addedLayer = 'river';
      } else {
        let is_insertedOnLane = false;
        for (const o_lane of o_data.a_lanes) {
          if (o_ctx.fn_distanceToPoints(f_x, f_z, o_lane.a_points) <= o_lane.f_width * 0.5 + 0.8) {
            o_ctx.fn_insertPointOnClosestSegment(f_x, f_z, o_lane.a_points);
            sid_addedLayer = 'lanes';
            is_insertedOnLane = true;
            break;
          }
        }
        if (!is_insertedOnLane) {
          for (const o_camp of o_data.a_camps) {
            const f_dist = Math.hypot(f_x - o_camp.o_position.f_x, f_z - o_camp.o_position.f_z);
            if (f_dist <= o_camp.f_radius + 2.0) {
              const f_ang = Math.atan2(f_z - o_camp.o_position.f_z, f_x - o_camp.o_position.f_x);
              if (!o_camp.a_edgeSectors || o_camp.a_edgeSectors.length === 0) {
                o_camp.a_edgeSectors = [
                  {
                    f_angleA: f_ang - 0.35,
                    f_angleB: f_ang + 0.35,
                    f_radius: o_camp.f_radius,
                  },
                ];
              } else {
                let f_nearestAng = o_camp.a_edgeSectors[0].f_angleA;
                let f_bestDiff = Number.POSITIVE_INFINITY;
                for (const o_sec of o_camp.a_edgeSectors) {
                  for (const f_cand of [o_sec.f_angleA, o_sec.f_angleB]) {
                    let f_diff = Math.abs(f_ang - f_cand) % (Math.PI * 2);
                    if (f_diff > Math.PI) f_diff = Math.PI * 2 - f_diff;
                    if (f_diff < f_bestDiff) {
                      f_bestDiff = f_diff;
                      f_nearestAng = f_cand;
                    }
                  }
                }
                if (f_bestDiff < 0.15) {
                  o_ctx.o_overlay.setStatus('В этом месте уже есть узел');
                  return;
                }
                let f_delta = f_ang - f_nearestAng;
                while (f_delta > Math.PI) f_delta -= Math.PI * 2;
                while (f_delta < -Math.PI) f_delta += Math.PI * 2;
                const f_angleA = f_delta >= 0 ? f_nearestAng : f_ang;
                const f_angleB = f_delta >= 0 ? f_ang : f_nearestAng;
                o_camp.a_edgeSectors.push({
                  f_angleA,
                  f_angleB,
                  f_radius: o_camp.f_radius,
                });
              }
              o_ctx.fn_refreshNodeMarkers();
              o_ctx.o_overlay.setStatus('Добавлены узлы края лагеря');
              return;
            }
          }
          o_ctx.o_overlay.setStatus('Нажмите на дорогу, реку или лагерь, чтобы добавить узел');
          return;
        }
      }
    }

    o_ctx.o_mapWorld.rebuildLayer(sid_addedLayer);
    if (sid_addedLayer === 'river' || sid_addedLayer === 'lanes') {
      o_ctx.fn_refreshNodeMarkers();
    }
    o_ctx.o_overlay.setStatus('Добавлено (не забудьте сохранить)');
  }
  }
