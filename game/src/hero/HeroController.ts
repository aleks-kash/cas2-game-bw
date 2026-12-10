import { Scene } from '@babylonjs/core/scene';
import { IHeroEntityConfig, IMapObstacle, O_DEFAULT_HERO_CONFIG } from '../map/MapLayout';
import { HeroMovement } from './HeroMovement';
import { HeroView } from './HeroView';
import { ObstaclePathfinder } from './ObstaclePathfinder';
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

  public commandMove(
    f_x: number,
    f_z: number,
    is_queued: boolean,
    a_obstacles: readonly IMapObstacle[] = []
  ): void {
    const f_fromX =
      is_queued && this.a_orderQueue.length > 0
        ? this.a_orderQueue[this.a_orderQueue.length - 1].f_x
        : is_queued && this.o_movement.is_moving
          ? this.o_movement.f_targetX
          : this.o_movement.f_posX;
    const f_fromZ =
      is_queued && this.a_orderQueue.length > 0
        ? this.a_orderQueue[this.a_orderQueue.length - 1].f_z
        : is_queued && this.o_movement.is_moving
          ? this.o_movement.f_targetZ
          : this.o_movement.f_posZ;

    const a_waypoints =
      this.o_movement.is_blockedByObstacles && a_obstacles.length > 0
        ? ObstaclePathfinder.findPath(f_fromX, f_fromZ, f_x, f_z, a_obstacles)
        : [{ f_x, f_z }];

    if (!is_queued) {
      this.a_orderQueue.length = 0;
      const o_first = a_waypoints[0];
      this.o_movement.setTarget(o_first.f_x, o_first.f_z);
      for (let i_idx = 1; i_idx < a_waypoints.length; i_idx += 1) {
        this.a_orderQueue.push({
          sid_type: 'move',
          f_x: a_waypoints[i_idx].f_x,
          f_z: a_waypoints[i_idx].f_z,
        });
      }
      return;
    }

    if (!this.o_movement.is_moving && this.a_orderQueue.length === 0) {
      const o_first = a_waypoints[0];
      this.o_movement.setTarget(o_first.f_x, o_first.f_z);
      for (let i_idx = 1; i_idx < a_waypoints.length; i_idx += 1) {
        this.a_orderQueue.push({
          sid_type: 'move',
          f_x: a_waypoints[i_idx].f_x,
          f_z: a_waypoints[i_idx].f_z,
        });
      }
      return;
    }

    for (const o_wp of a_waypoints) {
      this.a_orderQueue.push({ sid_type: 'move', f_x: o_wp.f_x, f_z: o_wp.f_z });
    }
  }

  public update(
    f_deltaSeconds: number,
    a_obstacles: readonly IMapObstacle[] = [],
    is_devMode: boolean = false,
    is_devModeRootOnly: boolean = false
  ): void {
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
    this.o_view.setVisionArea(is_devModeRootOnly, this.o_config.f_visionRadius ?? 16);
    this.o_pathIndicator.update(
      f_deltaSeconds,
      this.o_movement.f_posX,
      this.o_movement.f_posZ,
      this.o_movement.f_targetX,
      this.o_movement.f_targetZ,
      this.a_orderQueue,
      this.o_movement.is_moving,
      is_devMode
    );
  }

  public setHealthBarVisible(is_visible: boolean, f_hpRatio = 1): void {
    this.o_view.setHealthBarVisible(is_visible, f_hpRatio);
  }

  public getPosX(): number {
    return this.o_movement.f_posX;
  }

  public getPosZ(): number {
    return this.o_movement.f_posZ;
  }
}
