import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Rendering/outlineRenderer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { HeroController } from '../../hero/HeroController';
import { SelectableRegistry } from '../../input/SelectableRegistry';
import { GroundPicker } from '../../input/GroundPicker';
import {
  IMapPoint,
  MapLayout,
} from '../../map/MapLayout';
import { MapLayerKind, MapWorld } from '../../map/MapWorld';
import { TowerCombatManager } from '../../map/TowerCombatManager';
import { EditorOverlayCoordinator } from '../overlays/EditorOverlayCoordinator';
import { EditorVisualsManager } from '../visuals/EditorVisualsManager';
import { EditorGizmoFactory } from '../visuals/EditorGizmoFactory';
import { EditorInputController } from './EditorInputController';
import { PlacedEntityManager } from '../simulation/PlacedEntityManager';
import { DevModeController } from './DevModeController';
import { EventEditorController } from './EventEditorController';
import { SubEditorsController } from './SubEditorsController';
import { EditorSimulationRunner } from '../simulation/EditorSimulationRunner';
import { MapDragDropController } from './MapDragDropController';
import { EditorPointerController } from './EditorPointerController';
import { FloatingDamageManager } from '../visuals/FloatingDamageManager';
import { GrassBrushTool } from '../tools/GrassBrushTool';
import { MapClickHandler } from './MapClickHandler';
import { MapGeometryEditor } from '../tools/MapGeometryEditor';
import { MapWidthHandleController } from './MapWidthHandleController';
import { MapMarkerRenderer } from '../visuals/MapMarkerRenderer';
import { MapRulerTool } from '../tools/MapRulerTool';
import { MapTargetPicker } from '../tools/MapTargetPicker';
import { MapPersistenceService } from '../services/MapPersistenceService';
import { MobSimulationController } from '../simulation/MobSimulationController';
import { EditorToolMode, MapEditorOverlay } from '../overlays/MapEditorOverlay';
import { PlacedEntityInspectorOverlay } from '../overlays/PlacedEntityInspectorOverlay';
import { ObjectEditorController } from './ObjectEditorController';

interface IEditableTarget {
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

/**
 * Dev-only in-browser map editor (toggle via F2 or ?editor=1) that writes back to map.json.
 */
export class MapEditorController {
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_scene: Scene;
  private readonly o_layout: MapLayout;
  private readonly o_heroRef: HeroController;
  private readonly o_mapWorld: MapWorld;
  private readonly o_overlay: MapEditorOverlay;
  private readonly o_gizmos: EditorGizmoFactory;
  private readonly o_nodeMarkerMesh: Mesh;
  private readonly o_campCenterNodeMesh: Mesh;
  private is_showLaneLengths: boolean = false;
  private readonly o_anchorNodeMesh: Mesh;
  private readonly o_anchorBubbleMesh: Mesh;
  private readonly o_widthNodeMesh: Mesh;
  private readonly o_selectedNodeMesh: Mesh;
  private readonly o_dragPreviewMesh: Mesh;
  private readonly o_towerGhostMesh: Mesh;
  private readonly o_towerGhostMat: StandardMaterial;
  private readonly o_entityGhostMesh: Mesh;
  private readonly o_entityGhostMat: StandardMaterial;
  private readonly o_entityManager: PlacedEntityManager;
  private readonly o_entitySelectRingMesh: Mesh;
  private readonly o_entityInspector: PlacedEntityInspectorOverlay;
  private readonly o_brushRingMesh: Mesh;
  private readonly o_outlineMat: StandardMaterial;
  private o_selectedTarget: IEditableTarget | null;
  private readonly o_widthOnlyPoints: Set<IMapPoint>;
  private readonly a_nodeMatrices: Float32Array;
  private readonly i_maxNodes: number;
  private readonly o_scratchPoint: Vector3;
  private readonly o_devModeController: DevModeController;
  private readonly o_objectEditor: ObjectEditorController;
  private readonly o_subEditors: SubEditorsController;
  private readonly o_eventEditorController: EventEditorController;
  private is_devModeOpen: boolean;
  private readonly o_persistenceService = new MapPersistenceService();
  private readonly o_mobSimulation = new MobSimulationController();
  private readonly o_simulationRunner: EditorSimulationRunner;
  private readonly o_dragDropController: MapDragDropController;
  private readonly o_pointerController: EditorPointerController;
  private readonly o_geometryEditor = new MapGeometryEditor();
  private readonly o_widthHandleController = new MapWidthHandleController(this.o_geometryEditor);
  private readonly o_grassBrushTool = new GrassBrushTool();
  private readonly o_clickHandler = new MapClickHandler();
  private readonly o_targetPicker = new MapTargetPicker();
  private readonly o_markerRenderer = new MapMarkerRenderer();
  private readonly o_rulerTool: MapRulerTool;
  private readonly o_visualsManager: EditorVisualsManager;
  private readonly o_overlayCoordinator: EditorOverlayCoordinator;
  private readonly o_floatingDamageManager: FloatingDamageManager;
  private readonly o_towerCombatManager: TowerCombatManager;
  private is_open: boolean;
  private is_paintingGrass: boolean;
  private f_brushRadius: number;
  private i_brushDensity: number;
  private sid_mode: EditorToolMode;
  private sid_team: string;
  private o_dragTarget: IEditableTarget | null;
  private i_nextCampNumber: number;
  private readonly o_inputController: EditorInputController;

