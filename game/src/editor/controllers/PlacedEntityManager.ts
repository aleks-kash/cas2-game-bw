import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { HeroView } from '../../hero/HeroView';
import { SelectableRegistry } from '../../input/SelectableRegistry';
import { MapLayout } from '../../map/MapLayout';
import { FootmanView } from '../../mob/FootmanView';
import { ISpawnedMobEntity, spawnMobsAtConfig } from '../../mob/MobSpawner';
import { ISpawnPointConfig, ISpawnPointWaypoint } from '../overlays/EventEditorOverlay';
import { PlacedEntityInspectorOverlay } from '../overlays/PlacedEntityInspectorOverlay';

export interface IPlacedEntity {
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
}

/**
 * Управляет размещёнными на карте сущностями (героями и пехотинцами), их выделением и спавном.
 */
export class PlacedEntityManager {
  public readonly a_entities: IPlacedEntity[] = [];
  public i_selectedIdx: number = -1;

  private readonly o_scene: Scene;
  private readonly o_layout: MapLayout;
  private readonly o_selectRingMesh: Mesh;
  private readonly o_inspector: PlacedEntityInspectorOverlay;
  private readonly o_registry?: SelectableRegistry;

  public constructor(
    o_scene: Scene,
    o_layout: MapLayout,
    o_selectRingMesh: Mesh,
    o_inspector: PlacedEntityInspectorOverlay,
    o_registry?: SelectableRegistry
  ) {
    this.o_scene = o_scene;
    this.o_layout = o_layout;
    this.o_selectRingMesh = o_selectRingMesh;
    this.o_inspector = o_inspector;
    this.o_registry = o_registry;
  }

  public placeEntityAt(sid_kind: 'hero' | 'footman', sid_team: string, f_x: number, f_z: number): void {
    const o_teamColor = this.o_layout.getTeamColor(sid_team);
    if (sid_kind === 'hero') {
      const o_hero = new HeroView(this.o_scene, f_x, f_z, 0, o_teamColor);
      const o_cfg = this.o_layout.o_data.o_heroConfig;
      if (o_cfg) {
        o_hero.setScale(o_cfg.f_width, o_cfg.f_height);
      }
      this.a_entities.push({ sid_kind: 'hero', sid_team, f_x, f_z, o_view: o_hero });
      const o_entRef = this.a_entities[this.a_entities.length - 1];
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
      return;
    }

    const o_footman = new FootmanView(this.o_scene, f_x, f_z, 0, o_teamColor);
    const o_cfg = this.o_layout.o_data.o_footmanConfig;
    if (o_cfg) {
      o_footman.setScale(o_cfg.f_width, o_cfg.f_height);
    }
    this.a_entities.push({ sid_kind: 'footman', sid_team, f_x, f_z, o_view: o_footman });
    const o_entRef = this.a_entities[this.a_entities.length - 1];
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

  public selectAt(f_x: number, f_z: number): void {
    let i_bestIdx = -1;
    let f_bestDist = 2.4;
    for (let i_idx = 0; i_idx < this.a_entities.length; i_idx++) {
      const o_ent = this.a_entities[i_idx];
      const f_dist = Math.hypot(f_x - o_ent.f_x, f_z - o_ent.f_z);
      if (f_dist < f_bestDist) {
        f_bestDist = f_dist;
        i_bestIdx = i_idx;
      }
    }
    if (i_bestIdx < 0) {
      this.clearSelection();
      return;
    }
    this.i_selectedIdx = i_bestIdx;
    const o_sel = this.a_entities[i_bestIdx];
    this.o_selectRingMesh.position.set(o_sel.f_x, 0.16, o_sel.f_z);
    this.o_selectRingMesh.setEnabled(true);
    this.o_inspector.show(o_sel.sid_kind === 'hero' ? 'Герой' : 'Пехотинец', o_sel.sid_team);
  }

  public clearSelection(): void {
    this.i_selectedIdx = -1;
    this.o_selectRingMesh.setEnabled(false);
    this.o_inspector.hide();
  }

  public changeSelectedTeam(sid_team: string): void {
    const o_sel = this.a_entities[this.i_selectedIdx];
    if (!o_sel) {
      return;
    }
    o_sel.sid_team = sid_team;
    o_sel.o_view.setTeamColor(this.o_layout.getTeamColor(sid_team));
    this.o_inspector.syncTeam(sid_team);
  }

  public deleteSelected(): void {
    const o_sel = this.a_entities[this.i_selectedIdx];
    if (!o_sel) {
      return;
    }
    o_sel.o_view.dispose();
    this.a_entities.splice(this.i_selectedIdx, 1);
    this.clearSelection();
  }

  public handleEntityRemoved(i_removedIdx: number): void {
    if (this.i_selectedIdx === i_removedIdx) {
      this.clearSelection();
    } else if (this.i_selectedIdx > i_removedIdx) {
      this.i_selectedIdx -= 1;
    }
  }

  public spawnMobsAtMarker(
    o_marker: Mesh,
    a_spawns: readonly ISpawnPointConfig[],
    is_showMobHealthBar: boolean
  ): void {
    let o_bestCfg: ISpawnPointConfig | null = null;
    let f_bestDist = 2.0;
    for (const o_pt of a_spawns) {
      const f_dist = Math.hypot(o_pt.f_x - o_marker.position.x, o_pt.f_z - o_marker.position.z);
      if (f_dist < f_bestDist) {
        f_bestDist = f_dist;
        o_bestCfg = o_pt;
      }
    }
    if (!o_bestCfg) {
      return;
    }
    spawnMobsAtConfig(
      this.o_scene,
      this.o_layout,
      o_bestCfg,
      this.a_entities as unknown as ISpawnedMobEntity[],
      is_showMobHealthBar,
      this.o_registry
    );
  }

  public dispose(): void {
    for (const o_ent of this.a_entities) {
      o_ent.o_view.dispose();
    }
    this.a_entities.length = 0;
    this.i_selectedIdx = -1;
  }
}

