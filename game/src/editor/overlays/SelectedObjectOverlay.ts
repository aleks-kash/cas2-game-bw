export interface ISelectedObjectOverlayCallbacks {
  fn_onScaleChange: (f_width: number, f_height: number) => void;
  fn_onRotationChange?: (f_rotY: number) => void;
  fn_onTurfRadiusChange?: (f_turfRadius: number) => void;
  fn_onImpassableChange: (is_impassable: boolean) => void;
  fn_onResetConfirm: () => void;
  fn_onTeamChange?: (sid_team: string) => void;
  fn_onDelete?: () => void;
}

interface ISliderControl {
  o_wrapEl: HTMLDivElement;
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
  private readonly o_rotationSlider: ISliderControl;
  private readonly o_turfSlider: ISliderControl;
  private readonly o_impassableCheckbox: HTMLInputElement;
  private readonly o_teamSectionEl: HTMLDivElement;
  private readonly a_teamButtons: Map<string, HTMLButtonElement>;
  private readonly o_resetBtn: HTMLButtonElement;
  private readonly o_deleteBtn: HTMLButtonElement;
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

    this.o_heightSlider = this.createSlider('Высота', 0.2, 3.0, (f_val: number) => {
      this.f_height = f_val;
      o_callbacks.fn_onScaleChange(this.f_width, this.f_height);
    });

    this.o_widthSlider = this.createSlider('Ширина', 0.2, 3.0, (f_val: number) => {
      this.f_width = f_val;
      o_callbacks.fn_onScaleChange(this.f_width, this.f_height);
    });

    this.o_rotationSlider = this.createDegreeSlider('Поворот', (f_deg: number) => {
      const f_rotY = (f_deg * Math.PI) / 180;
      o_callbacks.fn_onRotationChange?.(f_rotY);
    });
    this.o_rotationSlider.o_wrapEl.style.display = 'none';

    this.o_turfSlider = this.createSlider('Радиус дёрна', 0.0, 2.5, (f_val: number) => {
      o_callbacks.fn_onTurfRadiusChange?.(f_val);
    });
    this.o_turfSlider.o_wrapEl.style.display = 'none';

    this.o_impassableCheckbox = this.createCheckbox('Непроходимый', (is_checked: boolean) => {
      o_callbacks.fn_onImpassableChange(is_checked);
    });

    this.o_teamSectionEl = document.createElement('div');
    this.o_teamSectionEl.style.display = 'none';
    this.o_teamSectionEl.style.flexDirection = 'column';
    this.o_teamSectionEl.style.gap = '6px';

    const o_teamLabel = document.createElement('div');
    o_teamLabel.className = 'editor-subtitle';
    o_teamLabel.textContent = 'Команда башни:';
    this.o_teamSectionEl.appendChild(o_teamLabel);

    const o_teamRow = document.createElement('div');
    o_teamRow.className = 'editor-row';
    this.a_teamButtons = new Map();
    const a_teams = [
      { sid_team: 'sid_red', text_label: 'Красные', s_bg: 'rgba(217, 72, 72, 0.25)', s_border: '#d94848' },
      { sid_team: 'sid_blue', text_label: 'Синие', s_bg: 'rgba(74, 133, 232, 0.25)', s_border: '#4a85e8' },
      { sid_team: 'sid_green', text_label: 'Зелёные', s_bg: 'rgba(73, 182, 101, 0.25)', s_border: '#49b665' },
    ];
    for (const o_team of a_teams) {
      const o_btn = document.createElement('button');
      o_btn.type = 'button';
      o_btn.className = 'editor-btn';
      o_btn.textContent = o_team.text_label;
      o_btn.style.backgroundColor = o_team.s_bg;
      o_btn.style.borderColor = o_team.s_border;
      o_btn.addEventListener('click', () => {
        this.setActiveTeam(o_team.sid_team);
        o_callbacks.fn_onTeamChange?.(o_team.sid_team);
      });
      this.a_teamButtons.set(o_team.sid_team, o_btn);
      o_teamRow.appendChild(o_btn);
    }
    this.o_teamSectionEl.appendChild(o_teamRow);
    this.o_panelEl.appendChild(this.o_teamSectionEl);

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

