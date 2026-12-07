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

  public constructor(f_startX: number, f_startZ: number, f_startFacing: number) {
    this.f_posX = f_startX;
    this.f_posZ = f_startZ;
    this.f_targetX = f_startX;
    this.f_targetZ = f_startZ;
    this.f_facing = f_startFacing;
    this.is_moving = false;
    this.f_moveSpeed = 10;
  }

  public setMoveSpeed(f_speed: number): void {
    this.f_moveSpeed = Math.max(0.5, f_speed);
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

  public update(f_deltaSeconds: number): void {
    if (!this.is_moving) {
      return;
    }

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
    if (f_step >= f_dist) {
      this.f_posX = this.f_targetX;
      this.f_posZ = this.f_targetZ;
      this.is_moving = false;
      return;
    }

    const f_ratio = f_step / f_dist;
    this.f_posX += f_dx * f_ratio;
    this.f_posZ += f_dz * f_ratio;
    this.f_facing = Math.atan2(f_dx, f_dz);
  }
}