  public constructor(
    o_scene: Scene,
    o_canvas: HTMLCanvasElement,
    o_hudRoot: HTMLElement,
    o_layout: MapLayout,
    o_mapWorld: MapWorld,
    o_groundPicker: GroundPicker,
    fn_panCamera: (f_deltaX: number, f_deltaY: number) => void,
    o_heroController: HeroController,
    o_registry?: SelectableRegistry
  ) {
    this.o_canvas = o_canvas;
    this.o_scene = o_scene;
    this.o_visualsManager = new EditorVisualsManager(o_scene);
    this.o_overlayCoordinator = new EditorOverlayCoordinator(o_canvas);
    this.o_floatingDamageManager = new FloatingDamageManager(o_scene);
    this.o_towerCombatManager = new TowerCombatManager(o_scene, o_layout);
    this.o_rulerTool = new MapRulerTool(o_scene);
    this.o_layout = o_layout;
    this.o_heroRef = o_heroController;
    this.o_mapWorld = o_mapWorld;
    this.i_maxNodes = 128;
    this.o_scratchPoint = Vector3.Zero();
    this.is_open = false;
    this.is_paintingGrass = false;
    this.f_brushRadius = 8;
    this.i_brushDensity = 20;
    this.sid_mode = 'move';
    this.sid_team = 'sid_blue';
    this.o_dragTarget = null;
    this.o_selectedTarget = null;
    this.o_widthOnlyPoints = new Set<IMapPoint>();
    this.i_nextCampNumber = o_layout.o_data.a_camps.length + 1;

    // 1. Create editor 3D gizmos, markers, and ghost preview meshes.
    this.o_gizmos = new EditorGizmoFactory(o_scene, this.i_maxNodes);
    this.o_nodeMarkerMesh = this.o_gizmos.o_nodeMarkerMesh;
    this.a_nodeMatrices = this.o_gizmos.a_nodeMatrices;
    this.o_selectedNodeMesh = this.o_gizmos.o_selectedNodeMesh;
    this.o_anchorNodeMesh = this.o_gizmos.o_anchorNodeMesh;
    this.o_anchorBubbleMesh = this.o_gizmos.o_anchorBubbleMesh;
    this.o_campCenterNodeMesh = this.o_gizmos.o_campCenterNodeMesh;
    this.o_widthNodeMesh = this.o_gizmos.o_widthNodeMesh;
    this.o_dragPreviewMesh = this.o_gizmos.o_dragPreviewMesh;
    this.o_towerGhostMesh = this.o_gizmos.o_towerGhostMesh;
    this.o_towerGhostMat = this.o_gizmos.o_towerGhostMat;
    this.o_entityGhostMesh = this.o_gizmos.o_entityGhostMesh;
    this.o_entityGhostMat = this.o_gizmos.o_entityGhostMat;
    this.o_entitySelectRingMesh = this.o_gizmos.o_entitySelectRingMesh;
    this.o_brushRingMesh = this.o_gizmos.o_brushRingMesh;
    this.o_outlineMat = this.o_gizmos.o_outlineMat;

    // 2. Initialize placed-entity inspector HUD and entity manager (hero/footman placement & selection).
    this.o_entityInspector = new PlacedEntityInspectorOverlay(o_hudRoot, {
      fn_onTeamChange: (sid_team: string) => {
        this.o_entityManager.changeSelectedTeam(sid_team);
      },
      fn_onDelete: () => {
        this.o_entityManager.deleteSelected();
      },
    });

    this.o_entityManager = new PlacedEntityManager(
      o_scene,
      o_layout,
      this.o_entitySelectRingMesh,
      this.o_entityInspector,
      o_registry
    );

    // 3. Initialize main map editor HUD overlay and wire tool/brush/save callbacks.
    this.o_overlay = new MapEditorOverlay(o_hudRoot, {
      fn_onToggleLaneLengths: (is_enabled) => {
        this.is_showLaneLengths = is_enabled;
        this.o_rulerTool.refreshLaneLengthLabels(this.o_layout, this.is_open && this.is_showLaneLengths);
      },
      fn_onModeChange: (sid_mode: EditorToolMode): void => {
        this.sid_mode = sid_mode;
        this.is_paintingGrass = false;
        const is_brush = sid_mode === 'grass_brush' || sid_mode === 'grass_erase';
        this.o_brushRingMesh.setEnabled(this.is_open && is_brush);
      },
      fn_onTeamChange: (sid_team: string): void => {
        this.sid_team = sid_team;
      },
      fn_onBrushRadiusChange: (f_radius: number): void => {
        this.f_brushRadius = f_radius;
        this.o_brushRingMesh.scaling.set(f_radius, 1, f_radius);
      },
      fn_onBrushDensityChange: (i_density: number): void => {
        this.i_brushDensity = i_density;
      },
      fn_onSave: (): void => {
        void this.saveToDisk();
      },
      fn_onDownload: (): void => {
        this.downloadJson();
      },
      fn_onBack: (): void => {
        this.setOpen(false);
        this.o_devModeController.setMenuVisible(true);
      },
      fn_onClose: (): void => {
        this.setDevModeOpen(false);
      },
    });

    this.is_devModeOpen = false;

    // 4. Initialize specialized sub-editors (objects, entities, buildings, magic, items, events).
    this.o_objectEditor = new ObjectEditorController(o_scene, o_hudRoot, o_layout, o_mapWorld, {
      fn_onSave: (): Promise<void> => this.saveToDisk(),
      fn_onBack: (): void => {
        this.setObjectEditorOpen(false);
        this.o_devModeController.setMenuVisible(true);
      },
      fn_onClose: (): void => {
        this.setDevModeOpen(false);
      },
    });
    this.o_subEditors = new SubEditorsController({
      o_hudRoot,
      o_canvas: this.o_canvas,
      o_layout,
      o_mapWorld,
      o_heroController,
      o_objectEditor: this.o_objectEditor,
      o_overlayCoordinator: this.o_overlayCoordinator,
      o_entityGhostMesh: this.o_entityGhostMesh,
      o_towerGhostMesh: this.o_towerGhostMesh,
      sid_initialTeam: this.sid_team,
      fn_onSave: (): Promise<void> => this.saveToDisk(),
      fn_onShowDevMenu: (): void => this.o_devModeController.setMenuVisible(true),
      fn_onCloseDevMode: (): void => this.setDevModeOpen(false),
      fn_onCloseEventEditor: (): void => this.setEventEditorOpen(false),
      fn_onModeChange: (sid_mode: EditorToolMode): void => {
        this.sid_mode = sid_mode;
      },
      fn_onTeamChange: (sid_team: string): void => {
        this.sid_team = sid_team;
      },
      fn_onResetPanning: (): void => {
        this.o_pointerController.resetPanning();
      },
    });
    this.o_eventEditorController = new EventEditorController({
      o_scene,
      o_canvas: this.o_canvas,
      o_hudRoot,
      o_layout,
      o_heroController,
      o_mobSimulation: this.o_mobSimulation,
      o_visualsManager: this.o_visualsManager,
      o_floatingDamageManager: this.o_floatingDamageManager,
      o_towerCombatManager: this.o_towerCombatManager,
      fn_isDevModeOpen: (): boolean => this.is_devModeOpen,
      fn_onSave: (): Promise<void> => this.saveToDisk(),
      fn_onBack: (): void => {
        this.setEventEditorOpen(false);
        this.o_devModeController.setMenuVisible(true);
      },
      fn_onClose: (): void => {
        this.setDevModeOpen(false);
      },
      fn_onSpawnMobsAtMarker: (o_marker: Mesh): void => {
        this.spawnMobsAtMarker(o_marker);
      },
    });

    // 5. Initialize DevMode root menu and debug visualization flags (vision, HP bars, hitboxes, damage numbers).
    this.o_devModeController = new DevModeController(
      o_hudRoot,
      o_layout,
      this.o_heroRef,
      this.o_entityManager,
      this.o_towerCombatManager,
      {
        fn_onOpenMapEditor: (): void => this.setOpen(true),
        fn_onOpenObjectEditor: (): void => this.setObjectEditorOpen(true),
        fn_onOpenEntityEditor: (): void => this.setEntityEditorOpen(true),
        fn_onOpenBuildingEditor: (): void => this.setBuildingEditorOpen(true),
        fn_onOpenMagicEditor: (): void => this.setMagicEditorOpen(true),
        fn_onOpenItemEditor: (): void => this.setItemEditorOpen(true),
        fn_onOpenEventEditor: (): void => this.setEventEditorOpen(true),
      }
    );

    // 6. Initialize per-frame simulation runner (mob AI/combat, tower debris, debug rings).
    this.o_simulationRunner = new EditorSimulationRunner({
      o_scene,
      o_layout,
      o_heroRef: this.o_heroRef,
      o_mapWorld,
      o_towerCombatManager: this.o_towerCombatManager,
      o_floatingDamageManager: this.o_floatingDamageManager,
      o_mobSimulation: this.o_mobSimulation,
      o_entityManager: this.o_entityManager,
      o_devModeController: this.o_devModeController,
      o_entitySelectRingMesh: this.o_entitySelectRingMesh,
      fn_isEntityEditorOpen: (): boolean => this.o_subEditors.is_entityEditorOpen,
    });

    // 7. Initialize drag-and-drop geometry finisher (node/base/anchor/camp drops & double-click detach).
    this.o_dragDropController = new MapDragDropController({
      o_layout,
      o_mapWorld,
      o_overlay: this.o_overlay,
      o_selectedNodeMesh: this.o_selectedNodeMesh,
      fn_getLayerForTarget: (sid_kind) => this.getLayerForTarget(sid_kind),
      fn_isNodeTarget: (sid_kind) => this.isNodeTarget(sid_kind),
      fn_isNearSameObjectNode: (f_x, f_z, o_exclude, a_points) =>
        this.o_geometryEditor.isNearSameObjectNode(f_x, f_z, o_exclude, a_points),
      fn_applyWidthHandleMove: (o_target, f_x, f_z) => this.applyWidthHandleMove(o_target, f_x, f_z),
      fn_moveAttachedNodes: (f_oldX, f_oldZ, f_newX, f_newZ, o_exclude) =>
        this.moveAttachedNodes(f_oldX, f_oldZ, f_newX, f_newZ, o_exclude),
      fn_refreshNodeMarkers: () => this.refreshNodeMarkers(),
      fn_refreshAnchorMarkers: () => this.refreshAnchorMarkers(),
      fn_showGrabbedOutline: (o_hit) => this.showGrabbedOutline(o_hit),
      fn_hideGrabbedOutline: () => this.o_markerRenderer.hideGrabbedOutline(),
      fn_clearSelection: () => this.clearSelection(),
    });

    if (localStorage.getItem('cas2_dev_mode_open') === '1') {
      this.setDevModeOpen(true);
    }

    // 8. Initialize pointer & keyboard router (panning, ghost previews, grass brush, click dispatch).
    this.o_pointerController = new EditorPointerController({
      o_canvas: this.o_canvas,
      o_layout,
      o_groundPicker,
      o_scratchPoint: this.o_scratchPoint,
      o_overlay: this.o_overlay,
      o_objectEditor: this.o_objectEditor,
      o_subEditors: this.o_subEditors,
      o_eventEditorController: this.o_eventEditorController,
      o_entityManager: this.o_entityManager,
      o_dragDropController: this.o_dragDropController,
      o_entityGhostMesh: this.o_entityGhostMesh,
      o_entityGhostMat: this.o_entityGhostMat,
      o_towerGhostMesh: this.o_towerGhostMesh,
      o_towerGhostMat: this.o_towerGhostMat,
      o_brushRingMesh: this.o_brushRingMesh,
      o_dragPreviewMesh: this.o_dragPreviewMesh,
      fn_panCamera,
      fn_isMapOpen: (): boolean => this.is_open,
      fn_isDevModeOpen: (): boolean => this.is_devModeOpen,
      fn_setDevModeOpen: (is_open: boolean): void => this.setDevModeOpen(is_open),
      fn_getMode: (): EditorToolMode => this.sid_mode,
      fn_getTeam: (): string => this.sid_team,
      fn_getBrushRadius: (): number => this.f_brushRadius,
      fn_isPaintingGrass: (): boolean => this.is_paintingGrass,
      fn_setPaintingGrass: (is_painting: boolean): void => {
        this.is_paintingGrass = is_painting;
      },
      fn_getDragTarget: () => this.o_dragTarget,
      fn_setDragTarget: (o_target) => {
        this.o_dragTarget = o_target;
      },
      fn_getSelectedTarget: () => this.o_selectedTarget,
      fn_isNodeTarget: (sid_kind) => this.isNodeTarget(sid_kind),
      fn_snapToNearestNode: (f_x, f_z, o_exclude) => this.snapToNearestNode(f_x, f_z, o_exclude),
      fn_applyGrassStroke: (f_x, f_z) => this.applyGrassStroke(f_x, f_z),
      fn_handleEditorClick: (f_x, f_z) => this.handleEditorClick(f_x, f_z),
    });

    // 9. Attach DOM input listeners (keydown, pointerdown/move/up, dblclick) via EditorInputController.
    this.o_inputController = new EditorInputController(this.o_canvas, {
      fn_onKeyDown: (o_event) => this.o_pointerController.onKeyDown(o_event),
      fn_onPointerDown: (o_event) => this.o_pointerController.onPointerDown(o_event),
      fn_onDoubleClick: (o_event) => this.o_pointerController.onDoubleClick(o_event),
      fn_onPointerMove: (o_event) => this.o_pointerController.onPointerMove(o_event),
      fn_onPointerUp: (o_event) => this.o_pointerController.onPointerUp(o_event),
    });

    // 10. Restore previously open editor panel from URL query (?editor=1) or sessionStorage.
    const o_params = new URLSearchParams(window.location.search);
    const s_savedEditor = sessionStorage.getItem('cast_run_editor_open');
    if (s_savedEditor === 'objects') {
      this.setDevModeOpen(true);
      this.o_devModeController.setMenuVisible(false);
      this.setObjectEditorOpen(true);
    } else if (s_savedEditor === 'entities') {
      this.setDevModeOpen(true);
      this.o_devModeController.setMenuVisible(false);
      this.setEntityEditorOpen(true);
    } else if (s_savedEditor === 'magic') {
      this.setDevModeOpen(true);
      this.o_devModeController.setMenuVisible(false);
      this.setMagicEditorOpen(true);
    } else if (
      o_params.get('editor') === '1' ||
      s_savedEditor === '1' ||
      s_savedEditor === 'map'
    ) {
      this.setDevModeOpen(true);
      this.o_devModeController.setMenuVisible(false);
      this.setOpen(true);
    }
  }

