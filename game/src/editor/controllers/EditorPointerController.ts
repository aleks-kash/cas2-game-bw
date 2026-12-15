import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { GroundPicker } from '../../input/GroundPicker';
import { IMapPoint, MapLayout } from '../../map/MapLayout';
import { EditorToolMode, MapEditorOverlay } from '../overlays/MapEditorOverlay';
import { EventEditorController } from './EventEditorController';
import { IDragEditableTarget, MapDragDropController } from './MapDragDropController';
import { ObjectEditorController } from './ObjectEditorController';
import { PlacedEntityManager } from '../simulation/PlacedEntityManager';
import { SubEditorsController } from './SubEditorsController';

export interface IEditorPointerControllerDeps {
  readonly o_canvas: HTMLCanvasElement;
  readonly o_layout: MapLayout;
  readonly o_groundPicker: GroundPicker;
  readonly o_scratchPoint: Vector3;
  readonly o_overlay: MapEditorOverlay;
  readonly o_objectEditor: ObjectEditorController;
  readonly o_subEditors: SubEditorsController;
  readonly o_eventEditorController: EventEditorController;
  readonly o_entityManager: PlacedEntityManager;
  readonly o_dragDropController: MapDragDropController;
  readonly o_entityGhostMesh: Mesh;
  readonly o_entityGhostMat: StandardMaterial;
  readonly o_towerGhostMesh: Mesh;
  readonly o_towerGhostMat: StandardMaterial;
  readonly o_brushRingMesh: Mesh;
  readonly o_dragPreviewMesh: Mesh;
  readonly fn_panCamera: (f_deltaX: number, f_deltaY: number) => void;
  readonly fn_isMapOpen: () => boolean;
  readonly fn_isDevModeOpen: () => boolean;
  readonly fn_setDevModeOpen: (is_open: boolean) => void;
  readonly fn_getMode: () => EditorToolMode;
  readonly fn_getTeam: () => string;
  readonly fn_getBrushRadius: () => number;
  readonly fn_isPaintingGrass: () => boolean;
  readonly fn_setPaintingGrass: (is_painting: boolean) => void;
  readonly fn_getDragTarget: () => IDragEditableTarget | null;
  readonly fn_setDragTarget: (o_target: IDragEditableTarget | null) => void;
  readonly fn_getSelectedTarget: () => IDragEditableTarget | null;
  readonly fn_isNodeTarget: (sid_kind: IDragEditableTarget['sid_kind']) => boolean;
  readonly fn_snapToNearestNode: (f_x: number, f_z: number, o_exclude?: IMapPoint) => IMapPoint;
  readonly fn_applyGrassStroke: (f_x: number, f_z: number) => void;
  readonly fn_handleEditorClick: (f_x: number, f_z: number) => void;
}

/**
 * Обрабатывает события клавиатуры и указателя (панорамирование, превью-призраки, кисть, drag-and-drop).
 */
export class EditorPointerController {
  private readonly o_deps: IEditorPointerControllerDeps;
  private is_panning: boolean = false;
  private f_panLastX: number = 0;
  private f_panLastY: number = 0;

  public constructor(o_deps: IEditorPointerControllerDeps) {
    this.o_deps = o_deps;
  }

  public resetPanning(): void {
    this.is_panning = false;
  }

  public onKeyDown(o_event: KeyboardEvent): void {
    const o_d = this.o_deps;
    if (
      o_event.code === 'Escape' &&
      o_d.o_subEditors.is_buildingEditorOpen &&
      o_d.o_subEditors.o_buildingOverlay.isPlaceTowerActive()
    ) {
      o_d.o_subEditors.o_buildingOverlay.finishTowerPlacement();
      return;
    }
    if (
      o_event.code === 'Escape' &&
      o_d.o_subEditors.is_entityEditorOpen &&
      o_d.o_subEditors.o_entityOverlay.isPlaceEntityActive()
    ) {
      o_d.o_subEditors.o_entityOverlay.finishEntityPlacement();
      return;
    }
    if (o_event.code === 'F2') {
      o_event.preventDefault();
      o_d.fn_setDevModeOpen(!o_d.fn_isDevModeOpen());
    }
  }

