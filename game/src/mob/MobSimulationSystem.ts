import { SpatialHashGrid } from '../core/SpatialHashGrid';
import { HeroController } from '../hero/HeroController';
import { HeroView } from '../hero/HeroView';
import { ObstaclePathfinder } from '../hero/ObstaclePathfinder';
import { MapLayout } from '../map/MapLayout';
import { MapWorld } from '../map/MapWorld';
import { ITowerMobTarget, TowerCombatManager } from '../map/TowerCombatManager';
import { FootmanView } from './FootmanView';
import { MobWaypointHelper } from './MobWaypointHelper';

export interface IFloatingDamageSink {
  spawnDamageNumber(f_x: number, f_y: number, f_z: number, i_amount: number): void;
}

export interface ISimulatedEntity {
  sid_kind: 'footman' | 'hero';
  sid_team: string;
  f_x: number;
  f_z: number;
  o_view: FootmanView | HeroView;
  a_waypoints?: { f_x: number; f_z: number }[];
  i_waypointIdx?: number;
  f_waypointRadius?: number;
  f_hp?: number;
  f_maxHp?: number;
  f_attackTimer?: number;
  f_deathTimer?: number;
  f_stuckSeconds?: number;
  f_stuckAnchorX?: number;
  f_stuckAnchorZ?: number;
  f_stuckPauseTimer?: number;
  i_pathComputedIdx?: number;
  i_avoidSide?: number;
  f_smoothDirX?: number;
  f_smoothDirZ?: number;
}

export interface IMobSimulationContext {
  o_layout: MapLayout;
  o_heroRef: HeroController;
  o_mapWorld: MapWorld;
  o_towerCombatManager: TowerCombatManager;
  o_floatingDamageManager?: IFloatingDamageSink;
  a_placedEntities: ISimulatedEntity[];
  f_heroHp: number | null;
  is_showMobHealthBar: boolean;
  is_showDamageNumbers: boolean;
  is_showHitboxes: boolean;
  fn_onEntityRemoved?: (i_removedIdx: number) => void;
  fn_onTeamDefeated?: (sid_team: string) => void;
}

export interface IMobSimulationStepResult {
  f_dt: number;
  f_heroHp: number | null;
  f_heroX: number;
  f_heroZ: number;
  f_heroRadius: number;
  f_mobRadius: number;
  f_mobVisionRadius: number;
  a_staticObs: { f_x: number; f_z: number; f_radius: number }[];
}

/**
 * Управляет симуляцией ИИ, движения, боя и смерти мобов.
 * Используется как в игре, так и в редакторе.
 */
export class MobSimulationSystem {
  private readonly o_mobGrid = new SpatialHashGrid<number>(8);
  private readonly o_staticGrid = new SpatialHashGrid<{ f_x: number; f_z: number; f_radius: number }>(8);
  private readonly a_mobQueryBuf: number[] = [];
  private readonly a_staticQueryBuf: { f_x: number; f_z: number; f_radius: number }[] = [];
  private a_lastStaticObs: readonly { f_x: number; f_z: number; f_radius: number }[] | null = null;
  private i_lastStaticObsLen = -1;
  private f_heroAttackCooldown = 0;
  private readonly o_heroCombatTarget: ITowerMobTarget = {
    sid_team: 'sid_blue',
    f_x: 0,
    f_z: 0,
    f_hp: 0,
    f_maxHp: 500,
  };

  private rebuildStaticGridIfNeeded(
    a_staticObs: readonly { f_x: number; f_z: number; f_radius: number }[]
  ): void {
    if (a_staticObs === this.a_lastStaticObs && a_staticObs.length === this.i_lastStaticObsLen) {
      return;
    }
    this.a_lastStaticObs = a_staticObs;
    this.i_lastStaticObsLen = a_staticObs.length;
    this.o_staticGrid.clear();
    for (let i_k = 0; i_k < a_staticObs.length; i_k += 1) {
      const o_obs = a_staticObs[i_k];
      this.o_staticGrid.insert(o_obs.f_x, o_obs.f_z, o_obs.f_radius, o_obs);
    }
  }

  private computeLookAheadWeight(
    f_entX: number,
    f_entZ: number,
    f_dirX: number,
    f_dirZ: number,
    f_perpX: number,
    f_perpZ: number,
    f_lookAhead: number,
    f_mobRadius: number,
    f_obsX: number,
    f_obsZ: number,
    f_obsRadius: number
  ): number {
    const f_toObsX = f_obsX - f_entX;
    const f_toObsZ = f_obsZ - f_entZ;
    const f_proj = f_toObsX * f_dirX + f_toObsZ * f_dirZ;
    if (f_proj <= 0 || f_proj > f_lookAhead + f_obsRadius) {
      return 0;
    }
    const f_sideOffset = f_toObsX * f_perpX + f_toObsZ * f_perpZ;
    const f_clearance = f_mobRadius + f_obsRadius + 0.3;
    if (Math.abs(f_sideOffset) >= f_clearance) {
      return 0;
    }
    const f_weight = 1 - f_proj / (f_lookAhead + f_obsRadius);
    return f_sideOffset >= 0 ? f_weight : -f_weight;
  }

