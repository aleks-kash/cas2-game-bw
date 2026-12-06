import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { KeyboardState } from '../input/KeyboardState';
import { IMapPoint } from '../map/MapLayout';

/**
 * RTS/MOBA camera controller with WASD/arrow panning and mouse wheel zoom.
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

    // Top-down angled MOBA view (~55 deg pitch from horizontal -> beta ~ 0.62 rad from top).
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

  public update(f_deltaSeconds: number): void {
    let f_moveX = 0;
    let f_moveZ = 0;

    if (this.o_keyboard.isPressed('KeyW') || this.o_keyboard.isPressed('ArrowUp')) {
      f_moveZ += 1;
    }
    if (this.o_keyboard.isPressed('KeyS') || this.o_keyboard.isPressed('ArrowDown')) {
      f_moveZ -= 1;
    }
    if (this.o_keyboard.isPressed('KeyD') || this.o_keyboard.isPressed('ArrowRight')) {
      f_moveX += 1;
    }
    if (this.o_keyboard.isPressed('KeyA') || this.o_keyboard.isPressed('ArrowLeft')) {
      f_moveX -= 1;
    }

    if (f_moveX === 0 && f_moveZ === 0) {
      return;
    }

    const f_len = Math.hypot(f_moveX, f_moveZ);
    const f_zoomFactor = 0.65 + (this.o_camera.radius / this.f_maxRadius) * 0.7;
    const f_step = (this.f_panSpeed * f_zoomFactor * f_deltaSeconds) / f_len;

    let f_nextX = this.o_camera.target.x + f_moveX * f_step;
    let f_nextZ = this.o_camera.target.z + f_moveZ * f_step;

    if (f_nextX < -this.f_halfLimit) f_nextX = -this.f_halfLimit;
    if (f_nextX > this.f_halfLimit) f_nextX = this.f_halfLimit;
    if (f_nextZ < -this.f_halfLimit) f_nextZ = -this.f_halfLimit;
    if (f_nextZ > this.f_halfLimit) f_nextZ = this.f_halfLimit;

    this.o_camera.target.x = f_nextX;
    this.o_camera.target.z = f_nextZ;
  }

  public dispose(): void {
    this.o_canvas.removeEventListener('wheel', this.fn_onWheel);
  }
}