  // =========================================================================
  // Editor state queries & mode switching
  // =========================================================================

  /** Returns true if any editor panel (map or sub-editor) is currently open. */
  public isActive(): boolean {
    return (
      this.is_open ||
      this.o_objectEditor.isOpen() ||
      this.o_subEditors.is_entityEditorOpen ||
      this.o_subEditors.is_buildingEditorOpen ||
      this.o_subEditors.is_magicEditorOpen ||
      this.o_eventEditorController.isOpen()
    );
  }

  private clearSelection(): void {
    this.o_selectedTarget = null;
    this.o_selectedNodeMesh.setEnabled(false);
    this.o_markerRenderer.hideGrabbedOutline();
  }

  public isDevModeOpen(): boolean {
    return this.is_devModeOpen;
  }

  public isDevModeRootOnly(): boolean {
    return this.is_devModeOpen && !this.isActive();
  }

  public getVisionMode(): 'off' | 'individual' | 'merged' {
    return this.o_devModeController.sid_visionMode;
  }

  /** Toggles DevMode root banner/menu; closing DevMode closes all open sub-editors. */
  private setDevModeOpen(is_open: boolean): void {
    this.is_devModeOpen = is_open;
    localStorage.setItem('cas2_dev_mode_open', is_open ? '1' : '0');
    this.o_devModeController.setBannerVisible(is_open);
    if (is_open) {
      this.o_devModeController.setMenuVisible(true);
      this.o_eventEditorController.syncDevModeVisibility(true);
    } else {
      this.o_devModeController.setMenuVisible(false);
      this.setObjectEditorOpen(false);
      this.setEntityEditorOpen(false);
      this.setBuildingEditorOpen(false);
      this.setMagicEditorOpen(false);
      this.setItemEditorOpen(false);
      this.setEventEditorOpen(false);
      this.setOpen(false);
      this.o_eventEditorController.syncDevModeVisibility(false);
    }
  }

