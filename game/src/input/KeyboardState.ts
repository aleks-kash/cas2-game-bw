/**
 * Tracks active keyboard keys for camera and gameplay input without per-frame allocations.
 */
export class KeyboardState {
  private readonly o_pressedKeys: Set<string>;
  private readonly fn_onKeyDown: (o_event: KeyboardEvent) => void;
  private readonly fn_onKeyUp: (o_event: KeyboardEvent) => void;
  private readonly fn_onBlur: () => void;

  public constructor() {
    this.o_pressedKeys = new Set<string>();

    this.fn_onKeyDown = (o_event: KeyboardEvent): void => {
      this.o_pressedKeys.add(o_event.code);
    };
    this.fn_onKeyUp = (o_event: KeyboardEvent): void => {
      this.o_pressedKeys.delete(o_event.code);
    };
    this.fn_onBlur = (): void => {
      this.o_pressedKeys.clear();
    };

    window.addEventListener('keydown', this.fn_onKeyDown);
    window.addEventListener('keyup', this.fn_onKeyUp);
    window.addEventListener('blur', this.fn_onBlur);
  }

  public isPressed(s_code: string): boolean {
    return this.o_pressedKeys.has(s_code);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.fn_onKeyDown);
    window.removeEventListener('keyup', this.fn_onKeyUp);
    window.removeEventListener('blur', this.fn_onBlur);
    this.o_pressedKeys.clear();
  }
}

