import { IObjectScaleOverride } from '../../map/MapLayout';
import { BuildingPreviewCanvas } from '../previews/BuildingPreviewCanvas';

export interface IBuildingEditorOverlayCallbacks {
  fn_onBack: () => void;
  fn_onClose: () => void;
  fn_onSaveToProject: () => void;
  fn_onTowerScaleChange: (o_scale: IObjectScaleOverride) => void;
  fn_onTowerBlockedChange: (is_blocked: boolean) => void;
  fn_onPlaceTowerModeChange: (is_active: boolean) => void;
  fn_onTeamChange: (sid_team: string) => void;
}

/**
 * Buildings editor overlay: right-side panel with building list (Башня)
 * and a centered modal with tower size/collision settings and map placement tools.
 */
export class BuildingEditorOverlay {
  private readonly o_panelEl: HTMLDivElement;
  private readonly o_towerBtnEl: HTMLButtonElement;
  private readonly o_statusEl: HTMLDivElement;
  private readonly o_centerModalEl: HTMLDivElement;
  private readonly o_centerTitleEl: HTMLDivElement;
  private readonly o_statsGridEl: HTMLDivElement;
  private readonly o_bottomRowEl: HTMLDivElement;
  private readonly o_extraRowEl: HTMLDivElement;
  private readonly o_previewCanvas: BuildingPreviewCanvas;
  private readonly o_callbacks: IBuildingEditorOverlayCallbacks;
  private o_towerScale: IObjectScaleOverride;
  private is_towerBlocked: boolean;
  private is_placeTowerActive: boolean;
  private sid_activeTeam: string;

