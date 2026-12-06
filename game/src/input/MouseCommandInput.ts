import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GroundPicker } from './GroundPicker';

/**
 * Handles LMB/RMB clicks on the canvas to issue hero move commands and suppresses the context menu.
 */
export class MouseCommandInput {
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_groundPicker: GroundPicker;
  private readonly fn_onMoveCommand: (f_x: number, f_z: number, is_queued: boolean) => void;
  private readonly fn_isBlocked?: () => boolean;
  private readonly o_scratchPoint: Vector3;
  private readonly fn_onPointerDown: (o_event: PointerEvent) => void;
  private readonly fn_onContextMenu: (o_event: MouseEvent) => void;

  public constructor(
    o_canvas: HTMLCanvasElement,
    o_groundPicker: GroundPicker,
    fn_onMoveCommand: (f_x: number, f_z: number, is_queued: boolean) => void,
    fn_isBlocked?: () => boolean
  ) {
    this.o_canvas = o_canvas;
    this.o_groundPicker = o_groundPicker;
    this.fn_onMoveCommand = fn_onMoveCommand;
    this.fn_isBlocked = fn_isBlocked;
    this.o_scratchPoint = Vector3.Zero();

    this.fn_onPointerDown = (o_event: PointerEvent): void => {
      if (o_event.button !== 2 || this.fn_isBlocked?.()) {
        return;
      }
      if (this.o_groundPicker.pickGround(o_event.offsetX, o_event.offsetY, this.o_scratchPoint)) {
        this.fn_onMoveCommand(this.o_scratchPoint.x, this.o_scratchPoint.z, o_event.shiftKey);
      }
    };

    this.fn_onContextMenu = (o_event: MouseEvent): void => {
      o_event.preventDefault();
    };

    this.o_canvas.addEventListener('pointerdown', this.fn_onPointerDown);
    this.o_canvas.addEventListener('contextmenu', this.fn_onContextMenu);
  }

  public dispose(): void {
    this.o_canvas.removeEventListener('pointerdown', this.fn_onPointerDown);
    this.o_canvas.removeEventListener('contextmenu', this.fn_onContextMenu);
  }
}

