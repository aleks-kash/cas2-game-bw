export type ObjectCategoryKind =
  | 'trees'
  | 'rocks'
  | 'towers'
  | 'camps'
  | 'bases'
  | 'grass';

export interface IObjectEditorOverlayCallbacks {
  fn_onScaleChange: (
    sid_category: ObjectCategoryKind,
    f_widthScale: number,
    f_heightScale: number
  ) => void;
  fn_onTurfRadiusChange?: (f_turfRadius: number) => void;
  fn_onImpassableChange: (
    sid_category: ObjectCategoryKind,
    is_impassable: boolean
  ) => void;
  fn_onSave: () => void;
  fn_onBack: () => void;
  fn_onClose: () => void;
}

interface IObjectCategoryConfig {
  sid_category: ObjectCategoryKind;
  text_label: string;
}

/**
 * Side panel for editing global properties of map object categories.
 */
export class ObjectEditorOverlay {
  private readonly o_panelEl: HTMLDivElement;
  private readonly o_statusEl: HTMLDivElement;

  public constructor(
    o_container: HTMLElement,
    o_callbacks: IObjectEditorOverlayCallbacks,
    o_initialScales?: Record<
      string,
      { f_width: number; f_height: number; f_turfRadius?: number; is_impassable?: boolean }
    >
  ) {
    this.o_panelEl = document.createElement('div');
    this.o_panelEl.id = 'object_editor_panel';
    this.o_panelEl.className = 'editor-panel';
    this.o_panelEl.style.display = 'none';

    const o_headerEl = document.createElement('div');
    o_headerEl.className = 'editor-title editor-breadcrumbs';

    const o_backBtn = document.createElement('button');
    o_backBtn.type = 'button';
    o_backBtn.className = 'editor-breadcrumb-back';
    o_backBtn.textContent = 'Назад';
    o_backBtn.addEventListener('click', () => {
      o_callbacks.fn_onBack();
    });
    o_headerEl.appendChild(o_backBtn);

    const o_sepEl = document.createElement('span');
    o_sepEl.className = 'editor-breadcrumb-sep';
    o_sepEl.textContent = ' -> ';
    o_headerEl.appendChild(o_sepEl);

    const o_currentEl = document.createElement('span');
    o_currentEl.textContent = 'Редактор объектов';
    o_headerEl.appendChild(o_currentEl);

    this.o_panelEl.appendChild(o_headerEl);

    const a_categories: IObjectCategoryConfig[] = [
      { sid_category: 'trees', text_label: 'Деревья' },
      { sid_category: 'rocks', text_label: 'Камни' },
      { sid_category: 'camps', text_label: 'Лагеря' },
      { sid_category: 'bases', text_label: 'Базы' },
      { sid_category: 'grass', text_label: 'Трава' },
    ];

    for (const o_cat of a_categories) {
      const o_saved = o_initialScales?.[o_cat.sid_category];
      this.o_panelEl.appendChild(
        this.createCategoryAccordion(
          o_cat,
          o_callbacks,
          o_saved?.f_width ?? 1.0,
          o_saved?.f_height ?? 1.0,
          o_saved?.is_impassable ?? false,
          o_saved?.f_turfRadius ?? 1.0
        )
      );
    }

    const o_actions = document.createElement('div');
    o_actions.className = 'editor-actions';

    const o_saveBtn = document.createElement('button');
    o_saveBtn.type = 'button';
    o_saveBtn.className = 'editor-btn editor-btn-primary';
    o_saveBtn.textContent = 'Сохранить в map.json';
    o_saveBtn.addEventListener('click', () => {
      o_callbacks.fn_onSave();
    });
    o_actions.appendChild(o_saveBtn);

    const o_closeBtn = document.createElement('button');
    o_closeBtn.type = 'button';
    o_closeBtn.className = 'editor-btn';
    o_closeBtn.textContent = 'Закрыть (F2)';
    o_closeBtn.addEventListener('click', () => {
      o_callbacks.fn_onClose();
    });
    o_actions.appendChild(o_closeBtn);

    this.o_panelEl.appendChild(o_actions);

    this.o_statusEl = document.createElement('div');
    this.o_statusEl.className = 'editor-status';
    this.o_statusEl.textContent = 'Готово';
    this.o_panelEl.appendChild(this.o_statusEl);

    o_container.appendChild(this.o_panelEl);
  }

