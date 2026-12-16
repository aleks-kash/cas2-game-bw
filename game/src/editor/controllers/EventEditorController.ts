import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { HeroController } from '../../hero/HeroController';
import { GroundPicker } from '../../input/GroundPicker';
import { MapLayout } from '../../map/MapLayout';
import { TowerCombatManager } from '../../map/TowerCombatManager';
import { EventEditorOverlay, ISpawnPointConfig, ISpawnPointWaypoint } from '../overlays/EventEditorOverlay';
import { EditorVisualsManager } from '../visuals/EditorVisualsManager';
import { FloatingDamageManager } from '../visuals/FloatingDamageManager';
import { MobSimulationController } from '../simulation/MobSimulationController';

export interface IEventEditorControllerDeps {
  readonly o_scene: Scene;
  readonly o_canvas: HTMLCanvasElement;
  readonly o_hudRoot: HTMLElement;
  readonly o_layout: MapLayout;
  readonly o_heroController: HeroController;
  readonly o_mobSimulation: MobSimulationController;
  readonly o_visualsManager: EditorVisualsManager;
  readonly o_floatingDamageManager: FloatingDamageManager;
  readonly o_towerCombatManager: TowerCombatManager;
  readonly fn_isDevModeOpen: () => boolean;
  readonly fn_onSave: () => Promise<void>;
  readonly fn_onBack: () => void;
  readonly fn_onClose: () => void;
  readonly fn_onSpawnMobsAtMarker: (o_marker: Mesh) => void;
}

/**
 * Управляет редактором событий: точками спавна, вейпоинтами, таймерами и 3D-маркерами спавна.
 */
export class EventEditorController {
  public readonly o_overlay: EventEditorOverlay;

  private readonly o_scene: Scene;
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_mobSimulation: MobSimulationController;
  private readonly o_visualsManager: EditorVisualsManager;
  private readonly fn_isDevModeOpen: () => boolean;

  private is_open: boolean = false;
  private is_pickingSpawn: boolean = false;
  private is_pickingWaypoint: boolean = false;
  private has_activeSpawnRadius: boolean = false;
  private f_activeSpawnRadius: number = 10;

  private readonly o_spawnMarkerMesh: Mesh;
  private readonly o_spawnRadiusMesh: Mesh;
  private readonly a_placedMarkers: Mesh[] = [];
  private readonly a_defeatedTeams: Set<string> = new Set();
  private o_activeMarker: Mesh | null = null;
  private readonly i_spawnTimerIntervalId: number;
  private readonly fn_onTeamDefeated: (o_ev: Event) => void;