  private setBuildingEditorOpen(is_open: boolean): void {
    this.o_subEditors.setBuildingEditorOpen(is_open);
  }

  private setMagicEditorOpen(is_open: boolean): void {
    this.o_subEditors.setMagicEditorOpen(is_open);
  }

  private setItemEditorOpen(is_open: boolean): void {
    this.o_subEditors.setItemEditorOpen(is_open);
  }

  private setEventEditorOpen(is_open: boolean): void {
    this.o_pointerController.resetPanning();
    this.o_eventEditorController.setOpen(is_open);
  }

  private setEntityEditorOpen(is_open: boolean): void {
    this.o_subEditors.setEntityEditorOpen(is_open);
  }

  private setObjectEditorOpen(is_open: boolean): void {
    this.o_pointerController.resetPanning();
    document.body.style.cursor = '';
    this.o_canvas.style.cursor = '';
    this.o_objectEditor.setOpen(is_open);
    if (is_open) {
      sessionStorage.setItem('cast_run_editor_open', 'objects');
    } else if (sessionStorage.getItem('cast_run_editor_open') === 'objects') {
      sessionStorage.removeItem('cast_run_editor_open');
    }
  }

  /** Opens or closes the main map geometry editor and toggles node/anchor/width markers. */
  private setOpen(is_open: boolean): void {
    this.is_open = is_open;
    this.o_pointerController.resetPanning();
    this.is_paintingGrass = false;
    document.body.style.cursor = '';
    this.o_canvas.style.cursor = '';
    this.o_dragTarget = null;
    this.o_dragPreviewMesh.setEnabled(false);
    this.o_brushRingMesh.setEnabled(false);
    this.clearSelection();
    this.o_overlay.setVisible(is_open);
    if (is_open) {
      sessionStorage.setItem('cast_run_editor_open', 'map');
    } else {
      const s_cur = sessionStorage.getItem('cast_run_editor_open');
      if (s_cur === 'map' || s_cur === '1') {
        sessionStorage.removeItem('cast_run_editor_open');
      }
      if (!this.is_devModeOpen && !this.o_eventEditorController.isOpen()) {
        this.o_visualsManager.clearEventRouteVisuals();
      }
    }
    this.refreshNodeMarkers();
    this.refreshAnchorMarkers();
    this.refreshWidthMarkers();
    this.o_rulerTool.refreshLaneLengthLabels(this.o_layout, this.is_open && this.is_showLaneLengths);
  }

