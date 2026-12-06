import '@babylonjs/core/Culling/ray';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Ray } from '@babylonjs/core/Culling/ray';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';

/**
 * Projects screen coordinates onto the flat y = 0 ground plane without mesh picking.
 */
export class GroundPicker {
  private readonly o_scene: Scene;
  private readonly o_camera: Camera;
  private readonly f_clampLimit: number;
  private readonly o_ray: Ray;

  public constructor(o_scene: Scene, o_camera: Camera, f_halfMap: number) {
    this.o_scene = o_scene;
    this.o_camera = o_camera;
    this.f_clampLimit = f_halfMap - 2;
    this.o_ray = Ray.Zero();
  }

  /**
   * Writes the ground intersection into o_outPoint and returns true if the ray hits y = 0 ahead of the camera.
   */
  public pickGround(f_screenX: number, f_screenY: number, o_outPoint: Vector3): boolean {
    this.o_scene.createPickingRayToRef(
      f_screenX,
      f_screenY,
      null,
      this.o_ray,
      this.o_camera,
      false
    );

    const f_dirY = this.o_ray.direction.y;
    if (f_dirY >= -1e-4) {
      return false;
    }

    const f_dist = -this.o_ray.origin.y / f_dirY;
    if (f_dist <= 0) {
      return false;
    }

    let f_hitX = this.o_ray.origin.x + this.o_ray.direction.x * f_dist;
    let f_hitZ = this.o_ray.origin.z + this.o_ray.direction.z * f_dist;

    if (f_hitX < -this.f_clampLimit) f_hitX = -this.f_clampLimit;
    if (f_hitX > this.f_clampLimit) f_hitX = this.f_clampLimit;
    if (f_hitZ < -this.f_clampLimit) f_hitZ = -this.f_clampLimit;
    if (f_hitZ > this.f_clampLimit) f_hitZ = this.f_clampLimit;

    o_outPoint.set(f_hitX, 0, f_hitZ);
    return true;
  }
}