  public constructor(o_deps: IEventEditorControllerDeps) {
    this.o_scene = o_deps.o_scene;
    this.o_canvas = o_deps.o_canvas;
    this.o_mobSimulation = o_deps.o_mobSimulation;
    this.o_visualsManager = o_deps.o_visualsManager;
    this.fn_isDevModeOpen = o_deps.fn_isDevModeOpen;

    this.o_spawnMarkerMesh = this.createSpawnMarkerMesh(o_deps.o_scene);
    this.o_spawnRadiusMesh = this.createSpawnRadiusMesh(o_deps.o_scene);

    this.fn_onTeamDefeated = (o_ev: Event): void => {
      const o_customEv = o_ev as CustomEvent<{ sid_team?: string }>;
      const sid_raw = o_customEv.detail?.sid_team;
      if (!sid_raw) {
        return;
      }
      const sid_norm = sid_raw.startsWith('sid_') ? sid_raw : `sid_${sid_raw}`;
      this.a_defeatedTeams.add(sid_norm);
    };
    window.addEventListener('team_defeated', this.fn_onTeamDefeated);

    this.i_spawnTimerIntervalId = window.setInterval(() => {
      this.tickSpawnTimers(o_deps.o_heroController, o_deps.fn_onSpawnMobsAtMarker);
    }, 1000);

    this.o_overlay = new EventEditorOverlay(o_deps.o_hudRoot, {
      fn_onSave: (): void => {
        void o_deps.fn_onSave().then(() => {
          this.o_overlay.setStatus('Сохранено в map.json');
        });
      },
      fn_onBack: (): void => {
        o_deps.fn_onBack();
      },
      fn_onClose: (): void => {
        o_deps.fn_onClose();
      },
      fn_onPickSpawnLocation: (): void => {
        this.is_pickingSpawn = true;
        this.is_pickingWaypoint = false;
        this.o_overlay.setPickSpawnActive(true);
        this.o_spawnMarkerMesh.setEnabled(true);
        this.o_canvas.style.cursor = 'none';
      },
      fn_onCreateNewSpawn: (): void => {
        this.o_activeMarker = null;
      },
      fn_onDeleteSpawnPoint: (f_x: number, f_z: number): void => {
        this.deleteSpawnMarkerNear(f_x, f_z);
        this.o_visualsManager.clearEventRouteVisuals();
        o_deps.o_floatingDamageManager.dispose();
        o_deps.o_towerCombatManager.clearDebris();
      },
      fn_onPickWaypoint: (): void => {
        this.is_pickingWaypoint = true;
        this.is_pickingSpawn = false;
        this.o_overlay.setPickWaypointActive(true);
        this.o_canvas.style.cursor = 'crosshair';
      },
      fn_onWaypointsChange: (
        a_waypoints: ISpawnPointWaypoint[],
        o_spawnCoords: { f_x: number; f_z: number } | null,
        f_waypointRadius?: number
      ): void => {
        this.rebuildRouteVisuals(a_waypoints, o_spawnCoords, f_waypointRadius);
      },
      fn_onSpawnRadiusChange: (
        f_radius: number,
        is_visible: boolean,
        o_spawnCoords: { f_x: number; f_z: number } | null
      ): void => {
        this.has_activeSpawnRadius = is_visible && Boolean(o_spawnCoords);
        this.f_activeSpawnRadius = f_radius;
        if (!(this.is_open || this.fn_isDevModeOpen()) || !is_visible || !o_spawnCoords) {
          this.o_spawnRadiusMesh.setEnabled(false);
          return;
        }
        this.o_spawnRadiusMesh.position.set(o_spawnCoords.f_x, 0.08, o_spawnCoords.f_z);
        this.o_spawnRadiusMesh.scaling.set(f_radius, 1, f_radius);
        this.o_spawnRadiusMesh.setEnabled(true);
      },
      fn_onSpawnIntervalChange: (
        i_intervalSec: number,
        o_spawnCoords: { f_x: number; f_z: number } | null
      ): void => {
        this.updateSpawnInterval(i_intervalSec, o_spawnCoords);
      },
    });

    this.loadSavedSpawns(o_deps.o_layout);
  }

  private is_spawnsPaused: boolean = false;

  public setSpawnsPaused(is_paused: boolean): void {
    this.is_spawnsPaused = is_paused;
    for (const o_marker of this.a_placedMarkers) {
      if (!o_marker.metadata || !o_marker.isEnabled()) {
        continue;
      }
      if (is_paused) {
        this.o_mobSimulation.updateSpawnTimerLabel(o_marker, 'II');
      } else {
        const i_interval = Number(o_marker.metadata.i_intervalSec) || 10;
        const i_remaining = Number(o_marker.metadata.i_remainingSec);
        this.o_mobSimulation.updateSpawnTimerLabel(
          o_marker,
          Number.isFinite(i_remaining) ? i_remaining : i_interval
        );
      }
    }
  }

  public isOpen(): boolean {
    return this.is_open;
  }

  public getSpawnPoints(): ISpawnPointConfig[] {
    return this.o_overlay.getSpawnPoints();
  }

  public setOpen(is_open: boolean): void {
    this.is_open = is_open;
    this.is_pickingSpawn = false;
    this.is_pickingWaypoint = false;
    this.o_spawnMarkerMesh.setEnabled(false);
    const is_showVisuals = is_open || this.fn_isDevModeOpen();
    if (!is_showVisuals) {
      this.o_spawnRadiusMesh.setEnabled(false);
    } else if (this.has_activeSpawnRadius) {
      this.o_spawnRadiusMesh.setEnabled(true);
    }
    this.a_placedMarkers.forEach((o_marker) => {
      o_marker.setEnabled(is_showVisuals);
    });
    document.body.style.cursor = '';
    this.o_canvas.style.cursor = '';
    this.o_overlay.setVisible(is_open);
    if (is_open) {
      sessionStorage.setItem('cast_run_editor_open', 'event');
    } else if (sessionStorage.getItem('cast_run_editor_open') === 'event') {
      sessionStorage.removeItem('cast_run_editor_open');
    }
  }