  // =========================================================================
  // Map geometry markers, picking, snapping & width handles
  // =========================================================================

  /** Computes world positions of base wall anchor points ("pips"). */
  private getBaseAnchorPoints(): IMapPoint[] {
    const a_anchors: IMapPoint[] = [];
    const f_wallRadius = 12.6;
    for (const o_base of this.o_layout.o_data.a_bases) {
      for (const f_offset of o_base.a_anchorAngles) {
        const f_ang = o_base.f_facingAngle + f_offset;
        a_anchors.push({
          f_x: o_base.o_position.f_x + Math.sin(f_ang) * f_wallRadius,
          f_z: o_base.o_position.f_z + Math.cos(f_ang) * f_wallRadius,
        });
      }
    }
    return a_anchors;
  }

  private refreshAnchorMarkers(): void {
    this.o_markerRenderer.refreshAnchorMarkers(
      this.is_open,
      this.o_anchorNodeMesh,
      this.o_anchorBubbleMesh,
      this.getBaseAnchorPoints()
    );
  }

  private refreshWidthMarkers(): void {
    this.o_markerRenderer.refreshWidthMarkers(
      this.is_open,
      this.o_widthNodeMesh,
      this.i_maxNodes,
      this.o_layout,
      this.o_widthHandleController.getWidthHandles(this.o_layout),
      (a_points, i_idx) => this.o_geometryEditor.getSegmentNormal(a_points, i_idx)
    );
  }

