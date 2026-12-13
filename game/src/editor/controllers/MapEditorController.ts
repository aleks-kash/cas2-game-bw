import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Rendering/outlineRenderer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { HeroController } from '../../hero/HeroController';
import { FootmanView } from '../../mob/FootmanView';
import { ISimulatedEntity, MobSimulationSystem } from '../../mob/MobSimulationSystem';
import { SelectableRegistry } from '../../input/SelectableRegistry';
import { GroundPicker } from '../../input/GroundPicker';
import {
  IFootmanEntityConfig,
  IHeroEntityConfig,
  IMapPoint,
  ISpellDefinition,
  MapLayout,
} from '../../map/MapLayout';
import { MapLayerKind, MapWorld } from '../../map/MapWorld';
import { TowerCombatManager } from '../../map/TowerCombatManager';
import { BuildingEditorOverlay } from '../overlays/BuildingEditorOverlay';
import { EntityEditorOverlay } from '../overlays/EntityEditorOverlay';
import { EditorOverlayCoordinator } from '../overlays/EditorOverlayCoordinator';
import { EditorVisualsManager } from './EditorVisualsManager';
import { EditorGizmoFactory } from './EditorGizmoFactory';
import { EditorInputController } from './EditorInputController';
import { PlacedEntityManager } from './PlacedEntityManager';
import { DevModeController } from './DevModeController';
import { FloatingDamageManager } from './FloatingDamageManager';
import { GrassBrushTool } from './GrassBrushTool';
import { MapClickHandler } from './MapClickHandler';
import { MapGeometryEditor } from './MapGeometryEditor';
import { MapWidthHandleController } from './MapWidthHandleController';
import { MapMarkerRenderer } from './MapMarkerRenderer';
import { MapRulerTool } from './MapRulerTool';
import { MapTargetPicker } from './MapTargetPicker';
import { MapPersistenceService } from './MapPersistenceService';
import { MobSimulationController } from './MobSimulationController';
import { MagicEditorOverlay } from '../overlays/MagicEditorOverlay';
import { ItemEditorOverlay } from '../overlays/ItemEditorOverlay';
import { EventEditorOverlay, ISpawnPointConfig, ISpawnPointWaypoint } from '../overlays/EventEditorOverlay';
import { IItemDefinition } from '../types/ItemTypes';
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
  private readonly o_groundPicker: GroundPicker;
  private readonly fn_panCamera: (f_deltaX: number, f_deltaY: number) => void;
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
  private readonly o_entityEditorOverlay: EntityEditorOverlay;
  private readonly o_buildingEditorOverlay: BuildingEditorOverlay;
  private readonly o_magicEditorOverlay: MagicEditorOverlay;
  private readonly o_itemEditorOverlay: ItemEditorOverlay;
  private readonly o_eventEditorOverlay: EventEditorOverlay;
  private is_devModeOpen: boolean;
  private readonly o_persistenceService = new MapPersistenceService();
  private readonly o_mobSimulation = new MobSimulationController();
  private readonly o_mobSimulationSystem = new MobSimulationSystem();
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
  private f_heroHp: number | null = null;
  private readonly o_towerCombatManager: TowerCombatManager;
  private is_entityEditorOpen: boolean;
  private is_buildingEditorOpen: boolean;
  private is_magicEditorOpen: boolean;
  private is_eventEditorOpen: boolean;
  private is_pickingEventSpawn: boolean;
  private is_pickingEventWaypoint: boolean;
  private readonly o_eventSpawnMarkerMesh: Mesh;
  private readonly o_eventSpawnRadiusMesh: Mesh;
  private has_activeSpawnRadius: boolean;
  private f_activeSpawnRadius: number;
  private readonly a_placedEventSpawnMarkers: Mesh[];
  private i_spawnTimerIntervalId: number;
  private o_activeEventSpawnMarker: Mesh | null;
  private readonly a_eventWaypointMeshes: Mesh[];
  private o_eventRouteLine: Mesh | null;
  private is_open: boolean;
  private is_panning: boolean;
  private is_paintingGrass: boolean;
  private f_brushRadius: number;
  private i_brushDensity: number;
  private f_panLastX: number;
  private f_panLastY: number;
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
    this.o_groundPicker = o_groundPicker;
    this.fn_panCamera = fn_panCamera;
    this.i_maxNodes = 128;
    this.o_scratchPoint = Vector3.Zero();
    this.is_open = false;
    this.is_panning = false;
    this.is_paintingGrass = false;
    this.f_brushRadius = 8;
    this.i_brushDensity = 20;
    this.f_panLastX = 0;
    this.f_panLastY = 0;
    this.sid_mode = 'move';
    this.sid_team = 'sid_blue';
    this.o_dragTarget = null;
    this.o_selectedTarget = null;
    this.o_widthOnlyPoints = new Set<IMapPoint>();
    this.i_nextCampNumber = o_layout.o_data.a_camps.length + 1;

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
    this.is_entityEditorOpen = false;
    this.is_buildingEditorOpen = false;
    this.is_magicEditorOpen = false;
    this.is_eventEditorOpen = false;
    this.is_pickingEventSpawn = false;
    this.is_pickingEventWaypoint = false;
    this.a_placedEventSpawnMarkers = [];
    this.i_spawnTimerIntervalId = window.setInterval(() => {
      for (const o_marker of this.a_placedEventSpawnMarkers) {
        if (!o_marker.metadata) {
          continue;
        }
        const i_interval = Number(o_marker.metadata.i_intervalSec) || 10;
        if (this.has_activeSpawnRadius) {
          const f_heroDist = Math.hypot(
            o_heroController.getPosX() - o_marker.position.x,
            o_heroController.getPosZ() - o_marker.position.z
          );
          if (f_heroDist <= this.f_activeSpawnRadius) {
            o_marker.metadata.i_zeroHoldSec = 0;
            o_marker.metadata.i_remainingSec = i_interval;
            if (o_marker.isEnabled()) {
              this.o_mobSimulation.updateSpawnTimerLabel(o_marker, i_interval);
            }
            continue;
          }
        }
        let i_remaining = Number(o_marker.metadata.i_remainingSec);
        if (!Number.isFinite(i_remaining)) {
          i_remaining = i_interval;
        }
        if (i_remaining <= 0) {
          const i_hold = Number(o_marker.metadata.i_zeroHoldSec) || 0;
          if (i_hold < 1) {
            o_marker.metadata.i_zeroHoldSec = i_hold + 1;
          } else {
            o_marker.metadata.i_zeroHoldSec = 0;
            i_remaining = i_interval;
          }
        } else {
          o_marker.metadata.i_zeroHoldSec = 0;
          i_remaining -= 1;
          if (i_remaining === 0) {
            this.spawnMobsAtMarker(o_marker);
          }
        }
        o_marker.metadata.i_remainingSec = i_remaining;
        if (o_marker.isEnabled()) {
          this.o_mobSimulation.updateSpawnTimerLabel(o_marker, i_remaining);
        }
      }
    }, 1000);
    this.o_activeEventSpawnMarker = null;
    this.a_eventWaypointMeshes = [];
    this.o_eventRouteLine = null;
    this.o_eventSpawnMarkerMesh = MeshBuilder.CreateCylinder(
      'event_spawn_marker',
      { diameter: 1.1, height: 0.08, tessellation: 24 },
      o_scene
    );
    const o_eventSpawnMarkerMat = new StandardMaterial('event_spawn_marker_mat', o_scene);
    o_eventSpawnMarkerMat.diffuseColor = new Color3(0.35, 0.95, 0.8);
    o_eventSpawnMarkerMat.emissiveColor = new Color3(0.25, 0.85, 0.7);
    o_eventSpawnMarkerMat.alpha = 0.9;
    this.o_eventSpawnMarkerMesh.material = o_eventSpawnMarkerMat;
    this.o_eventSpawnMarkerMesh.isPickable = false;

    const o_ringMat = new StandardMaterial('event_spawn_ring_mat', o_scene);
    o_ringMat.diffuseColor = new Color3(0.45, 0.88, 1.0);
    o_ringMat.emissiveColor = new Color3(0.3, 0.75, 0.95);
    o_ringMat.alpha = 0.85;

    const o_innerRing = MeshBuilder.CreateTorus(
      'event_spawn_inner_ring',
      { diameter: 2.0, thickness: 0.14, tessellation: 32 },
      o_scene
    );
    o_innerRing.material = o_ringMat;
    o_innerRing.isPickable = false;
    o_innerRing.parent = this.o_eventSpawnMarkerMesh;

    const o_outerRing = MeshBuilder.CreateTorus(
      'event_spawn_outer_ring',
      { diameter: 3.1, thickness: 0.14, tessellation: 32 },
      o_scene
    );
    o_outerRing.material = o_ringMat;
    o_outerRing.isPickable = false;
    o_outerRing.parent = this.o_eventSpawnMarkerMesh;

    const o_thirdRing = MeshBuilder.CreateTorus(
      'event_spawn_third_ring',
      { diameter: 4.2, thickness: 0.1, tessellation: 40 },
      o_scene
    );
    o_thirdRing.material = o_ringMat;
    o_thirdRing.isPickable = false;
    o_thirdRing.parent = this.o_eventSpawnMarkerMesh;

    const o_fourthRing = MeshBuilder.CreateTorus(
      'event_spawn_fourth_ring',
      { diameter: 5.3, thickness: 0.08, tessellation: 44 },
      o_scene
    );
    o_fourthRing.material = o_ringMat;
    o_fourthRing.isPickable = false;
    o_fourthRing.parent = this.o_eventSpawnMarkerMesh;

    this.o_eventSpawnMarkerMesh.setEnabled(false);

    this.o_eventSpawnRadiusMesh = MeshBuilder.CreateTorus(
      'event_spawn_radius_ring',
      { diameter: 2, thickness: 0.08, tessellation: 48 },
      o_scene
    );
    const o_radiusMat = new StandardMaterial('event_spawn_radius_mat', o_scene);
    o_radiusMat.diffuseColor = new Color3(0.35, 0.9, 0.55);
    o_radiusMat.emissiveColor = new Color3(0.2, 0.7, 0.4);
    o_radiusMat.alpha = 0.75;
    this.o_eventSpawnRadiusMesh.material = o_radiusMat;
    this.o_eventSpawnRadiusMesh.isPickable = false;
    this.o_eventSpawnRadiusMesh.setEnabled(false);
    this.has_activeSpawnRadius = false;
    this.f_activeSpawnRadius = 10;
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
    this.o_entityEditorOverlay = new EntityEditorOverlay(
      o_hudRoot,
      {
        fn_onHeroConfigChange: (o_config: IHeroEntityConfig): void => {
          this.o_layout.o_data.o_heroConfig = { ...o_config };
          o_heroController.applyConfig(o_config);
          this.o_entityEditorOverlay.setStatus('Изменено (не забудьте сохранить)');
        },
        fn_onFootmanConfigChange: (o_config: IFootmanEntityConfig): void => {
          this.o_layout.o_data.o_footmanConfig = { ...o_config };
          this.o_entityEditorOverlay.setStatus('Изменено (не забудьте сохранить)');
        },
        fn_onSave: (): void => {
          void this.saveToDisk().then(() => {
            this.o_entityEditorOverlay.setStatus('Сохранено в map.json');
          });
        },
        fn_onBack: (): void => {
          this.setEntityEditorOpen(false);
          this.o_devModeController.setMenuVisible(true);
        },
        fn_onClose: (): void => {
          this.setDevModeOpen(false);
        },
        fn_onPlaceEntityModeChange: (is_active): void => {
          if (!is_active) {
            this.o_entityGhostMesh.setEnabled(false);
          }
        },
      },
      this.o_layout.o_data.o_heroConfig,
      this.o_layout.o_data.o_footmanConfig
    );
    this.o_buildingEditorOverlay = new BuildingEditorOverlay(
      o_hudRoot,
      {
        fn_onBack: (): void => {
          this.setBuildingEditorOpen(false);
          this.o_devModeController.setMenuVisible(true);
        },
        fn_onClose: (): void => {
          this.setDevModeOpen(false);
        },
        fn_onSaveToProject: (): void => {
          void this.saveToDisk().then(() => {
            this.o_buildingEditorOverlay.setStatus('Сохранено в map.json');
          });
        },
        fn_onTowerScaleChange: (o_scale): void => {
          if (!this.o_layout.o_data.o_objectScales) {
            this.o_layout.o_data.o_objectScales = {};
          }
          const is_prevImpassable =
            this.o_layout.o_data.o_objectScales.o_tower?.is_impassable ?? true;
          this.o_layout.o_data.o_objectScales.o_tower = {
            ...o_scale,
            is_impassable: o_scale.is_impassable ?? is_prevImpassable,
          };
          this.o_layout.invalidateObstacleCache();
          this.o_mapWorld.rebuildLayer('towers');
        },
        fn_onTowerBlockedChange: (is_blocked): void => {
          if (!this.o_layout.o_data.o_objectScales) {
            this.o_layout.o_data.o_objectScales = {};
          }
          const o_cur = this.o_layout.o_data.o_objectScales.o_tower ?? { f_width: 1, f_height: 1 };
          this.o_layout.o_data.o_objectScales.o_tower = {
            ...o_cur,
            is_impassable: is_blocked,
          };
          this.o_layout.invalidateObstacleCache();
        },
        fn_onPlaceTowerModeChange: (is_active): void => {
          this.sid_mode = is_active ? 'tower' : 'move';
          if (!is_active) {
            this.o_towerGhostMesh.setEnabled(false);
          }
        },
        fn_onTeamChange: (sid_team): void => {
          this.sid_team = sid_team;
        },
      },
      this.o_layout.o_data.o_objectScales?.o_tower,
      this.o_layout.o_data.o_objectScales?.o_tower?.is_impassable ?? true,
      this.sid_team
    );
    this.o_magicEditorOverlay = new MagicEditorOverlay(
      o_hudRoot,
      {
        fn_onSpellsChange: (a_spells: ISpellDefinition[]): void => {
          this.o_layout.o_data.a_spells = a_spells;
        },
        fn_onSave: (): void => {
          void this.saveToDisk().then(() => {
            this.o_magicEditorOverlay.setStatus('Сохранено в map.json');
          });
        },
        fn_onBack: (): void => {
          this.setMagicEditorOpen(false);
          this.o_devModeController.setMenuVisible(true);
        },
        fn_onClose: (): void => {
          this.setDevModeOpen(false);
        },
      },
      this.o_layout.o_data.a_spells
    );
    this.o_itemEditorOverlay = new ItemEditorOverlay(
      o_hudRoot,
      {
        fn_onItemsChange: (a_items: IItemDefinition[]): void => {
          this.o_layout.o_data.a_items = a_items;
        },
        fn_onSave: (): void => {
          void this.saveToDisk().then(() => {
            this.o_itemEditorOverlay.setStatus('Сохранено в map.json');
          });
        },
        fn_onBack: (): void => {
          this.setItemEditorOpen(false);
      this.setEventEditorOpen(false);
          this.o_devModeController.setMenuVisible(true);
        },
        fn_onClose: (): void => {
          this.setDevModeOpen(false);
        },
      },
      this.o_layout.o_data.a_items
    );
    this.o_eventEditorOverlay = new EventEditorOverlay(o_hudRoot, {
      fn_onSave: (): void => {
        void this.saveToDisk().then(() => {
          this.o_eventEditorOverlay.setStatus('Сохранено в map.json');
        });
      },
      fn_onBack: (): void => {
        this.setEventEditorOpen(false);
        this.o_devModeController.setMenuVisible(true);
      },
      fn_onClose: (): void => {
        this.setDevModeOpen(false);
      },
      fn_onPickSpawnLocation: (): void => {
        this.is_pickingEventSpawn = true;
        this.is_pickingEventWaypoint = false;
        this.o_eventEditorOverlay.setPickSpawnActive(true);
        this.o_eventSpawnMarkerMesh.setEnabled(true);
        this.o_canvas.style.cursor = 'none';
      },
      fn_onCreateNewSpawn: (): void => {
        this.o_activeEventSpawnMarker = null;
      },
      fn_onDeleteSpawnPoint: (f_x: number, f_z: number): void => {
        let i_bestIdx = -1;
        let f_bestDistSq = 1.0;
        this.a_placedEventSpawnMarkers.forEach((o_marker, i_idx) => {
          const f_dx = o_marker.position.x - f_x;
          const f_dz = o_marker.position.z - f_z;
          const f_dSq = f_dx * f_dx + f_dz * f_dz;
          if (f_dSq < f_bestDistSq) {
            f_bestDistSq = f_dSq;
            i_bestIdx = i_idx;
          }
        });
        if (i_bestIdx >= 0) {
          const o_removed = this.a_placedEventSpawnMarkers.splice(i_bestIdx, 1)[0];
          if (o_removed === this.o_activeEventSpawnMarker) {
            this.o_activeEventSpawnMarker = null;
          }
          o_removed?.dispose();
        }
        this.o_visualsManager.clearEventRouteVisuals();
    this.o_floatingDamageManager.dispose();
    this.o_towerCombatManager.clearDebris();
      },
      fn_onPickWaypoint: (): void => {
        this.is_pickingEventWaypoint = true;
        this.is_pickingEventSpawn = false;
        this.o_eventEditorOverlay.setPickWaypointActive(true);
        this.o_canvas.style.cursor = 'crosshair';
      },
      fn_onWaypointsChange: (
        a_waypoints: ISpawnPointWaypoint[],
        o_spawnCoords: { f_x: number; f_z: number } | null
      ): void => {
        this.rebuildEventRouteVisuals(a_waypoints, o_spawnCoords);
      },
      fn_onSpawnRadiusChange: (
        f_radius: number,
        is_visible: boolean,
        o_spawnCoords: { f_x: number; f_z: number } | null
      ): void => {
        this.has_activeSpawnRadius = is_visible && Boolean(o_spawnCoords);
        this.f_activeSpawnRadius = f_radius;
        if (!(this.is_eventEditorOpen || this.is_devModeOpen) || !is_visible || !o_spawnCoords) {
          this.o_eventSpawnRadiusMesh.setEnabled(false);
          return;
        }
        this.o_eventSpawnRadiusMesh.position.set(o_spawnCoords.f_x, 0.08, o_spawnCoords.f_z);
        this.o_eventSpawnRadiusMesh.scaling.set(f_radius, 1, f_radius);
        this.o_eventSpawnRadiusMesh.setEnabled(true);
      },
      fn_onSpawnIntervalChange: (
        i_intervalSec: number,
        o_spawnCoords: { f_x: number; f_z: number } | null
      ): void => {
        let o_target = this.o_activeEventSpawnMarker;
        if (!o_target && o_spawnCoords) {
          let f_bestDist = 2.0;
          for (const o_marker of this.a_placedEventSpawnMarkers) {
            const f_dist = Math.hypot(o_marker.position.x - o_spawnCoords.f_x, o_marker.position.z - o_spawnCoords.f_z);
            if (f_dist < f_bestDist) {
              f_bestDist = f_dist;
              o_target = o_marker;
            }
          }
        }
        if (o_target) {
          if (o_target.metadata) {
            o_target.metadata.i_intervalSec = i_intervalSec;
            o_target.metadata.i_remainingSec = i_intervalSec;
          }
          this.o_mobSimulation.updateSpawnTimerLabel(o_target, i_intervalSec);
        }
      },
    });
    const a_savedSpawns = this.o_layout.getSpawnPoints() as ISpawnPointConfig[];
    if (a_savedSpawns.length > 0) {
      this.o_eventEditorOverlay.setSpawnPoints(a_savedSpawns);
      for (const o_pt of a_savedSpawns) {
        const f_x = o_pt.f_x;
        const f_z = o_pt.f_z;
        if (!Number.isFinite(f_x) || !Number.isFinite(f_z)) {
          continue;
        }
        const o_placedMarker = this.o_eventSpawnMarkerMesh.clone(
          `event_spawn_placed_${this.a_placedEventSpawnMarkers.length}`,
          null,
          false
        );
        if (o_placedMarker) {
          o_placedMarker.position.set(f_x, 0.06, f_z);
          o_placedMarker.isPickable = false;
          o_placedMarker.setEnabled(this.is_devModeOpen || this.is_eventEditorOpen);
          this.o_mobSimulation.attachSpawnTimerLabel(this.o_scene, o_placedMarker, o_pt.i_intervalSec || 10);
          this.a_placedEventSpawnMarkers.push(o_placedMarker);
          if (!this.o_activeEventSpawnMarker) {
            this.o_activeEventSpawnMarker = o_placedMarker;
          }
        }
      }
      const o_first = a_savedSpawns[0];
      if (
        (this.is_devModeOpen || this.is_eventEditorOpen) &&
        o_first &&
        o_first.a_waypoints &&
        o_first.a_waypoints.length > 0
      ) {
        this.rebuildEventRouteVisuals(o_first.a_waypoints, {
          f_x: o_first.f_x,
          f_z: o_first.f_z,
        });
      }
    }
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

    if (localStorage.getItem('cas2_dev_mode_open') === '1') {
      this.setDevModeOpen(true);
    }

    const fn_onKeyDown = (o_event: KeyboardEvent): void => {
      if (
        o_event.code === 'Escape' &&
        this.is_buildingEditorOpen &&
        this.o_buildingEditorOverlay.isPlaceTowerActive()
      ) {
        this.o_buildingEditorOverlay.finishTowerPlacement();
        return;
      }
      if (
        o_event.code === 'Escape' &&
        this.is_entityEditorOpen &&
        this.o_entityEditorOverlay.isPlaceEntityActive()
      ) {
        this.o_entityEditorOverlay.finishEntityPlacement();
        return;
      }
      if (o_event.code === 'F2') {
        o_event.preventDefault();
        this.setDevModeOpen(!this.is_devModeOpen);
      }
    };

    const fn_onPointerDown = (o_event: PointerEvent): void => {
      if (
        !this.is_open &&
        !this.o_objectEditor.isOpen() &&
        !this.is_entityEditorOpen &&
        !this.is_buildingEditorOpen &&
        !this.is_magicEditorOpen &&
        !this.is_eventEditorOpen
      ) {
        return;
      }
      if (this.is_eventEditorOpen && this.is_pickingEventSpawn && o_event.button === 0) {
        if (this.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, this.o_scratchPoint)) {
          this.o_eventEditorOverlay.setSpawnCoordinates(this.o_scratchPoint.x, this.o_scratchPoint.z);
          if (this.o_activeEventSpawnMarker) {
            this.o_activeEventSpawnMarker.position.set(
              this.o_scratchPoint.x,
              this.o_scratchPoint.y + 0.06,
              this.o_scratchPoint.z
            );
          } else {
            const o_placedMarker = this.o_eventSpawnMarkerMesh.clone(
              `event_spawn_placed_${this.a_placedEventSpawnMarkers.length}`,
              null,
              false
            );
            if (o_placedMarker) {
              o_placedMarker.position.set(
                this.o_scratchPoint.x,
                this.o_scratchPoint.y + 0.06,
                this.o_scratchPoint.z
              );
              o_placedMarker.isPickable = false;
              o_placedMarker.setEnabled(true);
              this.o_mobSimulation.attachSpawnTimerLabel(this.o_scene, o_placedMarker, 10);
              this.a_placedEventSpawnMarkers.push(o_placedMarker);
              this.o_activeEventSpawnMarker = o_placedMarker;
            }
          }
          this.o_eventSpawnMarkerMesh.setEnabled(false);
          this.is_pickingEventSpawn = false;
          this.o_eventEditorOverlay.setPickSpawnActive(false);
          this.o_canvas.style.cursor = '';
        }
        return;
      }
      if (this.is_eventEditorOpen && this.is_pickingEventWaypoint && o_event.button === 0) {
        if (this.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, this.o_scratchPoint)) {
          this.o_eventEditorOverlay.addWaypoint(this.o_scratchPoint.x, this.o_scratchPoint.z);
          if (!o_event.shiftKey) {
            this.is_pickingEventWaypoint = false;
            this.o_eventEditorOverlay.setPickWaypointActive(false);
            this.o_canvas.style.cursor = '';
          }
        }
        return;
      }
      if (this.is_eventEditorOpen && !this.is_pickingEventSpawn && o_event.button === 0) {
        if (this.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, this.o_scratchPoint)) {
          let o_closestMarker: Mesh | null = null;
          let f_bestDistSq = 2.2 * 2.2;
          for (const o_marker of this.a_placedEventSpawnMarkers) {
            const f_dx = o_marker.position.x - this.o_scratchPoint.x;
            const f_dz = o_marker.position.z - this.o_scratchPoint.z;
            const f_distSq = f_dx * f_dx + f_dz * f_dz;
            if (f_distSq <= f_bestDistSq) {
              f_bestDistSq = f_distSq;
              o_closestMarker = o_marker;
            }
          }
          if (o_closestMarker) {
            this.o_activeEventSpawnMarker = o_closestMarker;
            this.o_eventEditorOverlay.openSpawnPoint(
              o_closestMarker.position.x,
              o_closestMarker.position.z
            );
            return;
          }
        }
      }
      if (o_event.button === 2) {
        o_event.preventDefault();
        this.is_panning = true;
        this.f_panLastX = o_event.clientX;
        this.f_panLastY = o_event.clientY;
        document.body.style.cursor = 'grabbing';
        this.o_canvas.style.cursor = 'grabbing';
        return;
      }
      if (o_event.button !== 0 || o_event.altKey) {
        return;
      }
      if (!this.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, this.o_scratchPoint)) {
        return;
      }
      if (this.o_objectEditor.isOpen() && !this.is_open) {
        this.o_objectEditor.handleLeftClick(this.o_scratchPoint.x, this.o_scratchPoint.z);
        return;
      }
      if (this.is_entityEditorOpen && !this.is_open) {
        if (this.o_entityEditorOverlay.isPlaceEntityActive()) {
          const sid_kind = this.o_entityEditorOverlay.getSelectedEntityKind() ?? 'footman';
          const sid_team = this.o_entityEditorOverlay.getActiveTeam();
          this.o_entityManager.placeEntityAt(sid_kind, sid_team, this.o_scratchPoint.x, this.o_scratchPoint.z);
          if (!o_event.shiftKey) {
            this.o_entityEditorOverlay.finishEntityPlacement();
          }
        } else {
          this.selectEntityAt(this.o_scratchPoint.x, this.o_scratchPoint.z);
        }
        return;
      }
      if (this.is_buildingEditorOpen && !this.is_open) {
        if (this.o_buildingEditorOverlay.isPlaceTowerActive()) {
          this.handleEditorClick(this.o_scratchPoint.x, this.o_scratchPoint.z);
          if (!o_event.shiftKey) {
            this.o_buildingEditorOverlay.finishTowerPlacement();
          }
        } else {
          this.o_objectEditor.handleLeftClick(this.o_scratchPoint.x, this.o_scratchPoint.z, true);
        }
        return;
      }
      if (!this.is_open) {
        return;
      }
      this.handleEditorClick(this.o_scratchPoint.x, this.o_scratchPoint.z);
    };

    const fn_onPointerMove = (o_event: PointerEvent): void => {
      if (
        !this.is_open &&
        !this.o_objectEditor.isOpen() &&
        !this.is_entityEditorOpen &&
        !this.is_buildingEditorOpen &&
        !this.is_magicEditorOpen &&
        !this.is_eventEditorOpen
      ) {
        return;
      }
      if (this.is_eventEditorOpen && this.is_pickingEventSpawn) {
        if (this.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, this.o_scratchPoint)) {
          this.o_eventSpawnMarkerMesh.position.set(
            this.o_scratchPoint.x,
            this.o_scratchPoint.y + 0.06,
            this.o_scratchPoint.z
          );
        }
      }
      if (this.is_entityEditorOpen && !this.is_open && this.o_entityEditorOverlay.isPlaceEntityActive()) {
        if (this.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, this.o_scratchPoint)) {
          const sid_kind = this.o_entityEditorOverlay.getSelectedEntityKind();
          const o_cfg =
            sid_kind === 'hero'
              ? this.o_layout.o_data.o_heroConfig
              : this.o_layout.o_data.o_footmanConfig;
          const o_col = this.o_layout.getTeamColor(this.o_entityEditorOverlay.getActiveTeam());
          this.o_entityGhostMat.emissiveColor.set(o_col.f_r, o_col.f_g, o_col.f_b);
          this.o_entityGhostMat.diffuseColor.set(o_col.f_r, o_col.f_g, o_col.f_b);
          this.o_entityGhostMesh.position.set(this.o_scratchPoint.x, 0, this.o_scratchPoint.z);
          this.o_entityGhostMesh.scaling.set(o_cfg?.f_width ?? 1, o_cfg?.f_height ?? 1, o_cfg?.f_width ?? 1);
          this.o_entityGhostMesh.setEnabled(true);
        } else {
          this.o_entityGhostMesh.setEnabled(false);
        }
        return;
      }
      if (this.is_buildingEditorOpen && !this.is_open && this.o_buildingEditorOverlay.isPlaceTowerActive()) {
        if (this.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, this.o_scratchPoint)) {
          const o_scale = this.o_layout.o_data.o_objectScales?.o_tower;
          const o_col = this.o_layout.getTeamColor(this.sid_team);
          this.o_towerGhostMat.emissiveColor.set(o_col.f_r, o_col.f_g, o_col.f_b);
          this.o_towerGhostMat.diffuseColor.set(o_col.f_r, o_col.f_g, o_col.f_b);
          this.o_towerGhostMesh.position.set(this.o_scratchPoint.x, 0, this.o_scratchPoint.z);
          this.o_towerGhostMesh.scaling.set(o_scale?.f_width ?? 1, o_scale?.f_height ?? 1, o_scale?.f_width ?? 1);
          this.o_towerGhostMesh.setEnabled(true);
        } else {
          this.o_towerGhostMesh.setEnabled(false);
        }
        return;
      }
      if (this.is_panning) {
        const f_deltaX = o_event.clientX - this.f_panLastX;
        const f_deltaY = o_event.clientY - this.f_panLastY;
        this.f_panLastX = o_event.clientX;
        this.f_panLastY = o_event.clientY;
        this.fn_panCamera(f_deltaX, f_deltaY);
        return;
      }
      if (!this.is_open) {
        return;
      }
      const o_rect = this.o_canvas.getBoundingClientRect();
      const f_canvasX = o_event.clientX - o_rect.left;
      const f_canvasY = o_event.clientY - o_rect.top;
      if (!this.o_groundPicker.pickGround(f_canvasX, f_canvasY, this.o_scratchPoint)) {
        return;
      }

      if (this.sid_mode === 'grass_brush' || this.sid_mode === 'grass_erase') {
        this.o_brushRingMesh.scaling.set(this.f_brushRadius, 1, this.f_brushRadius);
        this.o_brushRingMesh.position.x = this.o_scratchPoint.x;
        this.o_brushRingMesh.position.z = this.o_scratchPoint.z;
        this.o_brushRingMesh.setEnabled(true);
        if (this.is_paintingGrass) {
          this.applyGrassStroke(this.o_scratchPoint.x, this.o_scratchPoint.z);
        }
        return;
      }

      if (!this.o_dragTarget) {
        return;
      }
      let f_nextX = this.o_scratchPoint.x;
      let f_nextZ = this.o_scratchPoint.z;
      if (this.o_dragTarget.sid_kind === 'base_anchor') {
        const o_base = this.o_layout.o_data.a_bases[this.o_dragTarget.i_index];
        const f_wallRadius = 12.6;
        const f_dx = f_nextX - o_base.o_position.f_x;
        const f_dz = f_nextZ - o_base.o_position.f_z;
        const f_ang = Math.atan2(f_dx, f_dz);
        f_nextX = o_base.o_position.f_x + Math.sin(f_ang) * f_wallRadius;
        f_nextZ = o_base.o_position.f_z + Math.cos(f_ang) * f_wallRadius;
      } else if (this.isNodeTarget(this.o_dragTarget.sid_kind)) {
        const o_snapped = this.snapToNearestNode(f_nextX, f_nextZ, this.o_dragTarget.o_point);
        f_nextX = o_snapped.f_x;
        f_nextZ = o_snapped.f_z;
      }
      this.o_dragPreviewMesh.position.x = f_nextX;
      this.o_dragPreviewMesh.position.z = f_nextZ;
    };

    const fn_onPointerUp = (o_event: PointerEvent): void => {
      if (o_event.button === 2 && this.is_panning) {
        this.is_panning = false;
        document.body.style.cursor = '';
        this.o_canvas.style.cursor = '';
        return;
      }
      if (o_event.button === 0 && this.is_paintingGrass) {
        this.is_paintingGrass = false;
        this.o_overlay.setStatus('Трава обновлена (не забудьте сохранить)');
        return;
      }
      if (o_event.button === 0 && this.o_dragTarget) {
        const sid_layer = this.getLayerForTarget(this.o_dragTarget.sid_kind);
        const f_prevX = this.o_dragTarget.o_point.f_x;
        const f_prevZ = this.o_dragTarget.o_point.f_z;
        const f_nextX = this.o_dragPreviewMesh.position.x;
        const f_nextZ = this.o_dragPreviewMesh.position.z;
        const is_moved = f_prevX !== f_nextX || f_prevZ !== f_nextZ;

        this.o_dragPreviewMesh.setEnabled(false);
        const o_finishedTarget = this.o_dragTarget;
        this.o_dragTarget = null;

        if (is_moved) {
          if (o_finishedTarget.sid_kind === 'lane_node' || o_finishedTarget.sid_kind === 'river_node') {
            const a_ownPoints =
              o_finishedTarget.sid_kind === 'river_node'
                ? this.o_layout.o_data.a_riverPoints
                : this.o_layout.o_data.a_lanes[o_finishedTarget.i_index].a_points;
            if (a_ownPoints.length > 2 && this.isNearSameObjectNode(f_nextX, f_nextZ, o_finishedTarget.o_point, a_ownPoints)) {
              const i_removeIdx = a_ownPoints.indexOf(o_finishedTarget.o_point);
              if (i_removeIdx !== -1) {
                a_ownPoints.splice(i_removeIdx, 1);
                this.clearSelection();
                this.o_mapWorld.rebuildLayer(sid_layer);
                this.refreshNodeMarkers();
                this.o_overlay.setStatus('Узел удалён при наложении');
                return;
              }
            }
          }

          if (o_finishedTarget.sid_kind === 'width_handle') {
            this.applyWidthHandleMove(o_finishedTarget, f_nextX, f_nextZ);
            this.hideGrabbedOutline();
            return;
          }

          if (o_finishedTarget.sid_kind === 'camp_edge_node') {
            const o_camp = this.o_layout.o_data.a_camps[o_finishedTarget.i_index];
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
              this.o_mapWorld.rebuildLayer('camps');
              this.refreshNodeMarkers();
              this.o_overlay.setStatus('Узел лагеря перемещён по радиусу');
            }
            this.hideGrabbedOutline();
            return;
          }

          if (o_finishedTarget.sid_kind === 'base_anchor') {
            const o_base = this.o_layout.o_data.a_bases[o_finishedTarget.i_index];
            const f_wallRadius = 12.6;
            const f_oldAng = o_base.f_facingAngle + o_base.a_anchorAngles[o_finishedTarget.i_subIndex];
            const f_oldX = o_base.o_position.f_x + Math.sin(f_oldAng) * f_wallRadius;
            const f_oldZ = o_base.o_position.f_z + Math.cos(f_oldAng) * f_wallRadius;

            const f_dx = f_nextX - o_base.o_position.f_x;
            const f_dz = f_nextZ - o_base.o_position.f_z;
            o_base.a_anchorAngles[o_finishedTarget.i_subIndex] = Math.atan2(f_dx, f_dz) - o_base.f_facingAngle;

            this.moveAttachedNodes(f_oldX, f_oldZ, f_nextX, f_nextZ);
            this.refreshAnchorMarkers();
            this.refreshNodeMarkers();
            this.hideGrabbedOutline();
            this.o_overlay.setStatus('Пипка базы и привязанные узлы перемещены');
            return;
          }

          if (o_finishedTarget.sid_kind === 'base') {
            const o_base = this.o_layout.o_data.a_bases[o_finishedTarget.i_index];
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
            const o_center = this.o_layout.o_data.o_centerPosition;
            o_base.f_facingAngle = Math.atan2(
              o_center.f_x - o_base.o_position.f_x,
              o_center.f_z - o_base.o_position.f_z
            );

            o_base.a_anchorAngles.forEach((f_offset, i_ancIdx) => {
              const f_ang = o_base.f_facingAngle + f_offset;
              const f_newX = o_base.o_position.f_x + Math.sin(f_ang) * f_wallRadius;
              const f_newZ = o_base.o_position.f_z + Math.cos(f_ang) * f_wallRadius;
              this.moveAttachedNodes(
                a_oldAnchors[i_ancIdx].f_x,
                a_oldAnchors[i_ancIdx].f_z,
                f_newX,
                f_newZ
              );
            });
          } else {
            o_finishedTarget.o_point.f_x = f_nextX;
            o_finishedTarget.o_point.f_z = f_nextZ;
            this.moveAttachedNodes(f_prevX, f_prevZ, f_nextX, f_nextZ, o_finishedTarget.o_point);
          }

          this.o_mapWorld.rebuildLayer(sid_layer);
          if (this.isNodeTarget(o_finishedTarget.sid_kind) || o_finishedTarget.sid_kind === 'camp') {
            this.refreshNodeMarkers();
            this.refreshAnchorMarkers();
            this.o_selectedNodeMesh.position.x = f_nextX;
            this.o_selectedNodeMesh.position.z = f_nextZ;
            this.showGrabbedOutline(o_finishedTarget);
          } else {
            this.hideGrabbedOutline();
          }
          this.o_overlay.setStatus('Объект перемещён (не забудьте сохранить)');
        } else if (!this.isNodeTarget(o_finishedTarget.sid_kind)) {
          this.hideGrabbedOutline();
        }
      }
    };

    const fn_onDoubleClick = (o_event: MouseEvent): void => {
      if (!this.is_open || this.sid_mode !== 'move' || !this.o_selectedTarget) {
        return;
      }
      const o_target = this.o_selectedTarget;
      if (
        o_target.sid_kind !== 'lane_node' &&
        o_target.sid_kind !== 'river_node' &&
        o_target.sid_kind !== 'center_plaza'
      ) {
        return;
      }
      if (!this.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, this.o_scratchPoint)) {
        return;
      }
      const f_dx = this.o_scratchPoint.x - o_target.o_point.f_x;
      const f_dz = this.o_scratchPoint.z - o_target.o_point.f_z;
      if (f_dx * f_dx + f_dz * f_dz > 3.5 * 3.5) {
        return;
      }

      o_target.o_point.f_x += 2.5;
      o_target.o_point.f_z += 2.5;
      const sid_layer = this.getLayerForTarget(o_target.sid_kind);
      this.o_mapWorld.rebuildLayer(sid_layer);
      this.refreshNodeMarkers();
      this.o_selectedNodeMesh.position.x = o_target.o_point.f_x;
      this.o_selectedNodeMesh.position.z = o_target.o_point.f_z;
      this.showGrabbedOutline(o_target);
      this.o_overlay.setStatus('Узел отцеплен (не забудьте сохранить)');
    };

    this.o_inputController = new EditorInputController(this.o_canvas, {
      fn_onKeyDown,
      fn_onPointerDown,
      fn_onDoubleClick,
      fn_onPointerMove,
      fn_onPointerUp,
    });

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

  public isActive(): boolean {
    return (
      this.is_open ||
      this.o_objectEditor.isOpen() ||
      this.is_entityEditorOpen ||
      this.is_buildingEditorOpen ||
      this.is_magicEditorOpen ||
      this.is_eventEditorOpen
    );
  }

  private clearSelection(): void {
    this.o_selectedTarget = null;
    this.o_selectedNodeMesh.setEnabled(false);
    this.hideGrabbedOutline();
  }

  public isDevModeOpen(): boolean {
    return this.is_devModeOpen;
  }

  public isDevModeRootOnly(): boolean {
    return this.is_devModeOpen && !this.isActive();
  }

  public getVisionMode(): 'individual' | 'merged' {
    return this.o_devModeController.sid_visionMode;
  }

  private setDevModeOpen(is_open: boolean): void {
    this.is_devModeOpen = is_open;
    localStorage.setItem('cas2_dev_mode_open', is_open ? '1' : '0');
    this.o_devModeController.setBannerVisible(is_open);
    if (is_open) {
      this.o_devModeController.setMenuVisible(true);
      this.a_placedEventSpawnMarkers.forEach((o_marker) => {
        o_marker.setEnabled(true);
      });
      if (this.has_activeSpawnRadius) {
        this.o_eventSpawnRadiusMesh.setEnabled(true);
      }
      if (this.a_eventWaypointMeshes.length === 0) {
        const a_spawns = this.o_eventEditorOverlay.getSpawnPoints();
        const o_first = a_spawns[0];
        if (o_first && o_first.a_waypoints && o_first.a_waypoints.length > 0) {
          this.rebuildEventRouteVisuals(o_first.a_waypoints, {
            f_x: o_first.f_x,
            f_z: o_first.f_z,
          });
        }
      }
      this.a_eventWaypointMeshes.forEach((o_mesh) => {
        o_mesh.setEnabled(true);
      });
      if (this.o_eventRouteLine) {
        this.o_eventRouteLine.setEnabled(true);
      }
    } else {
      this.o_devModeController.setMenuVisible(false);
      this.setObjectEditorOpen(false);
      this.setEntityEditorOpen(false);
      this.setBuildingEditorOpen(false);
      this.setMagicEditorOpen(false);
      this.setItemEditorOpen(false);
      this.setEventEditorOpen(false);
      this.setOpen(false);
      this.o_visualsManager.clearEventRouteVisuals();
    }
  }

  private selectEntityAt(f_x: number, f_z: number): void {
    this.o_entityManager.selectAt(f_x, f_z);
  }

  private setBuildingEditorOpen(is_open: boolean): void {
    this.is_buildingEditorOpen = is_open;
    this.o_buildingEditorOverlay.setVisible(is_open);
    if (!is_open) {
      this.o_objectEditor.clearSelection();
      this.o_towerGhostMesh.setEnabled(false);
    }
    this.o_canvas.style.cursor = is_open ? 'crosshair' : 'default';
  }

  private setMagicEditorOpen(is_open: boolean): void {
    this.is_magicEditorOpen = is_open;
    this.o_overlayCoordinator.toggleModalEditor(
      'magic',
      is_open,
      (is_vis) => this.o_magicEditorOverlay.setVisible(is_vis),
      () => {
        this.is_panning = false;
      }
    );
  }

  private setItemEditorOpen(is_open: boolean): void {
    this.o_overlayCoordinator.toggleModalEditor(
      'item',
      is_open,
      (is_vis) => this.o_itemEditorOverlay.setVisible(is_vis),
      () => {
        this.is_panning = false;
      }
    );
  }

  private setEventEditorOpen(is_open: boolean): void {
    this.is_eventEditorOpen = is_open;
    this.is_pickingEventSpawn = false;
    this.is_pickingEventWaypoint = false;
    this.o_eventSpawnMarkerMesh.setEnabled(false);
    if (!is_open && !this.is_devModeOpen) {
      this.o_eventSpawnRadiusMesh.setEnabled(false);
    } else if (this.has_activeSpawnRadius) {
      this.o_eventSpawnRadiusMesh.setEnabled(true);
    }
    this.a_placedEventSpawnMarkers.forEach((o_marker) => {
      o_marker.setEnabled(is_open || this.is_devModeOpen);
    });
    this.a_eventWaypointMeshes.forEach((o_mesh) => {
      o_mesh.setEnabled(is_open || this.is_devModeOpen);
    });
    if (this.o_eventRouteLine) {
      this.o_eventRouteLine.setEnabled(is_open || this.is_devModeOpen);
    }
    this.is_panning = false;
    document.body.style.cursor = '';
    this.o_canvas.style.cursor = '';
    this.o_eventEditorOverlay.setVisible(is_open);
    if (is_open) {
      sessionStorage.setItem('cast_run_editor_open', 'event');
    } else if (sessionStorage.getItem('cast_run_editor_open') === 'event') {
      sessionStorage.removeItem('cast_run_editor_open');
    }
  }

  private setEntityEditorOpen(is_open: boolean): void {
    this.is_entityEditorOpen = is_open;
    this.is_panning = false;
    document.body.style.cursor = '';
    this.o_canvas.style.cursor = '';
    this.o_entityEditorOverlay.setVisible(is_open);
    if (is_open) {
      sessionStorage.setItem('cast_run_editor_open', 'entities');
    } else if (sessionStorage.getItem('cast_run_editor_open') === 'entities') {
      sessionStorage.removeItem('cast_run_editor_open');
    }
  }

  private setObjectEditorOpen(is_open: boolean): void {
    this.is_panning = false;
    document.body.style.cursor = '';
    this.o_canvas.style.cursor = '';
    this.o_objectEditor.setOpen(is_open);
    if (is_open) {
      sessionStorage.setItem('cast_run_editor_open', 'objects');
    } else if (sessionStorage.getItem('cast_run_editor_open') === 'objects') {
      sessionStorage.removeItem('cast_run_editor_open');
    }
  }

  private setOpen(is_open: boolean): void {
    this.is_open = is_open;
    this.is_panning = false;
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
      if (!this.is_devModeOpen && !this.is_eventEditorOpen) {
        this.o_visualsManager.clearEventRouteVisuals();
      }
    }
    this.refreshNodeMarkers();
    this.refreshAnchorMarkers();
    this.refreshWidthMarkers();
    this.o_rulerTool.refreshLaneLengthLabels(this.o_layout, this.is_open && this.is_showLaneLengths);
  }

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

  private getSegmentNormal(a_points: readonly IMapPoint[], i_idx: number): { f_nx: number; f_nz: number } {
    return this.o_geometryEditor.getSegmentNormal(a_points, i_idx);
  }

  private getWidthHandles(): IEditableTarget[] {
    return this.o_widthHandleController.getWidthHandles(this.o_layout);
  }

  private refreshWidthMarkers(): void {
    this.o_markerRenderer.refreshWidthMarkers(
      this.is_open,
      this.o_widthNodeMesh,
      this.i_maxNodes,
      this.o_layout,
      this.getWidthHandles(),
      (a_points, i_idx) => this.getSegmentNormal(a_points, i_idx)
    );
  }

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

  private insertPointOnClosestSegment(
    f_x: number,
    f_z: number,
    a_points: IMapPoint[]
  ): void {
    this.o_geometryEditor.insertPointOnClosestSegment(f_x, f_z, a_points);
  }

  private findNearestExistingNode(f_x: number, f_z: number): IEditableTarget | null {
    return this.o_targetPicker.findNearestExistingNode(
      f_x,
      f_z,
      this.o_layout,
      this.o_widthOnlyPoints,
      this.getWidthHandles()
    );
  }

  private findNearestEditable(f_x: number, f_z: number): IEditableTarget | null {
    return this.o_targetPicker.findNearestEditable(
      f_x,
      f_z,
      this.o_layout,
      this.o_widthOnlyPoints,
      this.getWidthHandles()
    );
  }

  private distanceToPoints(f_x: number, f_z: number, a_points: readonly IMapPoint[]): number {
    return this.o_geometryEditor.distanceToPoints(f_x, f_z, a_points);
  }

  private findNearestPointIndex(f_x: number, f_z: number, a_points: readonly IMapPoint[]): number {
    return this.o_geometryEditor.findNearestPointIndex(f_x, f_z, a_points);
  }

  private hideGrabbedOutline(): void {
    this.o_markerRenderer.hideGrabbedOutline();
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

  private isNearSameObjectNode(
    f_x: number,
    f_z: number,
    o_exclude: IMapPoint,
    a_points: readonly IMapPoint[]
  ): boolean {
    return this.o_geometryEditor.isNearSameObjectNode(f_x, f_z, o_exclude, a_points);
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
        this.insertPointOnClosestSegment(f_px, f_pz, a_pts),
      fn_findNearestEditable: (f_px: number, f_pz: number) => this.findNearestEditable(f_px, f_pz),
      fn_findNearestExistingNode: (f_px: number, f_pz: number) => this.findNearestExistingNode(f_px, f_pz),
      fn_getLayerForTarget: (sid_kind) => this.getLayerForTarget(sid_kind),
      fn_isNodeTarget: (sid_kind) => this.isNodeTarget(sid_kind),
      fn_showGrabbedOutline: (o_hit): void => this.showGrabbedOutline(o_hit),
      fn_handleRulerClick: (f_rx: number, f_rz: number, is_shift: boolean): void =>
        this.handleRulerClick(f_rx, f_rz, is_shift),
      fn_distanceToPoints: (f_px: number, f_pz: number, a_pts): number =>
        this.distanceToPoints(f_px, f_pz, a_pts),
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

  private async saveToDisk(): Promise<void> {
    this.o_layout.setSpawnPoints(this.o_eventEditorOverlay.getSpawnPoints());
    const text_status = await this.o_persistenceService.saveToDisk(this.o_layout);
    this.o_overlay.setStatus(text_status);
  }

  private downloadJson(): void {
    this.o_layout.setSpawnPoints(this.o_eventEditorOverlay.getSpawnPoints());
    const text_status = this.o_persistenceService.downloadJson(this.o_layout);
    this.o_overlay.setStatus(text_status);
  }

  private spawnMobsAtMarker(o_marker: Mesh): void {
    this.o_entityManager.spawnMobsAtMarker(
      o_marker,
      this.o_eventEditorOverlay.getSpawnPoints(),
      this.o_devModeController.is_showMobHealthBar
    );
  }

  public update(f_deltaSeconds: number): void {
    const o_simRes = this.o_mobSimulationSystem.update(f_deltaSeconds, {
      o_layout: this.o_layout,
      o_heroRef: this.o_heroRef,
      o_mapWorld: this.o_mapWorld,
      o_towerCombatManager: this.o_towerCombatManager,
      o_floatingDamageManager: this.o_floatingDamageManager,
      a_placedEntities: this.o_entityManager.a_entities as unknown as ISimulatedEntity[],
      f_heroHp: this.f_heroHp,
      is_showMobHealthBar: this.o_devModeController.is_showMobHealthBar,
      is_showDamageNumbers: this.o_devModeController.is_showDamageNumbers,
      is_showHitboxes: this.o_devModeController.is_showHitboxes,
      fn_onEntityRemoved: (i_k: number): void => {
        this.o_entityManager.handleEntityRemoved(i_k);
      },
    });
    this.f_heroHp = o_simRes.f_heroHp;
    const { f_dt, f_heroX, f_heroZ, f_heroRadius, f_mobRadius, f_mobVisionRadius, a_staticObs } = o_simRes;
    this.updateCollisionDebugRings(f_heroX, f_heroZ, f_heroRadius, f_mobRadius, a_staticObs);
    this.updateSelectedMobDebug();
    this.o_floatingDamageManager.update(f_dt);
    this.o_towerCombatManager.updateDebris(f_dt);
    if (this.o_devModeController.is_showMobVision && this.o_devModeController.sid_visionMode === 'individual') {
      for (const o_ent of this.o_entityManager.a_entities) {
        if (o_ent.o_view instanceof FootmanView) {
          o_ent.o_view.setVisionArea(true, f_mobVisionRadius);
        }
      }
    } else {
      for (const o_ent of this.o_entityManager.a_entities) {
        if (o_ent.o_view instanceof FootmanView) {
          o_ent.o_view.setVisionArea(false, f_mobVisionRadius);
        }
      }
    }
  }

  private updateSelectedMobDebug(): void {
    this.o_mobSimulation.updateSelectedMobDebug(
      this.o_scene,
      this.is_entityEditorOpen,
      this.o_entityManager.i_selectedIdx,
      this.o_entityManager.a_entities,
      this.o_entitySelectRingMesh
    );
  }

  private updateCollisionDebugRings(
    f_heroX: number,
    f_heroZ: number,
    f_heroRadius: number,
    f_mobRadius: number,
    a_staticObs: readonly { f_x: number; f_z: number; f_radius: number }[]
  ): void {
    this.o_mobSimulation.updateCollisionDebugRings(
      this.o_scene,
      this.is_entityEditorOpen || this.o_devModeController.is_showHitboxes,
      f_heroX,
      f_heroZ,
      f_heroRadius,
      f_mobRadius,
      this.o_entityManager.a_entities,
      a_staticObs
    );
  }

  public getMobVisionCircles(): {
    f_x: number;
    f_z: number;
    f_radius: number;
    sid_team: string;
    o_color: { f_r: number; f_g: number; f_b: number };
  }[] {
    return this.o_mobSimulation.getMobVisionCircles(
      this.o_devModeController.is_showMobVision,
      this.o_layout,
      this.o_entityManager.a_entities
    );
  }

  public getImpassableEntityObstacles(): { f_x: number; f_z: number; f_radius: number }[] {
    return this.o_mobSimulation.getImpassableEntityObstacles(this.o_layout, this.o_entityManager.a_entities);
  }

  public dispose(): void {
    window.clearInterval(this.i_spawnTimerIntervalId);
    this.o_inputController.dispose();
    this.o_overlay.dispose();
    this.o_devModeController.dispose();
    this.o_objectEditor.dispose();
    this.o_entityEditorOverlay.dispose();
    this.o_buildingEditorOverlay.dispose();
    this.o_magicEditorOverlay.dispose();
    this.o_itemEditorOverlay.dispose();
    this.o_eventEditorOverlay.dispose();
    this.o_eventSpawnMarkerMesh.dispose();
    this.o_eventSpawnRadiusMesh.dispose();
    this.a_placedEventSpawnMarkers.forEach((o_marker) => {
      o_marker.dispose();
    });
    this.o_visualsManager.clearEventRouteVisuals();
    this.o_floatingDamageManager.dispose();
    this.o_towerCombatManager.dispose();
    this.hideGrabbedOutline();
    this.o_gizmos.dispose();
    this.o_entityInspector.dispose();
    this.o_entityManager.dispose();
  }

  private rebuildEventRouteVisuals(
    a_waypoints: ISpawnPointWaypoint[],
    o_spawnCoords: { f_x: number; f_z: number } | null
  ): void {
    this.o_visualsManager.rebuildEventRouteVisuals(
      this.is_eventEditorOpen || this.is_devModeOpen,
      o_spawnCoords ?? undefined,
      a_waypoints
    );
  }
}