  public syncDevModeVisibility(is_devModeOpen: boolean): void {
    const is_show = is_devModeOpen || this.is_open;
    this.a_placedMarkers.forEach((o_marker) => {
      o_marker.setEnabled(is_show);
    });
    if (!is_show) {
      this.o_spawnRadiusMesh.setEnabled(false);
      this.o_visualsManager.clearEventRouteVisuals();
      return;
    }
    if (this.has_activeSpawnRadius) {
      this.o_spawnRadiusMesh.setEnabled(true);
    }
    const a_spawns = this.o_overlay.getSpawnPoints();
    const o_first = a_spawns[0];
    if (o_first && o_first.a_waypoints && o_first.a_waypoints.length > 0) {
      this.rebuildRouteVisuals(
        o_first.a_waypoints,
        { f_x: o_first.f_x, f_z: o_first.f_z },
        o_first.f_waypointRadius
      );
    }
  }

  public handleEscape(): boolean {
    if (!this.is_open) {
      return false;
    }
    if (this.is_pickingSpawn) {
      this.is_pickingSpawn = false;
      this.o_overlay.setPickSpawnActive(false);
      this.o_spawnMarkerMesh.setEnabled(false);
      this.o_canvas.style.cursor = '';
      return true;
    }
    if (this.is_pickingWaypoint) {
      this.is_pickingWaypoint = false;
      this.o_overlay.setPickWaypointActive(false);
      this.o_canvas.style.cursor = '';
      return true;
    }
    return false;
  }

