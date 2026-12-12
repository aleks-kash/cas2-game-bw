/**
 * Coordinates open/close state and sessionStorage persistence for modal editors.
 */
export class EditorOverlayCoordinator {
  private readonly o_canvas: HTMLCanvasElement;

  public constructor(o_canvas: HTMLCanvasElement) {
    this.o_canvas = o_canvas;
  }

  public toggleModalEditor(
    sid_key: 'magic' | 'item',
    is_open: boolean,
    fn_setVisible: (is_vis: boolean) => void,
    fn_resetPanning: () => void
  ): void {
    fn_resetPanning();
    document.body.style.cursor = '';
    this.o_canvas.style.cursor = '';
    fn_setVisible(is_open);
    if (is_open) {
      sessionStorage.setItem('cast_run_editor_open', sid_key);
    } else if (sessionStorage.getItem('cast_run_editor_open') === sid_key) {
      sessionStorage.removeItem('cast_run_editor_open');
    }
  }
}