  public constructor(
    o_container: HTMLElement,
    o_callbacks: IBuildingEditorOverlayCallbacks,
    o_initialScale?: IObjectScaleOverride,
    is_initialBlocked: boolean = true,
    sid_initialTeam: string = 'sid_blue'
  ) {
    this.o_callbacks = o_callbacks;
    this.o_towerScale = o_initialScale
      ? { f_width: o_initialScale.f_width, f_height: o_initialScale.f_height }
      : { f_width: 1, f_height: 1 };
    this.is_towerBlocked = is_initialBlocked;
    this.is_placeTowerActive = false;
    this.sid_activeTeam = sid_initialTeam;

    this.o_panelEl = document.createElement('div');
    this.o_panelEl.id = 'building_editor_panel';
    this.o_panelEl.className = 'editor-panel entity-editor-panel';
    this.o_panelEl.style.display = 'none';

    const o_headerRow = document.createElement('div');
    o_headerRow.className = 'editor-title editor-breadcrumbs';

    const o_backBtn = document.createElement('button');
    o_backBtn.type = 'button';
    o_backBtn.className = 'editor-breadcrumb-back';
    o_backBtn.textContent = 'Назад';
    o_backBtn.addEventListener('click', () => {
      this.o_callbacks.fn_onBack();
    });

    const o_sep = document.createElement('span');
    o_sep.className = 'editor-breadcrumb-sep';
    o_sep.textContent = ' -> ';

    const o_title = document.createElement('span');
    o_title.textContent = 'Редактор зданий';

    o_headerRow.appendChild(o_backBtn);
    o_headerRow.appendChild(o_sep);
    o_headerRow.appendChild(o_title);
    this.o_panelEl.appendChild(o_headerRow);

    const o_listEl = document.createElement('div');
    o_listEl.className = 'magic-spell-list';

    this.o_towerBtnEl = document.createElement('button');
    this.o_towerBtnEl.type = 'button';
    this.o_towerBtnEl.className = 'editor-btn';
    this.o_towerBtnEl.textContent = 'Башня';
    this.o_towerBtnEl.addEventListener('click', () => {
      this.selectTower();
    });
    o_listEl.appendChild(this.o_towerBtnEl);
    this.o_panelEl.appendChild(o_listEl);

    const o_divider = document.createElement('div');
    o_divider.className = 'editor-divider';
    this.o_panelEl.appendChild(o_divider);

    const o_saveBtn = document.createElement('button');
    o_saveBtn.type = 'button';
    o_saveBtn.className = 'editor-btn editor-btn-primary';
    o_saveBtn.textContent = 'Сохранить в map.json';
    o_saveBtn.addEventListener('click', () => {
      this.o_callbacks.fn_onSaveToProject();
    });
    this.o_panelEl.appendChild(o_saveBtn);

    const o_closeBtn = document.createElement('button');
    o_closeBtn.type = 'button';
    o_closeBtn.className = 'editor-btn';
    o_closeBtn.textContent = 'Закрыть (F2)';
    o_closeBtn.addEventListener('click', () => {
      this.o_callbacks.fn_onClose();
    });
    this.o_panelEl.appendChild(o_closeBtn);

    this.o_statusEl = document.createElement('div');
    this.o_statusEl.className = 'editor-status';
    this.o_statusEl.textContent = 'Выберите здание';
    this.o_panelEl.appendChild(this.o_statusEl);

    o_container.appendChild(this.o_panelEl);

    this.o_centerModalEl = document.createElement('div');
    this.o_centerModalEl.id = 'building_center_modal';
    this.o_centerModalEl.className = 'editor-panel magic-center-panel';
    this.o_centerModalEl.style.display = 'none';

    const o_modalHeader = document.createElement('div');
    o_modalHeader.className = 'magic-center-header';

    this.o_centerTitleEl = document.createElement('div');
    this.o_centerTitleEl.className = 'editor-title';
    this.o_centerTitleEl.textContent = 'Башня';

    const o_modalCloseBtn = document.createElement('button');
    o_modalCloseBtn.type = 'button';
    o_modalCloseBtn.className = 'editor-btn magic-close-btn';
    o_modalCloseBtn.textContent = '×';
    o_modalCloseBtn.addEventListener('click', () => {
      this.hideCenterModal();
    });

    o_modalHeader.appendChild(this.o_centerTitleEl);
    o_modalHeader.appendChild(o_modalCloseBtn);
    this.o_centerModalEl.appendChild(o_modalHeader);

    this.o_statsGridEl = document.createElement('div');
    this.o_statsGridEl.className = 'magic-fields-grid';
    this.o_centerModalEl.appendChild(this.o_statsGridEl);

    this.o_bottomRowEl = document.createElement('div');
    this.o_bottomRowEl.style.display = 'flex';
    this.o_bottomRowEl.style.gap = '16px';
    this.o_bottomRowEl.style.alignItems = 'flex-start';

    const o_previewCard = document.createElement('div');
    o_previewCard.className = 'magic-preview-card';
    o_previewCard.style.width = '50%';
    o_previewCard.style.alignSelf = 'flex-start';

    const o_previewTitle = document.createElement('div');
    o_previewTitle.className = 'editor-subtitle';
    o_previewTitle.textContent = 'Внешний вид здания';
    o_previewCard.appendChild(o_previewTitle);

    this.o_previewCanvas = new BuildingPreviewCanvas(this.o_towerScale, this.sid_activeTeam);
    o_previewCard.appendChild(this.o_previewCanvas.getElement());
    this.o_bottomRowEl.appendChild(o_previewCard);

    this.o_extraRowEl = document.createElement('div');
    this.o_extraRowEl.style.flex = '1';
    this.o_extraRowEl.style.display = 'flex';
    this.o_extraRowEl.style.flexDirection = 'column';
    this.o_extraRowEl.style.gap = '8px';
    this.o_bottomRowEl.appendChild(this.o_extraRowEl);

    this.o_centerModalEl.appendChild(this.o_bottomRowEl);

    o_container.appendChild(this.o_centerModalEl);
  }

  public setVisible(is_visible: boolean): void {
    this.o_panelEl.style.display = is_visible ? 'flex' : 'none';
    if (!is_visible) {
      this.hideCenterModal();
      this.setPlaceTowerActive(false);
    }
  }

