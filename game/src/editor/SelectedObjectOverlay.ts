export interface ISelectedObjectOverlayCallbacks {
  fn_onScaleChange: (f_width: number, f_height: number) => void;
  fn_onImpassableChange: (is_impassable: boolean) => void;
  fn_onResetConfirm: () => void;
}

interface ISliderControl {
  o_labelEl: HTMLDivElement;
  o_inputEl: HTMLInputElement;
  text_name: string;
}

/**
 * Left-side inspector panel for per-object settings and reset confirmation modal.
 */
export class SelectedObjectOverlay {
  private readonly o_panelEl: HTMLDivElement;
  private readonly o_titleEl: HTMLDivElement;
  private readonly o_heightSlider: ISliderControl;
  private readonly o_widthSlider: ISliderControl;
  private readonly o_impassableCheckbox: HTMLInputElement;
  private readonly o_resetBtn: HTMLButtonElement;
  private readonly o_modalBackdropEl: HTMLDivElement;
  private f_width: number;
  private f_height: number;

  public constructor(o_container: HTMLElement, o_callbacks: ISelectedObjectOverlayCallbacks) {
    this.f_width = 1.0;
    this.f_height = 1.0;

    this.o_panelEl = document.createElement('div');
    this.o_panelEl.id = 'object_inspector_panel';
    this.o_panelEl.className = 'editor-panel object-inspector-panel';
    this.o_panelEl.style.display = 'none';

    this.o_titleEl = document.createElement('div');
    this.o_titleEl.className = 'editor-title';
    this.o_panelEl.appendChild(this.o_titleEl);

    this.o_heightSlider = this.createSlider('Высота', (f_val: number) => {
      this.f_height = f_val;
      o_callbacks.fn_onScaleChange(this.f_width, this.f_height);
    });

    this.o_widthSlider = this.createSlider('Ширина', (f_val: number) => {
      this.f_width = f_val;
      o_callbacks.fn_onScaleChange(this.f_width, this.f_height);
    });

    this.o_impassableCheckbox = this.createCheckbox('Непроходимый', (is_checked: boolean) => {
      o_callbacks.fn_onImpassableChange(is_checked);
    });

    const o_actions = document.createElement('div');
    o_actions.className = 'editor-actions object-inspector-actions';

    this.o_resetBtn = document.createElement('button');
    this.o_resetBtn.type = 'button';
    this.o_resetBtn.className = 'editor-btn editor-btn-danger';
    this.o_resetBtn.textContent = 'Сбросить настройки';
    this.o_resetBtn.addEventListener('click', () => {
      this.setModalVisible(true);
    });
    o_actions.appendChild(this.o_resetBtn);
    this.o_panelEl.appendChild(o_actions);

    this.o_modalBackdropEl = this.createConfirmModal(() => {
      this.setModalVisible(false);
      o_callbacks.fn_onResetConfirm();
    });

    o_container.appendChild(this.o_panelEl);
    o_container.appendChild(this.o_modalBackdropEl);
  }

  public show(
    text_title: string,
    f_width: number,
    f_height: number,
    is_impassable: boolean,
    has_customSettings: boolean
  ): void {
    this.o_titleEl.textContent = text_title;
    this.updateState(f_width, f_height, is_impassable, has_customSettings);
    this.o_panelEl.style.display = 'flex';
  }

  public updateState(
    f_width: number,
    f_height: number,
    is_impassable: boolean,
    has_customSettings: boolean
  ): void {
    this.f_width = f_width;
    this.f_height = f_height;
    this.applySliderValue(this.o_widthSlider, f_width);
    this.applySliderValue(this.o_heightSlider, f_height);
    this.o_impassableCheckbox.checked = is_impassable;
    this.o_resetBtn.disabled = !has_customSettings;
  }

  public hide(): void {
    this.setModalVisible(false);
    this.o_panelEl.style.display = 'none';
  }

  public dispose(): void {
    this.o_panelEl.remove();
    this.o_modalBackdropEl.remove();
  }