  public handlePointerDown(
    o_event: PointerEvent,
    o_groundPicker: GroundPicker,
    o_scratchPoint: Vector3
  ): boolean {
    if (!this.is_open || o_event.button !== 0) {
      return false;
    }
    if (this.is_pickingSpawn) {
      if (o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, o_scratchPoint)) {
        this.o_overlay.setSpawnCoordinates(o_scratchPoint.x, o_scratchPoint.z);
        if (this.o_activeMarker) {
          this.o_activeMarker.position.set(o_scratchPoint.x, o_scratchPoint.y + 0.06, o_scratchPoint.z);
        } else {
          const o_placedMarker = this.o_spawnMarkerMesh.clone(
            `event_spawn_placed_${this.a_placedMarkers.length}`,
            null,
            false
          );
          if (o_placedMarker) {
            o_placedMarker.position.set(o_scratchPoint.x, o_scratchPoint.y + 0.06, o_scratchPoint.z);
            o_placedMarker.isPickable = false;
            o_placedMarker.setEnabled(true);
            this.o_mobSimulation.attachSpawnTimerLabel(this.o_scene, o_placedMarker, 10);
            this.a_placedMarkers.push(o_placedMarker);
            this.o_activeMarker = o_placedMarker;
          }
        }
        this.o_spawnMarkerMesh.setEnabled(false);
        this.is_pickingSpawn = false;
        this.o_overlay.setPickSpawnActive(false);
        this.o_canvas.style.cursor = '';
      }
      return true;
    }
    if (this.is_pickingWaypoint) {
      if (o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, o_scratchPoint)) {
        this.o_overlay.addWaypoint(o_scratchPoint.x, o_scratchPoint.z);
        if (!o_event.shiftKey) {
          this.is_pickingWaypoint = false;
          this.o_overlay.setPickWaypointActive(false);
          this.o_canvas.style.cursor = '';
        }
      }
      return true;
    }
    if (o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, o_scratchPoint)) {
      let o_closestMarker: Mesh | null = null;
      let f_bestDistSq = 2.2 * 2.2;
      for (const o_marker of this.a_placedMarkers) {
        const f_dx = o_marker.position.x - o_scratchPoint.x;
        const f_dz = o_marker.position.z - o_scratchPoint.z;
        const f_distSq = f_dx * f_dx + f_dz * f_dz;
        if (f_distSq <= f_bestDistSq) {
          f_bestDistSq = f_distSq;
          o_closestMarker = o_marker;
        }
      }
      if (o_closestMarker) {
        this.o_activeMarker = o_closestMarker;
        this.o_overlay.openSpawnPoint(o_closestMarker.position.x, o_closestMarker.position.z);
        return true;
      }
    }
    return false;
  }

  public handlePointerMove(
    o_event: PointerEvent,
    o_groundPicker: GroundPicker,
    o_scratchPoint: Vector3
  ): boolean {
    if (!this.is_open || !this.is_pickingSpawn) {
      return false;
    }
    const o_rect = this.o_canvas.getBoundingClientRect();
    const f_mx = o_event.clientX - o_rect.left;
    const f_my = o_event.clientY - o_rect.top;
    if (o_groundPicker.pickGround(f_mx, f_my, o_scratchPoint)) {
      this.o_spawnMarkerMesh.position.set(o_scratchPoint.x, o_scratchPoint.y + 0.06, o_scratchPoint.z);
      this.o_spawnMarkerMesh.setEnabled(true);
    } else {
      this.o_spawnMarkerMesh.setEnabled(false);
    }
    return true;
  }

  public rebuildRouteVisuals(
    a_waypoints: ISpawnPointWaypoint[],
    o_spawnCoords: { f_x: number; f_z: number } | null,
    f_waypointRadius?: number
  ): void {
    this.o_visualsManager.rebuildEventRouteVisuals(
      this.is_open || this.fn_isDevModeOpen(),
      o_spawnCoords ?? undefined,
      a_waypoints,
      f_waypointRadius
    );
  }

  public dispose(): void {
    window.clearInterval(this.i_spawnTimerIntervalId);
    this.o_overlay.dispose();
    this.o_spawnMarkerMesh.dispose();
    this.o_spawnRadiusMesh.dispose();
    this.a_placedMarkers.forEach((o_marker) => {
      o_marker.dispose();
    });
    this.o_visualsManager.clearEventRouteVisuals();
  }

  private loadSavedSpawns(o_layout: MapLayout): void {
    const a_savedSpawns = o_layout.getSpawnPoints() as ISpawnPointConfig[];
    if (a_savedSpawns.length === 0) {
      return;
    }
    this.o_overlay.setSpawnPoints(a_savedSpawns);
    const is_show = this.fn_isDevModeOpen() || this.is_open;
    for (const o_pt of a_savedSpawns) {
      if (!Number.isFinite(o_pt.f_x) || !Number.isFinite(o_pt.f_z)) {
        continue;
      }
      const o_placedMarker = this.o_spawnMarkerMesh.clone(
        `event_spawn_placed_${this.a_placedMarkers.length}`,
        null,
        false
      );
      if (o_placedMarker) {
        o_placedMarker.position.set(o_pt.f_x, 0.06, o_pt.f_z);
        o_placedMarker.isPickable = false;
        o_placedMarker.setEnabled(is_show);
        this.o_mobSimulation.attachSpawnTimerLabel(this.o_scene, o_placedMarker, o_pt.i_intervalSec || 10);
        this.a_placedMarkers.push(o_placedMarker);
        if (!this.o_activeMarker) {
          this.o_activeMarker = o_placedMarker;
        }
      }
    }
    const o_first = a_savedSpawns[0];
    if (is_show && o_first && o_first.a_waypoints && o_first.a_waypoints.length > 0) {
      this.rebuildRouteVisuals(
        o_first.a_waypoints,
        { f_x: o_first.f_x, f_z: o_first.f_z },
        o_first.f_waypointRadius
      );
    }
  }

  private tickSpawnTimers(
    o_heroController: HeroController,
    fn_onSpawnMobsAtMarker: (o_marker: Mesh) => void
  ): void {
    if (this.is_spawnsPaused) {
      return;
    }
    const a_spawnPoints = this.o_overlay.getSpawnPoints();
    for (const o_marker of this.a_placedMarkers) {
      if (!o_marker.metadata) {
        continue;
      }
      if (this.a_defeatedTeams.size > 0) {
        const o_spawnCfg = a_spawnPoints.find(
          (o_pt) => Math.hypot(o_pt.f_x - o_marker.position.x, o_pt.f_z - o_marker.position.z) < 2.0
        );
        if (o_spawnCfg?.sid_team) {
          const sid_team = o_spawnCfg.sid_team.startsWith('sid_')
            ? o_spawnCfg.sid_team
            : `sid_${o_spawnCfg.sid_team}`;
          if (this.a_defeatedTeams.has(sid_team)) {
            continue;
          }
        }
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
          fn_onSpawnMobsAtMarker(o_marker);
        }
      }
      o_marker.metadata.i_remainingSec = i_remaining;
      if (o_marker.isEnabled()) {
        this.o_mobSimulation.updateSpawnTimerLabel(o_marker, i_remaining);
      }
    }
  }

  private deleteSpawnMarkerNear(f_x: number, f_z: number): void {
    let i_bestIdx = -1;
    let f_bestDistSq = 1.0;
    this.a_placedMarkers.forEach((o_marker, i_idx) => {
      const f_dx = o_marker.position.x - f_x;
      const f_dz = o_marker.position.z - f_z;
      const f_dSq = f_dx * f_dx + f_dz * f_dz;
      if (f_dSq < f_bestDistSq) {
        f_bestDistSq = f_dSq;
        i_bestIdx = i_idx;
      }
    });
    if (i_bestIdx >= 0) {
      const o_removed = this.a_placedMarkers.splice(i_bestIdx, 1)[0];
      if (o_removed === this.o_activeMarker) {
        this.o_activeMarker = null;
      }
      o_removed?.dispose();
    }
  }

  private updateSpawnInterval(
    i_intervalSec: number,
    o_spawnCoords: { f_x: number; f_z: number } | null
  ): void {
    let o_target = this.o_activeMarker;
    if (!o_target && o_spawnCoords) {
      let f_bestDist = 2.0;
      if (this.is_spawnsPaused) {
      return;
    }
    for (const o_marker of this.a_placedMarkers) {
        const f_dist = Math.hypot(
          o_marker.position.x - o_spawnCoords.f_x,
          o_marker.position.z - o_spawnCoords.f_z
        );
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
  }

  private createSpawnMarkerMesh(o_scene: Scene): Mesh {
    const o_mesh = MeshBuilder.CreateCylinder(
      'event_spawn_marker',
      { diameter: 1.1, height: 0.08, tessellation: 24 },
      o_scene
    );
    const o_mat = new StandardMaterial('event_spawn_marker_mat', o_scene);
    o_mat.diffuseColor = new Color3(0.35, 0.95, 0.8);
    o_mat.emissiveColor = new Color3(0.25, 0.85, 0.7);
    o_mat.alpha = 0.9;
    o_mesh.material = o_mat;
    o_mesh.isPickable = false;

    const o_ringMat = new StandardMaterial('event_spawn_ring_mat', o_scene);
    o_ringMat.diffuseColor = new Color3(0.45, 0.88, 1.0);
    o_ringMat.emissiveColor = new Color3(0.3, 0.75, 0.95);
    o_ringMat.alpha = 0.85;

    const a_rings = [
      { s_name: 'event_spawn_inner_ring', f_diameter: 2.0, f_thickness: 0.14, i_tess: 32 },
      { s_name: 'event_spawn_outer_ring', f_diameter: 3.1, f_thickness: 0.14, i_tess: 32 },
      { s_name: 'event_spawn_third_ring', f_diameter: 4.2, f_thickness: 0.1, i_tess: 40 },
      { s_name: 'event_spawn_fourth_ring', f_diameter: 5.3, f_thickness: 0.08, i_tess: 44 },
    ];
    for (const o_cfg of a_rings) {
      const o_ring = MeshBuilder.CreateTorus(
        o_cfg.s_name,
        { diameter: o_cfg.f_diameter, thickness: o_cfg.f_thickness, tessellation: o_cfg.i_tess },
        o_scene
      );
      o_ring.material = o_ringMat;
      o_ring.isPickable = false;
      o_ring.parent = o_mesh;
    }
    o_mesh.setEnabled(false);
    return o_mesh;
  }

  private createSpawnRadiusMesh(o_scene: Scene): Mesh {
    const o_mesh = MeshBuilder.CreateTorus(
      'event_spawn_radius_ring',
      { diameter: 2, thickness: 0.08, tessellation: 48 },
      o_scene
    );
    const o_mat = new StandardMaterial('event_spawn_radius_mat', o_scene);
    o_mat.diffuseColor = new Color3(0.35, 0.9, 0.55);
    o_mat.emissiveColor = new Color3(0.2, 0.7, 0.4);
    o_mat.alpha = 0.75;
    o_mesh.material = o_mat;
    o_mesh.isPickable = false;
    o_mesh.setEnabled(false);
    return o_mesh;
  }
}