  public isPlaceTowerActive(): boolean {
    return this.is_placeTowerActive;
  }

  public setPlaceTowerActive(is_active: boolean): void {
    this.is_placeTowerActive = is_active;
    this.o_callbacks.fn_onPlaceTowerModeChange(is_active);
  }

  public finishTowerPlacement(): void {
    this.setPlaceTowerActive(false);
    this.o_centerModalEl.style.display = 'flex';
  }

  public setStatus(text_status: string): void {
    this.o_statusEl.textContent = text_status;
  }

  private hideCenterModal(): void {
    this.o_towerBtnEl.classList.remove('active');
    this.o_towerBtnEl.style.borderColor = '';
    this.o_towerBtnEl.style.boxShadow = '';
    this.o_centerModalEl.style.display = 'none';
  }

  private selectTower(): void {
    this.o_towerBtnEl.classList.add('active');
    this.o_towerBtnEl.style.borderColor = '#4ade80';
    this.o_towerBtnEl.style.boxShadow = '0 0 0 2px #4ade80';
    this.o_centerTitleEl.textContent = 'Башня';
    this.o_statsGridEl.innerHTML = '';

    this.o_statsGridEl.appendChild(
      this.createSliderControl('Высота', 0.4, 3.0, 0.05, this.o_towerScale.f_height, (f_val) => {
        this.o_towerScale.f_height = Number(f_val.toFixed(2));
        this.o_previewCanvas.update(this.o_towerScale, this.sid_activeTeam);
        this.o_callbacks.fn_onTowerScaleChange({ ...this.o_towerScale });
      })
    );

    this.o_statsGridEl.appendChild(
      this.createSliderControl('Ширина', 0.4, 3.0, 0.05, this.o_towerScale.f_width, (f_val) => {
        this.o_towerScale.f_width = Number(f_val.toFixed(2));
        this.o_previewCanvas.update(this.o_towerScale, this.sid_activeTeam);
        this.o_callbacks.fn_onTowerScaleChange({ ...this.o_towerScale });
      })
    );

    this.o_statsGridEl.appendChild(
      this.createSliderControl(
        'Очки здоровья',
        100,
        5000,
        50,
        this.o_towerScale.i_maxHp ?? 1500,
        (f_val) => {
          this.o_towerScale.i_maxHp = Math.round(f_val);
          this.o_callbacks.fn_onTowerScaleChange({ ...this.o_towerScale });
        },
        true
      )
    );

    this.o_statsGridEl.appendChild(
      this.createSliderControl(
        'Радиус',
        2,
        40,
        0.5,
        this.o_towerScale.f_visionRadius ?? 14,
        (f_val) => {
          this.o_towerScale.f_visionRadius = Number(f_val.toFixed(2));
          this.o_callbacks.fn_onTowerScaleChange({ ...this.o_towerScale });
        }
      )
    );

    this.o_statsGridEl.appendChild(
      this.createSliderControl(
        'Радиус коллизии',
        0.5,
        15,
        0.1,
        this.o_towerScale.f_collisionRadius ?? 2.2,
        (f_val) => {
          this.o_towerScale.f_collisionRadius = Number(f_val.toFixed(2));
          this.o_callbacks.fn_onTowerScaleChange({ ...this.o_towerScale });
        }
      )
    );

    this.o_extraRowEl.innerHTML = '';

    const o_checkbox = this.createCheckboxControl('Непроходимый', this.is_towerBlocked, (is_checked) => {
      this.is_towerBlocked = is_checked;
      this.o_callbacks.fn_onTowerBlockedChange(is_checked);
    });
    this.o_extraRowEl.appendChild(o_checkbox);

    const o_placeBox = document.createElement('div');
    o_placeBox.className = 'entity-stat-item';
    o_placeBox.style.width = '100%';

    const o_inlineRow = document.createElement('div');
    o_inlineRow.style.display = 'flex';
    o_inlineRow.style.alignItems = 'center';
    o_inlineRow.style.gap = '8px';
    o_inlineRow.style.flexWrap = 'wrap';

    const o_addTowerBtn = document.createElement('button');
    o_addTowerBtn.type = 'button';
    o_addTowerBtn.className = this.is_placeTowerActive ? 'editor-btn active' : 'editor-btn';
    o_addTowerBtn.textContent = '+ Добавить';
    o_addTowerBtn.style.flex = '1';
    o_addTowerBtn.addEventListener('click', () => {
      this.is_placeTowerActive = !this.is_placeTowerActive;
      o_addTowerBtn.classList.toggle('active', this.is_placeTowerActive);
      this.o_callbacks.fn_onPlaceTowerModeChange(this.is_placeTowerActive);
      if (this.is_placeTowerActive) {
        this.o_centerModalEl.style.display = 'none';
      }
    });
    o_inlineRow.appendChild(o_addTowerBtn);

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
        this.o_previewCanvas.update(this.o_towerScale, this.sid_activeTeam);
        this.o_callbacks.fn_onTeamChange(o_team.sid_team);
      });
      a_teamBtns.set(o_team.sid_team, o_btn);
      o_teamRow.appendChild(o_btn);
    }
    applyTeamVisual();
    o_inlineRow.appendChild(o_teamRow);
    o_placeBox.appendChild(o_inlineRow);
    this.o_extraRowEl.appendChild(o_placeBox);

    this.o_previewCanvas.update(this.o_towerScale, this.sid_activeTeam);
    this.o_centerModalEl.style.display = 'flex';
    this.o_statusEl.textContent = 'Редактируется: Башня';
  }

  private createSliderControl(
    text_label: string,
    f_min: number,
    f_max: number,
    f_step: number,
    f_initial: number,
    fn_onChange: (f_val: number) => void,
    is_integer: boolean = false
  ): HTMLDivElement {
    const o_item = document.createElement('div');
    o_item.className = 'entity-stat-item';

    const o_topRow = document.createElement('div');
    o_topRow.className = 'entity-stat-top';

    const o_labelEl = document.createElement('span');
    o_labelEl.className = 'editor-slider-label';
    o_labelEl.textContent = text_label;

    const formatVal = (f_val: number): string =>
      is_integer ? String(Math.round(f_val)) : f_val.toFixed(2);

    const o_numInput = document.createElement('input');
    o_numInput.type = 'number';
    o_numInput.className = 'editor-input magic-stat-input';
    o_numInput.min = String(f_min);
    o_numInput.max = String(f_max);
    o_numInput.step = String(f_step);
    o_numInput.value = formatVal(f_initial);

    o_topRow.appendChild(o_labelEl);
    o_topRow.appendChild(o_numInput);
    o_item.appendChild(o_topRow);

    const o_range = document.createElement('input');
    o_range.type = 'range';
    o_range.className = 'editor-slider';
    o_range.min = String(f_min);
    o_range.max = String(f_max);
    o_range.step = String(f_step);
    o_range.value = String(f_initial);

    o_range.addEventListener('input', () => {
      const f_val = Number(o_range.value);
      o_numInput.value = formatVal(f_val);
      fn_onChange(f_val);
    });

    o_numInput.addEventListener('change', () => {
      const f_raw = Number(o_numInput.value);
      if (Number.isNaN(f_raw)) {
        o_numInput.value = formatVal(Number(o_range.value));
        return;
      }
      const f_clamped = Math.min(f_max, Math.max(f_min, f_raw));
      o_range.value = String(f_clamped);
      o_numInput.value = formatVal(f_clamped);
      fn_onChange(f_clamped);
    });

    o_item.appendChild(o_range);
    return o_item;
  }

  private createCheckboxControl(
    text_label: string,
    is_initial: boolean,
    fn_onChange: (is_checked: boolean) => void
  ): HTMLLabelElement {
    const o_label = document.createElement('label');
    o_label.className = 'editor-checkbox-row';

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

  public dispose(): void {
    this.o_panelEl.remove();
    this.o_centerModalEl.remove();
  }
}

