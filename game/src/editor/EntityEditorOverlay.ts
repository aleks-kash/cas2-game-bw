import { IHeroEntityConfig, O_DEFAULT_HERO_CONFIG } from '../map/MapLayout';

export interface IEntityEditorOverlayCallbacks {
  fn_onHeroConfigChange: (o_config: IHeroEntityConfig) => void;
  fn_onSave: () => void;
  fn_onBack: () => void;
  fn_onClose: () => void;
}

interface IStatFieldSpec {
  text_label: string;
  f_min: number;
  f_max: number;
  f_step: number;
  is_integer: boolean;
  fn_getValue: (o_cfg: IHeroEntityConfig) => number;
  fn_setValue: (o_cfg: IHeroEntityConfig, f_val: number) => void;
}

/**
 * Side panel for editing entity templates (Hero height, width, HP, mana, speed).
 */
export class EntityEditorOverlay {
  private readonly o_panelEl: HTMLDivElement;
  private readonly o_statusEl: HTMLDivElement;
  private readonly o_config: IHeroEntityConfig;

  public constructor(
    o_container: HTMLElement,
    o_callbacks: IEntityEditorOverlayCallbacks,
    o_initialHeroConfig?: IHeroEntityConfig
  ) {
    this.o_config = o_initialHeroConfig
      ? { ...o_initialHeroConfig }
      : { ...O_DEFAULT_HERO_CONFIG };

    this.o_panelEl = document.createElement('div');
    this.o_panelEl.id = 'entity_editor_panel';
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
    o_currentEl.textContent = 'Редактор сущностей';
    o_headerEl.appendChild(o_currentEl);

    this.o_panelEl.appendChild(o_headerEl);
    this.o_panelEl.appendChild(this.createHeroAccordion(o_callbacks));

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

  public setVisible(is_visible: boolean): void {
    this.o_panelEl.style.display = is_visible ? 'flex' : 'none';
  }

  public setStatus(text_status: string): void {
    this.o_statusEl.textContent = text_status;
  }

  public dispose(): void {
    this.o_panelEl.remove();
  }

  private createHeroAccordion(o_callbacks: IEntityEditorOverlayCallbacks): HTMLDivElement {
    const o_accordion = document.createElement('div');
    o_accordion.className = 'editor-accordion';

    const o_headerBtn = document.createElement('button');
    o_headerBtn.type = 'button';
    o_headerBtn.className = 'editor-btn editor-acc-header';
    o_headerBtn.textContent = 'Герой ▸';

    const o_body = document.createElement('div');
    o_body.className = 'editor-acc-body';
    o_body.style.display = 'none';

    const a_fields: IStatFieldSpec[] = [
      {
        text_label: 'Рост',
        f_min: 0.4,
        f_max: 3.0,
        f_step: 0.05,
        is_integer: false,
        fn_getValue: (o_cfg) => o_cfg.f_height,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.f_height = f_val;
        },
      },
      {
        text_label: 'Ширина',
        f_min: 0.4,
        f_max: 3.0,
        f_step: 0.05,
        is_integer: false,
        fn_getValue: (o_cfg) => o_cfg.f_width,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.f_width = f_val;
        },
      },
      {
        text_label: 'Очки здоровья',
        f_min: 50,
        f_max: 5000,
        f_step: 10,
        is_integer: true,
        fn_getValue: (o_cfg) => o_cfg.i_maxHp,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.i_maxHp = Math.round(f_val);
        },
      },
      {
        text_label: 'Очки маны',
        f_min: 0,
        f_max: 3000,
        f_step: 10,
        is_integer: true,
        fn_getValue: (o_cfg) => o_cfg.i_maxMana,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.i_maxMana = Math.round(f_val);
        },
      },
      {
        text_label: 'Скорость',
        f_min: 1,
        f_max: 30,
        f_step: 0.5,
        is_integer: false,
        fn_getValue: (o_cfg) => o_cfg.f_moveSpeed,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.f_moveSpeed = f_val;
        },
      },
    ];

    for (const o_field of a_fields) {
      o_body.appendChild(this.createStatControl(o_field, o_callbacks));
    }

    o_headerBtn.addEventListener('click', () => {
      const is_open = o_body.style.display !== 'none';
      o_body.style.display = is_open ? 'none' : 'flex';
      o_headerBtn.textContent = is_open ? 'Герой ▸' : 'Герой ▾';
    });

    o_accordion.appendChild(o_headerBtn);
    o_accordion.appendChild(o_body);
    return o_accordion;
  }

  private createStatControl(
    o_spec: IStatFieldSpec,
    o_callbacks: IEntityEditorOverlayCallbacks
  ): HTMLDivElement {
    const o_wrap = document.createElement('div');
    const f_initial = o_spec.fn_getValue(this.o_config);

    const o_row = document.createElement('div');
    o_row.className = 'editor-stat-header';

    const o_label = document.createElement('span');
    o_label.className = 'editor-subtitle';
    o_label.textContent = o_spec.text_label;
    o_row.appendChild(o_label);

    const o_numInput = document.createElement('input');
    o_numInput.type = 'number';
    o_numInput.min = String(o_spec.f_min);
    o_numInput.max = String(o_spec.f_max);
    o_numInput.step = String(o_spec.f_step);
    o_numInput.value = o_spec.is_integer ? String(Math.round(f_initial)) : f_initial.toFixed(2);
    o_numInput.className = 'editor-num-input';
    o_row.appendChild(o_numInput);
    o_wrap.appendChild(o_row);

    const o_slider = document.createElement('input');
    o_slider.type = 'range';
    o_slider.min = String(o_spec.f_min);
    o_slider.max = String(o_spec.f_max);
    o_slider.step = String(o_spec.f_step);
    o_slider.value = String(f_initial);
    o_slider.className = 'editor-slider';

    const applyAndEmit = (f_raw: number): void => {
      const f_clamped = Math.max(o_spec.f_min, Math.min(o_spec.f_max, f_raw));
      const f_normalized = o_spec.is_integer ? Math.round(f_clamped) : f_clamped;
      o_spec.fn_setValue(this.o_config, f_normalized);
      o_slider.value = String(f_normalized);
      o_numInput.value = o_spec.is_integer
        ? String(f_normalized)
        : f_normalized.toFixed(2);
      o_callbacks.fn_onHeroConfigChange({ ...this.o_config });
    };

    o_slider.addEventListener('input', () => {
      applyAndEmit(Number(o_slider.value));
    });

    o_numInput.addEventListener('change', () => {
      const f_parsed = Number(o_numInput.value);
      if (Number.isFinite(f_parsed)) {
        applyAndEmit(f_parsed);
      }
    });

    o_wrap.appendChild(o_slider);
    return o_wrap;
  }
}
