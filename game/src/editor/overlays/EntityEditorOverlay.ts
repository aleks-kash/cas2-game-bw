import {
  IFootmanEntityConfig,
  IHeroEntityConfig,
  ISpellDefinition,
  O_DEFAULT_FOOTMAN_CONFIG,
  O_DEFAULT_HERO_CONFIG,
} from '../../map/MapLayout';
import { EntityPreviewCanvas, EntityPreviewKind } from '../previews/EntityPreviewCanvas';
import {
  I_SPELL_ICON_CELL_SIZE,
  SpellIconAtlasService,
} from '../services/SpellIconAtlasService';

export interface IEntityEditorOverlayCallbacks {
  fn_onHeroConfigChange: (o_config: IHeroEntityConfig) => void;
  fn_onFootmanConfigChange: (o_config: IFootmanEntityConfig) => void;
  fn_onSave: () => void;
  fn_onBack: () => void;
  fn_onClose: () => void;
  fn_onPlaceEntityModeChange?: (is_active: boolean, sid_kind: EntityPreviewKind | null) => void;
  fn_onTeamChange?: (sid_team: string) => void;
}

interface IStatFieldSpec<TConfig> {
  text_label: string;
  f_min: number;
  f_max: number;
  f_step: number;
  is_integer: boolean;
  fn_getValue: (o_cfg: TConfig) => number;
  fn_setValue: (o_cfg: TConfig, f_val: number) => void;
}

/**
 * Right-side entity selector panel paired with a centered entity inspector and live preview.
 */
export class EntityEditorOverlay {
  private readonly o_rightPanelEl: HTMLDivElement;
  private readonly o_centerPanelEl: HTMLDivElement;
  private readonly o_centerTitleEl: HTMLDivElement;
  private readonly o_fieldsGridEl: HTMLDivElement;
  private readonly o_rightOptionsEl: HTMLDivElement;
  private readonly o_statusEl: HTMLDivElement;
  private readonly o_heroBtnEl: HTMLButtonElement;
  private readonly o_footmanBtnEl: HTMLButtonElement;
  private readonly o_previewCanvas: EntityPreviewCanvas;
  private readonly o_iconAtlasService: SpellIconAtlasService;
  private readonly a_spells: readonly ISpellDefinition[];
  private readonly o_callbacks: IEntityEditorOverlayCallbacks;
  private readonly o_config: IHeroEntityConfig;
  private readonly o_footmanConfig: IFootmanEntityConfig;
  private sid_selectedEntity: EntityPreviewKind | null;
  private is_placeEntityActive: boolean;
  private is_heroDamageManuallyEdited: boolean;
  private sid_activeTeam: string;

  public constructor(
    o_container: HTMLElement,
    o_callbacks: IEntityEditorOverlayCallbacks,
    o_initialHeroConfig?: IHeroEntityConfig,
    o_initialFootmanConfig?: IFootmanEntityConfig,
    a_spells: readonly ISpellDefinition[] = []
  ) {
    this.o_callbacks = o_callbacks;
    this.o_iconAtlasService = new SpellIconAtlasService();
    this.a_spells = a_spells;
    this.o_config = o_initialHeroConfig
      ? { ...o_initialHeroConfig }
      : { ...O_DEFAULT_HERO_CONFIG };
    this.o_footmanConfig = o_initialFootmanConfig
      ? { ...o_initialFootmanConfig }
      : { ...O_DEFAULT_FOOTMAN_CONFIG };
    this.sid_selectedEntity = null;
    this.is_placeEntityActive = false;
    this.is_heroDamageManuallyEdited = o_initialHeroConfig?.i_attackDamage !== undefined;
    this.sid_activeTeam = 'sid_blue';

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

    this.o_footmanBtnEl = document.createElement('button');
    this.o_footmanBtnEl.type = 'button';
    this.o_footmanBtnEl.className = 'editor-btn';
    this.o_footmanBtnEl.textContent = 'Пехотинец';
    this.o_footmanBtnEl.addEventListener('click', () => {
      this.selectFootman();
    });
    o_listEl.appendChild(this.o_footmanBtnEl);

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

    this.o_fieldsGridEl = document.createElement('div');
    this.o_fieldsGridEl.className = 'magic-fields-grid';
    this.o_centerPanelEl.appendChild(this.o_fieldsGridEl);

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

    this.o_rightOptionsEl = document.createElement('div');
    this.o_rightOptionsEl.style.flex = '1';
    this.o_rightOptionsEl.style.display = 'flex';
    this.o_rightOptionsEl.style.flexDirection = 'column';
    this.o_rightOptionsEl.style.gap = '8px';
    o_bottomRow.appendChild(this.o_rightOptionsEl);
    this.o_centerPanelEl.appendChild(o_bottomRow);

    o_container.appendChild(this.o_rightPanelEl);
    o_container.appendChild(this.o_centerPanelEl);
  }