  public update(f_deltaSeconds: number, o_ctx: IMobSimulationContext): IMobSimulationStepResult {
    const f_dt = Math.min(Math.max(f_deltaSeconds, 0), 0.05);
    const o_footCfg = o_ctx.o_layout.o_data.o_footmanConfig;
    const f_speed = o_footCfg?.f_moveSpeed ?? 6.5;
    const is_blockedByObs = o_footCfg?.is_blockedByObstacles ?? true;
    const f_mobRadius = 0.95 * (o_footCfg?.f_width ?? 0.9);
    const is_heroImpassable = o_ctx.o_layout.o_data.o_heroConfig?.is_impassable ?? true;
    const f_heroX = o_ctx.o_heroRef.getPosX();
    const f_heroZ = o_ctx.o_heroRef.getPosZ();
    const f_heroRadius = 0.55;
    const i_heroMaxHp = o_ctx.o_layout.o_data.o_heroConfig?.i_maxHp ?? 500;
    if (o_ctx.f_heroHp === null) {
      o_ctx.f_heroHp = i_heroMaxHp;
    }
    const f_mobVisionRadius = o_footCfg?.f_visionRadius ?? 12;
    const i_mobDamage = o_footCfg?.i_damage ?? 12;
    const f_mobAttackCooldown = o_footCfg?.f_attackCooldown ?? 1.0;
    const i_mobMaxHp = o_footCfg?.i_maxHp ?? 120;
    const f_attackRange = 2.4;
    const a_staticObs =
      is_blockedByObs || o_ctx.is_showHitboxes ? o_ctx.o_layout.getImpassableObstacles() : [];

    this.rebuildStaticGridIfNeeded(a_staticObs);
    this.o_mobGrid.clear();
    for (let i_i = 0; i_i < o_ctx.a_placedEntities.length; i_i += 1) {
      const o_ent = o_ctx.a_placedEntities[i_i];
      if ((o_ent.f_hp ?? i_mobMaxHp) > 0) {
        this.o_mobGrid.insert(o_ent.f_x, o_ent.f_z, f_mobRadius, i_i);
      }
    }

    const f_minMobDist = f_mobRadius * 2;
    const f_minMobDistSq = f_minMobDist * f_minMobDist;
    const i_maxPathfindsPerFrame = 3;
    let i_pathfindsThisFrame = 0;

    for (let i_i = 0; i_i < o_ctx.a_placedEntities.length; i_i++) {
      const o_ent = o_ctx.a_placedEntities[i_i];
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
      if (o_ent.f_stuckPauseTimer !== undefined && o_ent.f_stuckPauseTimer > 0) {
        o_ent.f_stuckPauseTimer = Math.max(0, o_ent.f_stuckPauseTimer - f_dt);
      }

      // Check for closest enemy mob, enemy tower, or enemy hero within vision radius
      let f_enemyX = 0;
      let f_enemyZ = 0;
      let f_enemyDist = f_mobVisionRadius + 0.001;
      let f_enemyDistSq = f_enemyDist * f_enemyDist;
      let i_enemyMobIdx = -1;
      let i_enemyTowerIdx = -1;
      let is_enemyHero = false;

      if (o_ent.sid_team !== 'sid_blue' && o_ctx.f_heroHp > 0) {
        const f_hdx = f_heroX - o_ent.f_x;
        const f_hdz = f_heroZ - o_ent.f_z;
        const f_hdSq = f_hdx * f_hdx + f_hdz * f_hdz;
        if (f_hdSq < f_enemyDistSq) {
          f_enemyDistSq = f_hdSq;
          f_enemyX = f_heroX;
          f_enemyZ = f_heroZ;
          is_enemyHero = true;
        }
      }

      this.o_mobGrid.queryRadius(o_ent.f_x, o_ent.f_z, f_mobVisionRadius, this.a_mobQueryBuf);
      for (let i_q = 0; i_q < this.a_mobQueryBuf.length; i_q += 1) {
        const i_j = this.a_mobQueryBuf[i_q];
        if (i_j === i_i) {
          continue;
        }
        const o_other = o_ctx.a_placedEntities[i_j];
        if (o_other.sid_team === o_ent.sid_team || (o_other.f_hp ?? i_mobMaxHp) <= 0) {
          continue;
        }
        const f_mdx = o_other.f_x - o_ent.f_x;
        const f_mdz = o_other.f_z - o_ent.f_z;
        const f_mdSq = f_mdx * f_mdx + f_mdz * f_mdz;
        if (f_mdSq < f_enemyDistSq) {
          f_enemyDistSq = f_mdSq;
          f_enemyX = o_other.f_x;
          f_enemyZ = o_other.f_z;
          i_enemyMobIdx = i_j;
          i_enemyTowerIdx = -1;
          is_enemyHero = false;
        }
      }

      const a_towers = o_ctx.o_layout.o_data.a_towers;
      const sid_mobTeam = o_ent.sid_team.startsWith('sid_')
        ? o_ent.sid_team
        : `sid_${o_ent.sid_team}`;
      for (let i_t = 0; i_t < a_towers.length; i_t++) {
        const o_tower = a_towers[i_t];
        const sid_towerTeam = o_tower.sid_team.startsWith('sid_')
          ? o_tower.sid_team
          : `sid_${o_tower.sid_team}`;
        if (sid_towerTeam === sid_mobTeam) {
          continue;
        }
        const f_tdx = o_tower.o_position.f_x - o_ent.f_x;
        const f_tdz = o_tower.o_position.f_z - o_ent.f_z;
        const f_tdSq = f_tdx * f_tdx + f_tdz * f_tdz;
        if (f_tdSq < f_enemyDistSq) {
          f_enemyDistSq = f_tdSq;
          f_enemyX = o_tower.o_position.f_x;
          f_enemyZ = o_tower.o_position.f_z;
          i_enemyTowerIdx = i_t;
          i_enemyMobIdx = -1;
          is_enemyHero = false;
        }
      }
      if (is_enemyHero || i_enemyMobIdx >= 0 || i_enemyTowerIdx >= 0) {
        f_enemyDist = Math.sqrt(f_enemyDistSq);
      }

      let f_targetX = 0;
      let f_targetZ = 0;
      let f_dx = 0;
      let f_dz = 0;
      let f_dist = 0;
      let is_followingWaypoint = false;

      if (is_enemyHero || i_enemyMobIdx >= 0 || i_enemyTowerIdx >= 0) {
        let f_effectiveRange = f_attackRange;
        if (i_enemyTowerIdx >= 0) {
          const o_t = a_towers[i_enemyTowerIdx];
          const is_focusar = o_t.sid_kind === 'focusar';
          const o_defaultScale = is_focusar
            ? o_ctx.o_layout.o_data.o_objectScales?.o_focusar
            : o_ctx.o_layout.o_data.o_objectScales?.o_tower;
          const f_towerW = o_t.o_customScale?.f_width ?? o_defaultScale?.f_width ?? 1.0;
          const f_colR =
            o_t.o_customScale?.f_collisionRadius ??
            o_defaultScale?.f_collisionRadius ??
            (is_focusar ? 2.6 : 2.2) * f_towerW;
          f_effectiveRange = f_attackRange + f_colR + f_mobRadius;
        }
        if (f_enemyDist <= f_effectiveRange) {
          if ((o_ent.f_attackTimer ?? 0) <= 0) {
            o_ent.f_attackTimer = f_mobAttackCooldown;
            if (is_enemyHero) {
              o_ctx.f_heroHp = Math.max(0, o_ctx.f_heroHp - i_mobDamage);
              o_ctx.o_heroRef.setHealthBarVisible(o_ctx.is_showMobHealthBar, o_ctx.f_heroHp / i_heroMaxHp);
              if (o_ctx.is_showDamageNumbers) {
                o_ctx.o_floatingDamageManager?.spawnDamageNumber(f_heroX, 4.3, f_heroZ, i_mobDamage);
              }
            } else if (i_enemyMobIdx >= 0) {
              const o_targetMob = o_ctx.a_placedEntities[i_enemyMobIdx];
              const f_max = o_targetMob.f_maxHp ?? i_mobMaxHp;
              o_targetMob.f_hp = Math.max(0, (o_targetMob.f_hp ?? f_max) - i_mobDamage);
              if (o_targetMob.o_view instanceof FootmanView) {
                o_targetMob.o_view.setHealthBarVisible(o_ctx.is_showMobHealthBar, o_targetMob.f_hp / f_max);
              }
              if (o_ctx.is_showDamageNumbers) {
                o_ctx.o_floatingDamageManager?.spawnDamageNumber(
                  o_targetMob.f_x,
                  2.8,
                  o_targetMob.f_z,
                  i_mobDamage
                );
              }
            } else if (i_enemyTowerIdx >= 0) {
              const o_tower = a_towers[i_enemyTowerIdx];
              const o_tState = o_ctx.o_towerCombatManager.getOrCreateState(o_tower);
              o_tState.f_hp = Math.max(0, o_tState.f_hp - i_mobDamage);
              o_ctx.o_towerCombatManager.updateHealthBarVisual(o_tower, o_tState, o_ctx.is_showMobHealthBar);
              if (o_ctx.is_showDamageNumbers) {
                const is_focusar = o_tower.sid_kind === 'focusar';
                const f_towerH =
                  o_tower.o_customScale?.f_height ??
                  (is_focusar
                    ? o_ctx.o_layout.o_data.o_objectScales?.o_focusar?.f_height
                    : o_ctx.o_layout.o_data.o_objectScales?.o_tower?.f_height) ??
                  1;
                o_ctx.o_floatingDamageManager?.spawnDamageNumber(
                  o_tower.o_position.f_x,
                  (is_focusar ? 13.0 : 11.5) * f_towerH + 2.2,
                  o_tower.o_position.f_z,
                  i_mobDamage
                );
              }
              if (o_tState.f_hp <= 0) {
                this.handleBuildingDestroyed(o_tower, o_ctx);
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
        if ((o_ent.f_stuckPauseTimer ?? 0) > 0) {
          continue;
        }
        const o_wp = o_ent.a_waypoints[o_ent.i_waypointIdx];
        if (
          is_blockedByObs &&
          o_ent.i_pathComputedIdx !== o_ent.i_waypointIdx &&
          i_pathfindsThisFrame < i_maxPathfindsPerFrame
        ) {
          o_ent.i_pathComputedIdx = o_ent.i_waypointIdx;
          i_pathfindsThisFrame += 1;
          const a_subPath = ObstaclePathfinder.findPath(
            o_ent.f_x,
            o_ent.f_z,
            o_wp.f_x,
            o_wp.f_z,
            a_staticObs
          );
          if (a_subPath.length > 1) {
            const a_inserted: { f_x: number; f_z: number }[] = a_subPath.map((o_pt) => ({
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
        if (
          MobWaypointHelper.isWaypointReached(
            o_ent.f_x,
            o_ent.f_z,
            f_dist,
            o_ent.a_waypoints,
            o_ent.i_waypointIdx,
            o_ent.f_waypointRadius
          )
        ) {
          o_ent.i_waypointIdx += 1;
          MobWaypointHelper.resetStuckState(o_ent);
          continue;
        }
        is_followingWaypoint = true;
      }
      const f_step = Math.min(f_dist, f_speed * f_dt);
      let f_dirX = f_dist > 0.0001 ? f_dx / f_dist : 0;
      let f_dirZ = f_dist > 0.0001 ? f_dz / f_dist : 0;
      if (
        is_followingWaypoint &&
        o_ent.a_waypoints &&
        o_ent.i_waypointIdx !== undefined
      ) {
        const o_seekDir = MobWaypointHelper.computeWaypointSeekDirection(
          o_ent.f_x,
          o_ent.f_z,
          f_dx,
          f_dz,
          f_dist,
          o_ent.a_waypoints,
          o_ent.i_waypointIdx,
          o_ent.f_waypointRadius
        );
        f_dirX = o_seekDir.f_dirX;
        f_dirZ = o_seekDir.f_dirZ;
      }

      // Proactive look-ahead steering around hero and other mobs
      let f_steerX = f_dirX;
      let f_steerZ = f_dirZ;
      const f_lookAhead = f_mobRadius * 4.5;
      const f_perpX = -f_dirZ;
      const f_perpZ = f_dirX;
      let f_leftBlock = 0;
      let f_rightBlock = 0;

      if (is_heroImpassable) {
        const f_w = this.computeLookAheadWeight(
          o_ent.f_x,
          o_ent.f_z,
          f_dirX,
          f_dirZ,
          f_perpX,
          f_perpZ,
          f_lookAhead,
          f_mobRadius,
          f_heroX,
          f_heroZ,
          f_heroRadius
        );
        if (f_w > 0) {
          f_rightBlock += f_w;
        } else if (f_w < 0) {
          f_leftBlock -= f_w;
        }
      }
      this.o_mobGrid.queryRadius(o_ent.f_x, o_ent.f_z, f_lookAhead + f_mobRadius, this.a_mobQueryBuf);
      for (let i_q = 0; i_q < this.a_mobQueryBuf.length; i_q += 1) {
        const i_j = this.a_mobQueryBuf[i_q];
        if (i_i === i_j) {
          continue;
        }
        const o_other = o_ctx.a_placedEntities[i_j];
        let f_w = this.computeLookAheadWeight(
          o_ent.f_x,
          o_ent.f_z,
          f_dirX,
          f_dirZ,
          f_perpX,
          f_perpZ,
          f_lookAhead,
          f_mobRadius,
          o_other.f_x,
          o_other.f_z,
          f_mobRadius
        );
        if (o_other.sid_team === o_ent.sid_team) {
          const is_forwardPriority =
            (o_ent.i_waypointIdx ?? 0) > (o_other.i_waypointIdx ?? 0);
          f_w *= is_forwardPriority ? 0.25 : 0.55;
        }
        if (f_w > 0) {
          f_rightBlock += f_w;
        } else if (f_w < 0) {
          f_leftBlock -= f_w;
        }
      }
      if (a_staticObs.length > 0) {
        this.o_staticGrid.queryRadius(
          o_ent.f_x,
          o_ent.f_z,
          f_lookAhead + f_mobRadius,
          this.a_staticQueryBuf
        );
        for (let i_k = 0; i_k < this.a_staticQueryBuf.length; i_k += 1) {
          const o_obs = this.a_staticQueryBuf[i_k];
          const f_w = this.computeLookAheadWeight(
            o_ent.f_x,
            o_ent.f_z,
            f_dirX,
            f_dirZ,
            f_perpX,
            f_perpZ,
            f_lookAhead,
            f_mobRadius,
            o_obs.f_x,
            o_obs.f_z,
            o_obs.f_radius
          );
          if (f_w > 0) {
            f_rightBlock += f_w;
          } else if (f_w < 0) {
            f_leftBlock -= f_w;
          }
        }
      }

      const is_nearFinal =
        o_ent.a_waypoints !== undefined &&
        o_ent.i_waypointIdx === o_ent.a_waypoints.length - 1 &&
        f_dist < f_mobRadius * 4.5;
      const is_nearIntermediate =
        is_followingWaypoint &&
        o_ent.a_waypoints !== undefined &&
        o_ent.i_waypointIdx !== undefined &&
        o_ent.i_waypointIdx < o_ent.a_waypoints.length - 1 &&
        f_dist < MobWaypointHelper.getCrowdSkipRadius(o_ent.f_waypointRadius);
      if (!is_nearFinal && (f_leftBlock > 0 || f_rightBlock > 0)) {
        if (o_ent.i_avoidSide === undefined) {
          o_ent.i_avoidSide = f_rightBlock > f_leftBlock ? -1 : 1;
        }
        const f_totalBlock = Math.min(2.5, f_leftBlock + f_rightBlock);
        const f_forwardScale = is_nearIntermediate
          ? Math.max(0.5, 1 - f_totalBlock * 0.25)
          : Math.max(0.15, 1 - f_totalBlock * 0.45);
        const f_lateralGain = is_nearIntermediate ? 0.75 : 1.5;
        f_steerX =
          f_dirX * f_forwardScale + f_perpX * o_ent.i_avoidSide * f_totalBlock * f_lateralGain;
        f_steerZ =
          f_dirZ * f_forwardScale + f_perpZ * o_ent.i_avoidSide * f_totalBlock * f_lateralGain;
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

      // Collide with other entities/mobs (using spatial grid)
      this.o_mobGrid.queryRadius(f_nextX, f_nextZ, f_minMobDist + f_step, this.a_mobQueryBuf);
      for (let i_q = 0; i_q < this.a_mobQueryBuf.length; i_q += 1) {
        const i_j = this.a_mobQueryBuf[i_q];
        if (i_i === i_j) {
          continue;
        }
        const o_other = o_ctx.a_placedEntities[i_j];
        const f_mx = f_nextX - o_other.f_x;
        const f_mz = f_nextZ - o_other.f_z;
        const f_mDistSq = f_mx * f_mx + f_mz * f_mz;
        if (f_mDistSq < f_minMobDistSq) {
          if (f_mDistSq > 0.00000001) {
            const f_mDist = Math.sqrt(f_mDistSq);
            const is_ally = o_other.sid_team === o_ent.sid_team;
            if (is_ally) {
              const is_forwardPriority =
                (o_ent.i_waypointIdx ?? 0) > (o_other.i_waypointIdx ?? 0);
              const f_pushRatio = is_forwardPriority ? 0.25 : 0.45;
              const f_overlap = (f_minMobDist - f_mDist) * f_pushRatio;
              f_nextX += (f_mx / f_mDist) * f_overlap;
              f_nextZ += (f_mz / f_mDist) * f_overlap;
            } else {
              const f_push = f_minMobDist / f_mDist;
              f_nextX = o_other.f_x + f_mx * f_push;
              f_nextZ = o_other.f_z + f_mz * f_push;
            }
            // Tangent slide around other mobs so they don't deadlock head-on
            const f_tx = -f_mz / f_mDist;
            const f_tz = f_mx / f_mDist;
            const f_sign = f_tx * f_dirX + f_tz * f_dirZ >= 0 ? 1 : -1;
            f_nextX += f_tx * f_sign * f_step * 0.5;
            f_nextZ += f_tz * f_sign * f_step * 0.5;
          } else {
            f_nextX = o_other.f_x + f_minMobDist;
          }
        }
      }

      // Collide with static obstacles (using spatial grid)
      if (a_staticObs.length > 0) {
        this.o_staticGrid.queryRadius(f_nextX, f_nextZ, f_mobRadius + f_step, this.a_staticQueryBuf);
        for (let i_k = 0; i_k < this.a_staticQueryBuf.length; i_k += 1) {
          const o_obs = this.a_staticQueryBuf[i_k];
          const f_ox = f_nextX - o_obs.f_x;
          const f_oz = f_nextZ - o_obs.f_z;
          const f_minO = f_mobRadius + o_obs.f_radius;
          const f_oDistSq = f_ox * f_ox + f_oz * f_oz;
          if (f_oDistSq < f_minO * f_minO && f_oDistSq > 0.00000001) {
            const f_oDist = Math.sqrt(f_oDistSq);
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
      }

      // Prevent moving closer into hero or other mobs so this mob cannot push them
      if (is_heroImpassable) {
        const f_minH = f_mobRadius + f_heroRadius;
        const f_newHx = f_nextX - f_heroX;
        const f_newHz = f_nextZ - f_heroZ;
        const f_newHDistSq = f_newHx * f_newHx + f_newHz * f_newHz;
        if (f_newHDistSq < f_minH * f_minH) {
          const f_curHx = o_ent.f_x - f_heroX;
          const f_curHz = o_ent.f_z - f_heroZ;
          if (f_newHDistSq < f_curHx * f_curHx + f_curHz * f_curHz) {
            f_nextX = o_ent.f_x;
            f_nextZ = o_ent.f_z;
          }
        }
      }
      for (let i_q = 0; i_q < this.a_mobQueryBuf.length; i_q += 1) {
        const i_j = this.a_mobQueryBuf[i_q];
        if (i_i === i_j) {
          continue;
        }
        const o_other = o_ctx.a_placedEntities[i_j];
        if (o_other.sid_team === o_ent.sid_team) {
          if ((o_ent.i_waypointIdx ?? 0) > (o_other.i_waypointIdx ?? 0)) {
            continue;
          }
          const f_otherDirX = o_other.f_smoothDirX ?? f_dirX;
          const f_otherDirZ = o_other.f_smoothDirZ ?? f_dirZ;
          const f_dirDot =
            (o_ent.f_smoothDirX ?? f_dirX) * f_otherDirX +
            (o_ent.f_smoothDirZ ?? f_dirZ) * f_otherDirZ;
          if (f_dirDot > 0.2) {
            continue;
          }
        }
        const f_newMx = f_nextX - o_other.f_x;
        const f_newMz = f_nextZ - o_other.f_z;
        const f_newMDistSq = f_newMx * f_newMx + f_newMz * f_newMz;
        if (f_newMDistSq < f_minMobDistSq) {
          const f_curMx = o_ent.f_x - o_other.f_x;
          const f_curMz = o_ent.f_z - o_other.f_z;
          if (f_newMDistSq < f_curMx * f_curMx + f_curMz * f_curMz) {
            f_nextX = o_ent.f_x;
            f_nextZ = o_ent.f_z;
            break;
          }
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

      if (is_followingWaypoint) {
        MobWaypointHelper.updateStuckHandling(o_ent, f_dt, f_dist);
      }
    }

    this.o_heroCombatTarget.f_x = f_heroX;
    this.o_heroCombatTarget.f_z = f_heroZ;
    this.o_heroCombatTarget.f_hp = o_ctx.f_heroHp;
    this.o_heroCombatTarget.f_maxHp = i_heroMaxHp;

    if (o_ctx.f_heroHp > 0) {
      this.f_heroAttackCooldown = Math.max(0, this.f_heroAttackCooldown - f_dt);
      if (this.f_heroAttackCooldown <= 0) {
        const o_heroCfg = o_ctx.o_layout.o_data.o_heroConfig;
        const f_heroVisionRadius = o_heroCfg?.f_visionRadius ?? 16;
        const f_heroH = o_heroCfg?.f_height ?? 1;
        let o_bestMob: ISimulatedEntity | null = null;
        let i_bestTowerIdx = -1;
        let f_bestDist = f_heroVisionRadius;

        for (const o_ent of o_ctx.a_placedEntities) {
          if ((o_ent.f_hp ?? 1) <= 0) {
            continue;
          }
          const sid_entTeam = o_ent.sid_team.startsWith('sid_')
            ? o_ent.sid_team
            : `sid_${o_ent.sid_team}`;
          if (sid_entTeam === 'sid_blue') {
            continue;
          }
          const f_dist = Math.hypot(o_ent.f_x - f_heroX, o_ent.f_z - f_heroZ);
          if (f_dist <= f_bestDist) {
            f_bestDist = f_dist;
            o_bestMob = o_ent;
            i_bestTowerIdx = -1;
          }
        }

        const a_towers = o_ctx.o_layout.o_data.a_towers;
        for (let i_t = 0; i_t < a_towers.length; i_t += 1) {
          const o_tower = a_towers[i_t];
          const sid_towerTeam = o_tower.sid_team.startsWith('sid_')
            ? o_tower.sid_team
            : `sid_${o_tower.sid_team}`;
          if (sid_towerTeam === 'sid_blue') {
            continue;
          }
          const o_tState = o_ctx.o_towerCombatManager.getOrCreateState(o_tower);
          if (o_tState.f_hp <= 0) {
            continue;
          }
          const f_dist = Math.hypot(o_tower.o_position.f_x - f_heroX, o_tower.o_position.f_z - f_heroZ);
          if (f_dist <= f_bestDist) {
            f_bestDist = f_dist;
            o_bestMob = null;
            i_bestTowerIdx = i_t;
          }
        }

        if (o_bestMob || i_bestTowerIdx >= 0) {
          const sid_spellId =
            o_heroCfg?.sid_spellId ?? o_ctx.o_layout.o_data.a_spells[0]?.sid_id ?? 'fire_ball';
          const i_damageOverride = o_heroCfg?.i_attackDamage;
          const f_startY = 2.2 * f_heroH;

          if (o_bestMob) {
            const o_targetMob = o_bestMob;
            o_ctx.o_towerCombatManager.launchSpellProjectile(
              f_heroX,
              f_startY,
              f_heroZ,
              1.4,
              o_targetMob as unknown as ITowerMobTarget,
              sid_spellId,
              i_damageOverride,
              (i_damage: number) => {
                const f_max = o_targetMob.f_maxHp ?? i_mobMaxHp;
                o_targetMob.f_hp = Math.max(0, (o_targetMob.f_hp ?? f_max) - i_damage);
                if (o_targetMob.o_view instanceof FootmanView) {
                  o_targetMob.o_view.setHealthBarVisible(
                    o_ctx.is_showMobHealthBar,
                    o_targetMob.f_hp / f_max
                  );
                }
                if (o_ctx.is_showDamageNumbers) {
                  o_ctx.o_floatingDamageManager?.spawnDamageNumber(
                    o_targetMob.f_x,
                    2.8,
                    o_targetMob.f_z,
                    i_damage
                  );
                }
              }
            );
          } else if (i_bestTowerIdx >= 0) {
            const o_targetTower = a_towers[i_bestTowerIdx];
            const o_tState = o_ctx.o_towerCombatManager.getOrCreateState(o_targetTower);
            const f_towerH =
              o_targetTower.o_customScale?.f_height ??
              o_ctx.o_layout.o_data.o_objectScales?.o_tower?.f_height ??
              1;
            const o_towerTarget: ITowerMobTarget = {
              sid_team: o_targetTower.sid_team,
              f_x: o_targetTower.o_position.f_x,
              f_z: o_targetTower.o_position.f_z,
              get f_hp(): number {
                return o_tState.f_hp;
              },
              f_maxHp: o_tState.f_maxHp,
            };
            o_ctx.o_towerCombatManager.launchSpellProjectile(
              f_heroX,
              f_startY,
              f_heroZ,
              4.0 * f_towerH,
              o_towerTarget,
              sid_spellId,
              i_damageOverride,
              (i_damage: number) => {
                o_tState.f_hp = Math.max(0, o_tState.f_hp - i_damage);
                o_ctx.o_towerCombatManager.updateHealthBarVisual(
                  o_targetTower,
                  o_tState,
                  o_ctx.is_showMobHealthBar
                );
                if (o_ctx.is_showDamageNumbers) {
                  o_ctx.o_floatingDamageManager?.spawnDamageNumber(
                    o_targetTower.o_position.f_x,
                    11.5 * f_towerH + 2.2,
                    o_targetTower.o_position.f_z,
                    i_damage
                  );
                }
                if (o_tState.f_hp <= 0) {
                  this.handleBuildingDestroyed(o_targetTower, o_ctx);
                }
              }
            );
          }
          this.f_heroAttackCooldown = 1.1;
        }
      }
    }

    const a_towerTargets: ITowerMobTarget[] = [
      ...(o_ctx.a_placedEntities as unknown as ITowerMobTarget[]),
      this.o_heroCombatTarget,
    ];
    o_ctx.o_towerCombatManager.stepTowerCombat(
      f_dt,
      a_towerTargets,
      (o_target, i_damage) => {
        if (o_target === this.o_heroCombatTarget) {
          o_ctx.f_heroHp = Math.max(0, (o_ctx.f_heroHp ?? i_heroMaxHp) - i_damage);
          this.o_heroCombatTarget.f_hp = o_ctx.f_heroHp;
          o_ctx.o_heroRef.setHealthBarVisible(
            o_ctx.is_showMobHealthBar,
            o_ctx.f_heroHp / i_heroMaxHp
          );
          if (o_ctx.is_showDamageNumbers) {
            o_ctx.o_floatingDamageManager?.spawnDamageNumber(f_heroX, 4.3, f_heroZ, i_damage);
          }
          return;
        }
        o_target.f_hp = Math.max(0, (o_target.f_hp ?? o_target.f_maxHp) - i_damage);
        if (o_ctx.is_showDamageNumbers) {
          o_ctx.o_floatingDamageManager?.spawnDamageNumber(o_target.f_x, 2.2, o_target.f_z, i_damage);
        }
      }
    );

    for (let i_k = o_ctx.a_placedEntities.length - 1; i_k >= 0; i_k--) {
      const o_dead = o_ctx.a_placedEntities[i_k];
      if ((o_dead.f_hp ?? 1) <= 0 && (o_dead.f_deathTimer ?? 0) >= 0.6) {
        o_dead.o_view.dispose();
        o_ctx.a_placedEntities.splice(i_k, 1);
        o_ctx.fn_onEntityRemoved?.(i_k);
      }
    }
    return {
      f_dt,
      f_heroHp: o_ctx.f_heroHp,
      f_heroX,
      f_heroZ,
      f_heroRadius,
      f_mobRadius,
      f_mobVisionRadius,
      a_staticObs,
    };
  }

  private normalizeTeamId(sid_team: string): string {
    return sid_team.startsWith('sid_') ? sid_team : `sid_${sid_team}`;
  }

  private handleBuildingDestroyed(
    o_tower: import('../map/MapLayout').ITowerDefinition,
    o_ctx: IMobSimulationContext
  ): void {
    const a_towers = o_ctx.o_layout.o_data.a_towers;
    const i_idx = a_towers.indexOf(o_tower);
    if (i_idx < 0) {
      return;
    }

    const o_tState = o_ctx.o_towerCombatManager.getOrCreateState(o_tower);
    o_tState.o_fill?.dispose(false, false);
    o_tState.o_bg?.dispose(false, false);
    o_ctx.o_towerCombatManager.deleteState(o_tower);
    o_ctx.o_towerCombatManager.spawnDestructionDebris(
      o_tower.o_position.f_x,
      o_tower.o_position.f_z,
      o_tower.o_color
    );
    a_towers.splice(i_idx, 1);

    if (o_tower.sid_kind === 'focusar') {
      this.triggerTeamDefeat(this.normalizeTeamId(o_tower.sid_team), o_ctx);
    }

    o_ctx.o_layout.invalidateObstacleCache();
    o_ctx.o_mapWorld.updateTowerInstancesOnly();
  }

  private triggerTeamDefeat(sid_defeatedTeam: string, o_ctx: IMobSimulationContext): void {
    // Kill all mobs belonging to the defeated team
    for (const o_ent of o_ctx.a_placedEntities) {
      const sid_entTeam = this.normalizeTeamId(o_ent.sid_team);
      if (sid_entTeam === sid_defeatedTeam && (o_ent.f_hp ?? 1) > 0) {
        o_ent.f_hp = 0;
        if (o_ent.o_view instanceof FootmanView) {
          o_ent.o_view.setHealthBarVisible(false, 0);
        }
      }
    }

    // Kill player hero if they belong to the defeated team
    if (sid_defeatedTeam === 'sid_blue' && (o_ctx.f_heroHp ?? 0) > 0) {
      o_ctx.f_heroHp = 0;
      o_ctx.o_heroRef.setHealthBarVisible(false, 0);
    }

    // Destroy all remaining buildings belonging to the defeated team
    const a_towers = o_ctx.o_layout.o_data.a_towers;
    for (let i_idx = a_towers.length - 1; i_idx >= 0; i_idx -= 1) {
      const o_otherTower = a_towers[i_idx];
      if (this.normalizeTeamId(o_otherTower.sid_team) !== sid_defeatedTeam) {
        continue;
      }
      const o_otherState = o_ctx.o_towerCombatManager.getOrCreateState(o_otherTower);
      o_otherState.o_fill?.dispose(false, false);
      o_otherState.o_bg?.dispose(false, false);
      o_ctx.o_towerCombatManager.deleteState(o_otherTower);
      o_ctx.o_towerCombatManager.spawnDestructionDebris(
        o_otherTower.o_position.f_x,
        o_otherTower.o_position.f_z,
        o_otherTower.o_color
      );
      a_towers.splice(i_idx, 1);
    }

    o_ctx.fn_onTeamDefeated?.(sid_defeatedTeam);
    window.dispatchEvent(
      new CustomEvent('team_defeated', {
        detail: { sid_team: sid_defeatedTeam },
      })
    );
  }
}