  /** Applies a dragged width handle offset, rebuilds the affected layer, and refreshes markers. */
  private applyWidthHandleMove(o_target: IEditableTarget, f_x: number, f_z: number): void {
    const o_result = this.o_widthHandleController.applyWidthHandleMove(
      this.o_layout,
      o_target as Parameters<MapWidthHandleController['applyWidthHandleMove']>[1],
      f_x,
      f_z
    );
    if (!o_result) {
      return;
    }
    this.o_mapWorld.rebuildLayer(o_result.sid_layer);
    if (o_result.is_refreshAllNodes) {
      this.refreshNodeMarkers();
    } else {
      this.refreshWidthMarkers();
    }
    this.o_overlay.setStatus(o_result.text_status);
  }

  /** Rebuilds thin-instance buffers for all node, camp-center, and width markers. */
  private refreshNodeMarkers(): void {
    this.o_markerRenderer.refreshNodeMarkers(
      this.is_open,
      this.o_nodeMarkerMesh,
      this.o_campCenterNodeMesh,
      this.i_maxNodes,
      this.a_nodeMatrices,
      this.o_layout,
      this.o_widthOnlyPoints
    );
    this.refreshWidthMarkers();
    if (this.is_open) {
      this.o_rulerTool.refreshLaneLengthLabels(this.o_layout, this.is_open && this.is_showLaneLengths);
    }
  }