  public onPointerDown(o_event: PointerEvent): void {
    const o_d = this.o_deps;
    if (!this.isAnyEditorOpen()) {
      return;
    }
    if (o_d.o_eventEditorController.handlePointerDown(o_event, o_d.o_groundPicker, o_d.o_scratchPoint)) {
      return;
    }
    if (o_event.button === 2) {
      o_event.preventDefault();
      this.is_panning = true;
      this.f_panLastX = o_event.clientX;
      this.f_panLastY = o_event.clientY;
      document.body.style.cursor = 'grabbing';
      o_d.o_canvas.style.cursor = 'grabbing';
      return;
    }
    if (o_event.button !== 0 || o_event.altKey) {
      return;
    }
    if (!o_d.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, o_d.o_scratchPoint)) {
      return;
    }
    if (o_d.o_objectEditor.isOpen() && !o_d.fn_isMapOpen()) {
      o_d.o_objectEditor.handleLeftClick(o_d.o_scratchPoint.x, o_d.o_scratchPoint.z);
      return;
    }
    if (o_d.o_subEditors.is_entityEditorOpen && !o_d.fn_isMapOpen()) {
      if (o_d.o_subEditors.o_entityOverlay.isPlaceEntityActive()) {
        const sid_kind = o_d.o_subEditors.o_entityOverlay.getSelectedEntityKind() ?? 'footman';
        const sid_team = o_d.o_subEditors.o_entityOverlay.getActiveTeam();
        o_d.o_entityManager.placeEntityAt(sid_kind, sid_team, o_d.o_scratchPoint.x, o_d.o_scratchPoint.z);
        if (!o_event.shiftKey) {
          o_d.o_subEditors.o_entityOverlay.finishEntityPlacement();
        }
      } else {
        o_d.o_entityManager.selectAt(o_d.o_scratchPoint.x, o_d.o_scratchPoint.z);
      }
      return;
    }
    if (o_d.o_subEditors.is_buildingEditorOpen && !o_d.fn_isMapOpen()) {
      if (o_d.o_subEditors.o_buildingOverlay.isPlaceTowerActive()) {
        o_d.fn_handleEditorClick(o_d.o_scratchPoint.x, o_d.o_scratchPoint.z);
        if (!o_event.shiftKey) {
          o_d.o_subEditors.o_buildingOverlay.finishTowerPlacement();
        }
      } else {
        o_d.o_objectEditor.handleLeftClick(o_d.o_scratchPoint.x, o_d.o_scratchPoint.z, true);
        const is_onTower = o_d.o_layout.o_data.a_towers.some(
          (o_tower) =>
            Math.hypot(
              o_tower.o_position.f_x - o_d.o_scratchPoint.x,
              o_tower.o_position.f_z - o_d.o_scratchPoint.z
            ) <= 3.0
        );
        if (is_onTower) {
          o_d.fn_handleEditorClick(o_d.o_scratchPoint.x, o_d.o_scratchPoint.z);
        }
      }
      return;
    }
    if (!o_d.fn_isMapOpen() && !o_d.o_subEditors.is_buildingEditorOpen) {
      return;
    }
    o_d.fn_handleEditorClick(o_d.o_scratchPoint.x, o_d.o_scratchPoint.z);
  }

  public onPointerMove(o_event: PointerEvent): void {
    const o_d = this.o_deps;
    if (!this.isAnyEditorOpen()) {
      return;
    }
    o_d.o_eventEditorController.handlePointerMove(o_event, o_d.o_groundPicker, o_d.o_scratchPoint);
    if (
      o_d.o_subEditors.is_entityEditorOpen &&
      !o_d.fn_isMapOpen() &&
      o_d.o_subEditors.o_entityOverlay.isPlaceEntityActive()
    ) {
      if (o_d.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, o_d.o_scratchPoint)) {
        const sid_kind = o_d.o_subEditors.o_entityOverlay.getSelectedEntityKind();
        const o_cfg =
          sid_kind === 'hero'
            ? o_d.o_layout.o_data.o_heroConfig
            : o_d.o_layout.o_data.o_footmanConfig;
        const o_col = o_d.o_layout.getTeamColor(o_d.o_subEditors.o_entityOverlay.getActiveTeam());
        o_d.o_entityGhostMat.emissiveColor.set(o_col.f_r, o_col.f_g, o_col.f_b);
        o_d.o_entityGhostMat.diffuseColor.set(o_col.f_r, o_col.f_g, o_col.f_b);
        o_d.o_entityGhostMesh.position.set(o_d.o_scratchPoint.x, 0, o_d.o_scratchPoint.z);
        o_d.o_entityGhostMesh.scaling.set(o_cfg?.f_width ?? 1, o_cfg?.f_height ?? 1, o_cfg?.f_width ?? 1);
        o_d.o_entityGhostMesh.setEnabled(true);
      } else {
        o_d.o_entityGhostMesh.setEnabled(false);
      }
      return;
    }
    if (
      o_d.o_subEditors.is_buildingEditorOpen &&
      !o_d.fn_isMapOpen() &&
      o_d.o_subEditors.o_buildingOverlay.isPlaceTowerActive()
    ) {
      if (o_d.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, o_d.o_scratchPoint)) {
        const sid_buildingKind = o_d.o_subEditors.o_buildingOverlay.getSelectedBuildingKind();
        const is_focusar = sid_buildingKind === 'focusar';
        const o_scale = is_focusar
          ? o_d.o_layout.o_data.o_objectScales?.o_focusar
          : o_d.o_layout.o_data.o_objectScales?.o_tower;
        const o_col = o_d.o_layout.getTeamColor(o_d.fn_getTeam());
        o_d.o_towerGhostMat.emissiveColor.set(o_col.f_r, o_col.f_g, o_col.f_b);
        o_d.o_towerGhostMat.diffuseColor.set(o_col.f_r, o_col.f_g, o_col.f_b);
        o_d.o_towerGhostMesh.position.set(o_d.o_scratchPoint.x, 0, o_d.o_scratchPoint.z);
        const f_w = (o_scale?.f_width ?? 1) * (is_focusar ? 1.15 : 1);
        const f_h = (o_scale?.f_height ?? 1) * (is_focusar ? 2.15 : 1);
        o_d.o_towerGhostMesh.scaling.set(f_w, f_h, f_w);
        o_d.o_towerGhostMesh.setEnabled(true);
      } else {
        o_d.o_towerGhostMesh.setEnabled(false);
      }
      return;
    }
    if (this.is_panning) {
      const f_deltaX = o_event.clientX - this.f_panLastX;
      const f_deltaY = o_event.clientY - this.f_panLastY;
      this.f_panLastX = o_event.clientX;
      this.f_panLastY = o_event.clientY;
      o_d.fn_panCamera(f_deltaX, f_deltaY);
      return;
    }
    if (!o_d.fn_isMapOpen() && !o_d.o_subEditors.is_buildingEditorOpen) {
      return;
    }
    const o_rect = o_d.o_canvas.getBoundingClientRect();
    const f_canvasX = o_event.clientX - o_rect.left;
    const f_canvasY = o_event.clientY - o_rect.top;
    if (!o_d.o_groundPicker.pickGround(f_canvasX, f_canvasY, o_d.o_scratchPoint)) {
      return;
    }

    const sid_mode = o_d.fn_getMode();
    if (sid_mode === 'grass_brush' || sid_mode === 'grass_erase') {
      const f_rad = o_d.fn_getBrushRadius();
      o_d.o_brushRingMesh.scaling.set(f_rad, 1, f_rad);
      o_d.o_brushRingMesh.position.x = o_d.o_scratchPoint.x;
      o_d.o_brushRingMesh.position.z = o_d.o_scratchPoint.z;
      o_d.o_brushRingMesh.setEnabled(true);
      if (o_d.fn_isPaintingGrass()) {
        o_d.fn_applyGrassStroke(o_d.o_scratchPoint.x, o_d.o_scratchPoint.z);
      }
      return;
    }

    const o_dragTarget = o_d.fn_getDragTarget();
    if (!o_dragTarget) {
      return;
    }
    let f_nextX = o_d.o_scratchPoint.x;
    let f_nextZ = o_d.o_scratchPoint.z;
    if (o_dragTarget.sid_kind === 'base_anchor') {
      const o_base = o_d.o_layout.o_data.a_bases[o_dragTarget.i_index];
      const f_wallRadius = 12.6;
      const f_dx = f_nextX - o_base.o_position.f_x;
      const f_dz = f_nextZ - o_base.o_position.f_z;
      const f_ang = Math.atan2(f_dx, f_dz);
      f_nextX = o_base.o_position.f_x + Math.sin(f_ang) * f_wallRadius;
      f_nextZ = o_base.o_position.f_z + Math.cos(f_ang) * f_wallRadius;
    } else if (o_d.fn_isNodeTarget(o_dragTarget.sid_kind)) {
      const o_snapped = o_d.fn_snapToNearestNode(f_nextX, f_nextZ, o_dragTarget.o_point);
      f_nextX = o_snapped.f_x;
      f_nextZ = o_snapped.f_z;
    }
    o_d.o_dragPreviewMesh.position.x = f_nextX;
    o_d.o_dragPreviewMesh.position.z = f_nextZ;
  }

  public onPointerUp(o_event: PointerEvent): void {
    const o_d = this.o_deps;
    if (o_event.button === 2 && this.is_panning) {
      this.is_panning = false;
      document.body.style.cursor = '';
      o_d.o_canvas.style.cursor = '';
      return;
    }
    if (o_event.button === 0 && o_d.fn_isPaintingGrass()) {
      o_d.fn_setPaintingGrass(false);
      o_d.o_overlay.setStatus('Трава обновлена (не забудьте сохранить)');
      return;
    }
    const o_dragTarget = o_d.fn_getDragTarget();
    if (o_event.button === 0 && o_dragTarget) {
      const f_nextX = o_d.o_dragPreviewMesh.position.x;
      const f_nextZ = o_d.o_dragPreviewMesh.position.z;
      o_d.o_dragPreviewMesh.setEnabled(false);
      o_d.fn_setDragTarget(null);
      o_d.o_dragDropController.finishDrag(o_dragTarget, f_nextX, f_nextZ);
    }
  }

  public onDoubleClick(o_event: MouseEvent): void {
    const o_d = this.o_deps;
    const o_selectedTarget = o_d.fn_getSelectedTarget();
    if (!o_d.fn_isMapOpen() || o_d.fn_getMode() !== 'move' || !o_selectedTarget) {
      return;
    }
    if (!o_d.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, o_d.o_scratchPoint)) {
      return;
    }
    o_d.o_dragDropController.detachNodeOnDoubleClick(
      o_selectedTarget,
      o_d.o_scratchPoint.x,
      o_d.o_scratchPoint.z
    );
  }

  private isAnyEditorOpen(): boolean {
    const o_d = this.o_deps;
    return (
      o_d.fn_isMapOpen() ||
      o_d.o_objectEditor.isOpen() ||
      o_d.o_subEditors.isAnyOpen() ||
      o_d.o_eventEditorController.isOpen()
    );
  }
}