  public setVisible(is_visible: boolean): void {
    this.o_rightPanelEl.style.display = is_visible ? 'flex' : 'none';
    if (!is_visible) {
      this.is_placeEntityActive = false;
      this.o_callbacks.fn_onPlaceEntityModeChange?.(false, null);
      this.clearSelection();
    }
  }

  public isPlaceEntityActive(): boolean {
    return this.is_placeEntityActive;
  }

  public getSelectedEntityKind(): EntityPreviewKind | null {
    return this.sid_selectedEntity;
  }

  public getActiveTeam(): string {
    return this.sid_activeTeam;
  }

  public finishEntityPlacement(): void {
    this.is_placeEntityActive = false;
    this.o_callbacks.fn_onPlaceEntityModeChange?.(false, this.sid_selectedEntity);
    if (this.sid_selectedEntity !== null) {
      this.o_centerPanelEl.style.display = 'flex';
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
    this.sid_selectedEntity = 'hero';
    this.o_heroBtnEl.classList.add('active');
    this.o_heroBtnEl.style.borderColor = '#4ade80';
    this.o_heroBtnEl.style.boxShadow = '0 0 0 2px #4ade80';
    this.o_footmanBtnEl.classList.remove('active');
    this.o_footmanBtnEl.style.borderColor = '';
    this.o_footmanBtnEl.style.boxShadow = '';
    this.o_centerTitleEl.textContent = 'Герой';
    this.o_centerPanelEl.style.display = 'flex';

    this.o_fieldsGridEl.replaceChildren();
    for (const o_field of this.getHeroFieldSpecs()) {
      this.o_fieldsGridEl.appendChild(
        this.createStatControl(o_field, this.o_config, 'hero', (o_cfg) => {
          this.o_callbacks.fn_onHeroConfigChange({ ...o_cfg });
        })
      );
    }

    this.o_rightOptionsEl.replaceChildren(
      this.createCheckboxControl(
        'Сталкивается с препятствиями',
        this.o_config.is_blockedByObstacles ?? true,
        (is_checked: boolean) => {
          this.o_config.is_blockedByObstacles = is_checked;
          this.o_callbacks.fn_onHeroConfigChange({ ...this.o_config });
          this.setStatus('Изменено (не забудьте сохранить)');
        }
      ),
      this.createCheckboxControl(
        'Непроходимый (имеет коллизию)',
        this.o_config.is_impassable ?? true,
        (is_checked: boolean) => {
          this.o_config.is_impassable = is_checked;
          this.o_callbacks.fn_onHeroConfigChange({ ...this.o_config });
          this.setStatus('Изменено (не забудьте сохранить)');
        }
      ),
      this.createPlacementControls(),
      this.createHeroAttackControls()
    );

    this.o_previewCanvas.setConfig(this.o_config, 'hero');
    this.o_statusEl.textContent = 'Редактирование: Герой';
  }

  private selectFootman(): void {
    this.sid_selectedEntity = 'footman';
    this.o_footmanBtnEl.classList.add('active');
    this.o_footmanBtnEl.style.borderColor = '#4ade80';
    this.o_footmanBtnEl.style.boxShadow = '0 0 0 2px #4ade80';
    this.o_heroBtnEl.classList.remove('active');
    this.o_heroBtnEl.style.borderColor = '';
    this.o_heroBtnEl.style.boxShadow = '';
    this.o_centerTitleEl.textContent = 'Пехотинец';
    this.o_centerPanelEl.style.display = 'flex';

    this.o_fieldsGridEl.replaceChildren();
    for (const o_field of this.getFootmanFieldSpecs()) {
      this.o_fieldsGridEl.appendChild(
        this.createStatControl(o_field, this.o_footmanConfig, 'footman', (o_cfg) => {
          this.o_callbacks.fn_onFootmanConfigChange({ ...o_cfg });
        })
      );
    }

    this.o_rightOptionsEl.replaceChildren(
      this.createCheckboxControl(
        'Сталкивается с препятствиями',
        this.o_footmanConfig.is_blockedByObstacles ?? true,
        (is_checked: boolean) => {
          this.o_footmanConfig.is_blockedByObstacles = is_checked;
          this.o_callbacks.fn_onFootmanConfigChange({ ...this.o_footmanConfig });
          this.setStatus('Изменено (не забудьте сохранить)');
        }
      ),
      this.createCheckboxControl(
        'Непроходимый (имеет коллизию)',
        this.o_footmanConfig.is_impassable ?? true,
        (is_checked: boolean) => {
          this.o_footmanConfig.is_impassable = is_checked;
          this.o_callbacks.fn_onFootmanConfigChange({ ...this.o_footmanConfig });
          this.setStatus('Изменено (не забудьте сохранить)');
        }
      ),
      this.createPlacementControls()
    );

    this.o_previewCanvas.setConfig(this.o_footmanConfig, 'footman');
    this.o_statusEl.textContent = 'Редактирование: Пехотинец';
  }

  private createPlacementControls(): HTMLDivElement {
    const o_inlineRow = document.createElement('div');
    o_inlineRow.style.display = 'flex';
    o_inlineRow.style.alignItems = 'center';
    o_inlineRow.style.gap = '8px';
    o_inlineRow.style.flexWrap = 'wrap';
    o_inlineRow.style.marginTop = '4px';

    const o_addBtn = document.createElement('button');
    o_addBtn.type = 'button';
    o_addBtn.className = this.is_placeEntityActive ? 'editor-btn active' : 'editor-btn';
    o_addBtn.textContent = '+ Добавить';
    o_addBtn.style.minWidth = '120px';
    o_addBtn.addEventListener('click', () => {
      this.is_placeEntityActive = !this.is_placeEntityActive;
      o_addBtn.classList.toggle('active', this.is_placeEntityActive);
      this.o_callbacks.fn_onPlaceEntityModeChange?.(this.is_placeEntityActive, this.sid_selectedEntity);
      if (this.is_placeEntityActive) {
        this.o_centerPanelEl.style.display = 'none';
      }
    });
    o_inlineRow.appendChild(o_addBtn);

    const o_teamRow = document.createElement('div');
    o_teamRow.className = 'editor-row';
    const a_teams = [
      { sid_team: 'sid_red', text_label: 'Красные', s_bg: 'rgba(217, 72, 72, 0.25)', s_border: '#d94848' },
      { sid_team: 'sid_blue', text_label: 'Синие', s_bg: 'rgba(74, 133, 232, 0.25)', s_border: '#4a85e8' },
      { sid_team: 'sid_green', text_label: 'Зелёные', s_bg: 'rgba(73, 182, 101, 0.25)', s_border: '#49b665' },
    ];
    const a_teamBtns: Map<string, HTMLButtonElement> = new Map();
    const applyTeamVisual = (): void => {
      for (const [sid_key, o_teamBtn] of a_teamBtns.entries()) {
        const is_sel = sid_key === this.sid_activeTeam;
        o_teamBtn.classList.toggle('active', is_sel);
        o_teamBtn.style.boxShadow = is_sel ? '0 0 0 2px #ffffff' : 'none';
        o_teamBtn.style.opacity = is_sel ? '1' : '0.55';
      }
    };
    for (const o_team of a_teams) {
      const o_btn = document.createElement('button');
      o_btn.type = 'button';
      o_btn.className = 'editor-btn';
      o_btn.textContent = o_team.text_label;
      o_btn.style.backgroundColor = o_team.s_bg;
      o_btn.style.borderColor = o_team.s_border;
      o_btn.addEventListener('click', () => {
        this.sid_activeTeam = o_team.sid_team;
        applyTeamVisual();
        this.o_previewCanvas.setTeam(o_team.sid_team);
        this.o_callbacks.fn_onTeamChange?.(o_team.sid_team);
      });
      a_teamBtns.set(o_team.sid_team, o_btn);
      o_teamRow.appendChild(o_btn);
    }
    applyTeamVisual();
    o_inlineRow.appendChild(o_teamRow);
    return o_inlineRow;
  }

  private clearSelection(): void {
    if (this.sid_selectedEntity === null) {
      return;
    }
    this.sid_selectedEntity = null;
    this.is_placeEntityActive = false;
    this.sid_activeTeam = 'sid_blue';
    this.o_heroBtnEl.classList.remove('active');
    this.o_heroBtnEl.style.borderColor = '';
    this.o_heroBtnEl.style.boxShadow = '';
    this.o_footmanBtnEl.classList.remove('active');
    this.o_footmanBtnEl.style.borderColor = '';
    this.o_footmanBtnEl.style.boxShadow = '';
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

  private getHeroFieldSpecs(): IStatFieldSpec<IHeroEntityConfig>[] {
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
      {
        text_label: 'Область видимости',
        f_min: 2,
        f_max: 40,
        f_step: 0.5,
        is_integer: false,
        fn_getValue: (o_cfg) => o_cfg.f_visionRadius ?? 16,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.f_visionRadius = f_val;
        },
      },
    ];
  }

