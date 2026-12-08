import { Scene } from '@babylonjs/core/scene';
import { IHeroEntityConfig, IMapObstacle, O_DEFAULT_HERO_CONFIG } from '../map/MapLayout';
import { HeroMovement } from './HeroMovement';
import { HeroView } from './HeroView';
import { PathIndicator } from './PathIndicator';

export interface IHeroOrder {
  readonly sid_type: 'move';
  readonly f_x: number;
  readonly f_z: number;
}

/**
 * Coordinates hero movement logic, order queue, 3D mesh synchronization, and dotted path rendering.
 */
export class HeroController {
  private readonly o_movement: HeroMovement;
  private readonly o_view: HeroView;
  private readonly o_pathIndicator: PathIndicator;
  private readonly a_orderQueue: IHeroOrder[];
  private o_config: IHeroEntityConfig;

  public constructor(
    o_scene: Scene,
    f_startX: number,
    f_startZ: number,
    f_startFacing: number,
    o_initialConfig?: IHeroEntityConfig
  ) {
    this.o_movement = new HeroMovement(f_startX, f_startZ, f_startFacing);
    this.o_view = new HeroView(o_scene, f_startX, f_startZ, f_startFacing);
    this.o_pathIndicator = new PathIndicator(o_scene);
    this.a_orderQueue = [];
    this.o_config = o_initialConfig ? { ...o_initialConfig } : { ...O_DEFAULT_HERO_CONFIG };
    this.applyConfig(this.o_config);
  }

  public applyConfig(o_config: IHeroEntityConfig): void {
    this.o_config = { ...o_config };
    this.o_view.setScale(o_config.f_width, o_config.f_height);
    this.o_movement.setMoveSpeed(o_config.f_moveSpeed);
    this.o_movement.setBlockedByObstacles(o_config.is_blockedByObstacles ?? true);
  }

  public getConfig(): IHeroEntityConfig {
    return { ...this.o_config };
  }

  public commandMove(f_x: number, f_z: number, is_queued: boolean): void {
    if (!is_queued) {
      this.a_orderQueue.length = 0;
      this.o_movement.setTarget(f_x, f_z);
      return;
    }

    if (!this.o_movement.is_moving && this.a_orderQueue.length === 0) {
      this.o_movement.setTarget(f_x, f_z);
      return;
    }

    this.a_orderQueue.push({ sid_type: 'move', f_x, f_z });
  }

  public update(f_deltaSeconds: number, a_obstacles: readonly IMapObstacle[] = []): void {
    this.o_movement.update(f_deltaSeconds, a_obstacles);

    if (!this.o_movement.is_moving && this.a_orderQueue.length > 0) {
      const o_nextOrder = this.a_orderQueue.shift();
      if (o_nextOrder) {
        this.o_movement.setTarget(o_nextOrder.f_x, o_nextOrder.f_z);
      }
    }

    this.o_view.syncTransform(
      this.o_movement.f_posX,
      this.o_movement.f_posZ,
      this.o_movement.f_facing
    );
    this.o_pathIndicator.update(
      f_deltaSeconds,
      this.o_movement.f_posX,
      this.o_movement.f_posZ,
      this.o_movement.f_targetX,
      this.o_movement.f_targetZ,
      this.a_orderQueue,
      this.o_movement.is_moving
    );
  }

  public getPosX(): number {
    return this.o_movement.f_posX;
  }

  public getPosZ(): number {
    return this.o_movement.f_posZ;
  }
}
