import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';

/**
 * Orbits and tilts the RTS camera while holding Alt + LMB or the middle mouse button.
 */
export class CameraOrbitInput {
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_camera: ArcRotateCamera;
  private readonly f_rotateSpeed: number;
  private readonly f_tiltSpeed: number;
  private readonly f_minBeta: number;
  private readonly f_maxBeta: number;
  private is_dragging: boolean;
  private f_lastX: number;
  private f_lastY: number;
  private readonly fn_onPointerDown: (o_event: PointerEvent) => void;
  private readonly fn_onPointerMove: (o_event: PointerEvent) => void;
  private readonly fn_onPointerUp: (o_event: PointerEvent) => void;
  private readonly fn_onMouseDown: (o_event: MouseEvent) => void;
  private readonly fn_onAuxClick: (o_event: MouseEvent) => void;
  private readonly fn_onBlur: () => void;

  public constructor(o_canvas: HTMLCanvasElement, o_camera: ArcRotateCamera) {
    this.o_canvas = o_canvas;
    this.o_camera = o_camera;
    this.f_rotateSpeed = 0.006;
    this.f_tiltSpeed = 0.005;
    this.f_minBeta = 0.25;
    this.f_maxBeta = 1.25;
    this.is_dragging = false;
    this.f_lastX = 0;
    this.f_lastY = 0;

    if (import.meta.env.DEV) {
      console.info('[CameraOrbit] ready');
    }

    this.fn_onMouseDown = (o_event: MouseEvent): void => {
      if (o_event.button === 1) {
        o_event.preventDefault();
      }
    };

    this.fn_onPointerDown = (o_event: PointerEvent): void => {
      const is_altLeft = o_event.button === 0 && o_event.altKey;
      const is_middle = o_event.button === 1;
      if (!is_altLeft && !is_middle) {
        return;
      }
      o_event.preventDefault();
      this.is_dragging = true;
      this.f_lastX = o_event.clientX;
      this.f_lastY = o_event.clientY;
      if (import.meta.env.DEV) {
        console.info('[CameraOrbit] start', {
          button: o_event.button,
          altKey: o_event.altKey,
        });
      }
    };

    this.fn_onPointerMove = (o_event: PointerEvent): void => {
      if (!this.is_dragging) {
        return;
      }
      const f_deltaX = o_event.clientX - this.f_lastX;
      const f_deltaY = o_event.clientY - this.f_lastY;
      this.f_lastX = o_event.clientX;
      this.f_lastY = o_event.clientY;

      this.o_camera.alpha -= f_deltaX * this.f_rotateSpeed;
      let f_nextBeta = this.o_camera.beta - f_deltaY * this.f_tiltSpeed;
      if (f_nextBeta < this.f_minBeta) f_nextBeta = this.f_minBeta;
      if (f_nextBeta > this.f_maxBeta) f_nextBeta = this.f_maxBeta;
      this.o_camera.beta = f_nextBeta;
    };

    this.fn_onPointerUp = (o_event: PointerEvent): void => {
      if (o_event.button === 0 || o_event.button === 1) {
        if (this.is_dragging && import.meta.env.DEV) {
          console.info('[CameraOrbit] stop');
        }
        this.is_dragging = false;
      }
    };

    this.fn_onAuxClick = (o_event: MouseEvent): void => {
      if (o_event.button === 1) {
        o_event.preventDefault();
      }
    };

    this.fn_onBlur = (): void => {
      this.is_dragging = false;
    };

    this.o_canvas.addEventListener('mousedown', this.fn_onMouseDown);
    this.o_canvas.addEventListener('auxclick', this.fn_onAuxClick);
    this.o_canvas.addEventListener('pointerdown', this.fn_onPointerDown);
    window.addEventListener('pointermove', this.fn_onPointerMove);
    window.addEventListener('pointerup', this.fn_onPointerUp);
    window.addEventListener('pointercancel', this.fn_onPointerUp);
    window.addEventListener('blur', this.fn_onBlur);
  }

  public dispose(): void {
    this.o_canvas.removeEventListener('mousedown', this.fn_onMouseDown);
    this.o_canvas.removeEventListener('auxclick', this.fn_onAuxClick);
    this.o_canvas.removeEventListener('pointerdown', this.fn_onPointerDown);
    window.removeEventListener('pointermove', this.fn_onPointerMove);
    window.removeEventListener('pointerup', this.fn_onPointerUp);
    window.removeEventListener('pointercancel', this.fn_onPointerUp);
    window.removeEventListener('blur', this.fn_onBlur);
  }
}
