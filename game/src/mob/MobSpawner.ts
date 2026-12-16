import { Scene } from '@babylonjs/core/scene';
import { SelectableRegistry } from '../input/SelectableRegistry';
import { MapLayout } from '../map/MapLayout';
import { FootmanView } from './FootmanView';

export interface IMobSpawnEntry {
  sid_id: string;
  text_name?: string;
  i_count?: number;
}

export interface IMobSpawnConfig {
  f_x: number;
  f_z: number;
  sid_team?: string;
  sid_action?: string;
  a_waypoints?: { f_x: number; f_z: number }[];
  f_waypointRadius?: number;
  a_mobs: IMobSpawnEntry[];
}

export interface ISpawnedMobEntity {
  sid_kind: 'footman' | 'hero';
  sid_team: string;
  f_x: number;
  f_z: number;
  o_view: FootmanView;
  a_waypoints?: { f_x: number; f_z: number }[];
  i_waypointIdx?: number;
  f_waypointRadius?: number;
}

/**
 * Спавнит мобов согласно конфигурации точки спавна, подбирая свободные места вокруг неё.
 * Используется как в игре, так и в редакторе.
 */
export function spawnMobsAtConfig(
  o_scene: Scene,
  o_layout: MapLayout,
  o_spawnCfg: IMobSpawnConfig,
  a_entities: ISpawnedMobEntity[],
  is_showHealthBar: boolean,
  o_registry?: SelectableRegistry
): void {
  if (o_spawnCfg.a_mobs.length === 0) {
    return;
  }

  const sid_team = o_spawnCfg.sid_team ?? 'sid_neutral';
  const o_teamColor =
    sid_team === 'sid_neutral'
      ? { f_r: 0.55, f_g: 0.35, f_b: 0.17 }
      : o_layout.getTeamColor(sid_team);
  const o_footCfg = o_layout.o_data.o_footmanConfig;
  const f_minSpacing = 1.6;

  const fn_isFreeSpot = (f_px: number, f_pz: number): boolean => {
    for (const o_ent of a_entities) {
      if (Math.hypot(o_ent.f_x - f_px, o_ent.f_z - f_pz) < f_minSpacing) {
        return false;
      }
    }
    return true;
  };

  const fn_findFreeSpot = (): { f_x: number; f_z: number } => {
    if (fn_isFreeSpot(o_spawnCfg.f_x, o_spawnCfg.f_z)) {
      return { f_x: o_spawnCfg.f_x, f_z: o_spawnCfg.f_z };
    }
    for (let i_ring = 1; i_ring <= 8; i_ring++) {
      const f_r = i_ring * f_minSpacing;
      const i_steps = 6 * i_ring;
      for (let i_step = 0; i_step < i_steps; i_step++) {
        const f_ang = (i_step / i_steps) * Math.PI * 2;
        const f_cx = o_spawnCfg.f_x + Math.cos(f_ang) * f_r;
        const f_cz = o_spawnCfg.f_z + Math.sin(f_ang) * f_r;
        if (fn_isFreeSpot(f_cx, f_cz)) {
          return { f_x: f_cx, f_z: f_cz };
        }
      }
    }
    return { f_x: o_spawnCfg.f_x, f_z: o_spawnCfg.f_z };
  };

  for (const o_mob of o_spawnCfg.a_mobs) {
    const i_count = Math.max(1, o_mob.i_count || 1);
    for (let i_idx = 0; i_idx < i_count; i_idx++) {
      const { f_x, f_z } = fn_findFreeSpot();

      const o_foot = new FootmanView(o_scene, f_x, f_z, 0, o_teamColor);
      if (o_footCfg) {
        o_foot.setScale(o_footCfg.f_width, o_footCfg.f_height);
      }
      if (is_showHealthBar) {
        o_foot.setHealthBarVisible(true, 1);
      }
      const a_waypoints =
        o_spawnCfg.sid_action !== 'none' &&
        o_spawnCfg.a_waypoints &&
        o_spawnCfg.a_waypoints.length > 0
          ? o_spawnCfg.a_waypoints.map((o_wp) => ({ f_x: o_wp.f_x, f_z: o_wp.f_z }))
          : undefined;
      const sid_kind: 'footman' | 'hero' = o_mob.sid_id === 'hero' ? 'hero' : 'footman';
      const o_entRef: ISpawnedMobEntity = {
        sid_kind,
        sid_team,
        f_x,
        f_z,
        o_view: o_foot,
        a_waypoints,
        i_waypointIdx: a_waypoints ? 0 : undefined,
        f_waypointRadius: o_spawnCfg.f_waypointRadius,
      };
      a_entities.push(o_entRef);
      o_registry?.register({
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

