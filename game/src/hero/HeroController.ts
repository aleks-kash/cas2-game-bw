import { Scene } from '@babylonjs/core/scene';
import { HeroMovement } from './HeroMovement';
import { HeroView } from './HeroView';
import { PathIndicator } from './PathIndicator';

/**
 * Coordinates hero movement logic, 3D mesh synchronization, and dotted path rendering.
 */
export class HeroController {
  private readonly o_movement: HeroMovement;
  private readonly o_view: HeroView;
  private readonly o_pathIndicator: PathIndicator;

  public constructor(o_scene: Scene, f_startX: number, f_startZ: number, f_startFacing: number) {
    this.o_movement = new HeroMovement(f_startX, f_startZ, f_startFacing);
    this.o_view = new HeroView(o_scene, f_startX, f_startZ, f_startFacing);
    this.o_pathIndicator = new PathIndicator(o_scene);
  }

  public commandMove(f_x: number, f_z: number): void {
    this.o_movement.setTarget(f_x, f_z);
  }

  public update(f_deltaSeconds: number): void {
    this.o_movement.update(f_deltaSeconds);
    this.o_view.syncTransform(
      this.o_movement.f_posX,
      this.o_movement.f_posZ,
      this.o_movement.f_facing
    );
    this.o_pathIndicator.update(
      this.o_movement.f_posX,
      this.o_movement.f_posZ,
      this.o_movement.f_targetX,
      this.o_movement.f_targetZ,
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

