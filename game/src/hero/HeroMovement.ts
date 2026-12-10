import { IMapObstacle } from '../map/MapLayout';

/**
 * Pure movement state and straight-line steering for the hero without Babylon dependencies.
 */
export class HeroMovement {
  public f_posX: number;
  public f_posZ: number;
  public f_targetX: number;
  public f_targetZ: number;
  public f_facing: number;
  public is_moving: boolean;
  public f_moveSpeed: number;
  public is_blockedByObstacles: boolean;

  public constructor(f_startX: number, f_startZ: number, f_startFacing: number) {
    this.f_posX = f_startX;
    this.f_posZ = f_startZ;
    this.f_targetX = f_startX;
    this.f_targetZ = f_startZ;
    this.f_facing = f_startFacing;
    this.is_moving = false;
    this.f_moveSpeed = 10;
    this.is_blockedByObstacles = true;
  }

  public setMoveSpeed(f_speed: number): void {
    this.f_moveSpeed = Math.max(0.5, f_speed);
  }

  public setBlockedByObstacles(is_blocked: boolean): void {
    this.is_blockedByObstacles = is_blocked;
  }

  public setTarget(f_x: number, f_z: number): void {
    const f_dx = f_x - this.f_posX;
    const f_dz = f_z - this.f_posZ;
    const f_dist = Math.hypot(f_dx, f_dz);
    if (f_dist < 0.15) {
      this.stop();
      return;
    }
    this.f_targetX = f_x;
    this.f_targetZ = f_z;
    this.f_facing = Math.atan2(f_dx, f_dz);
    this.is_moving = true;
  }

  public stop(): void {
    this.is_moving = false;
    this.f_targetX = this.f_posX;
    this.f_targetZ = this.f_posZ;
  }

  public update(f_deltaSeconds: number, a_obstacles: readonly IMapObstacle[] = []): void {
    if (!this.is_moving) {
      return;
    }
    f_deltaSeconds = Math.min(Math.max(f_deltaSeconds, 0), 0.05);

    const f_dx = this.f_targetX - this.f_posX;
    const f_dz = this.f_targetZ - this.f_posZ;
    const f_dist = Math.hypot(f_dx, f_dz);

    if (f_dist < 0.15) {
      this.f_posX = this.f_targetX;
      this.f_posZ = this.f_targetZ;
      this.is_moving = false;
      return;
    }

    const f_step = this.f_moveSpeed * f_deltaSeconds;
    let f_nextX: number;
    let f_nextZ: number;
    let is_arrived = false;

    if (f_step >= f_dist) {
      f_nextX = this.f_targetX;
      f_nextZ = this.f_targetZ;
      is_arrived = true;
    } else {
      const f_ratio = f_step / f_dist;
      f_nextX = this.f_posX + f_dx * f_ratio;
      f_nextZ = this.f_posZ + f_dz * f_ratio;
    }

    if (this.is_blockedByObstacles && a_obstacles.length > 0) {
      const f_heroRadius = 0.55;
      for (let i_iter = 0; i_iter < 3; i_iter++) {
        for (const o_obs of a_obstacles) {
          const f_ox = f_nextX - o_obs.f_x;
          const f_oz = f_nextZ - o_obs.f_z;
          const f_oDist = Math.hypot(f_ox, f_oz);
          const f_minDist = f_heroRadius + o_obs.f_radius;
          if (f_oDist < f_minDist) {
            if (f_oDist > 0.0001) {
              const f_push = f_minDist / f_oDist;
              f_nextX = o_obs.f_x + f_ox * f_push;
              f_nextZ = o_obs.f_z + f_oz * f_push;
            } else {
              f_nextX = o_obs.f_x + f_minDist;
            }
            is_arrived = false;
          }
        }
      }

      // Prevent teleporting through dense obstacle rings: if still overlapping or jumped too far, stay put
      const f_movedDist = Math.hypot(f_nextX - this.f_posX, f_nextZ - this.f_posZ);
      let is_stillBlocked = f_movedDist > Math.max(f_step * 1.5, 0.25);
      if (!is_stillBlocked) {
        for (const o_obs of a_obstacles) {
          const f_oDist = Math.hypot(f_nextX - o_obs.f_x, f_nextZ - o_obs.f_z);
          if (f_oDist < f_heroRadius + o_obs.f_radius - 0.02) {
            is_stillBlocked = true;
            break;
          }
        }
      }
      if (is_stillBlocked) {
        f_nextX = this.f_posX;
        f_nextZ = this.f_posZ;
        is_arrived = false;
      }
    }

    this.f_posX = f_nextX;
    this.f_posZ = f_nextZ;
    this.f_facing = Math.atan2(f_dx, f_dz);
    if (is_arrived) {
      this.is_moving = false;
    }
  }
}