  private findNearestExistingNode(f_x: number, f_z: number): IEditableTarget | null {
    return this.o_targetPicker.findNearestExistingNode(
      f_x,
      f_z,
      this.o_layout,
      this.o_widthOnlyPoints,
      this.o_widthHandleController.getWidthHandles(this.o_layout)
    );
  }

  private findNearestEditable(f_x: number, f_z: number): IEditableTarget | null {
    return this.o_targetPicker.findNearestEditable(
      f_x,
      f_z,
      this.o_layout,
      this.o_widthOnlyPoints,
      this.o_widthHandleController.getWidthHandles(this.o_layout)
    );
  }

  private showGrabbedOutline(o_hit: IEditableTarget): void {
    this.o_markerRenderer.showGrabbedOutline(
      this.o_scene,
      this.o_layout,
      this.o_outlineMat,
      o_hit,
      this.isNodeTarget(o_hit.sid_kind)
    );
  }

  private moveAttachedNodes(
    f_oldX: number,
    f_oldZ: number,
    f_newX: number,
    f_newZ: number,
    o_exclude?: IMapPoint
  ): void {
    this.o_geometryEditor.moveAttachedNodes(
      this.o_layout,
      this.o_mapWorld,
      f_oldX,
      f_oldZ,
      f_newX,
      f_newZ,
      o_exclude
    );
  }

  private isNodeTarget(sid_kind: IEditableTarget['sid_kind']): boolean {
    return (
      sid_kind === 'base' ||
      sid_kind === 'lane_node' ||
      sid_kind === 'river_node' ||
      sid_kind === 'center_plaza'
    );
  }

  private snapToNearestNode(f_x: number, f_z: number, o_exclude?: IMapPoint): IMapPoint {
    return this.o_geometryEditor.snapToNearestNode(f_x, f_z, o_exclude, this.o_layout, () =>
      this.getBaseAnchorPoints()
    );
  }

  private getLayerForTarget(sid_kind: IEditableTarget['sid_kind']): MapLayerKind {
    if (sid_kind === 'base') return 'bases';
    if (sid_kind === 'lane_node' || sid_kind === 'center_plaza') return 'lanes';
    if (sid_kind === 'river_node') return 'river';
    if (sid_kind === 'tower') return 'towers';
    if (sid_kind === 'camp') return 'camps';
    if (sid_kind === 'tree') return 'trees';
    return 'rocks';
  }

  // =========================================================================
  // Tool actions (grass brush, map click dispatch, ruler) & persistence
  // =========================================================================

  /** Applies a single grass paint/erase brush stroke at world coordinates. */
  private applyGrassStroke(f_cx: number, f_cz: number): void {
    this.o_grassBrushTool.applyStroke(
      this.o_layout,
      this.o_mapWorld,
      f_cx,
      f_cz,
      this.f_brushRadius,
      this.i_brushDensity,
      this.sid_mode === 'grass_erase'
    );
  }