    this.o_deleteBtn = document.createElement('button');
    this.o_deleteBtn.type = 'button';
    this.o_deleteBtn.className = 'editor-btn editor-btn-danger';
    this.o_deleteBtn.textContent = 'Удалить';
    this.o_deleteBtn.style.display = 'none';
    this.o_deleteBtn.addEventListener('click', () => {
      o_callbacks.fn_onDelete?.();
    });
    o_actions.appendChild(this.o_deleteBtn);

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
    has_customSettings: boolean,
    sid_team?: string,
    is_deletable: boolean = false,
    f_turfRadius?: number,
    f_rotY?: number
  ): void {
    this.o_titleEl.textContent = text_title;
    if (sid_team) {
      this.o_teamSectionEl.style.display = 'flex';
      this.setActiveTeam(sid_team);
    } else {
      this.o_teamSectionEl.style.display = 'none';
    }
    this.o_rotationSlider.o_wrapEl.style.display = f_rotY !== undefined ? 'block' : 'none';
    if (f_rotY !== undefined) {
      this.applyDegreeSliderValue(this.o_rotationSlider, f_rotY);
    }
    this.o_turfSlider.o_wrapEl.style.display = f_turfRadius !== undefined ? 'block' : 'none';
    this.o_deleteBtn.style.display = is_deletable ? 'block' : 'none';
    this.updateState(f_width, f_height, is_impassable, has_customSettings, f_turfRadius);
    this.o_panelEl.style.display = 'flex';
  }

  private setActiveTeam(sid_team: string): void {
    for (const [sid_key, o_btn] of this.a_teamButtons.entries()) {
      const is_sel = sid_key === sid_team;
      o_btn.classList.toggle('active', is_sel);
      o_btn.style.boxShadow = is_sel ? '0 0 0 2px #ffffff' : 'none';
      o_btn.style.opacity = is_sel ? '1' : '0.55';
    }
  }

  public updateState(
    f_width: number,
    f_height: number,
    is_impassable: boolean,
    has_customSettings: boolean,
    f_turfRadius?: number
  ): void {
    this.f_width = f_width;
    this.f_height = f_height;
    this.applySliderValue(this.o_widthSlider, f_width);
    this.applySliderValue(this.o_heightSlider, f_height);
    if (f_turfRadius !== undefined) {
      this.applySliderValue(this.o_turfSlider, f_turfRadius);
    }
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
    f_min: number,
    f_max: number,
    fn_onInput: (f_val: number) => void
  ): ISliderControl {
    const o_wrapEl = document.createElement('div');

    const o_labelEl = document.createElement('div');
    o_labelEl.className = 'editor-subtitle';
    o_labelEl.textContent = `${text_name}: 1.00`;
    o_wrapEl.appendChild(o_labelEl);

    const o_inputEl = document.createElement('input');
    o_inputEl.type = 'range';
    o_inputEl.min = String(f_min);
    o_inputEl.max = String(f_max);
    o_inputEl.step = '0.05';
    o_inputEl.value = '1';
    o_inputEl.className = 'editor-slider';
    o_inputEl.addEventListener('input', () => {
      const f_val = Number(o_inputEl.value);
      o_labelEl.textContent = `${text_name}: ${f_val.toFixed(2)}`;
      fn_onInput(f_val);
    });
    o_wrapEl.appendChild(o_inputEl);

    this.o_panelEl.appendChild(o_wrapEl);
    return { o_wrapEl, o_labelEl, o_inputEl, text_name };
  }

  private applySliderValue(o_slider: ISliderControl, f_value: number): void {
    o_slider.o_inputEl.value = String(f_value);
    o_slider.o_labelEl.textContent = `${o_slider.text_name}: ${f_value.toFixed(2)}`;
  }

  private createDegreeSlider(
    text_name: string,
    fn_onInput: (f_deg: number) => void
  ): ISliderControl {
    const o_wrapEl = document.createElement('div');

    const o_labelEl = document.createElement('div');
    o_labelEl.className = 'editor-subtitle';
    o_labelEl.textContent = `${text_name}: 0°`;
    o_wrapEl.appendChild(o_labelEl);

    const o_inputEl = document.createElement('input');
    o_inputEl.type = 'range';
    o_inputEl.min = '0';
    o_inputEl.max = '360';
    o_inputEl.step = '5';
    o_inputEl.value = '0';
    o_inputEl.className = 'editor-slider';
    o_inputEl.addEventListener('input', () => {
      const i_deg = Math.round(Number(o_inputEl.value));
      o_labelEl.textContent = `${text_name}: ${i_deg}°`;
      fn_onInput(i_deg);
    });
    o_wrapEl.appendChild(o_inputEl);

    this.o_panelEl.appendChild(o_wrapEl);
    return { o_wrapEl, o_labelEl, o_inputEl, text_name };
  }

  private applyDegreeSliderValue(o_slider: ISliderControl, f_rotY: number): void {
    const f_normDeg = (((f_rotY * 180) / Math.PI) % 360 + 360) % 360;
    const i_deg = Math.round(f_normDeg);
    o_slider.o_inputEl.value = String(i_deg);
    o_slider.o_labelEl.textContent = `${o_slider.text_name}: ${i_deg}°`;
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