  private getFootmanFieldSpecs(): IStatFieldSpec<IFootmanEntityConfig>[] {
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
        f_min: 30,
        f_max: 3000,
        f_step: 10,
        is_integer: true,
        fn_getValue: (o_cfg) => o_cfg.i_maxHp,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.i_maxHp = Math.round(f_val);
        },
      },
      {
        text_label: 'Урон',
        f_min: 1,
        f_max: 200,
        f_step: 1,
        is_integer: true,
        fn_getValue: (o_cfg) => o_cfg.i_damage,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.i_damage = Math.round(f_val);
        },
      },
      {
        text_label: 'Перезарядка атаки (с)',
        f_min: 0.3,
        f_max: 5.0,
        f_step: 0.05,
        is_integer: false,
        fn_getValue: (o_cfg) => o_cfg.f_attackCooldown,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.f_attackCooldown = f_val;
        },
      },
      {
        text_label: 'Скорость',
        f_min: 1,
        f_max: 25,
        f_step: 0.5,
        is_integer: false,
        fn_getValue: (o_cfg) => o_cfg.f_moveSpeed,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.f_moveSpeed = f_val;
        },
      },
      {
        text_label: 'Область видимости',
        f_min: 2,
        f_max: 40,
        f_step: 0.5,
        is_integer: false,
        fn_getValue: (o_cfg) => o_cfg.f_visionRadius ?? 16,
        fn_setValue: (o_cfg, f_val) => {
          o_cfg.f_visionRadius = f_val;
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

  private createStatControl<TConfig extends { f_height: number; f_width: number }>(
    o_spec: IStatFieldSpec<TConfig>,
    o_config: TConfig,
    sid_kind: EntityPreviewKind,
    fn_onChange: (o_cfg: TConfig) => void
  ): HTMLDivElement {
    const o_wrap = document.createElement('div');
    const f_initial = o_spec.fn_getValue(o_config);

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
      o_spec.fn_setValue(o_config, f_normalized);
      o_slider.value = String(f_normalized);
      o_numInput.value = o_spec.is_integer
        ? String(f_normalized)
        : f_normalized.toFixed(2);
      this.o_previewCanvas.setConfig(o_config, sid_kind);
      fn_onChange(o_config);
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

  private createHeroAttackControls(): HTMLDivElement {
    const o_attackBox = document.createElement('div');
    o_attackBox.className = 'entity-stat-item building-attack-box';

    const o_title = document.createElement('div');
    o_title.className = 'editor-subtitle';
    o_title.textContent = 'Атака героя';
    o_attackBox.appendChild(o_title);

    const o_row = document.createElement('div');
    o_row.className = 'building-attack-row';

    const o_iconSlot = document.createElement('div');
    o_iconSlot.className = 'magic-icon-slot building-attack-icon';

    const o_iconCanvas = document.createElement('canvas');
    o_iconCanvas.width = I_SPELL_ICON_CELL_SIZE;
    o_iconCanvas.height = I_SPELL_ICON_CELL_SIZE;
    o_iconCanvas.className = 'magic-icon-canvas';
    o_iconSlot.appendChild(o_iconCanvas);

    const o_iconPlaceholder = document.createElement('span');
    o_iconPlaceholder.className = 'magic-icon-placeholder';
    o_iconPlaceholder.textContent = '?';
    o_iconSlot.appendChild(o_iconPlaceholder);

    const o_fieldsCol = document.createElement('div');
    o_fieldsCol.className = 'building-attack-fields';

    const o_spellSelect = document.createElement('select');
    o_spellSelect.className = 'magic-text-input';
    for (const o_spell of this.a_spells) {
      const o_opt = document.createElement('option');
      o_opt.value = o_spell.sid_id;
      o_opt.textContent = o_spell.text_name;
      o_spellSelect.appendChild(o_opt);
    }

    const s_selectedSpellId =
      this.o_config.sid_spellId ?? this.a_spells[0]?.sid_id ?? 'fire_ball';
    o_spellSelect.value = s_selectedSpellId;

    const o_damageRow = document.createElement('div');
    o_damageRow.className = 'building-attack-damage-row';

    const o_damageLabel = document.createElement('span');
    o_damageLabel.className = 'editor-subtitle';
    o_damageLabel.textContent = 'Урон:';

    const o_damageInput = document.createElement('input');
    o_damageInput.type = 'number';
    o_damageInput.min = '0';
    o_damageInput.step = '1';
    o_damageInput.className = 'editor-num-input building-attack-damage-input';

    const fn_findSpell = (s_id: string): ISpellDefinition | undefined =>
      this.a_spells.find((o_s) => o_s.sid_id === s_id) ?? this.a_spells[0];

    const fn_renderSpellIcon = (o_spell?: ISpellDefinition): void => {
      const o_ctx = o_iconCanvas.getContext('2d');
      if (o_ctx) {
        o_ctx.clearRect(0, 0, o_iconCanvas.width, o_iconCanvas.height);
      }
      if (!o_spell?.o_iconRect) {
        o_iconPlaceholder.style.display = 'flex';
        return;
      }
      o_iconPlaceholder.style.display = 'none';
      const o_rect = o_spell.o_iconRect;
      void this.o_iconAtlasService.tryLoadAtlasImage(Date.now()).then((o_atlasImg) => {
        if (!o_atlasImg || !o_ctx) {
          o_iconPlaceholder.style.display = 'flex';
          return;
        }
        o_ctx.clearRect(0, 0, o_iconCanvas.width, o_iconCanvas.height);
        o_ctx.drawImage(
          o_atlasImg,
          o_rect.i_x,
          o_rect.i_y,
          o_rect.i_w,
          o_rect.i_h,
          0,
          0,
          o_iconCanvas.width,
          o_iconCanvas.height
        );
      });
    };

    const o_initialSpell = fn_findSpell(s_selectedSpellId);
    o_damageInput.value = String(
      this.o_config.i_attackDamage ?? o_initialSpell?.i_damage ?? 80
    );
    fn_renderSpellIcon(o_initialSpell);

    o_spellSelect.addEventListener('change', () => {
      const s_newSpellId = o_spellSelect.value;
      const o_spell = fn_findSpell(s_newSpellId);
      this.o_config.sid_spellId = s_newSpellId;
      if (!this.is_heroDamageManuallyEdited && o_spell) {
        o_damageInput.value = String(o_spell.i_damage);
        this.o_config.i_attackDamage = undefined;
      }
      fn_renderSpellIcon(o_spell);
      this.o_callbacks.fn_onHeroConfigChange({ ...this.o_config });
      this.setStatus('Изменено (не забудьте сохранить)');
    });

    o_damageInput.addEventListener('input', () => {
      const i_val = Math.max(0, Math.round(Number(o_damageInput.value) || 0));
      this.is_heroDamageManuallyEdited = true;
      this.o_config.i_attackDamage = i_val;
      this.o_callbacks.fn_onHeroConfigChange({ ...this.o_config });
      this.setStatus('Изменено (не забудьте сохранить)');
    });

    o_damageRow.appendChild(o_damageLabel);
    o_damageRow.appendChild(o_damageInput);
    o_fieldsCol.appendChild(o_spellSelect);
    o_fieldsCol.appendChild(o_damageRow);

    o_row.appendChild(o_iconSlot);
    o_row.appendChild(o_fieldsCol);
    o_attackBox.appendChild(o_row);
    return o_attackBox;
  }
}