  /** Dispatches a left-click on the map canvas to MapClickHandler according to the active tool mode. */
  private handleEditorClick(f_x: number, f_z: number): void {
    const o_self = this;
    this.o_clickHandler.handleClick(f_x, f_z, {
      sid_mode: this.sid_mode,
      sid_team: this.sid_team,
      get is_paintingGrass(): boolean {
        return o_self.is_paintingGrass;
      },
      set is_paintingGrass(is_val: boolean) {
        o_self.is_paintingGrass = is_val;
      },
      get i_nextCampNumber(): number {
        return o_self.i_nextCampNumber;
      },
      set i_nextCampNumber(i_val: number) {
        o_self.i_nextCampNumber = i_val;
      },
      o_layout: this.o_layout,
      o_mapWorld: this.o_mapWorld,
      o_overlay: this.o_overlay,
      get o_selectedTarget() {
        return o_self.o_selectedTarget;
      },
      set o_selectedTarget(o_val) {
        o_self.o_selectedTarget = o_val as IEditableTarget | null;
      },
      get o_dragTarget() {
        return o_self.o_dragTarget;
      },
      set o_dragTarget(o_val) {
        o_self.o_dragTarget = o_val as IEditableTarget | null;
      },
      o_dragPreviewMesh: this.o_dragPreviewMesh,
      o_selectedNodeMesh: this.o_selectedNodeMesh,
      fn_applyGrassStroke: (f_gx: number, f_gz: number): void => this.applyGrassStroke(f_gx, f_gz),
      fn_insertPointOnClosestSegment: (f_px: number, f_pz: number, a_pts): void =>
        this.o_geometryEditor.insertPointOnClosestSegment(f_px, f_pz, a_pts),
      fn_findNearestEditable: (f_px: number, f_pz: number) => this.findNearestEditable(f_px, f_pz),
      fn_findNearestExistingNode: (f_px: number, f_pz: number) => this.findNearestExistingNode(f_px, f_pz),
      fn_getLayerForTarget: (sid_kind) => this.getLayerForTarget(sid_kind),
      fn_isNodeTarget: (sid_kind) => this.isNodeTarget(sid_kind),
      fn_showGrabbedOutline: (o_hit): void => this.showGrabbedOutline(o_hit),
      fn_handleRulerClick: (f_rx: number, f_rz: number, is_shift: boolean): void =>
        this.handleRulerClick(f_rx, f_rz, is_shift),
      fn_distanceToPoints: (f_px: number, f_pz: number, a_pts): number =>
        this.o_geometryEditor.distanceToPoints(f_px, f_pz, a_pts),
      fn_refreshNodeMarkers: (): void => this.refreshNodeMarkers(),
      fn_refreshAnchorMarkers: (): void => this.refreshAnchorMarkers(),
      fn_clearSelection: (): void => this.clearSelection(),
    });
  }

  private handleRulerClick(f_x: number, f_z: number, is_shift: boolean): void {
    this.o_rulerTool.handleClick(f_x, f_z, is_shift, (text_status: string) => {
      this.o_overlay.setStatus(text_status);
    });
  }

  /** Syncs spawn points into layout and persists map.json to disk via MapPersistenceService. */
  private async saveToDisk(): Promise<void> {
    this.o_layout.setSpawnPoints(this.o_eventEditorController.getSpawnPoints());
    const text_status = await this.o_persistenceService.saveToDisk(this.o_layout);
    this.o_overlay.setStatus(text_status);
  }

  private downloadJson(): void {
    this.o_layout.setSpawnPoints(this.o_eventEditorController.getSpawnPoints());
    const text_status = this.o_persistenceService.downloadJson(this.o_layout);
    this.o_overlay.setStatus(text_status);
  }

  private spawnMobsAtMarker(o_marker: Mesh): void {
    if (this.o_devModeController.is_spawnsPaused) {
      return;
    }
    this.o_entityManager.spawnMobsAtMarker(
      o_marker,
      this.o_eventEditorController.getSpawnPoints(),
      this.o_devModeController.is_showMobHealthBar
    );
  }

  // =========================================================================
  // Per-frame simulation loop & cleanup
  // =========================================================================

  /** Runs per-frame mob simulation, tower combat debris, and debug ring updates. */
  public update(f_deltaSeconds: number): void {
    this.o_eventEditorController.setSpawnsPaused(this.o_devModeController.is_spawnsPaused);
    this.o_simulationRunner.update(f_deltaSeconds);
  }

  public getMobVisionCircles(): {
    f_x: number;
    f_z: number;
    f_radius: number;
    sid_team: string;
    o_color: { f_r: number; f_g: number; f_b: number };
  }[] {
    return this.o_simulationRunner.getMobVisionCircles();
  }

  public getImpassableEntityObstacles(): { f_x: number; f_z: number; f_radius: number }[] {
    return this.o_simulationRunner.getImpassableEntityObstacles();
  }

  public getEntityCount(): number {
    return this.o_entityManager.a_entities.length;
  }

  /** Disposes all input listeners, overlays, sub-controllers, gizmos, and placed entities. */
  public dispose(): void {
    this.o_inputController.dispose();
    this.o_overlay.dispose();
    this.o_devModeController.dispose();
    this.o_objectEditor.dispose();
    this.o_subEditors.dispose();
    this.o_eventEditorController.dispose();
    this.o_floatingDamageManager.dispose();
    this.o_towerCombatManager.dispose();
    this.o_markerRenderer.hideGrabbedOutline();
    this.o_gizmos.dispose();
    this.o_entityInspector.dispose();
    this.o_entityManager.dispose();
  }
}