  private createCheckbox(
    text_label: string,
    fn_onChange: (is_checked: boolean) => void
  ): HTMLInputElement {
    const o_label = document.createElement('label');
    o_label.className = 'editor-checkbox-row';
    o_label.style.display = 'flex';
    o_label.style.alignItems = 'center';
    o_label.style.gap = '8px';
    o_label.style.cursor = 'pointer';
    o_label.style.fontSize = '13px';
    o_label.style.marginTop = '4px';

    const o_input = document.createElement('input');
    o_input.type = 'checkbox';
    o_input.addEventListener('change', () => {
      fn_onChange(o_input.checked);
    });

    const o_text = document.createElement('span');
    o_text.textContent = text_label;

    o_label.appendChild(o_input);
    o_label.appendChild(o_text);
    this.o_panelEl.appendChild(o_label);
    return o_input;
  }

  private createSlider(
    text_name: string,
    fn_onInput: (f_val: number) => void
  ): ISliderControl {
    const o_wrap = document.createElement('div');

    const o_labelEl = document.createElement('div');
    o_labelEl.className = 'editor-subtitle';
    o_labelEl.textContent = `${text_name}: 1.00`;
    o_wrap.appendChild(o_labelEl);

    const o_inputEl = document.createElement('input');
    o_inputEl.type = 'range';
    o_inputEl.min = '0.2';
    o_inputEl.max = '3.0';
    o_inputEl.step = '0.05';
    o_inputEl.value = '1';
    o_inputEl.className = 'editor-slider';
    o_inputEl.addEventListener('input', () => {
      const f_val = Number(o_inputEl.value);
      o_labelEl.textContent = `${text_name}: ${f_val.toFixed(2)}`;
      fn_onInput(f_val);
    });
    o_wrap.appendChild(o_inputEl);

    this.o_panelEl.appendChild(o_wrap);
    return { o_labelEl, o_inputEl, text_name };
  }

  private applySliderValue(o_slider: ISliderControl, f_value: number): void {
    o_slider.o_inputEl.value = String(f_value);
    o_slider.o_labelEl.textContent = `${o_slider.text_name}: ${f_value.toFixed(2)}`;
  }

  private createConfirmModal(fn_onConfirm: () => void): HTMLDivElement {
    const o_backdrop = document.createElement('div');
    o_backdrop.className = 'editor-modal-backdrop';
    o_backdrop.style.display = 'none';
    o_backdrop.addEventListener('click', (o_event: MouseEvent) => {
      if (o_event.target === o_backdrop) {
        this.setModalVisible(false);
      }
    });

    const o_modal = document.createElement('div');
    o_modal.className = 'editor-modal';

    const o_title = document.createElement('div');
    o_title.className = 'editor-modal-title';
    o_title.textContent = 'Сброс настроек';
    o_modal.appendChild(o_title);

    const o_text = document.createElement('div');
    o_text.className = 'editor-modal-text';
    o_text.textContent =
      'Вы уверены, что хотите сбросить персональные настройки этого объекта к значениям по умолчанию?';
    o_modal.appendChild(o_text);

    const o_actions = document.createElement('div');
    o_actions.className = 'editor-modal-actions';

    const o_cancelBtn = document.createElement('button');
    o_cancelBtn.type = 'button';
    o_cancelBtn.className = 'editor-btn';
    o_cancelBtn.textContent = 'Отмена';
    o_cancelBtn.addEventListener('click', () => {
      this.setModalVisible(false);
    });
    o_actions.appendChild(o_cancelBtn);

    const o_confirmBtn = document.createElement('button');
    o_confirmBtn.type = 'button';
    o_confirmBtn.className = 'editor-btn editor-btn-danger';
    o_confirmBtn.textContent = 'Подтвердить';
    o_confirmBtn.addEventListener('click', () => {
      fn_onConfirm();
    });
    o_actions.appendChild(o_confirmBtn);

    o_modal.appendChild(o_actions);
    o_backdrop.appendChild(o_modal);
    return o_backdrop;
  }

  private setModalVisible(is_visible: boolean): void {
    this.o_modalBackdropEl.style.display = is_visible ? 'flex' : 'none';
  }
}

