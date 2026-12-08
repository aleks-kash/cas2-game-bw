import { IHeroEntityConfig, O_DEFAULT_HERO_CONFIG } from '../map/MapLayout';
import { EntityPreviewCanvas } from './EntityPreviewCanvas';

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
 * Right-side entity selector panel paired with a centered entity inspector and live preview.
 */
export class EntityEditorOverlay {
  private readonly o_rightPanelEl: HTMLDivElement;
  private readonly o_centerPanelEl: HTMLDivElement;
  private readonly o_centerTitleEl: HTMLDivElement;
  private readonly o_statusEl: HTMLDivElement;
  private readonly o_heroBtnEl: HTMLButtonElement;
  private readonly o_previewCanvas: EntityPreviewCanvas;
  private readonly o_config: IHeroEntityConfig;
  private is_heroSelected: boolean;

  public constructor(
    o_container: HTMLElement,
    o_callbacks: IEntityEditorOverlayCallbacks,
    o_initialHeroConfig?: IHeroEntityConfig
  ) {
    this.o_config = o_initialHeroConfig
      ? { ...o_initialHeroConfig }
      : { ...O_DEFAULT_HERO_CONFIG };
    this.is_heroSelected = false;

    this.o_rightPanelEl = document.createElement('div');
    this.o_rightPanelEl.id = 'entity_editor_panel';
    this.o_rightPanelEl.className = 'editor-panel';
    this.o_rightPanelEl.style.display = 'none';

    this.o_rightPanelEl.appendChild(this.createBreadcrumbs(o_callbacks));

    const o_listEl = document.createElement('div');
    o_listEl.className = 'magic-spell-list';

    this.o_heroBtnEl = document.createElement('button');
    this.o_heroBtnEl.type = 'button';
    this.o_heroBtnEl.className = 'editor-btn';
    this.o_heroBtnEl.textContent = 'Герой';
    this.o_heroBtnEl.addEventListener('click', () => {
      this.selectHero();
    });
    o_listEl.appendChild(this.o_heroBtnEl);
    this.o_rightPanelEl.appendChild(o_listEl);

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
    this.o_rightPanelEl.appendChild(o_actions);

    this.o_statusEl = document.createElement('div');
    this.o_statusEl.className = 'editor-status';
    this.o_statusEl.textContent = 'Выберите сущность';
    this.o_rightPanelEl.appendChild(this.o_statusEl);

    // Center modal panel
    this.o_centerPanelEl = document.createElement('div');
    this.o_centerPanelEl.id = 'entity_editor_center_panel';
    this.o_centerPanelEl.className = 'editor-panel magic-center-panel';
    this.o_centerPanelEl.style.display = 'none';

    const o_centerHeader = document.createElement('div');
    o_centerHeader.className = 'magic-center-header';

    this.o_centerTitleEl = document.createElement('div');
    this.o_centerTitleEl.className = 'editor-title';
    this.o_centerTitleEl.textContent = 'Герой';
    o_centerHeader.appendChild(this.o_centerTitleEl);

    const o_hideCenterBtn = document.createElement('button');
    o_hideCenterBtn.type = 'button';
    o_hideCenterBtn.className = 'editor-btn magic-close-btn';
    o_hideCenterBtn.textContent = '×';
    o_hideCenterBtn.title = 'Закрыть настройки сущности';
    o_hideCenterBtn.addEventListener('click', () => {
      this.clearSelection();
    });
    o_centerHeader.appendChild(o_hideCenterBtn);
    this.o_centerPanelEl.appendChild(o_centerHeader);

    const o_fieldsGrid = document.createElement('div');
    o_fieldsGrid.className = 'magic-fields-grid';
    for (const o_field of this.getHeroFieldSpecs()) {
      o_fieldsGrid.appendChild(this.createStatControl(o_field, o_callbacks));
    }
    this.o_centerPanelEl.appendChild(o_fieldsGrid);

    const o_bottomRow = document.createElement('div');
    o_bottomRow.style.display = 'flex';
    o_bottomRow.style.gap = '16px';
    o_bottomRow.style.alignItems = 'flex-start';

    const o_previewCard = document.createElement('div');
    o_previewCard.className = 'magic-preview-card';
    o_previewCard.style.width = '50%';
    o_previewCard.style.alignSelf = 'flex-start';

    const o_previewTitle = document.createElement('div');
    o_previewTitle.className = 'editor-subtitle';
    o_previewTitle.textContent = 'Внешний вид сущности';
    o_previewCard.appendChild(o_previewTitle);

    this.o_previewCanvas = new EntityPreviewCanvas(o_previewCard, 340, 220, this.o_config);
    o_bottomRow.appendChild(o_previewCard);

    const o_rightOptions = document.createElement('div');
    o_rightOptions.style.flex = '1';
    o_rightOptions.style.display = 'flex';
    o_rightOptions.style.flexDirection = 'column';
    o_rightOptions.style.gap = '8px';
    o_rightOptions.appendChild(
      this.createCheckboxControl(
        'Сталкивается с препятствиями',
        this.o_config.is_blockedByObstacles ?? true,
        (is_checked: boolean) => {
          this.o_config.is_blockedByObstacles = is_checked;
          o_callbacks.fn_onHeroConfigChange({ ...this.o_config });
          this.setStatus('Изменено (не забудьте сохранить)');
        }
      )
    );
    o_bottomRow.appendChild(o_rightOptions);
    this.o_centerPanelEl.appendChild(o_bottomRow);

    o_container.appendChild(this.o_rightPanelEl);
    o_container.appendChild(this.o_centerPanelEl);
  }

  public setVisible(is_visible: boolean): void {
    this.o_rightPanelEl.style.display = is_visible ? 'flex' : 'none';
    if (!is_visible) {
      this.clearSelection();
    }
  }

  public setStatus(text_status: string): void {
    this.o_statusEl.textContent = text_status;
  }

  public dispose(): void {
    this.o_previewCanvas.dispose();
    this.o_rightPanelEl.remove();
    this.o_centerPanelEl.remove();
  }

  private selectHero(): void {
    this.is_heroSelected = true;
    this.o_heroBtnEl.classList.add('active');
    this.o_centerTitleEl.textContent = 'Герой';
    this.o_centerPanelEl.style.display = 'flex';
    this.o_previewCanvas.setConfig(this.o_config);
    this.o_statusEl.textContent = 'Редактирование: Герой';
  }

  private clearSelection(): void {
    if (!this.is_heroSelected) {
      return;
    }
    this.is_heroSelected = false;
    this.o_heroBtnEl.classList.remove('active');
    this.o_centerPanelEl.style.display = 'none';
    this.o_statusEl.textContent = 'Выберите сущность';
  }

  private createBreadcrumbs(o_callbacks: IEntityEditorOverlayCallbacks): HTMLDivElement {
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

    return o_headerEl;
  }

  private getHeroFieldSpecs(): IStatFieldSpec[] {
    return [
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
  }

  private createCheckboxControl(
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
    o_label.style.gridColumn = '1 / -1';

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
      this.o_previewCanvas.setConfig(this.o_config);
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
