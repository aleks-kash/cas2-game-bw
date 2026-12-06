import { Camera } from '@babylonjs/core/Cameras/camera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { SelectionOverlay } from '../ui/SelectionOverlay';
import { GroundPicker } from './GroundPicker';
import { ISelectableEntity, SelectableRegistry } from './SelectableRegistry';

/**
 * Handles LMB click selection and drag-box multi-selection without interrupting hero movement.
 */
export class SelectionInput {
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_scene: Scene;
  private readonly o_camera: Camera;
  private readonly o_groundPicker: GroundPicker;
  private readonly o_registry: SelectableRegistry;
  private readonly o_overlay: SelectionOverlay;
  private readonly fn_isBlocked?: () => boolean;
  private readonly o_scratchWorld: Vector3;
  private readonly o_scratchScreen: Vector3;
  private is_dragging: boolean;
  private f_startX: number;
  private f_startY: number;
  private f_currX: number;
  private f_currY: number;
  private readonly fn_onPointerDown: (o_event: PointerEvent) => void;
  private readonly fn_onPointerMove: (o_event: PointerEvent) => void;
  private readonly fn_onPointerUp: (o_event: PointerEvent) => void;

  public constructor(
    o_canvas: HTMLCanvasElement,
    o_scene: Scene,
    o_camera: Camera,
    o_groundPicker: GroundPicker,
    o_registry: SelectableRegistry,
    o_overlay: SelectionOverlay,
    fn_isBlocked?: () => boolean
  ) {
    this.o_canvas = o_canvas;
    this.o_scene = o_scene;
    this.o_camera = o_camera;
    this.o_groundPicker = o_groundPicker;
    this.o_registry = o_registry;
    this.o_overlay = o_overlay;
    this.fn_isBlocked = fn_isBlocked;
    this.o_scratchWorld = Vector3.Zero();
    this.o_scratchScreen = Vector3.Zero();
    this.is_dragging = false;
    this.f_startX = 0;
    this.f_startY = 0;
    this.f_currX = 0;
    this.f_currY = 0;

    this.fn_onPointerDown = (o_event: PointerEvent): void => {
      if (o_event.button !== 0 || o_event.altKey || this.fn_isBlocked?.()) {
        return;
      }
      this.is_dragging = true;
      this.f_startX = o_event.offsetX;
      this.f_startY = o_event.offsetY;
      this.f_currX = o_event.offsetX;
      this.f_currY = o_event.offsetY;
    };

    this.fn_onPointerMove = (o_event: PointerEvent): void => {
      if (!this.is_dragging) {
        return;
      }
      this.f_currX = o_event.clientX;
      this.f_currY = o_event.clientY;
      const f_dx = Math.abs(this.f_currX - this.f_startX);
      const f_dy = Math.abs(this.f_currY - this.f_startY);
      if (f_dx > 6 || f_dy > 6) {
        const f_left = Math.min(this.f_startX, this.f_currX);
        const f_top = Math.min(this.f_startY, this.f_currY);
        this.o_overlay.showBox(f_left, f_top, f_dx, f_dy);
      }
    };

    this.fn_onPointerUp = (o_event: PointerEvent): void => {
      if (!this.is_dragging || o_event.button !== 0) {
        return;
      }
      this.is_dragging = false;
      this.o_overlay.hideBox();

      const f_endX = o_event.clientX;
      const f_endY = o_event.clientY;
      const f_dx = Math.abs(f_endX - this.f_startX);
      const f_dy = Math.abs(f_endY - this.f_startY);

      if (f_dx <= 6 && f_dy <= 6) {
        if (this.o_groundPicker.pickGround(f_endX, f_endY, this.o_scratchWorld)) {
          const o_hit = this.o_registry.findClosest(this.o_scratchWorld.x, this.o_scratchWorld.z);
          this.o_overlay.showSelection(o_hit ? [o_hit] : []);
        }
        return;
      }

      const f_minX = Math.min(this.f_startX, f_endX);
      const f_maxX = Math.max(this.f_startX, f_endX);
      const f_minY = Math.min(this.f_startY, f_endY);
      const f_maxY = Math.max(this.f_startY, f_endY);

      const f_viewWidth = this.o_canvas.clientWidth;
      const f_viewHeight = this.o_canvas.clientHeight;
      const o_viewport = this.o_camera.viewport.toGlobal(f_viewWidth, f_viewHeight);
      const o_transform = this.o_scene.getTransformMatrix();

      const a_selected: ISelectableEntity[] = [];
      for (const o_entity of this.o_registry.getAll()) {
        this.o_scratchWorld.set(o_entity.getPosX(), 1.0, o_entity.getPosZ());
        Vector3.ProjectToRef(
          this.o_scratchWorld,
          Matrix.IdentityReadOnly,
          o_transform,
          o_viewport,
          this.o_scratchScreen
        );
        if (
          this.o_scratchScreen.x >= f_minX &&
          this.o_scratchScreen.x <= f_maxX &&
          this.o_scratchScreen.y >= f_minY &&
          this.o_scratchScreen.y <= f_maxY
        ) {
          a_selected.push(o_entity);
        }
      }

      this.o_overlay.showSelection(a_selected);
    };

    this.o_canvas.addEventListener('pointerdown', this.fn_onPointerDown);
    window.addEventListener('pointermove', this.fn_onPointerMove);
    window.addEventListener('pointerup', this.fn_onPointerUp);
  }

  public dispose(): void {
    this.o_canvas.removeEventListener('pointerdown', this.fn_onPointerDown);
    window.removeEventListener('pointermove', this.fn_onPointerMove);
    window.removeEventListener('pointerup', this.fn_onPointerUp);
  }
}

