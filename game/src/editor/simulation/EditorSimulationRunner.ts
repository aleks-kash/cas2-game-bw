import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { HeroController } from '../../hero/HeroController';
import { MapLayout } from '../../map/MapLayout';
import { MapWorld } from '../../map/MapWorld';
import { TowerCombatManager } from '../../map/TowerCombatManager';
import { FootmanView } from '../../mob/FootmanView';
import { ISimulatedEntity, MobSimulationSystem } from '../../mob/MobSimulationSystem';
import { DevModeController } from '../controllers/DevModeController';
import { FloatingDamageManager } from '../visuals/FloatingDamageManager';
import { MobSimulationController } from './MobSimulationController';
import { PlacedEntityManager } from './PlacedEntityManager';

export interface IEditorSimulationRunnerDeps {
  readonly o_scene: Scene;
  readonly o_layout: MapLayout;
  readonly o_heroRef: HeroController;
  readonly o_mapWorld: MapWorld;
  readonly o_towerCombatManager: TowerCombatManager;
  readonly o_floatingDamageManager: FloatingDamageManager;
  readonly o_mobSimulation: MobSimulationController;
  readonly o_entityManager: PlacedEntityManager;
  readonly o_devModeController: DevModeController;
  readonly o_entitySelectRingMesh: Mesh;
  readonly fn_isEntityEditorOpen: () => boolean;
}

/**
 * Запускает цикл симуляции мобов, боя башен и отладочной визуализации в режиме редактора.
 */
export class EditorSimulationRunner {
  private readonly o_mobSimulationSystem = new MobSimulationSystem();
  private readonly o_deps: IEditorSimulationRunnerDeps;
  private f_heroHp: number | null = null;

  public constructor(o_deps: IEditorSimulationRunnerDeps) {
    this.o_deps = o_deps;
  }

  public update(f_deltaSeconds: number): void {
    const o_d = this.o_deps;
    const o_simRes = this.o_mobSimulationSystem.update(f_deltaSeconds, {
      o_layout: o_d.o_layout,
      o_heroRef: o_d.o_heroRef,
      o_mapWorld: o_d.o_mapWorld,
      o_towerCombatManager: o_d.o_towerCombatManager,
      o_floatingDamageManager: o_d.o_floatingDamageManager,
      a_placedEntities: o_d.o_entityManager.a_entities as unknown as ISimulatedEntity[],
      f_heroHp: this.f_heroHp,
      is_showMobHealthBar: o_d.o_devModeController.is_showMobHealthBar,
      is_showDamageNumbers: o_d.o_devModeController.is_showDamageNumbers,
      is_showHitboxes: o_d.o_devModeController.is_showHitboxes,
      fn_onEntityRemoved: (i_k: number): void => {
        o_d.o_entityManager.handleEntityRemoved(i_k);
      },
    });
    this.f_heroHp = o_simRes.f_heroHp;
    const { f_dt, f_heroX, f_heroZ, f_heroRadius, f_mobRadius, f_mobVisionRadius, a_staticObs } = o_simRes;

    o_d.o_mobSimulation.updateCollisionDebugRings(
      o_d.o_scene,
      o_d.fn_isEntityEditorOpen() || o_d.o_devModeController.is_showHitboxes,
      f_heroX,
      f_heroZ,
      f_heroRadius,
      f_mobRadius,
      o_d.o_entityManager.a_entities,
      a_staticObs
    );
    o_d.o_mobSimulation.updateSelectedMobDebug(
      o_d.o_scene,
      o_d.fn_isEntityEditorOpen(),
      o_d.o_entityManager.i_selectedIdx,
      o_d.o_entityManager.a_entities,
      o_d.o_entitySelectRingMesh
    );

    o_d.o_floatingDamageManager.update(f_dt);
    o_d.o_towerCombatManager.updateDebris(f_dt);

    const is_showIndividualVision =
      o_d.o_devModeController.is_showMobVision && o_d.o_devModeController.sid_visionMode === 'individual';
    for (const o_ent of o_d.o_entityManager.a_entities) {
      if (o_ent.o_view instanceof FootmanView) {
        o_ent.o_view.setVisionArea(is_showIndividualVision, f_mobVisionRadius);
      }
    }
  }

  public getMobVisionCircles(): {
    f_x: number;
    f_z: number;
    f_radius: number;
    sid_team: string;
    o_color: { f_r: number; f_g: number; f_b: number };
  }[] {
    return this.o_deps.o_mobSimulation.getMobVisionCircles(
      this.o_deps.o_devModeController.is_showMobVision,
      this.o_deps.o_layout,
      this.o_deps.o_entityManager.a_entities
    );
  }

  public getImpassableEntityObstacles(): { f_x: number; f_z: number; f_radius: number }[] {
    return this.o_deps.o_mobSimulation.getImpassableEntityObstacles(
      this.o_deps.o_layout,
      this.o_deps.o_entityManager.a_entities
    );
  }
}

