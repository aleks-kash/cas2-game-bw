import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { KeyboardState } from '../input/KeyboardState';
import { IMapPoint } from '../map/MapLayout';

/**
 * RTS/MOBA camera controller with alpha-aware WASD panning, mouse wheel zoom, and target focus.
 */
export class RtsCameraController {
  private readonly o_camera: ArcRotateCamera;
  private readonly o_keyboard: KeyboardState;
  private readonly f_halfLimit: number;
  private readonly f_minRadius: number;
  private readonly f_maxRadius: number;
  private readonly f_panSpeed: number;
  private readonly fn_onWheel: (o_event: WheelEvent) => void;
  private readonly o_canvas: HTMLCanvasElement;

  public constructor(
    o_scene: Scene,
    o_canvas: HTMLCanvasElement,
    o_keyboard: KeyboardState,
    o_startTarget: IMapPoint,
    f_halfMap: number
  ) {
    this.o_keyboard = o_keyboard;
    this.o_canvas = o_canvas;
    this.f_halfLimit = f_halfMap - 6;
    this.f_minRadius = 25;
    this.f_maxRadius = 140;
    this.f_panSpeed = 58;

    this.o_camera = new ArcRotateCamera(
      'rts_camera',
      -Math.PI * 0.5,
      0.64,
      62,
      new Vector3(o_startTarget.f_x, 0, o_startTarget.f_z),
      o_scene
    );
    this.o_camera.inputs.clear();
    this.o_camera.minZ = 1;
    this.o_camera.maxZ = 420;

    this.fn_onWheel = (o_event: WheelEvent): void => {
      o_event.preventDefault();
      const f_step = Math.sign(o_event.deltaY) * 6;
      const f_next = this.o_camera.radius + f_step;
      if (f_next < this.f_minRadius) {
        this.o_camera.radius = this.f_minRadius;
      } else if (f_next > this.f_maxRadius) {
        this.o_camera.radius = this.f_maxRadius;
      } else {
        this.o_camera.radius = f_next;
      }
    };

    this.o_canvas.addEventListener('wheel', this.fn_onWheel, { passive: false });
  }

  public getCamera(): ArcRotateCamera {
    return this.o_camera;
  }

  public focusOn(f_x: number, f_z: number): void {
    let f_clampedX = f_x;
    let f_clampedZ = f_z;
    if (f_clampedX < -this.f_halfLimit) f_clampedX = -this.f_halfLimit;
    if (f_clampedX > this.f_halfLimit) f_clampedX = this.f_halfLimit;
    if (f_clampedZ < -this.f_halfLimit) f_clampedZ = -this.f_halfLimit;
    if (f_clampedZ > this.f_halfLimit) f_clampedZ = this.f_halfLimit;

    this.o_camera.target.x = f_clampedX;
    this.o_camera.target.z = f_clampedZ;
  }

  public panByScreenDelta(f_deltaX: number, f_deltaY: number): void {
    const f_alpha = this.o_camera.alpha;
    const f_cosA = Math.cos(f_alpha);
    const f_sinA = Math.sin(f_alpha);
    const f_scale = 0.08 * (this.o_camera.radius / 62);

    // Dragging right moves camera target left (-right); dragging down moves target forward (+forward).
    const f_dirX = -f_cosA * f_deltaY - f_sinA * -f_deltaX;
    const f_dirZ = -f_sinA * f_deltaY + f_cosA * -f_deltaX;

    this.focusOn(
      this.o_camera.target.x + f_dirX * f_scale,
      this.o_camera.target.z + f_dirZ * f_scale
    );
  }

  public update(f_deltaSeconds: number): void {
    let f_forwardInput = 0;
    let f_rightInput = 0;

    if (this.o_keyboard.isPressed('KeyW') || this.o_keyboard.isPressed('ArrowUp')) {
      f_forwardInput += 1;
    }
    if (this.o_keyboard.isPressed('KeyS') || this.o_keyboard.isPressed('ArrowDown')) {
      f_forwardInput -= 1;
    }
    if (this.o_keyboard.isPressed('KeyD') || this.o_keyboard.isPressed('ArrowRight')) {
      f_rightInput += 1;
    }
    if (this.o_keyboard.isPressed('KeyA') || this.o_keyboard.isPressed('ArrowLeft')) {
      f_rightInput -= 1;
    }

    if (f_forwardInput === 0 && f_rightInput === 0) {
      return;
    }

    const f_alpha = this.o_camera.alpha;
    const f_cosA = Math.cos(f_alpha);
    const f_sinA = Math.sin(f_alpha);

    // Ground-plane basis aligned with camera view: forward = (-cosA, -sinA), right = (-sinA, cosA).
    const f_dirX = -f_cosA * f_forwardInput - f_sinA * f_rightInput;
    const f_dirZ = -f_sinA * f_forwardInput + f_cosA * f_rightInput;

    const f_len = Math.hypot(f_dirX, f_dirZ) || 1;
    const f_zoomFactor = 0.65 + (this.o_camera.radius / this.f_maxRadius) * 0.7;
    const f_step = (this.f_panSpeed * f_zoomFactor * f_deltaSeconds) / f_len;

    this.focusOn(
      this.o_camera.target.x + f_dirX * f_step,
      this.o_camera.target.z + f_dirZ * f_step
    );
  }

  public dispose(): void {
    this.o_canvas.removeEventListener('wheel', this.fn_onWheel);
  }
}
