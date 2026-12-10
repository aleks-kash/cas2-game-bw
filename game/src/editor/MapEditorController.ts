import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Rendering/outlineRenderer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { HeroController } from '../hero/HeroController';
import { HeroView } from '../hero/HeroView';
import { FootmanView } from '../mob/FootmanView';
import { ObstaclePathfinder } from '../hero/ObstaclePathfinder';
import { SelectableRegistry } from '../input/SelectableRegistry';
import { GroundPicker } from '../input/GroundPicker';
import {
  IFootmanEntityConfig,
  IHeroEntityConfig,
  IMapPoint,
  ISpellDefinition,
  MapLayout,
} from '../map/MapLayout';
import { MapLayerKind, MapWorld } from '../map/MapWorld';
import { StripMeshHelper } from '../map/StripMeshHelper';
import { BuildingEditorOverlay } from './BuildingEditorOverlay';
import { DevModeOverlay } from './DevModeOverlay';
import { EntityEditorOverlay } from './EntityEditorOverlay';
import { EditorOverlayCoordinator } from './EditorOverlayCoordinator';
import { EditorVisualsManager } from './EditorVisualsManager';
import { FloatingDamageManager } from './FloatingDamageManager';
import { MapGeometryEditor } from './MapGeometryEditor';
import { MapPersistenceService } from './MapPersistenceService';
import { MobSimulationController } from './MobSimulationController';
import { MagicEditorOverlay } from './MagicEditorOverlay';
import { ItemEditorOverlay } from './ItemEditorOverlay';
import { EventEditorOverlay, ISpawnPointConfig, ISpawnPointWaypoint } from './EventEditorOverlay';
import { IItemDefinition } from './ItemTypes';
import { EditorToolMode, MapEditorOverlay } from './MapEditorOverlay';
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
  private readonly o_registry?: SelectableRegistry;
  private readonly o_mapWorld: MapWorld;
  private readonly o_groundPicker: GroundPicker;
  private readonly fn_panCamera: (f_deltaX: number, f_deltaY: number) => void;
  private readonly o_overlay: MapEditorOverlay;
  private readonly o_nodeMarkerMesh: Mesh;
  private readonly o_campCenterNodeMesh: Mesh;
  private a_rulerPoints: IMapPoint[] = [];
  private o_rulerLine: Mesh | null = null;
  private is_showLaneLengths: boolean = false;
  private a_laneLengthLabels: Mesh[] = [];
  private readonly o_anchorNodeMesh: Mesh;
  private readonly o_anchorBubbleMesh: Mesh;
  private readonly o_widthNodeMesh: Mesh;
  private readonly o_selectedNodeMesh: Mesh;
  private readonly o_dragPreviewMesh: Mesh;
  private readonly o_towerGhostMesh: Mesh;
  private readonly o_towerGhostMat: StandardMaterial;
  private readonly o_entityGhostMesh: Mesh;
  private readonly o_entityGhostMat: StandardMaterial;
  private readonly a_placedEntities: Array<{
    sid_kind: 'hero' | 'footman';
    sid_team: string;
    f_x: number;
    f_z: number;
    o_view: HeroView | FootmanView;
    a_waypoints?: ISpawnPointWaypoint[];
    i_waypointIdx?: number;
    f_stuckAnchorX?: number;
    f_stuckAnchorZ?: number;
    f_stuckSeconds?: number;
    i_pathComputedIdx?: number;
    i_avoidSide?: number;
    f_smoothDirX?: number;
    f_hp?: number;
    f_maxHp?: number;
    f_attackTimer?: number;
    f_deathTimer?: number;
    f_smoothDirZ?: number;
  }>;
  private i_selectedEntityIdx: number;
  private readonly o_entitySelectRingMesh: Mesh;
  private readonly o_entityInspectorEl: HTMLDivElement;
  private readonly o_entityInspectorTitleEl: HTMLDivElement;
  private readonly a_entityInspectorTeamBtns: Map<string, HTMLButtonElement>;
  private readonly o_brushRingMesh: Mesh;
  private readonly o_outlineMat: StandardMaterial;
  private o_grabbedOutlineMesh: Mesh | null;
  private o_selectedTarget: IEditableTarget | null;
  private readonly o_widthOnlyPoints: Set<IMapPoint>;
  private readonly a_nodeMatrices: Float32Array;
  private readonly i_maxNodes: number;
  private readonly o_scratchPoint: Vector3;
  private o_selectedMobPathLine: LinesMesh | null;
  private readonly o_scratchMatrix: Matrix;
  private readonly o_devModeOverlay: DevModeOverlay;
  private readonly o_objectEditor: ObjectEditorController;
  private readonly o_entityEditorOverlay: EntityEditorOverlay;
  private readonly o_buildingEditorOverlay: BuildingEditorOverlay;
  private readonly o_magicEditorOverlay: MagicEditorOverlay;
  private readonly o_itemEditorOverlay: ItemEditorOverlay;
  private readonly o_eventEditorOverlay: EventEditorOverlay;
  private is_devModeOpen: boolean;
  private readonly o_persistenceService = new MapPersistenceService();
  private readonly o_mobSimulation = new MobSimulationController();
  private readonly o_geometryEditor = new MapGeometryEditor();
  private readonly o_visualsManager: EditorVisualsManager;
  private readonly o_overlayCoordinator: EditorOverlayCoordinator;
  private readonly o_floatingDamageManager: FloatingDamageManager;
  private sid_visionMode: 'individual' | 'merged';
  private is_showMobHealthBar = false;
  private is_showMobVision = false;
  private is_showDamageNumbers = true;
  private is_showHitboxes = false;
  private f_heroHp: number | null = null;
  private readonly o_towerCombatMap = new Map<
    object,
    { f_hp: number; f_maxHp: number; o_bg: Mesh | null; o_fill: Mesh | null }
  >();
  private o_towerHpBgMat: StandardMaterial | null = null;
  private o_towerHpFillMat: StandardMaterial | null = null;
  private readonly a_towerDebris: Array<{
    o_mesh: Mesh;
    f_vx: number;
    f_vy: number;
    f_vz: number;
    f_elapsed: number;
  }> = [];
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
  private readonly fn_onKeyDown: (o_event: KeyboardEvent) => void;
  private readonly fn_onPointerDown: (o_event: PointerEvent) => void;
  private readonly fn_onPointerMove: (o_event: PointerEvent) => void;
  private readonly fn_onPointerUp: (o_event: PointerEvent) => void;
  private readonly fn_onDoubleClick: (o_event: MouseEvent) => void;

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
    this.o_registry = o_registry;
    this.o_layout = o_layout;
    this.o_heroRef = o_heroController;
    this.o_mapWorld = o_mapWorld;
    this.o_groundPicker = o_groundPicker;
    this.fn_panCamera = fn_panCamera;
    this.i_maxNodes = 128;
    this.o_scratchPoint = Vector3.Zero();
    this.o_scratchMatrix = new Matrix();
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

    const o_markerMat = new StandardMaterial('editor_node_mat', o_scene);
    o_markerMat.emissiveColor = new Color3(1.0, 0.45, 0.15);
    o_markerMat.diffuseColor = new Color3(1.0, 0.45, 0.15);
    o_markerMat.disableLighting = true;
    o_markerMat.freeze();

    o_scene.setRenderingAutoClearDepthStencil(1, true, false, false);

    this.o_nodeMarkerMesh = MeshBuilder.CreateSphere(
      'editor_node_marker',
      { diameter: 1.5, segments: 6 },
      o_scene
    );
    this.o_nodeMarkerMesh.position.y = 0.75;
    this.o_nodeMarkerMesh.bakeCurrentTransformIntoVertices();
    this.o_nodeMarkerMesh.material = o_markerMat;
    this.o_nodeMarkerMesh.isPickable = false;
    this.o_nodeMarkerMesh.alwaysSelectAsActiveMesh = true;
    this.o_nodeMarkerMesh.renderingGroupId = 1;

    this.a_nodeMatrices = new Float32Array(this.i_maxNodes * 16);
    this.o_nodeMarkerMesh.thinInstanceSetBuffer('matrix', this.a_nodeMatrices, 16, false);
    this.o_nodeMarkerMesh.thinInstanceCount = 0;
    this.o_nodeMarkerMesh.setEnabled(false);

    const o_selectedNodeMat = new StandardMaterial('editor_selected_node_mat', o_scene);
    o_selectedNodeMat.emissiveColor = new Color3(0.08, 0.52, 1.0);
    o_selectedNodeMat.diffuseColor = new Color3(0.08, 0.52, 1.0);
    o_selectedNodeMat.disableLighting = true;
    o_selectedNodeMat.freeze();

    this.o_selectedNodeMesh = MeshBuilder.CreateSphere(
      'editor_selected_node_marker',
      { diameter: 1.75, segments: 8 },
      o_scene
    );
    this.o_selectedNodeMesh.position.y = 0.88;
    this.o_selectedNodeMesh.material = o_selectedNodeMat;
    this.o_selectedNodeMesh.isPickable = false;
    this.o_selectedNodeMesh.renderingGroupId = 1;
    this.o_selectedNodeMesh.setEnabled(false);

    const o_anchorMat = new StandardMaterial('editor_anchor_node_mat', o_scene);
    o_anchorMat.emissiveColor = new Color3(1.0, 0.92, 0.35);
    o_anchorMat.diffuseColor = new Color3(1.0, 0.92, 0.35);
    o_anchorMat.disableLighting = true;
    o_anchorMat.freeze();

    this.o_anchorNodeMesh = MeshBuilder.CreateSphere(
      'editor_center_anchor_node',
      { diameter: 1.65, segments: 8 },
      o_scene
    );
    this.o_anchorNodeMesh.material = o_anchorMat;
    this.o_anchorNodeMesh.isPickable = false;
    this.o_anchorNodeMesh.alwaysSelectAsActiveMesh = true;
    this.o_anchorNodeMesh.renderingGroupId = 1;
    const a_anchorInit = new Float32Array(16 * 10);
    this.o_anchorNodeMesh.thinInstanceSetBuffer('matrix', a_anchorInit, 16, false);
    this.o_anchorNodeMesh.thinInstanceCount = 0;
    this.o_anchorNodeMesh.setEnabled(false);

    const o_bubbleMat = new StandardMaterial('editor_anchor_bubble_mat', o_scene);
    o_bubbleMat.emissiveColor = new Color3(0.88, 0.96, 0.90);
    o_bubbleMat.diffuseColor = new Color3(0.88, 0.96, 0.90);
    o_bubbleMat.disableLighting = true;
    o_bubbleMat.alpha = 0.24;
    o_bubbleMat.freeze();

    this.o_anchorBubbleMesh = MeshBuilder.CreateSphere(
      'editor_anchor_bubble',
      { diameter: 3.1, segments: 12 },
      o_scene
    );
    this.o_anchorBubbleMesh.material = o_bubbleMat;
    this.o_anchorBubbleMesh.isPickable = false;
    this.o_anchorBubbleMesh.alwaysSelectAsActiveMesh = true;
    this.o_anchorBubbleMesh.renderingGroupId = 1;
    const a_bubbleInit = new Float32Array(16 * 10);
    this.o_anchorBubbleMesh.thinInstanceSetBuffer('matrix', a_bubbleInit, 16, false);
    this.o_anchorBubbleMesh.thinInstanceCount = 0;
    this.o_anchorBubbleMesh.setEnabled(false);

    const o_campCenterMat = new StandardMaterial('editor_camp_center_mat', o_scene);
    o_campCenterMat.emissiveColor = new Color3(1.0, 0.85, 0.15);
    o_campCenterMat.diffuseColor = new Color3(1.0, 0.85, 0.15);
    o_campCenterMat.disableLighting = true;
    o_campCenterMat.freeze();

    this.o_campCenterNodeMesh = MeshBuilder.CreateSphere(
      'editor_camp_center_node',
      { diameter: 1.7, segments: 8 },
      o_scene
    );
    this.o_campCenterNodeMesh.material = o_campCenterMat;
    this.o_campCenterNodeMesh.isPickable = false;
    this.o_campCenterNodeMesh.alwaysSelectAsActiveMesh = true;
    this.o_campCenterNodeMesh.renderingGroupId = 1;
    const a_campCenterInit = new Float32Array(16 * 32);
    this.o_campCenterNodeMesh.thinInstanceSetBuffer('matrix', a_campCenterInit, 16, false);
    this.o_campCenterNodeMesh.thinInstanceCount = 0;
    this.o_campCenterNodeMesh.setEnabled(false);

    const o_widthMat = new StandardMaterial('editor_width_node_mat', o_scene);
    o_widthMat.emissiveColor = new Color3(0.78, 0.25, 0.95);
    o_widthMat.diffuseColor = new Color3(0.78, 0.25, 0.95);
    o_widthMat.disableLighting = true;
    o_widthMat.freeze();

    const o_shaft = MeshBuilder.CreateCylinder(
      'editor_width_arrow_shaft',
      { height: 1.0, diameter: 0.32, tessellation: 8 },
      o_scene
    );
    o_shaft.rotation.z = -Math.PI / 2;
    o_shaft.position.x = 0.5;
    o_shaft.bakeCurrentTransformIntoVertices();

    const o_head = MeshBuilder.CreateCylinder(
      'editor_width_arrow_head',
      { height: 0.85, diameterTop: 0, diameterBottom: 0.9, tessellation: 10 },
      o_scene
    );
    o_head.rotation.z = -Math.PI / 2;
    o_head.position.x = 1.35;
    o_head.bakeCurrentTransformIntoVertices();

    this.o_widthNodeMesh = Mesh.MergeMeshes(
      [o_shaft, o_head],
      true,
      true,
      undefined,
      false,
      false
    )!;
    this.o_widthNodeMesh.name = 'editor_width_node_marker';
    this.o_widthNodeMesh.material = o_widthMat;
    this.o_widthNodeMesh.isPickable = false;
    this.o_widthNodeMesh.alwaysSelectAsActiveMesh = true;
    this.o_widthNodeMesh.renderingGroupId = 1;
    const a_widthInit = new Float32Array(16 * this.i_maxNodes);
    this.o_widthNodeMesh.thinInstanceSetBuffer('matrix', a_widthInit, 16, false);
    this.o_widthNodeMesh.thinInstanceCount = 0;
    this.o_widthNodeMesh.setEnabled(false);

    const o_previewMat = new StandardMaterial('editor_drag_preview_mat', o_scene);
    o_previewMat.emissiveColor = new Color3(0.4, 1.0, 0.55);
    o_previewMat.diffuseColor = new Color3(0.4, 1.0, 0.55);
    o_previewMat.disableLighting = true;
    o_previewMat.alpha = 0.85;
    o_previewMat.freeze();

    this.o_dragPreviewMesh = MeshBuilder.CreateTorus(
      'editor_drag_preview',
      { diameter: 2.6, thickness: 0.22, tessellation: 18 },
      o_scene
    );
    this.o_dragPreviewMesh.position.y = 0.2;
    this.o_dragPreviewMesh.material = o_previewMat;
    this.o_dragPreviewMesh.isPickable = false;
    this.o_dragPreviewMesh.setEnabled(false);

    this.o_towerGhostMat = new StandardMaterial('editor_tower_ghost_mat', o_scene);
    this.o_towerGhostMat.alpha = 0.55;
    this.o_towerGhostMat.specularColor = Color3.Black();
    this.o_towerGhostMat.disableLighting = true;

    const o_ghostBody = MeshBuilder.CreateCylinder(
      'editor_tower_ghost_body',
      { height: 4.0, diameterBottom: 2.4, diameterTop: 2.0, tessellation: 12 },
      o_scene
    );
    o_ghostBody.position.y = 2.0;
    o_ghostBody.bakeCurrentTransformIntoVertices();

    const o_ghostRoof = MeshBuilder.CreateCylinder(
      'editor_tower_ghost_roof',
      { height: 1.8, diameterBottom: 2.7, diameterTop: 0, tessellation: 12 },
      o_scene
    );
    o_ghostRoof.position.y = 4.9;
    o_ghostRoof.bakeCurrentTransformIntoVertices();

    const o_mergedGhost = Mesh.MergeMeshes([o_ghostBody, o_ghostRoof], true, true, undefined, false, false);
    if (!o_mergedGhost) {
      throw new Error('Не удалось создать призрак башни');
    }
    this.o_towerGhostMesh = o_mergedGhost;
    this.o_towerGhostMesh.name = 'editor_tower_ghost';
    this.o_towerGhostMesh.material = this.o_towerGhostMat;
    this.o_towerGhostMesh.isPickable = false;
    this.o_towerGhostMesh.setEnabled(false);

    this.o_entityGhostMat = new StandardMaterial('editor_entity_ghost_mat', o_scene);
    this.o_entityGhostMat.alpha = 0.55;
    this.o_entityGhostMat.specularColor = Color3.Black();
    this.o_entityGhostMat.disableLighting = true;

    const o_entBody = MeshBuilder.CreateCylinder(
      'editor_entity_ghost_body',
      { height: 1.5, diameterBottom: 0.9, diameterTop: 0.7, tessellation: 12 },
      o_scene
    );
    o_entBody.position.y = 0.75;
    o_entBody.bakeCurrentTransformIntoVertices();

    const o_entHead = MeshBuilder.CreateSphere(
      'editor_entity_ghost_head',
      { diameter: 0.65, segments: 10 },
      o_scene
    );
    o_entHead.position.y = 1.8;
    o_entHead.bakeCurrentTransformIntoVertices();

    const o_mergedEntGhost = Mesh.MergeMeshes([o_entBody, o_entHead], true, true, undefined, false, false);
    if (!o_mergedEntGhost) {
      throw new Error('Не удалось создать призрак сущности');
    }
    this.o_entityGhostMesh = o_mergedEntGhost;
    this.o_entityGhostMesh.name = 'editor_entity_ghost';
    this.o_entityGhostMesh.material = this.o_entityGhostMat;
    this.o_entityGhostMesh.isPickable = false;
    this.o_entityGhostMesh.setEnabled(false);
    this.a_placedEntities = [];
    this.i_selectedEntityIdx = -1;

    const o_entRingMat = new StandardMaterial('editor_entity_select_ring_mat', o_scene);
    o_entRingMat.emissiveColor = new Color3(0.25, 0.85, 1.0);
    o_entRingMat.diffuseColor = new Color3(0.25, 0.85, 1.0);
    o_entRingMat.disableLighting = true;
    o_entRingMat.freeze();

    this.o_entitySelectRingMesh = MeshBuilder.CreateTorus(
      'editor_entity_select_ring',
      { diameter: 2.2, thickness: 0.12, tessellation: 32 },
      o_scene
    );
    this.o_entitySelectRingMesh.material = o_entRingMat;
    this.o_entitySelectRingMesh.isPickable = false;
    this.o_entitySelectRingMesh.setEnabled(false);

    this.o_entityInspectorEl = document.createElement('div');
    this.o_entityInspectorEl.className = 'editor-panel object-inspector-panel';
    this.o_entityInspectorEl.style.display = 'none';

    this.o_entityInspectorTitleEl = document.createElement('div');
    this.o_entityInspectorTitleEl.className = 'editor-title';
    this.o_entityInspectorEl.appendChild(this.o_entityInspectorTitleEl);

    const o_entTeamLabel = document.createElement('div');
    o_entTeamLabel.className = 'editor-subtitle';
    o_entTeamLabel.textContent = 'Команда';
    this.o_entityInspectorEl.appendChild(o_entTeamLabel);

    const o_entTeamRow = document.createElement('div');
    o_entTeamRow.className = 'editor-row';
    this.a_entityInspectorTeamBtns = new Map();
    const a_entTeams = [
      { sid_team: 'sid_red', text_label: 'Красные', s_bg: 'rgba(217, 72, 72, 0.25)', s_border: '#d94848' },
      { sid_team: 'sid_blue', text_label: 'Синие', s_bg: 'rgba(74, 133, 232, 0.25)', s_border: '#4a85e8' },
      { sid_team: 'sid_green', text_label: 'Зелёные', s_bg: 'rgba(73, 182, 101, 0.25)', s_border: '#49b665' },
    ];
    for (const o_team of a_entTeams) {
      const o_btn = document.createElement('button');
      o_btn.type = 'button';
      o_btn.className = 'editor-btn';
      o_btn.textContent = o_team.text_label;
      o_btn.style.backgroundColor = o_team.s_bg;
      o_btn.style.borderColor = o_team.s_border;
      o_btn.addEventListener('click', () => {
        const o_sel = this.a_placedEntities[this.i_selectedEntityIdx];
        if (!o_sel) {
          return;
        }
        o_sel.sid_team = o_team.sid_team;
        o_sel.o_view.setTeamColor(this.o_layout.getTeamColor(o_team.sid_team));
        this.syncEntityInspectorTeam(o_team.sid_team);
      });
      this.a_entityInspectorTeamBtns.set(o_team.sid_team, o_btn);
      o_entTeamRow.appendChild(o_btn);
    }
    this.o_entityInspectorEl.appendChild(o_entTeamRow);

    const o_entDelBtn = document.createElement('button');
    o_entDelBtn.type = 'button';
    o_entDelBtn.className = 'editor-btn editor-btn-danger';
    o_entDelBtn.textContent = 'Удалить';
    o_entDelBtn.style.marginTop = '8px';
    o_entDelBtn.addEventListener('click', () => {
      const o_sel = this.a_placedEntities[this.i_selectedEntityIdx];
      if (!o_sel) {
        return;
      }
      o_sel.o_view.dispose();
      this.a_placedEntities.splice(this.i_selectedEntityIdx, 1);
      this.clearEntitySelection();
    });
    this.o_entityInspectorEl.appendChild(o_entDelBtn);
    o_hudRoot.appendChild(this.o_entityInspectorEl);

    this.o_brushRingMesh = MeshBuilder.CreateTorus(
      'editor_brush_ring',
      { diameter: 2, thickness: 0.08, tessellation: 28 },
      o_scene
    );
    this.o_brushRingMesh.position.y = 0.22;
    this.o_brushRingMesh.material = o_previewMat;
    this.o_brushRingMesh.isPickable = false;
    this.o_brushRingMesh.setEnabled(false);

    this.o_outlineMat = new StandardMaterial('editor_grabbed_outline_mat', o_scene);
    this.o_outlineMat.emissiveColor = new Color3(1.0, 0.85, 0.2);
    this.o_outlineMat.diffuseColor = new Color3(1.0, 0.85, 0.2);
    this.o_outlineMat.disableLighting = true;
    this.o_outlineMat.alpha = 0.16;
    this.o_outlineMat.freeze();

    this.o_grabbedOutlineMesh = null;

    this.o_overlay = new MapEditorOverlay(o_hudRoot, {
      fn_onToggleLaneLengths: (is_enabled) => {
        this.is_showLaneLengths = is_enabled;
        this.refreshLaneLengthLabels();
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
        this.o_devModeOverlay.setMenuVisible(true);
      },
      fn_onClose: (): void => {
        this.setDevModeOpen(false);
      },
    });

    this.is_devModeOpen = false;
    this.sid_visionMode = 'individual';
    this.is_entityEditorOpen = false;
    this.a_collisionDebugMeshes = [];
    this.o_collisionDebugMat = null;
    this.o_selectedMobPathLine = null;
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
              this.updateSpawnTimerLabel(o_marker, i_interval);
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
          this.updateSpawnTimerLabel(o_marker, i_remaining);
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
        this.o_devModeOverlay.setMenuVisible(true);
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
          this.o_devModeOverlay.setMenuVisible(true);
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
          this.o_devModeOverlay.setMenuVisible(true);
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
          this.o_devModeOverlay.setMenuVisible(true);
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
          this.o_devModeOverlay.setMenuVisible(true);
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
        this.o_devModeOverlay.setMenuVisible(true);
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
        this.clearEventRouteVisuals();
    this.o_floatingDamageManager.dispose();
    for (const o_deb of this.a_towerDebris) {
      o_deb.o_mesh.dispose(false, true);
    }
    this.a_towerDebris.length = 0;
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
          this.updateSpawnTimerLabel(o_target, i_intervalSec);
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
          this.attachSpawnTimerLabel(o_placedMarker, o_pt.i_intervalSec || 10);
          this.a_placedEventSpawnMarkers.push(o_placedMarker);
          if (!this.o_activeEventSpawnMarker) {
            this.o_activeEventSpawnMarker = o_placedMarker;
          }
        }
      }
      const o_first = a_savedSpawns[0];
      if (o_first && o_first.a_waypoints && o_first.a_waypoints.length > 0) {
        this.rebuildEventRouteVisuals(o_first.a_waypoints, {
          f_x: o_first.f_x,
          f_z: o_first.f_z,
        });
      }
    }
    this.o_devModeOverlay = new DevModeOverlay(o_hudRoot, {
      fn_onOpenMapEditor: (): void => {
        this.o_devModeOverlay.setMenuVisible(false);
        this.setOpen(true);
      },
      fn_onOpenObjectEditor: (): void => {
        this.o_devModeOverlay.setMenuVisible(false);
        this.setObjectEditorOpen(true);
      },
      fn_onOpenEntityEditor: (): void => {
        this.o_devModeOverlay.setMenuVisible(false);
        this.setEntityEditorOpen(true);
      },
      fn_onOpenBuildingEditor: (): void => {
        this.o_devModeOverlay.setMenuVisible(false);
        this.setBuildingEditorOpen(true);
      },
      fn_onOpenMagicEditor: (): void => {
        this.o_devModeOverlay.setMenuVisible(false);
        this.setMagicEditorOpen(true);
      },
      fn_onOpenItemEditor: (): void => {
        this.o_devModeOverlay.setMenuVisible(false);
        this.setItemEditorOpen(true);
      },
      fn_onOpenEventEditor: (): void => {
        this.o_devModeOverlay.setMenuVisible(false);
        this.setEventEditorOpen(true);
      },
      fn_onVisionModeChange: (sid_mode): void => {
        this.sid_visionMode = sid_mode;
      },
      fn_onShowMobVisionChange: (is_visible): void => {
        this.is_showMobVision = is_visible;
        const f_mobVisionRadius = this.o_layout.o_data.o_footmanConfig?.f_visionRadius ?? 12;
        for (const o_ent of this.a_placedEntities) {
          if (o_ent.o_view instanceof FootmanView) {
            o_ent.o_view.setVisionArea(is_visible, f_mobVisionRadius);
          }
        }
      },
      fn_onShowMobHealthBarChange: (is_visible): void => {
        this.is_showMobHealthBar = is_visible;
        this.o_heroRef.setHealthBarVisible(is_visible, 1);
        for (const o_ent of this.a_placedEntities) {
          if (o_ent.o_view instanceof FootmanView) {
            o_ent.o_view.setHealthBarVisible(is_visible, 1);
          }
        }
        this.syncTowerHealthBars(is_visible);
      },
      fn_onShowDamageNumbersChange: (is_visible): void => {
        this.is_showDamageNumbers = is_visible;
      },
      fn_onShowHitboxesChange: (is_visible): void => {
        this.is_showHitboxes = is_visible;
      },
    });

    if (localStorage.getItem('cas2_dev_mode_open') === '1') {
      this.setDevModeOpen(true);
    }

    this.fn_onKeyDown = (o_event: KeyboardEvent): void => {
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

    this.fn_onPointerDown = (o_event: PointerEvent): void => {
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
              this.attachSpawnTimerLabel(o_placedMarker, 10);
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
          const o_teamColor = this.o_layout.getTeamColor(sid_team);
          if (sid_kind === 'hero') {
            const o_hero = new HeroView(
              this.o_scene,
              this.o_scratchPoint.x,
              this.o_scratchPoint.z,
              0,
              o_teamColor
            );
            const o_cfg = this.o_layout.o_data.o_heroConfig;
            if (o_cfg) {
              o_hero.setScale(o_cfg.f_width, o_cfg.f_height);
            }
            this.a_placedEntities.push({
              sid_kind: 'hero',
              sid_team,
              f_x: this.o_scratchPoint.x,
              f_z: this.o_scratchPoint.z,
              o_view: o_hero,
            });
            const o_entRef = this.a_placedEntities[this.a_placedEntities.length - 1];
            this.o_registry?.register({
              sid_id: `placed_hero_${Date.now()}_${Math.random()}`,
              text_name: 'Герой',
              get text_role(): string {
                return `Герой · Скорость: ${o_cfg?.f_moveSpeed ?? 10}`;
              },
              get text_hp(): string {
                const i_hp = o_cfg?.i_maxHp ?? 500;
                return `Здоровье: ${i_hp} / ${i_hp}`;
              },
              f_pickRadius: 2.2,
              getPosX: (): number => o_entRef.f_x,
              getPosZ: (): number => o_entRef.f_z,
            });
          } else {
            const o_footman = new FootmanView(
              this.o_scene,
              this.o_scratchPoint.x,
              this.o_scratchPoint.z,
              0,
              o_teamColor
            );
            const o_cfg = this.o_layout.o_data.o_footmanConfig;
            if (o_cfg) {
              o_footman.setScale(o_cfg.f_width, o_cfg.f_height);
            }
            this.a_placedEntities.push({
              sid_kind: 'footman',
              sid_team,
              f_x: this.o_scratchPoint.x,
              f_z: this.o_scratchPoint.z,
              o_view: o_footman,
            });
            const o_entRef = this.a_placedEntities[this.a_placedEntities.length - 1];
            this.o_registry?.register({
              sid_id: `placed_footman_${Date.now()}_${Math.random()}`,
              text_name: 'Пехотинец',
              get text_role(): string {
                return `Моб · Урон: ${o_cfg?.i_damage ?? 18}`;
              },
              get text_hp(): string {
                const i_hp = o_cfg?.i_maxHp ?? 220;
                return `Здоровье: ${i_hp} / ${i_hp}`;
              },
              f_pickRadius: 2.0,
              getPosX: (): number => o_entRef.f_x,
              getPosZ: (): number => o_entRef.f_z,
            });
          }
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

    this.fn_onPointerMove = (o_event: PointerEvent): void => {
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

    this.fn_onPointerUp = (o_event: PointerEvent): void => {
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

    this.fn_onDoubleClick = (o_event: MouseEvent): void => {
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

    window.addEventListener('keydown', this.fn_onKeyDown);
    this.o_canvas.addEventListener('pointerdown', this.fn_onPointerDown);
    this.o_canvas.addEventListener('dblclick', this.fn_onDoubleClick);
    window.addEventListener('pointermove', this.fn_onPointerMove);
    window.addEventListener('pointerup', this.fn_onPointerUp);

    const o_params = new URLSearchParams(window.location.search);
    const s_savedEditor = sessionStorage.getItem('cast_run_editor_open');
    if (s_savedEditor === 'objects') {
      this.setDevModeOpen(true);
      this.o_devModeOverlay.setMenuVisible(false);
      this.setObjectEditorOpen(true);
    } else if (s_savedEditor === 'entities') {
      this.setDevModeOpen(true);
      this.o_devModeOverlay.setMenuVisible(false);
      this.setEntityEditorOpen(true);
    } else if (s_savedEditor === 'magic') {
      this.setDevModeOpen(true);
      this.o_devModeOverlay.setMenuVisible(false);
      this.setMagicEditorOpen(true);
    } else if (
      o_params.get('editor') === '1' ||
      s_savedEditor === '1' ||
      s_savedEditor === 'map'
    ) {
      this.setDevModeOpen(true);
      this.o_devModeOverlay.setMenuVisible(false);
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
    return this.sid_visionMode;
  }

  private setDevModeOpen(is_open: boolean): void {
    this.is_devModeOpen = is_open;
    localStorage.setItem('cas2_dev_mode_open', is_open ? '1' : '0');
    this.o_devModeOverlay.setBannerVisible(is_open);
    if (is_open) {
      this.o_devModeOverlay.setMenuVisible(true);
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
      this.o_devModeOverlay.setMenuVisible(false);
      this.setObjectEditorOpen(false);
      this.setEntityEditorOpen(false);
      this.setBuildingEditorOpen(false);
      this.setMagicEditorOpen(false);
      this.setItemEditorOpen(false);
      this.setEventEditorOpen(false);
      this.setOpen(false);
    }
  }

  private selectEntityAt(f_x: number, f_z: number): void {
    let i_bestIdx = -1;
    let f_bestDist = 2.4;
    for (let i_idx = 0; i_idx < this.a_placedEntities.length; i_idx++) {
      const o_ent = this.a_placedEntities[i_idx];
      const f_dist = Math.hypot(f_x - o_ent.f_x, f_z - o_ent.f_z);
      if (f_dist < f_bestDist) {
        f_bestDist = f_dist;
        i_bestIdx = i_idx;
      }
    }
    if (i_bestIdx < 0) {
      this.clearEntitySelection();
      return;
    }
    this.i_selectedEntityIdx = i_bestIdx;
    const o_sel = this.a_placedEntities[i_bestIdx];
    this.o_entitySelectRingMesh.position.set(o_sel.f_x, 0.16, o_sel.f_z);
    this.o_entitySelectRingMesh.setEnabled(true);
    this.o_entityInspectorTitleEl.textContent = o_sel.sid_kind === 'hero' ? 'Герой' : 'Пехотинец';
    this.syncEntityInspectorTeam(o_sel.sid_team);
    this.o_entityInspectorEl.style.display = 'flex';
  }

  private clearEntitySelection(): void {
    this.i_selectedEntityIdx = -1;
    this.o_entitySelectRingMesh.setEnabled(false);
    this.o_entityInspectorEl.style.display = 'none';
  }

  private syncEntityInspectorTeam(sid_team: string): void {
    for (const [sid_key, o_btn] of this.a_entityInspectorTeamBtns.entries()) {
      const is_sel = sid_key === sid_team;
      o_btn.classList.toggle('active', is_sel);
      o_btn.style.boxShadow = is_sel ? '0 0 0 2px #ffffff' : 'none';
      o_btn.style.opacity = is_sel ? '1' : '0.55';
    }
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
    }
    this.refreshNodeMarkers();
    this.refreshAnchorMarkers();
    this.refreshWidthMarkers();
    this.refreshLaneLengthLabels();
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
    if (!this.is_open) {
      this.o_anchorNodeMesh.thinInstanceCount = 0;
    this.o_anchorNodeMesh.setEnabled(false);
      this.o_anchorBubbleMesh.thinInstanceCount = 0;
    this.o_anchorBubbleMesh.setEnabled(false);
      this.o_anchorNodeMesh.setEnabled(false);
      this.o_anchorBubbleMesh.setEnabled(false);
      return;
    }
    this.o_anchorNodeMesh.setEnabled(true);
    this.o_anchorBubbleMesh.setEnabled(true);

    const a_anchors: IMapPoint[] = [{ f_x: 0, f_z: 0 }, ...this.getBaseAnchorPoints()];
    const a_matrices = new Float32Array(a_anchors.length * 16);
    for (let i_idx = 0; i_idx < a_anchors.length; i_idx++) {
      Matrix.TranslationToRef(a_anchors[i_idx].f_x, 0.85, a_anchors[i_idx].f_z, this.o_scratchMatrix);
      this.o_scratchMatrix.copyToArray(a_matrices, i_idx * 16);
    }
    this.o_anchorNodeMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    this.o_anchorNodeMesh.thinInstanceCount = a_anchors.length;
    this.o_anchorBubbleMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    this.o_anchorBubbleMesh.thinInstanceCount = a_anchors.length;
  }

  private getSegmentNormal(a_points: readonly IMapPoint[], i_idx: number): { f_nx: number; f_nz: number } {
    return this.o_geometryEditor.getSegmentNormal(a_points, i_idx);
  }

  private getWidthHandles(): IEditableTarget[] {
    const a_handles: IEditableTarget[] = [];
    const o_data = this.o_layout.o_data;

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

    o_data.a_riverPoints.forEach((o_pt, i_idx) => {
      const o_sw = o_data.a_riverSideWidths?.[i_idx];
      const f_left = o_sw ? o_sw.f_left : o_data.f_riverWidth * 0.5;
      const f_right = o_sw ? o_sw.f_right : o_data.f_riverWidth * 0.5;
      const o_n = this.getSegmentNormal(o_data.a_riverPoints, i_idx);
      a_handles.push({
        sid_kind: 'width_handle',
        sid_widthOwner: 'river',
        sid_widthSide: 'left',
        i_index: 0,
        i_subIndex: i_idx,
        o_point: { f_x: o_pt.f_x + o_n.f_nx * f_left, f_z: o_pt.f_z + o_n.f_nz * f_left },
      });
      a_handles.push({
        sid_kind: 'width_handle',
        sid_widthOwner: 'river',
        sid_widthSide: 'right',
        i_index: 0,
        i_subIndex: i_idx,
        o_point: { f_x: o_pt.f_x - o_n.f_nx * f_right, f_z: o_pt.f_z - o_n.f_nz * f_right },
      });
    });

    o_data.a_lanes.forEach((o_lane, i_laneIdx) => {
      o_lane.a_points.forEach((o_pt, i_ptIdx) => {
        const o_sw = o_lane.a_sideWidths?.[i_ptIdx];
        const f_left = o_sw ? o_sw.f_left : o_lane.f_width * 0.5;
        const f_right = o_sw ? o_sw.f_right : o_lane.f_width * 0.5;
        const o_n = this.getSegmentNormal(o_lane.a_points, i_ptIdx);
        a_handles.push({
          sid_kind: 'width_handle',
          sid_widthOwner: 'lane',
          sid_widthSide: 'left',
          i_index: i_laneIdx,
          i_subIndex: i_ptIdx,
          o_point: { f_x: o_pt.f_x + o_n.f_nx * f_left, f_z: o_pt.f_z + o_n.f_nz * f_left },
        });
        a_handles.push({
          sid_kind: 'width_handle',
          sid_widthOwner: 'lane',
          sid_widthSide: 'right',
          i_index: i_laneIdx,
          i_subIndex: i_ptIdx,
          o_point: { f_x: o_pt.f_x - o_n.f_nx * f_right, f_z: o_pt.f_z - o_n.f_nz * f_right },
        });
      });
    });

    return a_handles;
  }

  private refreshWidthMarkers(): void {
    if (!this.is_open) {
      this.o_widthNodeMesh.thinInstanceCount = 0;
    this.o_widthNodeMesh.setEnabled(false);
      this.o_widthNodeMesh.setEnabled(false);
      return;
    }
    this.o_widthNodeMesh.setEnabled(true);

    const a_handles = this.getWidthHandles();
    const i_count = Math.min(this.i_maxNodes, a_handles.length);
    const a_matrices = new Float32Array(i_count * 16);
    for (let i_idx = 0; i_idx < i_count; i_idx++) {
      const o_handle = a_handles[i_idx];
      const o_pt = o_handle.o_point;
      let f_nx = 1;
      let f_nz = 0;
      if (o_handle.sid_widthOwner === 'river') {
        const o_n = this.getSegmentNormal(this.o_layout.o_data.a_riverPoints, o_handle.i_subIndex ?? 0);
        const f_sign = o_handle.sid_widthSide === 'left' ? 1 : -1;
        f_nx = o_n.f_nx * f_sign;
        f_nz = o_n.f_nz * f_sign;
      } else if (o_handle.sid_widthOwner === 'lane') {
        const o_lane = this.o_layout.o_data.a_lanes[o_handle.i_index];
        if (o_lane) {
          const o_n = this.getSegmentNormal(o_lane.a_points, o_handle.i_subIndex ?? 0);
          const f_sign = o_handle.sid_widthSide === 'left' ? 1 : -1;
          f_nx = o_n.f_nx * f_sign;
          f_nz = o_n.f_nz * f_sign;
        }
      } else if (o_handle.sid_widthOwner === 'camp') {
        const o_camp = this.o_layout.o_data.a_camps[o_handle.i_index];
        const o_sec = o_camp?.a_edgeSectors?.[o_handle.i_subIndex ?? 0];
        if (o_sec) {
          let f_delta = o_sec.f_angleB - o_sec.f_angleA;
          while (f_delta > Math.PI) f_delta -= Math.PI * 2;
          while (f_delta < -Math.PI) f_delta += Math.PI * 2;
          const f_midAngle = o_sec.f_angleA + f_delta * 0.5;
          f_nx = Math.cos(f_midAngle);
          f_nz = Math.sin(f_midAngle);
        }
      }
      const f_angle = Math.atan2(-f_nz, f_nx);
      Matrix.RotationYToRef(f_angle, this.o_scratchMatrix);
      this.o_scratchMatrix.setTranslationFromFloats(o_pt.f_x, 0.85, o_pt.f_z);
      this.o_scratchMatrix.copyToArray(a_matrices, i_idx * 16);
    }
    this.o_widthNodeMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    this.o_widthNodeMesh.thinInstanceCount = i_count;
  }

  private applyWidthHandleMove(o_target: IEditableTarget, f_x: number, f_z: number): void {
    const o_data = this.o_layout.o_data;
    if (o_target.sid_widthOwner === 'camp_radius') {
      const o_camp = o_data.a_camps[o_target.i_index];
      const f_newRadius = Math.max(3, Math.min(18, Math.hypot(f_x - o_camp.o_position.f_x, f_z - o_camp.o_position.f_z)));
      o_camp.f_radius = f_newRadius;
      this.o_mapWorld.rebuildLayer('camps');
      this.refreshNodeMarkers();
      this.o_overlay.setStatus(`Радиус лагеря: ${f_newRadius.toFixed(1)}`);
      return;
    }

    if (o_target.sid_widthOwner === 'camp') {
      const o_camp = o_data.a_camps[o_target.i_index];
      const f_newRadius = Math.max(2, Math.min(22, Math.hypot(f_x - o_camp.o_position.f_x, f_z - o_camp.o_position.f_z)));
      const o_sec = o_camp.a_edgeSectors?.[o_target.i_subIndex];
      if (o_sec) {
        o_sec.f_radius = f_newRadius;
      }
      this.o_mapWorld.rebuildLayer('camps');
      this.refreshNodeMarkers();
      this.o_overlay.setStatus(`Выгиб сектора лагеря: ${f_newRadius.toFixed(1)}`);
      return;
    }

    if (o_target.sid_widthOwner === 'river') {
      const o_pt = o_data.a_riverPoints[o_target.i_subIndex];
      const o_n = this.getSegmentNormal(o_data.a_riverPoints, o_target.i_subIndex);
      const f_sign = o_target.sid_widthSide === 'left' ? 1 : -1;
      const f_proj = (f_x - o_pt.f_x) * o_n.f_nx * f_sign + (f_z - o_pt.f_z) * o_n.f_nz * f_sign;
      const f_halfDist = Math.max(1, Math.min(16, f_proj));
      if (!o_data.a_riverSideWidths) {
        const f_def = o_data.f_riverWidth * 0.5;
        o_data.a_riverSideWidths = o_data.a_riverPoints.map(() => ({ f_left: f_def, f_right: f_def }));
      }
      const o_sw = o_data.a_riverSideWidths[o_target.i_subIndex];
      if (o_target.sid_widthSide === 'left') {
        o_sw.f_left = f_halfDist;
      } else {
        o_sw.f_right = f_halfDist;
      }
      this.o_mapWorld.rebuildLayer('river');
      this.refreshWidthMarkers();
      this.o_overlay.setStatus(`Отступ реки: ${f_halfDist.toFixed(1)}`);
      return;
    }

    if (o_target.sid_widthOwner === 'lane') {
      const o_lane = o_data.a_lanes[o_target.i_index];
      const o_pt = o_lane.a_points[o_target.i_subIndex];
      const o_n = this.getSegmentNormal(o_lane.a_points, o_target.i_subIndex);
      const f_sign = o_target.sid_widthSide === 'left' ? 1 : -1;
      const f_proj = (f_x - o_pt.f_x) * o_n.f_nx * f_sign + (f_z - o_pt.f_z) * o_n.f_nz * f_sign;
      const f_halfDist = Math.max(1, Math.min(16, f_proj));
      if (!o_lane.a_sideWidths) {
        const f_def = o_lane.f_width * 0.5;
        o_lane.a_sideWidths = o_lane.a_points.map(() => ({ f_left: f_def, f_right: f_def }));
      }
      const o_sw = o_lane.a_sideWidths[o_target.i_subIndex];
      if (o_target.sid_widthSide === 'left') {
        o_sw.f_left = f_halfDist;
      } else {
        o_sw.f_right = f_halfDist;
      }
      this.o_mapWorld.rebuildLayer('lanes');
      this.refreshWidthMarkers();
      this.o_overlay.setStatus(`Отступ дороги: ${f_halfDist.toFixed(1)}`);
    }
  }

  private refreshNodeMarkers(): void {
    if (!this.is_open) {
      this.o_nodeMarkerMesh.thinInstanceCount = 0;
    this.o_nodeMarkerMesh.setEnabled(false);
      this.o_campCenterNodeMesh.thinInstanceCount = 0;
    this.o_campCenterNodeMesh.setEnabled(false);
      this.o_nodeMarkerMesh.setEnabled(false);
      this.o_campCenterNodeMesh.setEnabled(false);
      this.refreshWidthMarkers();
      return;
    }
    this.o_nodeMarkerMesh.setEnabled(true);
    this.o_campCenterNodeMesh.setEnabled(true);

    let i_count = 0;
    const pushMarker = (f_x: number, f_z: number): void => {
      if (i_count >= this.i_maxNodes) {
        return;
      }
      Matrix.TranslationToRef(f_x, 0, f_z, this.o_scratchMatrix);
      this.o_scratchMatrix.copyToArray(this.a_nodeMatrices, i_count * 16);
      i_count++;
    };

    for (const o_pt of this.o_layout.o_data.a_riverPoints) {
      if (!this.o_widthOnlyPoints.has(o_pt)) {
        pushMarker(o_pt.f_x, o_pt.f_z);
      }
    }
    for (const o_lane of this.o_layout.o_data.a_lanes) {
      for (const o_pt of o_lane.a_points) {
        if (!this.o_widthOnlyPoints.has(o_pt)) {
          pushMarker(o_pt.f_x, o_pt.f_z);
        }
      }
    }
    const a_campCenterMatrices = new Float32Array(Math.min(32, this.o_layout.o_data.a_camps.length) * 16);
    let i_campCenterCount = 0;
    for (const o_camp of this.o_layout.o_data.a_camps) {
      if (i_campCenterCount < 32) {
        Matrix.TranslationToRef(o_camp.o_position.f_x, 0.85, o_camp.o_position.f_z, this.o_scratchMatrix);
        this.o_scratchMatrix.copyToArray(a_campCenterMatrices, i_campCenterCount * 16);
        i_campCenterCount++;
      }
      const f_rad = o_camp.f_radius;
      for (const o_sec of o_camp.a_edgeSectors ?? []) {
        pushMarker(
          o_camp.o_position.f_x + Math.cos(o_sec.f_angleA) * f_rad,
          o_camp.o_position.f_z + Math.sin(o_sec.f_angleA) * f_rad
        );
        pushMarker(
          o_camp.o_position.f_x + Math.cos(o_sec.f_angleB) * f_rad,
          o_camp.o_position.f_z + Math.sin(o_sec.f_angleB) * f_rad
        );
      }
    }

    this.o_nodeMarkerMesh.thinInstanceCount = i_count;
    if (i_count > 0) {
      this.o_nodeMarkerMesh.thinInstanceBufferUpdated('matrix');
    }
    this.o_campCenterNodeMesh.thinInstanceCount = i_campCenterCount;
    if (i_campCenterCount > 0) {
      this.o_campCenterNodeMesh.thinInstanceSetBuffer('matrix', a_campCenterMatrices, 16, false);
      this.o_campCenterNodeMesh.thinInstanceBufferUpdated('matrix');
    }
    this.refreshWidthMarkers();
    this.refreshLaneLengthLabels();
  }

  private insertPointOnClosestSegment(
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

  private findNearestExistingNode(f_x: number, f_z: number): IEditableTarget | null {
    const f_maxSq = 2.5 * 2.5;
    let f_bestSq = f_maxSq;
    let o_best: IEditableTarget | null = null;

    const consider = (
      sid_kind: IEditableTarget['sid_kind'],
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

    for (let i_campIdx = 0; i_campIdx < this.o_layout.o_data.a_camps.length; i_campIdx++) {
      const o_camp = this.o_layout.o_data.a_camps[i_campIdx];
      const f_dx = f_x - o_camp.o_position.f_x;
      const f_dz = f_z - o_camp.o_position.f_z;
      if (f_dx * f_dx + f_dz * f_dz <= 1.5 * 1.5) {
        return { sid_kind: 'camp', i_index: i_campIdx, i_subIndex: 0, o_point: o_camp.o_position };
      }
    }

    const f_widthMaxSq = 2.5 * 2.5;
    let f_bestWidthSq = f_widthMaxSq;
    for (const o_handle of this.getWidthHandles()) {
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

    this.o_layout.o_data.a_camps.forEach((o_camp, i_campIdx) => {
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
    this.o_layout.o_data.a_riverPoints.forEach((o_pt, i_idx) => {
      consider('river_node', i_idx, 0, o_pt);
    });
    this.o_layout.o_data.a_lanes.forEach((o_lane, i_laneIdx) => {
      o_lane.a_points.forEach((o_pt, i_ptIdx) => {
        consider('lane_node', i_laneIdx, i_ptIdx, o_pt);
      });
    });

    return o_best;
  }

  private findNearestEditable(f_x: number, f_z: number): IEditableTarget | null {
    const f_maxRadiusSq = 3.5 * 3.5;
    let f_bestSq = f_maxRadiusSq;
    let o_best: IEditableTarget | null = null;

    const consider = (
      sid_kind: IEditableTarget['sid_kind'],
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

    for (let i_campIdx = 0; i_campIdx < this.o_layout.o_data.a_camps.length; i_campIdx++) {
      const o_camp = this.o_layout.o_data.a_camps[i_campIdx];
      const f_dx = f_x - o_camp.o_position.f_x;
      const f_dz = f_z - o_camp.o_position.f_z;
      if (f_dx * f_dx + f_dz * f_dz <= 1.5 * 1.5) {
        return { sid_kind: 'camp', i_index: i_campIdx, i_subIndex: 0, o_point: o_camp.o_position };
      }
    }

    const f_widthMaxSq = 2.5 * 2.5;
    let f_bestWidthSq = f_widthMaxSq;
    for (const o_handle of this.getWidthHandles()) {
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

    this.o_layout.o_data.a_camps.forEach((o_camp, i_campIdx) => {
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
    this.o_layout.o_data.a_bases.forEach((o_base, i_baseIdx) => {
      o_base.a_anchorAngles.forEach((f_offset, i_ancIdx) => {
        const f_ang = o_base.f_facingAngle + f_offset;
        consider('base_anchor', i_baseIdx, i_ancIdx, {
          f_x: o_base.o_position.f_x + Math.sin(f_ang) * f_wallRadius,
          f_z: o_base.o_position.f_z + Math.cos(f_ang) * f_wallRadius,
        });
      });
    });
    this.o_layout.o_data.a_riverPoints.forEach((o_pt, i_idx) => {
      consider('river_node', i_idx, 0, o_pt);
    });
    this.o_layout.o_data.a_lanes.forEach((o_lane, i_laneIdx) => {
      o_lane.a_points.forEach((o_pt, i_ptIdx) => {
        consider('lane_node', i_laneIdx, i_ptIdx, o_pt);
      });
    });
    this.o_layout.o_data.a_towers.forEach((o_tower, i_idx) => {
      consider('tower', i_idx, 0, o_tower.o_position);
    });
    this.o_layout.o_data.a_camps.forEach((o_camp, i_idx) => {
      consider('camp', i_idx, 0, o_camp.o_position);
    });
    this.o_layout.o_data.a_trees.forEach((o_tree, i_idx) => {
      consider('tree', i_idx, 0, o_tree);
    });
    this.o_layout.o_data.a_rocks.forEach((o_rock, i_idx) => {
      consider('rock', i_idx, 0, o_rock);
    });

    if (o_best) {
      return o_best;
    }

    // Fallback: allow clicking anywhere on a base, center plaza, river body, or lane body.
    const f_baseRadius = this.o_layout.o_data.f_baseStubRadius;
    for (let i_baseIdx = 0; i_baseIdx < this.o_layout.o_data.a_bases.length; i_baseIdx++) {
      const o_base = this.o_layout.o_data.a_bases[i_baseIdx];
      if (Math.hypot(f_x - o_base.o_position.f_x, f_z - o_base.o_position.f_z) <= f_baseRadius) {
        return { sid_kind: 'base', i_index: i_baseIdx, i_subIndex: 0, o_point: o_base.o_position };
      }
    }

    const f_riverHalf = this.o_layout.o_data.f_riverWidth * 0.5 + 0.5;
    if (this.distanceToPoints(f_x, f_z, this.o_layout.o_data.a_riverPoints) <= f_riverHalf) {
      const i_nearestIdx = this.findNearestPointIndex(f_x, f_z, this.o_layout.o_data.a_riverPoints);
      return {
        sid_kind: 'river_node',
        i_index: i_nearestIdx,
        i_subIndex: 0,
        o_point: this.o_layout.o_data.a_riverPoints[i_nearestIdx],
      };
    }

    for (let i_laneIdx = 0; i_laneIdx < this.o_layout.o_data.a_lanes.length; i_laneIdx++) {
      const o_lane = this.o_layout.o_data.a_lanes[i_laneIdx];
      if (this.distanceToPoints(f_x, f_z, o_lane.a_points) <= o_lane.f_width * 0.5 + 0.5) {
        const i_nearestPt = this.findNearestPointIndex(f_x, f_z, o_lane.a_points);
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

  private distanceToPoints(f_x: number, f_z: number, a_points: readonly IMapPoint[]): number {
    return this.o_geometryEditor.distanceToPoints(f_x, f_z, a_points);
  }

  private findNearestPointIndex(f_x: number, f_z: number, a_points: readonly IMapPoint[]): number {
    return this.o_geometryEditor.findNearestPointIndex(f_x, f_z, a_points);
  }

  private hideGrabbedOutline(): void {
    if (this.o_grabbedOutlineMesh) {
      this.o_grabbedOutlineMesh.dispose();
      this.o_grabbedOutlineMesh = null;
    }
  }

  private showGrabbedOutline(o_hit: IEditableTarget): void {
    this.hideGrabbedOutline();

    let o_proxy: Mesh | null = null;
    if (o_hit.sid_kind === 'tree') {
      const o_trunk = MeshBuilder.CreateCylinder(
        'outline_tree_trunk',
        { diameterTop: 0.4, diameterBottom: 0.65, height: 1.8, tessellation: 5 },
        this.o_scene
      );
      o_trunk.position.y = 0.9;
      o_trunk.bakeCurrentTransformIntoVertices();
      const o_crownLower = MeshBuilder.CreateCylinder(
        'outline_tree_lower',
        { diameterTop: 0.5, diameterBottom: 2.6, height: 2.3, tessellation: 6 },
        this.o_scene
      );
      o_crownLower.position.y = 2.55;
      o_crownLower.bakeCurrentTransformIntoVertices();
      const o_crownUpper = MeshBuilder.CreateCylinder(
        'outline_tree_upper',
        { diameterTop: 0.1, diameterBottom: 1.9, height: 1.9, tessellation: 6 },
        this.o_scene
      );
      o_crownUpper.position.y = 3.9;
      o_crownUpper.bakeCurrentTransformIntoVertices();
      o_proxy = Mesh.MergeMeshes([o_trunk, o_crownLower, o_crownUpper], true, true);
      if (o_proxy) {
        const o_tree = this.o_layout.o_data.a_trees[o_hit.i_index];
        o_proxy.scaling.set(o_tree.f_scale, o_tree.f_scaleY, o_tree.f_scale);
        o_proxy.rotation.y = o_tree.f_rotY;
      }
    } else if (o_hit.sid_kind === 'rock') {
      o_proxy = MeshBuilder.CreateIcoSphere(
        'outline_rock',
        { radius: 0.75, subdivisions: 1, flat: true },
        this.o_scene
      );
      const o_rock = this.o_layout.o_data.a_rocks[o_hit.i_index];
      o_proxy.scaling.set(o_rock.f_scaleX, o_rock.f_scaleY, o_rock.f_scaleZ);
      o_proxy.rotation.y = o_rock.f_rotY;
      o_proxy.position.y = o_rock.f_scaleY * 0.28;
    } else if (o_hit.sid_kind === 'tower') {
      const o_body = MeshBuilder.CreateCylinder(
        'outline_tower_body',
        { diameterTop: 1.5, diameterBottom: 2.0, height: 3.4, tessellation: 8 },
        this.o_scene
      );
      o_body.position.y = 1.7;
      o_body.bakeCurrentTransformIntoVertices();
      const o_crown = MeshBuilder.CreateCylinder(
        'outline_tower_crown',
        { diameterTop: 0.25, diameterBottom: 2.1, height: 1.5, tessellation: 8 },
        this.o_scene
      );
      o_crown.position.y = 4.15;
      o_crown.bakeCurrentTransformIntoVertices();
      o_proxy = Mesh.MergeMeshes([o_body, o_crown], true, true);
    } else if (o_hit.sid_kind === 'lane_node') {
      const o_lane = this.o_layout.o_data.a_lanes[o_hit.i_index];
      if (o_lane && o_lane.a_points.length >= 2) {
        o_proxy = StripMeshHelper.createStrip(
          'outline_lane',
          o_lane.a_points,
          o_lane.f_width,
          0.09,
          this.o_scene
        );
      }
    } else if (o_hit.sid_kind === 'river_node') {
      if (this.o_layout.o_data.a_riverPoints.length >= 2) {
        o_proxy = StripMeshHelper.createStrip(
          'outline_river',
          this.o_layout.o_data.a_riverPoints,
          this.o_layout.o_data.f_riverWidth,
          0.10,
          this.o_scene
        );
      }
    } else if (o_hit.sid_kind === 'base') {
      const o_base = this.o_layout.o_data.a_bases[o_hit.i_index];
      o_proxy = MeshBuilder.CreateCylinder(
        'outline_base',
        { diameter: this.o_layout.o_data.f_baseStubRadius * 2, height: 0.25, tessellation: 24 },
        this.o_scene
      );
      o_proxy.position.set(o_base.o_position.f_x, 0.14, o_base.o_position.f_z);
    } else if (o_hit.sid_kind === 'center_plaza') {
      o_proxy = MeshBuilder.CreateCylinder(
        'outline_center_plaza',
        { diameter: this.o_layout.o_data.f_centerRadius * 2, height: 0.14, tessellation: 20 },
        this.o_scene
      );
      o_proxy.position.y = 0.09;
      o_proxy.bakeCurrentTransformIntoVertices();
    } else {
      o_proxy = MeshBuilder.CreateSphere(
        'outline_node',
        { diameter: 1.7, segments: 6 },
        this.o_scene
      );
      o_proxy.position.y = 0.85;
    }

    if (!o_proxy) {
      return;
    }

    if (!this.isNodeTarget(o_hit.sid_kind)) {
      o_proxy.position.x = o_hit.o_point.f_x;
      o_proxy.position.z = o_hit.o_point.f_z;
    }
    o_proxy.material = this.o_outlineMat;
    o_proxy.isPickable = false;
    o_proxy.renderOutline = true;
    o_proxy.outlineColor = new Color3(0.05, 0.48, 1.0);
    o_proxy.outlineWidth = 0.32;
    this.o_grabbedOutlineMesh = o_proxy;
  }

  private moveAttachedNodes(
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

    if (tryMovePoint(this.o_layout.o_data.o_centerPosition)) {
      is_lanesDirty = true;
    }
    for (const o_lane of this.o_layout.o_data.a_lanes) {
      for (const o_pt of o_lane.a_points) {
        if (tryMovePoint(o_pt)) {
          is_lanesDirty = true;
        }
      }
    }
    for (const o_pt of this.o_layout.o_data.a_riverPoints) {
      if (tryMovePoint(o_pt)) {
        is_riverDirty = true;
      }
    }

    if (is_lanesDirty) {
      this.o_mapWorld.rebuildLayer('lanes');
    }
    if (is_riverDirty) {
      this.o_mapWorld.rebuildLayer('river');
    }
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

  private snapToNearestNode(f_x: number, f_z: number, o_exclude: IMapPoint): IMapPoint {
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
    for (const o_anchor of this.getBaseAnchorPoints()) {
      considerNode(o_anchor);
    }
    considerNode(this.o_layout.o_data.o_centerPosition);
    for (const o_pt of this.o_layout.o_data.a_riverPoints) {
      considerNode(o_pt);
    }
    for (const o_lane of this.o_layout.o_data.a_lanes) {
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
    const a_grass = this.o_layout.o_data.a_grass;
    const f_radius = this.f_brushRadius;

    const f_radiusSq = f_radius * f_radius;
    if (this.sid_mode === 'grass_erase') {
      const i_before = a_grass.length;
      this.o_layout.o_data.a_grass = a_grass.filter((o_grass) => {
        const f_dx = o_grass.f_x - f_cx;
        const f_dz = o_grass.f_z - f_cz;
        return f_dx * f_dx + f_dz * f_dz > f_radiusSq;
      });
      if (this.o_layout.o_data.a_grass.length !== i_before) {
        this.o_mapWorld.rebuildLayer('grass');
      }
      return;
    }

    let i_existingInRadius = 0;
    for (const o_grass of a_grass) {
      const f_dx = o_grass.f_x - f_cx;
      const f_dz = o_grass.f_z - f_cz;
      if (f_dx * f_dx + f_dz * f_dz <= f_radiusSq) {
        i_existingInRadius++;
      }
    }

    const i_needed = this.i_brushDensity - i_existingInRadius;
    if (i_needed <= 0) {
      return;
    }

    let i_added = 0;
    for (let i_try = 0; i_try < i_needed * 4 && i_added < i_needed; i_try++) {
      const f_angle = Math.random() * Math.PI * 2;
      const f_dist = Math.sqrt(Math.random()) * f_radius;
      const f_gx = f_cx + Math.cos(f_angle) * f_dist;
      const f_gz = f_cz + Math.sin(f_angle) * f_dist;
      if (this.o_layout.isPointBlocked(f_gx, f_gz, 0.3)) {
        continue;
      }
      a_grass.push({
        f_x: f_gx,
        f_z: f_gz,
        f_widthScale: 0.75 + Math.random() * 0.7,
        f_heightScale: 0.7 + Math.random() * 0.65,
        f_rotY: Math.random() * Math.PI * 2,
      });
      i_added++;
    }
    if (i_added > 0) {
      this.o_mapWorld.rebuildLayer('grass');
    }
  }

  private handleEditorClick(f_x: number, f_z: number): void {
    const o_data = this.o_layout.o_data;

    if (this.sid_mode === 'grass_brush' || this.sid_mode === 'grass_erase') {
      this.is_paintingGrass = true;
      this.applyGrassStroke(f_x, f_z);
      return;
    }

    if (this.sid_mode === 'move') {
      const o_prevSelected = this.o_selectedTarget;
      if (o_prevSelected) {
        const f_dx = f_x - o_prevSelected.o_point.f_x;
        const f_dz = f_z - o_prevSelected.o_point.f_z;
        if (f_dx * f_dx + f_dz * f_dz <= 3.5 * 3.5) {
          this.o_dragTarget = o_prevSelected;
          this.o_dragPreviewMesh.position.x = o_prevSelected.o_point.f_x;
          this.o_dragPreviewMesh.position.z = o_prevSelected.o_point.f_z;
          this.o_dragPreviewMesh.setEnabled(true);
          this.o_overlay.setStatus('Перетаскивание выбранного узла…');
          return;
        }
      }

      const o_hit = this.findNearestEditable(f_x, f_z);
      if (o_hit) {
        const is_sameObject =
          o_prevSelected !== null &&
          o_hit.sid_kind === o_prevSelected.sid_kind &&
          o_hit.i_index === o_prevSelected.i_index;

        this.o_dragTarget = o_hit;
        if (this.isNodeTarget(o_hit.sid_kind)) {
          this.o_selectedTarget = o_hit;
          this.o_selectedNodeMesh.position.x = o_hit.o_point.f_x;
          this.o_selectedNodeMesh.position.z = o_hit.o_point.f_z;
          this.o_selectedNodeMesh.setEnabled(true);
        } else {
          this.clearSelection();
        }
        if (!is_sameObject) {
          this.showGrabbedOutline(o_hit);
        }
        this.o_dragPreviewMesh.position.x = o_hit.o_point.f_x;
        this.o_dragPreviewMesh.position.z = o_hit.o_point.f_z;
        this.o_dragPreviewMesh.setEnabled(true);
        this.o_overlay.setStatus('Перетаскивание…');
      } else {
        this.clearSelection();
        this.o_overlay.setStatus('Объект не найден рядом с курсором');
      }
      return;
    }

    if (this.sid_mode === 'delete') {
      const o_hit = this.findNearestEditable(f_x, f_z);
      if (!o_hit) {
        this.o_overlay.setStatus('Нечего удалить рядом с курсором');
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
        this.o_overlay.setStatus('Нельзя удалить этот узел');
        return;
      }
      this.o_mapWorld.rebuildLayer(this.getLayerForTarget(o_hit.sid_kind));
      if (o_hit.sid_kind === 'river_node') {
        this.refreshNodeMarkers();
      }
      this.o_overlay.setStatus('Объект удалён');
      return;
    }

    let sid_addedLayer: MapLayerKind = 'trees';
    if (this.sid_mode === 'tree') {
      o_data.a_trees.push({
        f_x,
        f_z,
        f_scale: 1.05,
        f_scaleY: 1.1,
        f_rotY: (f_x + f_z) % (Math.PI * 2),
      });
      sid_addedLayer = 'trees';
    } else if (this.sid_mode === 'rock') {
      o_data.a_rocks.push({
        f_x,
        f_z,
        f_scaleX: 1.1,
        f_scaleY: 0.7,
        f_scaleZ: 1.1,
        f_rotY: (f_x * 0.5) % (Math.PI * 2),
      });
      sid_addedLayer = 'rocks';
    } else if (this.sid_mode === 'tower') {
      o_data.a_towers.push({
        sid_team: this.sid_team,
        o_position: { f_x, f_z },
        o_color: this.o_layout.getTeamColor(this.sid_team),
      });
      sid_addedLayer = 'towers';
    } else if (this.sid_mode === 'camp') {
      o_data.a_camps.push({
        sid_camp: `custom_camp_${this.i_nextCampNumber}`,
        o_position: { f_x, f_z },
        f_radius: 6.5,
      });
      this.i_nextCampNumber++;
      sid_addedLayer = 'camps';
    } else if (this.sid_mode === 'add_lane') {
      o_data.a_lanes.push({
        sid_lane: `lane_${o_data.a_lanes.length + 1}`,
        f_width: 4.5,
        a_points: [
          { f_x, f_z },
          { f_x: f_x + 4, f_z },
        ],
      });
      sid_addedLayer = 'lanes';
    } else if (this.sid_mode === 'add_river') {
      o_data.a_riverPoints.push({ f_x, f_z });
      sid_addedLayer = 'river';
    } else if (this.sid_mode === 'ruler') {
      const is_shift = (window.event as PointerEvent | undefined)?.shiftKey ?? false;
      this.handleRulerClick(f_x, f_z, is_shift);
      return;
    } else if (this.sid_mode === 'add_node') {
      const o_existingNode = this.findNearestExistingNode(f_x, f_z);
      if (o_existingNode) {
        this.sid_mode = 'move';
        this.o_overlay.setActiveMode('move');
        this.o_dragTarget = o_existingNode;
        this.o_selectedTarget = o_existingNode;
        this.o_selectedNodeMesh.position.x = o_existingNode.o_point.f_x;
        this.o_selectedNodeMesh.position.z = o_existingNode.o_point.f_z;
        this.o_selectedNodeMesh.setEnabled(true);
        this.showGrabbedOutline(o_existingNode);
        this.o_dragPreviewMesh.position.x = o_existingNode.o_point.f_x;
        this.o_dragPreviewMesh.position.z = o_existingNode.o_point.f_z;
        this.o_dragPreviewMesh.setEnabled(true);
        this.o_overlay.setStatus('Переключено на «Переместить»');
        return;
      }

      const f_riverHalf = o_data.f_riverWidth * 0.5 + 0.8;
      if (this.distanceToPoints(f_x, f_z, o_data.a_riverPoints) <= f_riverHalf) {
        this.insertPointOnClosestSegment(f_x, f_z, o_data.a_riverPoints);
        sid_addedLayer = 'river';
      } else {
        let is_insertedOnLane = false;
        for (const o_lane of o_data.a_lanes) {
          if (this.distanceToPoints(f_x, f_z, o_lane.a_points) <= o_lane.f_width * 0.5 + 0.8) {
            this.insertPointOnClosestSegment(f_x, f_z, o_lane.a_points);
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
                  this.o_overlay.setStatus('В этом месте уже есть узел');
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
              this.refreshNodeMarkers();
              this.o_overlay.setStatus('Добавлены узлы края лагеря');
              return;
            }
          }
          this.o_overlay.setStatus('Нажмите на дорогу, реку или лагерь, чтобы добавить узел');
          return;
        }
      }
    }

    this.o_mapWorld.rebuildLayer(sid_addedLayer);
    if (sid_addedLayer === 'river' || sid_addedLayer === 'lanes') {
      this.refreshNodeMarkers();
    }
    this.o_overlay.setStatus('Добавлено (не забудьте сохранить)');
  }

  private handleRulerClick(f_x: number, f_z: number, is_shift: boolean): void {
    if (!is_shift && this.a_rulerPoints.length >= 2) {
      this.a_rulerPoints = [{ f_x, f_z }];
    } else {
      this.a_rulerPoints.push({ f_x, f_z });
    }

    if (this.o_rulerLine) {
      this.o_rulerLine.dispose();
      this.o_rulerLine = null;
    }

    const a_dashMeshes: Mesh[] = [];
    for (let i_idx = 0; i_idx < this.a_rulerPoints.length; i_idx++) {
      const o_pt = this.a_rulerPoints[i_idx];
      const o_dot = MeshBuilder.CreateSphere(
        `editor_ruler_dot_${i_idx}`,
        { diameter: 0.75, segments: 8 },
        this.o_scene
      );
      o_dot.position.set(o_pt.f_x, 0.35, o_pt.f_z);
      o_dot.bakeCurrentTransformIntoVertices();
      a_dashMeshes.push(o_dot);
    }

    let f_totalDist = 0;
    for (let i_idx = 0; i_idx < this.a_rulerPoints.length - 1; i_idx++) {
      const o_a = this.a_rulerPoints[i_idx];
      const o_b = this.a_rulerPoints[i_idx + 1];
      const f_dx = o_b.f_x - o_a.f_x;
      const f_dz = o_b.f_z - o_a.f_z;
      const f_segLen = Math.hypot(f_dx, f_dz);
      f_totalDist += f_segLen;
      if (f_segLen < 0.05) {
        continue;
      }

      const f_ang = Math.atan2(f_dx, f_dz);
      const f_step = 1.8;
      const f_dashLen = 1.05;
      for (let f_d = f_dashLen * 0.5; f_d < f_segLen; f_d += f_step) {
        const f_t = f_d / f_segLen;
        const o_dash = MeshBuilder.CreateBox(
          `editor_ruler_dash_${i_idx}_${Math.round(f_d)}`,
          { width: 0.38, height: 0.08, depth: Math.min(f_dashLen, f_segLen - f_d + f_dashLen * 0.5) },
          this.o_scene
        );
        o_dash.position.set(o_a.f_x + f_dx * f_t, 0.25, o_a.f_z + f_dz * f_t);
        o_dash.rotation.y = f_ang;
        o_dash.bakeCurrentTransformIntoVertices();
        a_dashMeshes.push(o_dash);
      }
    }

    if (a_dashMeshes.length > 0) {
      const o_merged = Mesh.MergeMeshes(a_dashMeshes, true, true, undefined, false, false);
      if (o_merged) {
        const o_mat = new StandardMaterial('editor_ruler_mat', this.o_scene);
        o_mat.emissiveColor = new Color3(0.05, 0.05, 0.05);
        o_mat.diffuseColor = new Color3(0.05, 0.05, 0.05);
        o_mat.disableLighting = true;
        o_merged.name = 'editor_ruler_line';
        o_merged.material = o_mat;
        o_merged.isPickable = false;
        o_merged.renderingGroupId = 1;
        this.o_rulerLine = o_merged;
      }
    }

    this.o_overlay.setStatus(
      `Расстояние: ${f_totalDist.toFixed(2)} (точек: ${this.a_rulerPoints.length})`
    );
  }

  private refreshLaneLengthLabels(): void {
    for (const o_mesh of this.a_laneLengthLabels) {
      o_mesh.dispose();
    }
    this.a_laneLengthLabels = [];

    if (!this.is_open || !this.is_showLaneLengths) {
      return;
    }

    this.o_layout.o_data.a_lanes.forEach((o_lane, i_laneIdx) => {
      const a_pts = o_lane.a_points;
      if (a_pts.length < 2) {
        return;
      }

      let f_totalLen = 0;
      const a_segLens: number[] = [];
      for (let i_idx = 0; i_idx < a_pts.length - 1; i_idx++) {
        const f_len = Math.hypot(a_pts[i_idx + 1].f_x - a_pts[i_idx].f_x, a_pts[i_idx + 1].f_z - a_pts[i_idx].f_z);
        a_segLens.push(f_len);
        f_totalLen += f_len;
      }

      let f_half = f_totalLen * 0.5;
      let f_midX = a_pts[0].f_x;
      let f_midZ = a_pts[0].f_z;
      for (let i_idx = 0; i_idx < a_segLens.length; i_idx++) {
        if (f_half <= a_segLens[i_idx] || i_idx === a_segLens.length - 1) {
          const f_t = a_segLens[i_idx] > 0 ? f_half / a_segLens[i_idx] : 0;
          f_midX = a_pts[i_idx].f_x + (a_pts[i_idx + 1].f_x - a_pts[i_idx].f_x) * f_t;
          f_midZ = a_pts[i_idx].f_z + (a_pts[i_idx + 1].f_z - a_pts[i_idx].f_z) * f_t;
          break;
        }
        f_half -= a_segLens[i_idx];
      }

      const o_plane = MeshBuilder.CreatePlane(
        `editor_lane_len_${i_laneIdx}`,
        { width: 6.5, height: 2.4 },
        this.o_scene
      );
      o_plane.rotation.x = Math.PI * 0.5;
      o_plane.position.set(f_midX, 0.55, f_midZ);
      o_plane.isPickable = false;
      o_plane.renderingGroupId = 1;

      const o_tex = new DynamicTexture(
        `editor_lane_len_tex_${i_laneIdx}`,
        { width: 256, height: 96 },
        this.o_scene,
        false
      );
      o_tex.hasAlpha = true;
      const o_ctx = o_tex.getContext() as unknown as CanvasRenderingContext2D;
      o_ctx.clearRect(0, 0, 256, 96);
      o_ctx.font = 'bold 58px Arial, sans-serif';
      o_ctx.textAlign = 'center';
      o_ctx.textBaseline = 'middle';
      o_ctx.fillStyle = '#000000';
      o_ctx.fillText(f_totalLen.toFixed(1), 128, 48);
      o_tex.update();

      const o_mat = new StandardMaterial(`editor_lane_len_mat_${i_laneIdx}`, this.o_scene);
      o_mat.diffuseTexture = o_tex;
      o_mat.emissiveTexture = o_tex;
      o_mat.opacityTexture = o_tex;
      o_mat.disableLighting = true;
      o_mat.useAlphaFromDiffuseTexture = true;
      o_plane.material = o_mat;

      this.a_laneLengthLabels.push(o_plane);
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

  private attachSpawnTimerLabel(o_marker: Mesh, i_intervalSec: number): void {
    const o_plane = MeshBuilder.CreatePlane(
      `${o_marker.name}_timer_label`,
      { width: 4.0, height: 2.0 },
      this.o_scene
    );
    o_plane.parent = o_marker;
    o_plane.position.set(0, 3.4, 0);
    o_plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
    o_plane.isPickable = false;

    const o_tex = new DynamicTexture(
      `${o_marker.name}_timer_tex`,
      { width: 256, height: 128 },
      this.o_scene,
      false
    );
    o_tex.hasAlpha = true;

    const o_mat = new StandardMaterial(`${o_marker.name}_timer_mat`, this.o_scene);
    o_mat.diffuseTexture = o_tex;
    o_mat.emissiveTexture = o_tex;
    o_mat.opacityTexture = o_tex;
    o_mat.disableLighting = true;
    o_mat.backFaceCulling = false;
    o_plane.material = o_mat;

    o_marker.metadata = {
      ...(o_marker.metadata || {}),
      o_timerTex: o_tex,
      i_intervalSec,
      i_remainingSec: i_intervalSec,
    };
    this.updateSpawnTimerLabel(o_marker, i_intervalSec);
  }

  private updateSpawnTimerLabel(o_marker: Mesh, i_intervalSec: number): void {
    const o_tex = o_marker.metadata?.o_timerTex as DynamicTexture | undefined;
    if (!o_tex) {
      return;
    }
    const o_ctx = o_tex.getContext();
    o_ctx.clearRect(0, 0, 256, 128);
    o_ctx.font = 'bold 104px sans-serif';
    o_ctx.textAlign = 'center';
    o_ctx.textBaseline = 'middle';
    o_ctx.lineWidth = 12;
    o_ctx.strokeStyle = 'rgba(10, 16, 24, 0.9)';
    o_ctx.strokeText(`${i_intervalSec}`, 128, 64);
    o_ctx.fillStyle = '#ffffff';
    o_ctx.fillText(`${i_intervalSec}`, 128, 64);
    o_tex.update();
  }

  private spawnMobsAtMarker(o_marker: Mesh): void {
    const a_spawns = this.o_eventEditorOverlay.getSpawnPoints();
    let o_bestCfg: ISpawnPointConfig | null = null;
    let f_bestDist = 2.0;
    for (const o_pt of a_spawns) {
      const f_dist = Math.hypot(o_pt.f_x - o_marker.position.x, o_pt.f_z - o_marker.position.z);
      if (f_dist < f_bestDist) {
        f_bestDist = f_dist;
        o_bestCfg = o_pt;
      }
    }
    if (!o_bestCfg || o_bestCfg.a_mobs.length === 0) {
      return;
    }

    const sid_team = o_bestCfg.sid_team ?? 'sid_neutral';
    const o_teamColor =
      sid_team === 'sid_neutral'
        ? { f_r: 0.55, f_g: 0.35, f_b: 0.17 }
        : this.o_layout.getTeamColor(sid_team);
    const o_footCfg = this.o_layout.o_data.o_footmanConfig;
    const f_minSpacing = 1.6;

    const fn_isFreeSpot = (f_px: number, f_pz: number): boolean => {
      for (const o_ent of this.a_placedEntities) {
        if (Math.hypot(o_ent.f_x - f_px, o_ent.f_z - f_pz) < f_minSpacing) {
          return false;
        }
      }
      return true;
    };

    const fn_findFreeSpot = (): { f_x: number; f_z: number } => {
      if (fn_isFreeSpot(o_marker.position.x, o_marker.position.z)) {
        return { f_x: o_marker.position.x, f_z: o_marker.position.z };
      }
      for (let i_ring = 1; i_ring <= 8; i_ring++) {
        const f_r = i_ring * f_minSpacing;
        const i_steps = 6 * i_ring;
        for (let i_s = 0; i_s < i_steps; i_s++) {
          const f_ang = (i_s / i_steps) * Math.PI * 2;
          const f_cx = o_marker.position.x + Math.cos(f_ang) * f_r;
          const f_cz = o_marker.position.z + Math.sin(f_ang) * f_r;
          if (fn_isFreeSpot(f_cx, f_cz)) {
            return { f_x: f_cx, f_z: f_cz };
          }
        }
      }
      return { f_x: o_marker.position.x, f_z: o_marker.position.z };
    };

    for (const o_mob of o_bestCfg.a_mobs) {
      const i_count = Math.max(1, o_mob.i_count || 1);
      for (let i_i = 0; i_i < i_count; i_i++) {
        const { f_x, f_z } = fn_findFreeSpot();

        const o_foot = new FootmanView(this.o_scene, f_x, f_z, 0, o_teamColor);
        if (o_footCfg) {
          o_foot.setScale(o_footCfg.f_width, o_footCfg.f_height);
        }
        if (this.is_showMobHealthBar) {
          o_foot.setHealthBarVisible(true, 1);
        }
        const a_waypoints =
          o_bestCfg.sid_action !== 'none' && o_bestCfg.a_waypoints && o_bestCfg.a_waypoints.length > 0
            ? o_bestCfg.a_waypoints
            : undefined;
        this.a_placedEntities.push({
          sid_kind: o_mob.sid_id,
          sid_team,
          f_x,
          f_z,
          o_view: o_foot,
          a_waypoints,
          i_waypointIdx: a_waypoints ? 0 : undefined,
        });
        const o_entRef = this.a_placedEntities[this.a_placedEntities.length - 1];
        this.o_registry?.register({
          sid_id: `spawned_${o_mob.sid_id}_${Date.now()}_${Math.random()}`,
          text_name: o_mob.text_name || 'Пехотинец',
          get text_role(): string {
            return `Моб · Скорость: ${o_footCfg?.f_moveSpeed ?? 8}`;
          },
          get text_hp(): string {
            const i_hp = o_footCfg?.i_maxHp ?? 120;
            return `Здоровье: ${i_hp} / ${i_hp}`;
          },
          f_pickRadius: 1.8,
          getPosX: (): number => o_entRef.f_x,
          getPosZ: (): number => o_entRef.f_z,
        });
      }
    }
  }

  public update(f_deltaSeconds: number): void {
    const f_dt = Math.min(Math.max(f_deltaSeconds, 0), 0.05);
    const o_footCfg = this.o_layout.o_data.o_footmanConfig;
    const f_speed = o_footCfg?.f_moveSpeed ?? 6.5;
    const is_blockedByObs = o_footCfg?.is_blockedByObstacles ?? true;
    const f_mobRadius = 0.95 * (o_footCfg?.f_width ?? 0.9);
    const is_heroImpassable = this.o_layout.o_data.o_heroConfig?.is_impassable ?? true;
    const f_heroX = this.o_heroRef.getPosX();
    const f_heroZ = this.o_heroRef.getPosZ();
    const f_heroRadius = 0.55;
    const i_heroMaxHp = this.o_layout.o_data.o_heroConfig?.i_maxHp ?? 500;
    if (this.f_heroHp === null) {
      this.f_heroHp = i_heroMaxHp;
    }
    const f_mobVisionRadius = o_footCfg?.f_visionRadius ?? 12;
    const i_mobDamage = o_footCfg?.i_damage ?? 12;
    const f_mobAttackCooldown = o_footCfg?.f_attackCooldown ?? 1.0;
    const i_mobMaxHp = o_footCfg?.i_maxHp ?? 120;
    const f_attackRange = 2.4;
    const a_staticObs =
      is_blockedByObs || this.is_showHitboxes ? this.o_layout.getImpassableObstacles() : [];

    for (let i_i = 0; i_i < this.a_placedEntities.length; i_i++) {
      const o_ent = this.a_placedEntities[i_i];
      if (o_ent.f_hp === undefined) {
        o_ent.f_hp = i_mobMaxHp;
        o_ent.f_maxHp = i_mobMaxHp;
      }
      if (o_ent.f_hp <= 0) {
        if (o_ent.f_deathTimer === undefined) {
          o_ent.f_deathTimer = 0;
        }
        o_ent.f_deathTimer += f_dt;
        if (o_ent.o_view instanceof FootmanView) {
          o_ent.o_view.setDeathProgress(o_ent.f_deathTimer / 0.6);
        }
        continue;
      }
      if (o_ent.f_attackTimer !== undefined && o_ent.f_attackTimer > 0) {
        o_ent.f_attackTimer = Math.max(0, o_ent.f_attackTimer - f_dt);
      }

      // Check for closest enemy mob, enemy tower, or enemy hero within vision radius
      let f_enemyX = 0;
      let f_enemyZ = 0;
      let f_enemyDist = f_mobVisionRadius + 0.001;
      let i_enemyMobIdx = -1;
      let i_enemyTowerIdx = -1;
      let is_enemyHero = false;

      if (o_ent.sid_team !== 'sid_blue' && this.f_heroHp > 0) {
        const f_hd = Math.hypot(f_heroX - o_ent.f_x, f_heroZ - o_ent.f_z);
        if (f_hd < f_enemyDist) {
          f_enemyDist = f_hd;
          f_enemyX = f_heroX;
          f_enemyZ = f_heroZ;
          is_enemyHero = true;
        }
      }

      for (let i_j = 0; i_j < this.a_placedEntities.length; i_j++) {
        if (i_j === i_i) {
          continue;
        }
        const o_other = this.a_placedEntities[i_j];
        if (o_other.sid_team === o_ent.sid_team || (o_other.f_hp ?? i_mobMaxHp) <= 0) {
          continue;
        }
        const f_md = Math.hypot(o_other.f_x - o_ent.f_x, o_other.f_z - o_ent.f_z);
        if (f_md < f_enemyDist) {
          f_enemyDist = f_md;
          f_enemyX = o_other.f_x;
          f_enemyZ = o_other.f_z;
          i_enemyMobIdx = i_j;
          i_enemyTowerIdx = -1;
          is_enemyHero = false;
        }
      }

      const a_towers = this.o_layout.o_data.a_towers;
      for (let i_t = 0; i_t < a_towers.length; i_t++) {
        const o_tower = a_towers[i_t];
        const sid_towerTeam = o_tower.sid_team.startsWith('sid_')
          ? o_tower.sid_team
          : `sid_${o_tower.sid_team}`;
        const sid_mobTeam = o_ent.sid_team.startsWith('sid_')
          ? o_ent.sid_team
          : `sid_${o_ent.sid_team}`;
        if (sid_towerTeam === sid_mobTeam) {
          continue;
        }
        const f_td = Math.hypot(o_tower.o_position.f_x - o_ent.f_x, o_tower.o_position.f_z - o_ent.f_z);
        if (f_td < f_enemyDist) {
          f_enemyDist = f_td;
          f_enemyX = o_tower.o_position.f_x;
          f_enemyZ = o_tower.o_position.f_z;
          i_enemyTowerIdx = i_t;
          i_enemyMobIdx = -1;
          is_enemyHero = false;
        }
      }

      let f_targetX = 0;
      let f_targetZ = 0;
      let f_dx = 0;
      let f_dz = 0;
      let f_dist = 0;

      if (is_enemyHero || i_enemyMobIdx >= 0 || i_enemyTowerIdx >= 0) {
        let f_effectiveRange = f_attackRange;
        if (i_enemyTowerIdx >= 0) {
          const o_t = a_towers[i_enemyTowerIdx];
          const f_towerW =
            o_t.o_customScale?.f_width ??
            this.o_layout.o_data.o_objectScales?.o_tower?.f_width ??
            1.0;
          const f_colR =
            o_t.o_customScale?.f_collisionRadius ??
            this.o_layout.o_data.o_objectScales?.o_tower?.f_collisionRadius ??
            2.2 * f_towerW;
          f_effectiveRange = f_attackRange + f_colR + f_mobRadius;
        }
        if (f_enemyDist <= f_effectiveRange) {
          if ((o_ent.f_attackTimer ?? 0) <= 0) {
            o_ent.f_attackTimer = f_mobAttackCooldown;
            if (is_enemyHero) {
              this.f_heroHp = Math.max(0, this.f_heroHp - i_mobDamage);
              this.o_heroRef.setHealthBarVisible(this.is_showMobHealthBar, this.f_heroHp / i_heroMaxHp);
              if (this.is_showDamageNumbers) {
                this.o_floatingDamageManager.spawnDamageNumber(f_heroX, 4.3, f_heroZ, i_mobDamage);
              }
            } else if (i_enemyMobIdx >= 0) {
              const o_targetMob = this.a_placedEntities[i_enemyMobIdx];
              const f_max = o_targetMob.f_maxHp ?? i_mobMaxHp;
              o_targetMob.f_hp = Math.max(0, (o_targetMob.f_hp ?? f_max) - i_mobDamage);
              if (o_targetMob.o_view instanceof FootmanView) {
                o_targetMob.o_view.setHealthBarVisible(this.is_showMobHealthBar, o_targetMob.f_hp / f_max);
              }
              if (this.is_showDamageNumbers) {
                this.o_floatingDamageManager.spawnDamageNumber(
                  o_targetMob.f_x,
                  2.8,
                  o_targetMob.f_z,
                  i_mobDamage
                );
              }
            } else if (i_enemyTowerIdx >= 0) {
              const o_tower = a_towers[i_enemyTowerIdx];
              const o_tState = this.getOrCreateTowerState(o_tower);
              o_tState.f_hp = Math.max(0, o_tState.f_hp - i_mobDamage);
              this.updateTowerHealthBarVisual(o_tower, o_tState, this.is_showMobHealthBar);
              if (this.is_showDamageNumbers) {
                this.o_floatingDamageManager.spawnDamageNumber(
                  o_tower.o_position.f_x,
                  6.2,
                  o_tower.o_position.f_z,
                  i_mobDamage
                );
              }
              if (o_tState.f_hp <= 0) {
                o_tState.o_fill?.dispose(false, false);
                o_tState.o_bg?.dispose(false, false);
                this.o_towerCombatMap.delete(o_tower);
                this.spawnTowerDestructionDebris(o_tower.o_position.f_x, o_tower.o_position.f_z, o_tower.o_color);
                a_towers.splice(i_enemyTowerIdx, 1);
                this.o_layout.invalidateObstacleCache();
                this.o_mapWorld.rebuildLayer('towers');
              }
            }
          }
          continue;
        }
        f_targetX = f_enemyX;
        f_targetZ = f_enemyZ;
        f_dx = f_targetX - o_ent.f_x;
        f_dz = f_targetZ - o_ent.f_z;
        f_dist = Math.hypot(f_dx, f_dz);
      } else {
        if (!o_ent.a_waypoints || o_ent.i_waypointIdx === undefined) {
          continue;
        }
        if (o_ent.i_waypointIdx >= o_ent.a_waypoints.length) {
          continue;
        }
        const o_wp = o_ent.a_waypoints[o_ent.i_waypointIdx];
        if (is_blockedByObs && o_ent.i_pathComputedIdx !== o_ent.i_waypointIdx) {
          o_ent.i_pathComputedIdx = o_ent.i_waypointIdx;
          const a_subPath = ObstaclePathfinder.findPath(
            o_ent.f_x,
            o_ent.f_z,
            o_wp.f_x,
            o_wp.f_z,
            a_staticObs
          );
          if (a_subPath.length > 1) {
            const a_inserted: ISpawnPointWaypoint[] = a_subPath.map((o_pt) => ({
              f_x: o_pt.f_x,
              f_z: o_pt.f_z,
            }));
            o_ent.a_waypoints.splice(o_ent.i_waypointIdx, 1, ...a_inserted);
            continue;
          }
        }
        f_targetX = o_wp.f_x;
        f_targetZ = o_wp.f_z;
        f_dx = f_targetX - o_ent.f_x;
        f_dz = f_targetZ - o_ent.f_z;
        f_dist = Math.hypot(f_dx, f_dz);
        if (f_dist < 2.6) {
          o_ent.i_waypointIdx += 1;
          continue;
        }
      }
      const f_step = Math.min(f_dist, f_speed * f_dt);
      const f_dirX = f_dx / f_dist;
      const f_dirZ = f_dz / f_dist;

      // Proactive look-ahead steering around hero and other mobs
      let f_steerX = f_dirX;
      let f_steerZ = f_dirZ;
      const f_lookAhead = f_mobRadius * 4.5;
      const f_perpX = -f_dirZ;
      const f_perpZ = f_dirX;
      let f_leftBlock = 0;
      let f_rightBlock = 0;

      const fn_checkAhead = (f_obsX: number, f_obsZ: number, f_obsRadius: number): void => {
        const f_toObsX = f_obsX - o_ent.f_x;
        const f_toObsZ = f_obsZ - o_ent.f_z;
        const f_proj = f_toObsX * f_dirX + f_toObsZ * f_dirZ;
        if (f_proj <= 0 || f_proj > f_lookAhead + f_obsRadius) {
          return;
        }
        const f_sideOffset = f_toObsX * f_perpX + f_toObsZ * f_perpZ;
        const f_clearance = f_mobRadius + f_obsRadius + 0.3;
        if (Math.abs(f_sideOffset) >= f_clearance) {
          return;
        }
        const f_weight = 1 - f_proj / (f_lookAhead + f_obsRadius);
        if (f_sideOffset >= 0) {
          f_rightBlock += f_weight;
        } else {
          f_leftBlock += f_weight;
        }
      };

      if (is_heroImpassable) {
        fn_checkAhead(f_heroX, f_heroZ, f_heroRadius);
      }
      for (let i_j = 0; i_j < this.a_placedEntities.length; i_j++) {
        if (i_i === i_j) {
          continue;
        }
        const o_other = this.a_placedEntities[i_j];
        fn_checkAhead(o_other.f_x, o_other.f_z, f_mobRadius);
      }
      for (let i_k = 0; i_k < a_staticObs.length; i_k++) {
        const o_obs = a_staticObs[i_k];
        fn_checkAhead(o_obs.f_x, o_obs.f_z, o_obs.f_radius);
      }

      const is_nearFinal =
        o_ent.a_waypoints !== undefined &&
        o_ent.i_waypointIdx === o_ent.a_waypoints.length - 1 &&
        f_dist < f_mobRadius * 4.5;
      if (!is_nearFinal && (f_leftBlock > 0 || f_rightBlock > 0)) {
        if (o_ent.i_avoidSide === undefined) {
          o_ent.i_avoidSide = f_rightBlock > f_leftBlock ? -1 : 1;
        }
        const f_totalBlock = Math.min(2.5, f_leftBlock + f_rightBlock);
        const f_forwardScale = Math.max(0.15, 1 - f_totalBlock * 0.45);
        f_steerX = f_dirX * f_forwardScale + f_perpX * o_ent.i_avoidSide * f_totalBlock * 1.8;
        f_steerZ = f_dirZ * f_forwardScale + f_perpZ * o_ent.i_avoidSide * f_totalBlock * 1.8;
      } else {
        o_ent.i_avoidSide = undefined;
      }

      const f_steerLen = Math.hypot(f_steerX, f_steerZ) || 1;
      const f_targetDirX = f_steerX / f_steerLen;
      const f_targetDirZ = f_steerZ / f_steerLen;

      if (o_ent.f_smoothDirX === undefined || o_ent.f_smoothDirZ === undefined) {
        o_ent.f_smoothDirX = f_targetDirX;
        o_ent.f_smoothDirZ = f_targetDirZ;
      } else {
        const f_blend = 1 - Math.exp(-8 * f_dt);
        o_ent.f_smoothDirX += (f_targetDirX - o_ent.f_smoothDirX) * f_blend;
        o_ent.f_smoothDirZ += (f_targetDirZ - o_ent.f_smoothDirZ) * f_blend;
        const f_sLen = Math.hypot(o_ent.f_smoothDirX, o_ent.f_smoothDirZ) || 1;
        o_ent.f_smoothDirX /= f_sLen;
        o_ent.f_smoothDirZ /= f_sLen;
      }

      let f_nextX = o_ent.f_x + o_ent.f_smoothDirX * f_step;
      let f_nextZ = o_ent.f_z + o_ent.f_smoothDirZ * f_step;

      // Collide with hero
      if (is_heroImpassable) {
        const f_hx = f_nextX - f_heroX;
        const f_hz = f_nextZ - f_heroZ;
        const f_hDist = Math.hypot(f_hx, f_hz);
        const f_minH = f_mobRadius + f_heroRadius;
        if (f_hDist < f_minH) {
          if (f_hDist > 0.0001) {
            const f_push = f_minH / f_hDist;
            f_nextX = f_heroX + f_hx * f_push;
            f_nextZ = f_heroZ + f_hz * f_push;
            // Tangent slide around hero so mobs don't get stuck head-on
            const f_tx = -f_hz / f_hDist;
            const f_tz = f_hx / f_hDist;
            const f_sign = f_tx * f_dx + f_tz * f_dz >= 0 ? 1 : -1;
            f_nextX += f_tx * f_sign * f_step * 0.7;
            f_nextZ += f_tz * f_sign * f_step * 0.7;
          } else {
            f_nextX = f_heroX + f_minH;
          }
        }
      }

      // Collide with other entities/mobs
      for (let i_j = 0; i_j < this.a_placedEntities.length; i_j++) {
        if (i_i === i_j) {
          continue;
        }
        const o_other = this.a_placedEntities[i_j];
        const f_mx = f_nextX - o_other.f_x;
        const f_mz = f_nextZ - o_other.f_z;
        const f_mDist = Math.hypot(f_mx, f_mz);
        const f_minM = f_mobRadius * 2;
        if (f_mDist < f_minM) {
          if (f_mDist > 0.0001) {
            const f_push = f_minM / f_mDist;
            f_nextX = o_other.f_x + f_mx * f_push;
            f_nextZ = o_other.f_z + f_mz * f_push;
            // Tangent slide around other mobs so they don't deadlock head-on
            const f_tx = -f_mz / f_mDist;
            const f_tz = f_mx / f_mDist;
            const f_sign = f_tx * f_dx + f_tz * f_dz >= 0 ? 1 : -1;
            f_nextX += f_tx * f_sign * f_step * 0.5;
            f_nextZ += f_tz * f_sign * f_step * 0.5;
          } else {
            f_nextX = o_other.f_x + f_minM;
          }
        }
      }

      // Collide with static obstacles (AABB pre-check before hypot)
      for (let i_k = 0; i_k < a_staticObs.length; i_k++) {
        const o_obs = a_staticObs[i_k];
        const f_ox = f_nextX - o_obs.f_x;
        const f_oz = f_nextZ - o_obs.f_z;
        const f_minO = f_mobRadius + o_obs.f_radius;
        if (Math.abs(f_ox) >= f_minO || Math.abs(f_oz) >= f_minO) {
          continue;
        }
        const f_oDist = Math.hypot(f_ox, f_oz);
        if (f_oDist < f_minO && f_oDist > 0.0001) {
          const f_push = f_minO / f_oDist;
          f_nextX = o_obs.f_x + f_ox * f_push;
          f_nextZ = o_obs.f_z + f_oz * f_push;
          // Tangent slide around static obstacles
          const f_tx = -f_oz / f_oDist;
          const f_tz = f_ox / f_oDist;
          const f_sign = f_tx * f_dx + f_tz * f_dz >= 0 ? 1 : -1;
          f_nextX += f_tx * f_sign * f_step * 0.6;
          f_nextZ += f_tz * f_sign * f_step * 0.6;
        }
      }

      // Prevent moving closer into hero or other mobs so this mob cannot push them
      if (is_heroImpassable) {
        const f_newHDist = Math.hypot(f_nextX - f_heroX, f_nextZ - f_heroZ);
        const f_curHDist = Math.hypot(o_ent.f_x - f_heroX, o_ent.f_z - f_heroZ);
        if (f_newHDist < f_mobRadius + f_heroRadius && f_newHDist < f_curHDist) {
          f_nextX = o_ent.f_x;
          f_nextZ = o_ent.f_z;
        }
      }
      for (let i_j = 0; i_j < this.a_placedEntities.length; i_j++) {
        if (i_i === i_j) {
          continue;
        }
        const o_other = this.a_placedEntities[i_j];
        const f_newMDist = Math.hypot(f_nextX - o_other.f_x, f_nextZ - o_other.f_z);
        const f_curMDist = Math.hypot(o_ent.f_x - o_other.f_x, o_ent.f_z - o_other.f_z);
        if (f_newMDist < f_mobRadius * 2 && f_newMDist < f_curMDist) {
          f_nextX = o_ent.f_x;
          f_nextZ = o_ent.f_z;
          break;
        }
      }

      const f_movedX = f_nextX - o_ent.f_x;
      const f_movedZ = f_nextZ - o_ent.f_z;
      o_ent.f_x = f_nextX;
      o_ent.f_z = f_nextZ;
      if (o_ent.o_view instanceof FootmanView) {
        const f_facing =
          Math.hypot(f_movedX, f_movedZ) > 0.001
            ? Math.atan2(f_movedX, f_movedZ)
            : Math.atan2(f_dx, f_dz);
        o_ent.o_view.setPositionAndFacing(o_ent.f_x, o_ent.f_z, f_facing);
      }

      if (o_ent.a_waypoints && o_ent.i_waypointIdx === o_ent.a_waypoints.length - 1) {
        if (o_ent.f_stuckAnchorX === undefined || o_ent.f_stuckAnchorZ === undefined) {
          o_ent.f_stuckAnchorX = o_ent.f_x;
          o_ent.f_stuckAnchorZ = o_ent.f_z;
          o_ent.f_stuckSeconds = 0;
        } else {
          const f_moved = Math.hypot(
            o_ent.f_x - o_ent.f_stuckAnchorX,
            o_ent.f_z - o_ent.f_stuckAnchorZ,
          );
          if (f_moved > 0.25) {
            o_ent.f_stuckAnchorX = o_ent.f_x;
            o_ent.f_stuckAnchorZ = o_ent.f_z;
            o_ent.f_stuckSeconds = 0;
          } else {
            o_ent.f_stuckSeconds = (o_ent.f_stuckSeconds ?? 0) + f_dt;
            if (o_ent.f_stuckSeconds >= 5) {
              o_ent.i_waypointIdx = o_ent.a_waypoints.length;
            }
          }
        }
      }
    }

    for (let i_k = this.a_placedEntities.length - 1; i_k >= 0; i_k--) {
      const o_dead = this.a_placedEntities[i_k];
      if ((o_dead.f_hp ?? 1) <= 0 && (o_dead.f_deathTimer ?? 0) >= 0.6) {
        o_dead.o_view.dispose();
        this.a_placedEntities.splice(i_k, 1);
        if (this.i_selectedEntityIdx === i_k) {
          this.clearEntitySelection();
        } else if (this.i_selectedEntityIdx > i_k) {
          this.i_selectedEntityIdx -= 1;
        }
      }
    }

    this.updateCollisionDebugRings(f_heroX, f_heroZ, f_heroRadius, f_mobRadius, a_staticObs);
    this.updateSelectedMobDebug();
    this.o_floatingDamageManager.update(f_dt);
    this.updateTowerDebris(f_dt);
    if (this.is_showMobVision && this.sid_visionMode === 'individual') {
      for (const o_ent of this.a_placedEntities) {
        if (o_ent.o_view instanceof FootmanView) {
          o_ent.o_view.setVisionArea(true, f_mobVisionRadius);
        }
      }
    } else {
      for (const o_ent of this.a_placedEntities) {
        if (o_ent.o_view instanceof FootmanView) {
          o_ent.o_view.setVisionArea(false, f_mobVisionRadius);
        }
      }
    }
  }

  private updateSelectedMobDebug(): void {
    if (this.o_selectedMobPathLine) {
      this.o_selectedMobPathLine.dispose();
      this.o_selectedMobPathLine = null;
    }
    if (
      !this.is_entityEditorOpen ||
      this.i_selectedEntityIdx < 0 ||
      this.i_selectedEntityIdx >= this.a_placedEntities.length
    ) {
      return;
    }
    const o_sel = this.a_placedEntities[this.i_selectedEntityIdx];
    this.o_entitySelectRingMesh.position.x = o_sel.f_x;
    this.o_entitySelectRingMesh.position.z = o_sel.f_z;

    if (
      o_sel.a_waypoints &&
      o_sel.i_waypointIdx !== undefined &&
      o_sel.i_waypointIdx < o_sel.a_waypoints.length
    ) {
      const a_pts: Vector3[] = [new Vector3(o_sel.f_x, 0.25, o_sel.f_z)];
      for (let i_w = o_sel.i_waypointIdx; i_w < o_sel.a_waypoints.length; i_w++) {
        const o_wp = o_sel.a_waypoints[i_w];
        a_pts.push(new Vector3(o_wp.f_x, 0.25, o_wp.f_z));
      }
      const o_line = MeshBuilder.CreateLines(
        'selected_mob_path',
        { points: a_pts },
        this.o_scene,
      );
      o_line.color = Color3.FromHexString('#38bdf8');
      o_line.isPickable = false;
      this.o_selectedMobPathLine = o_line;
    }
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
      this.is_entityEditorOpen || this.is_showHitboxes,
      f_heroX,
      f_heroZ,
      f_heroRadius,
      f_mobRadius,
      this.a_placedEntities,
      a_staticObs
    );
  }

  private getOrCreateTowerState(o_tower: {
    o_customScale?: { i_maxHp?: number };
  }): { f_hp: number; f_maxHp: number; o_bg: Mesh | null; o_fill: Mesh | null } {
    let o_state = this.o_towerCombatMap.get(o_tower);
    if (!o_state) {
      const f_maxHp = o_tower.o_customScale?.i_maxHp ?? this.o_layout.o_data.o_objectScales?.o_tower?.i_maxHp ?? 1500;
      o_state = { f_hp: f_maxHp, f_maxHp, o_bg: null, o_fill: null };
      this.o_towerCombatMap.set(o_tower, o_state);
    }
    return o_state;
  }

  private updateTowerHealthBarVisual(
    o_tower: { o_position: { f_x: number; f_z: number }; o_customScale?: { f_height?: number } },
    o_state: { f_hp: number; f_maxHp: number; o_bg: Mesh | null; o_fill: Mesh | null },
    is_visible: boolean
  ): void {
    if (!is_visible) {
      if (o_state.o_bg) {
        o_state.o_bg.setEnabled(false);
      }
      return;
    }
    if (!o_state.o_bg || o_state.o_bg.isDisposed()) {
      if (!this.o_towerHpBgMat) {
        const o_bgMat = new StandardMaterial('tower_hp_bg_mat', this.o_scene);
        o_bgMat.diffuseColor = new Color3(0, 0, 0);
        o_bgMat.emissiveColor = new Color3(0, 0, 0);
        o_bgMat.specularColor = new Color3(0, 0, 0);
        o_bgMat.disableLighting = true;
        this.o_towerHpBgMat = o_bgMat;
      }
      if (!this.o_towerHpFillMat) {
        const o_fillMat = new StandardMaterial('tower_hp_fill_mat', this.o_scene);
        o_fillMat.diffuseColor = new Color3(0.9, 0.15, 0.15);
        o_fillMat.emissiveColor = new Color3(0.9, 0.15, 0.15);
        o_fillMat.specularColor = new Color3(0, 0, 0);
        o_fillMat.disableLighting = true;
        this.o_towerHpFillMat = o_fillMat;
      }
      const f_h = o_tower.o_customScale?.f_height ?? this.o_layout.o_data.o_objectScales?.o_tower?.f_height ?? 1;
      const o_bg = MeshBuilder.CreatePlane('tower_hp_bg', { width: 2.6, height: 0.24 }, this.o_scene);
      o_bg.material = this.o_towerHpBgMat;
      o_bg.position.set(o_tower.o_position.f_x, 11.5 * f_h + 2.0, o_tower.o_position.f_z);
      o_bg.billboardMode = Mesh.BILLBOARDMODE_ALL;
      o_bg.isPickable = false;

      const o_fill = MeshBuilder.CreatePlane('tower_hp_fill', { width: 2.45, height: 0.16 }, this.o_scene);
      o_fill.material = this.o_towerHpFillMat;
      o_fill.parent = o_bg;
      o_fill.position.set(0, 0, -0.01);
      o_fill.isPickable = false;

      o_state.o_bg = o_bg;
      o_state.o_fill = o_fill;
    }
    o_state.o_bg.setEnabled(true);
    if (o_state.o_fill) {
      const f_ratio = Math.max(0, Math.min(1, o_state.f_hp / o_state.f_maxHp));
      o_state.o_fill.scaling.x = f_ratio;
      o_state.o_fill.position.x = -1.225 * (1 - f_ratio);
    }
  }

  private spawnTowerDestructionDebris(
    f_x: number,
    f_z: number,
    o_color: { f_r: number; f_g: number; f_b: number }
  ): void {
    const o_mat = new StandardMaterial('tower_debris_mat', this.o_scene);
    o_mat.diffuseColor = new Color3(o_color.f_r, o_color.f_g, o_color.f_b);
    o_mat.emissiveColor = new Color3(o_color.f_r * 0.35, o_color.f_g * 0.35, o_color.f_b * 0.35);

    const i_count = 10;
    for (let i_i = 0; i_i < i_count; i_i++) {
      const f_ang = (i_i / i_count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const f_speed = 2.5 + Math.random() * 3.5;
      const f_size = 0.55 + Math.random() * 0.55;
      const o_box = MeshBuilder.CreateBox(`tower_debris_${i_i}`, { size: f_size }, this.o_scene);
      o_box.material = o_mat;
      o_box.position.set(f_x + Math.cos(f_ang) * 0.6, 1.5 + Math.random() * 3.5, f_z + Math.sin(f_ang) * 0.6);
      o_box.isPickable = false;
      this.a_towerDebris.push({
        o_mesh: o_box,
        f_vx: Math.cos(f_ang) * f_speed,
        f_vy: 4.0 + Math.random() * 4.0,
        f_vz: Math.sin(f_ang) * f_speed,
        f_elapsed: 0,
      });
    }
  }

  private updateTowerDebris(f_dt: number): void {
    const f_duration = 0.75;
    for (let i_i = this.a_towerDebris.length - 1; i_i >= 0; i_i--) {
      const o_deb = this.a_towerDebris[i_i];
      o_deb.f_elapsed += f_dt;
      o_deb.f_vy -= 14.0 * f_dt;
      o_deb.o_mesh.position.x += o_deb.f_vx * f_dt;
      o_deb.o_mesh.position.y = Math.max(0.15, o_deb.o_mesh.position.y + o_deb.f_vy * f_dt);
      o_deb.o_mesh.position.z += o_deb.f_vz * f_dt;
      o_deb.o_mesh.rotation.x += 4.5 * f_dt;
      o_deb.o_mesh.rotation.z += 3.5 * f_dt;
      const f_scale = Math.max(0, 1 - o_deb.f_elapsed / f_duration);
      o_deb.o_mesh.scaling.setAll(f_scale);
      if (o_deb.f_elapsed >= f_duration) {
        o_deb.o_mesh.dispose(false, true);
        this.a_towerDebris.splice(i_i, 1);
      }
    }
  }

  private syncTowerHealthBars(is_visible: boolean): void {
    for (const o_tower of this.o_layout.o_data.a_towers) {
      const o_state = this.getOrCreateTowerState(o_tower);
      this.updateTowerHealthBarVisual(o_tower, o_state, is_visible);
    }
  }

  public getMobVisionCircles(): {
    f_x: number;
    f_z: number;
    f_radius: number;
    sid_team: string;
    o_color: { f_r: number; f_g: number; f_b: number };
  }[] {
    if (!this.is_showMobVision) {
      return [];
    }
    const f_radius = this.o_layout.o_data.o_footmanConfig?.f_visionRadius ?? 12;
    const a_result: {
      f_x: number;
      f_z: number;
      f_radius: number;
      sid_team: string;
      o_color: { f_r: number; f_g: number; f_b: number };
    }[] = [];
    for (const o_ent of this.a_placedEntities) {
      if (o_ent.o_view instanceof FootmanView) {
        const sid_normTeam = o_ent.sid_team.startsWith('sid_')
          ? o_ent.sid_team
          : `sid_${o_ent.sid_team}`;
        a_result.push({
          f_x: o_ent.f_x,
          f_z: o_ent.f_z,
          f_radius,
          sid_team: sid_normTeam,
          o_color: this.o_layout.getTeamColor(sid_normTeam),
        });
      }
    }
    return a_result;
  }

  public getImpassableEntityObstacles(): { f_x: number; f_z: number; f_radius: number }[] {
    return this.o_mobSimulation.getImpassableEntityObstacles(this.o_layout, this.a_placedEntities);
  }

  public dispose(): void {
    window.clearInterval(this.i_spawnTimerIntervalId);
    window.removeEventListener('keydown', this.fn_onKeyDown);
    this.o_canvas.removeEventListener('pointerdown', this.fn_onPointerDown);
    this.o_canvas.removeEventListener('dblclick', this.fn_onDoubleClick);
    window.removeEventListener('pointermove', this.fn_onPointerMove);
    window.removeEventListener('pointerup', this.fn_onPointerUp);
    this.o_overlay.dispose();
    this.o_devModeOverlay.dispose();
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
    this.clearEventRouteVisuals();
    this.o_floatingDamageManager.dispose();
    for (const o_deb of this.a_towerDebris) {
      o_deb.o_mesh.dispose(false, true);
    }
    this.a_towerDebris.length = 0;
    this.hideGrabbedOutline();
    this.o_anchorNodeMesh.dispose();
    this.o_anchorBubbleMesh.dispose();
    this.o_widthNodeMesh.dispose();
    this.o_selectedNodeMesh.dispose();
    this.o_brushRingMesh.dispose();
    this.o_dragPreviewMesh.dispose();
    this.o_towerGhostMesh.dispose(false, true);
    this.o_entityGhostMesh.dispose(false, true);
    this.o_entitySelectRingMesh.dispose(false, true);
    this.o_entityInspectorEl.remove();
    for (const o_ent of this.a_placedEntities) {
      o_ent.o_view.dispose();
    }
    this.o_nodeMarkerMesh.dispose();
  }

  private clearEventRouteVisuals(): void {
    this.o_visualsManager.clearEventRouteVisuals();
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