  public setStatus(text_status: string): void {
    this.o_statusEl.textContent = text_status;
  }

  private createCategoryAccordion(
    o_config: IObjectCategoryConfig,
    o_callbacks: IObjectEditorOverlayCallbacks,
    f_initialWidth: number,
    f_initialHeight: number,
    is_initialImpassable: boolean,
    f_initialTurfRadius: number
  ): HTMLDivElement {
    const o_accordion = document.createElement('div');
    o_accordion.className = 'editor-accordion';

    const o_headerBtn = document.createElement('button');
    o_headerBtn.type = 'button';
    o_headerBtn.className = 'editor-btn editor-acc-header';
    o_headerBtn.textContent = `${o_config.text_label} ▸`;

    const o_body = document.createElement('div');
    o_body.className = 'editor-acc-body';
    o_body.style.display = 'none';

    let f_widthScale = f_initialWidth;
    let f_heightScale = f_initialHeight;

    o_body.appendChild(
      this.createScaleSlider('Высота', f_heightScale, 0.2, 3.0, (f_val: number) => {
        f_heightScale = f_val;
        o_callbacks.fn_onScaleChange(o_config.sid_category, f_widthScale, f_heightScale);
      })
    );

    o_body.appendChild(
      this.createScaleSlider('Ширина', f_widthScale, 0.2, 3.0, (f_val: number) => {
        f_widthScale = f_val;
        o_callbacks.fn_onScaleChange(o_config.sid_category, f_widthScale, f_heightScale);
      })
    );

    if (o_config.sid_category === 'trees') {
      o_body.appendChild(
        this.createScaleSlider('Радиус дёрна', f_initialTurfRadius, 0.0, 2.5, (f_val: number) => {
          o_callbacks.fn_onTurfRadiusChange?.(f_val);
        })
      );
    }

    o_body.appendChild(
      this.createCheckbox('Непроходимый', is_initialImpassable, (is_checked: boolean) => {
        o_callbacks.fn_onImpassableChange(o_config.sid_category, is_checked);
      })
    );

    o_headerBtn.addEventListener('click', () => {
      const is_open = o_body.style.display !== 'none';
      o_body.style.display = is_open ? 'none' : 'flex';
      o_headerBtn.textContent = is_open
        ? `${o_config.text_label} ▸`
        : `${o_config.text_label} ▾`;
    });

    o_accordion.appendChild(o_headerBtn);
    o_accordion.appendChild(o_body);
    return o_accordion;
  }

  private createScaleSlider(
    text_name: string,
    f_initial: number,
    f_min: number,
    f_max: number,
    fn_onChange: (f_val: number) => void
  ): HTMLDivElement {
    const o_wrap = document.createElement('div');

    const o_label = document.createElement('div');
    o_label.className = 'editor-subtitle';
    o_label.textContent = `${text_name}: ${f_initial.toFixed(2)}`;
    o_wrap.appendChild(o_label);

    const o_slider = document.createElement('input');
    o_slider.type = 'range';
    o_slider.min = String(f_min);
    o_slider.max = String(f_max);
    o_slider.step = '0.05';
    o_slider.value = String(f_initial);
    o_slider.className = 'editor-slider';
    o_slider.addEventListener('input', () => {
      const f_val = Number(o_slider.value);
      o_label.textContent = `${text_name}: ${f_val.toFixed(2)}`;
      fn_onChange(f_val);
    });
    o_wrap.appendChild(o_slider);

    return o_wrap;
  }

  private createCheckbox(
    text_label: string,
    is_initial: boolean,
    fn_onChange: (is_checked: boolean) => void
  ): HTMLLabelElement {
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
    o_input.checked = is_initial;
    o_input.addEventListener('change', () => {
      fn_onChange(o_input.checked);
    });

    const o_text = document.createElement('span');
    o_text.textContent = text_label;

    o_label.appendChild(o_input);
    o_label.appendChild(o_text);
    return o_label;
  }

  public setVisible(is_visible: boolean): void {
    this.o_panelEl.style.display = is_visible ? 'flex' : 'none';
  }

  public dispose(): void {
    this.o_panelEl.remove();
  }
}

