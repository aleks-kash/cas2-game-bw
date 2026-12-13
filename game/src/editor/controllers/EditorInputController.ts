export interface IEditorInputHandlers {
  readonly fn_onKeyDown: (o_event: KeyboardEvent) => void;
  readonly fn_onPointerDown: (o_event: PointerEvent) => void;
  readonly fn_onPointerMove: (o_event: PointerEvent) => void;
  readonly fn_onPointerUp: (o_event: PointerEvent) => void;
  readonly fn_onDoubleClick: (o_event: MouseEvent) => void;
}

/**
 * Управляет подпиской и отпиской DOM-событий ввода редактора карт.
 */
export class EditorInputController {
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_handlers: IEditorInputHandlers;

  public constructor(o_canvas: HTMLCanvasElement, o_handlers: IEditorInputHandlers) {
    this.o_canvas = o_canvas;
    this.o_handlers = o_handlers;

    window.addEventListener('keydown', this.o_handlers.fn_onKeyDown);
    this.o_canvas.addEventListener('pointerdown', this.o_handlers.fn_onPointerDown);
    this.o_canvas.addEventListener('dblclick', this.o_handlers.fn_onDoubleClick);
    window.addEventListener('pointermove', this.o_handlers.fn_onPointerMove);
    window.addEventListener('pointerup', this.o_handlers.fn_onPointerUp);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.o_handlers.fn_onKeyDown);
    this.o_canvas.removeEventListener('pointerdown', this.o_handlers.fn_onPointerDown);
    this.o_canvas.removeEventListener('dblclick', this.o_handlers.fn_onDoubleClick);
    window.removeEventListener('pointermove', this.o_handlers.fn_onPointerMove);
    window.removeEventListener('pointerup', this.o_handlers.fn_onPointerUp);
  }
}

