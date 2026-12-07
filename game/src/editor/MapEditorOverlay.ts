export type EditorToolMode =
  | 'move'
  | 'delete'
  | 'ruler'
  | 'tree'
  | 'rock'
  | 'tower'
  | 'camp'
  | 'add_node'
  | 'add_lane'
  | 'add_river'
  | 'grass_brush'
  | 'grass_erase';

export interface IEditorOverlayCallbacks {
  fn_onModeChange: (sid_mode: EditorToolMode) => void;
  fn_onToggleLaneLengths: (is_enabled: boolean) => void;
  fn_onTeamChange: (sid_team: string) => void;
  fn_onBrushRadiusChange: (f_radius: number) => void;
  fn_onBrushDensityChange: (i_density: number) => void;
  fn_onSave: () => void;
  fn_onDownload: () => void;
  fn_onBack: () => void;
  fn_onClose: () => void;
}

/**
 * Russian dev-only side panel for placing, moving, deleting, and saving map objects.
 */
export class MapEditorOverlay {
  private readonly o_panelEl: HTMLDivElement;
  private readonly o_statusEl: HTMLDivElement;
  private readonly a_modeButtons: Map<EditorToolMode, HTMLButtonElement>;
  private readonly a_teamButtons: Map<string, HTMLButtonElement>;

  public constructor(o_container: HTMLElement, o_callbacks: IEditorOverlayCallbacks) {
    this.a_modeButtons = new Map<EditorToolMode, HTMLButtonElement>();
    this.a_teamButtons = new Map<string, HTMLButtonElement>();

    this.o_panelEl = document.createElement('div');
    this.o_panelEl.id = 'map_editor_panel';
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
    o_currentEl.textContent = 'Редактор карты';
    o_headerEl.appendChild(o_currentEl);

    this.o_panelEl.appendChild(o_headerEl);

    const o_toolsRow = document.createElement('div');
    o_toolsRow.className = 'editor-row editor-block-sep';

    const a_toolModes: { sid_mode: EditorToolMode; text_label: string }[] = [
      { sid_mode: 'move', text_label: 'Переместить' },
      { sid_mode: 'delete', text_label: 'Удалить' },
      { sid_mode: 'ruler', text_label: 'Линейка' },
    ];
    for (const o_item of a_toolModes) {
      const o_btn = document.createElement('button');
      o_btn.type = 'button';
      o_btn.className = 'editor-btn';
      o_btn.style.flex = '1';
      o_btn.textContent = o_item.text_label;
      o_btn.addEventListener('click', () => {
        this.setActiveMode(o_item.sid_mode);
        o_callbacks.fn_onModeChange(o_item.sid_mode);
      });
      this.a_modeButtons.set(o_item.sid_mode, o_btn);
      o_toolsRow.appendChild(o_btn);
    }
    this.o_panelEl.appendChild(o_toolsRow);

    const o_toggleRow = document.createElement('div');
    o_toggleRow.className = 'editor-row';
    const o_laneLenBtn = document.createElement('button');
    o_laneLenBtn.type = 'button';
    o_laneLenBtn.className = 'editor-btn';
    o_laneLenBtn.style.flex = '1';
    let is_laneLenOn = false;
    o_laneLenBtn.textContent = 'Длина дорог: ВЫКЛ';
    o_laneLenBtn.addEventListener('click', () => {
      is_laneLenOn = !is_laneLenOn;
      o_laneLenBtn.textContent = is_laneLenOn ? 'Длина дорог: ВКЛ' : 'Длина дорог: ВЫКЛ';
      o_laneLenBtn.classList.toggle('is-active', is_laneLenOn);
      o_callbacks.fn_onToggleLaneLengths(is_laneLenOn);
    });
    o_toggleRow.appendChild(o_laneLenBtn);
    this.o_panelEl.appendChild(o_toggleRow);

    const o_modesGrid = document.createElement('div');
    o_modesGrid.className = 'editor-grid editor-block-sep';

    const a_modes: { sid_mode: EditorToolMode; text_label: string }[] = [
      { sid_mode: 'tree', text_label: '+ Дерево' },
      { sid_mode: 'rock', text_label: '+ Камень' },
      { sid_mode: 'camp', text_label: '+ Лагерь' },
      { sid_mode: 'add_node', text_label: '+ Узел' },
      { sid_mode: 'add_lane', text_label: '+ Дорога' },
      { sid_mode: 'add_river', text_label: '+ Река' },
    ];

    for (const o_item of a_modes) {
      const o_btn = document.createElement('button');
      o_btn.type = 'button';
      o_btn.className = 'editor-btn';
      o_btn.textContent = o_item.text_label;
      o_btn.addEventListener('click', () => {
        this.setActiveMode(o_item.sid_mode);
        o_callbacks.fn_onModeChange(o_item.sid_mode);
      });
      this.a_modeButtons.set(o_item.sid_mode, o_btn);
      o_modesGrid.appendChild(o_btn);
    }
    this.o_panelEl.appendChild(o_modesGrid);

    const o_towerAccordion = document.createElement('div');
    o_towerAccordion.className = 'editor-accordion';

    const o_towerHeader = document.createElement('button');
    o_towerHeader.type = 'button';
    o_towerHeader.className = 'editor-btn editor-acc-header';
    o_towerHeader.textContent = 'Башни ▸';

    const o_towerBody = document.createElement('div');
    o_towerBody.className = 'editor-acc-body';
    o_towerBody.style.display = 'none';

    let is_towerOpen = false;
    o_towerHeader.addEventListener('click', () => {
      is_towerOpen = !is_towerOpen;
      o_towerBody.style.display = is_towerOpen ? 'flex' : 'none';
      o_towerHeader.textContent = is_towerOpen ? 'Башни ▾' : 'Башни ▸';
    });

    const o_addTowerBtn = document.createElement('button');
    o_addTowerBtn.type = 'button';
    o_addTowerBtn.className = 'editor-btn';
    o_addTowerBtn.textContent = '+ Башня';
    o_addTowerBtn.addEventListener('click', () => {
      this.setActiveMode('tower');
      o_callbacks.fn_onModeChange('tower');
    });
    this.a_modeButtons.set('tower', o_addTowerBtn);
    o_towerBody.appendChild(o_addTowerBtn);

    const o_teamLabel = document.createElement('div');
    o_teamLabel.className = 'editor-subtitle';
    o_teamLabel.textContent = 'Команда башни:';
    o_towerBody.appendChild(o_teamLabel);

    const o_teamRow = document.createElement('div');
    o_teamRow.className = 'editor-row';
    const a_teams = [
      { sid_team: 'sid_red', text_label: 'Красные' },
      { sid_team: 'sid_blue', text_label: 'Синие' },
      { sid_team: 'sid_green', text_label: 'Зелёные' },
    ];

    for (const o_team of a_teams) {
      const o_btn = document.createElement('button');
      o_btn.type = 'button';
      o_btn.className = 'editor-btn';
      o_btn.textContent = o_team.text_label;
      o_btn.addEventListener('click', () => {
        this.setActiveTeam(o_team.sid_team);
        o_callbacks.fn_onTeamChange(o_team.sid_team);
      });
      this.a_teamButtons.set(o_team.sid_team, o_btn);
      o_teamRow.appendChild(o_btn);
    }
    o_towerBody.appendChild(o_teamRow);

    o_towerAccordion.appendChild(o_towerHeader);
    o_towerAccordion.appendChild(o_towerBody);
    this.o_panelEl.appendChild(o_towerAccordion);

    const o_accordion = document.createElement('div');
    o_accordion.className = 'editor-accordion';

    const o_accHeader = document.createElement('button');
    o_accHeader.type = 'button';
    o_accHeader.className = 'editor-btn editor-acc-header';
    o_accHeader.textContent = 'Кисть травы ▸';

    const o_accBody = document.createElement('div');
    o_accBody.className = 'editor-acc-body';
    o_accBody.style.display = 'none';

    let is_accOpen = false;
    o_accHeader.addEventListener('click', () => {
      is_accOpen = !is_accOpen;
      o_accBody.style.display = is_accOpen ? 'flex' : 'none';
      o_accHeader.textContent = is_accOpen ? 'Кисть травы ▾' : 'Кисть травы ▸';
    });

    const o_grassRow = document.createElement('div');
    o_grassRow.className = 'editor-row';
    const a_grassModes: { sid_mode: EditorToolMode; text_label: string }[] = [
      { sid_mode: 'grass_brush', text_label: '+ Трава' },
      { sid_mode: 'grass_erase', text_label: 'Ластик' },
    ];
    for (const o_item of a_grassModes) {
      const o_btn = document.createElement('button');
      o_btn.type = 'button';
      o_btn.className = 'editor-btn';
      o_btn.style.flex = '1';
      o_btn.textContent = o_item.text_label;
      o_btn.addEventListener('click', () => {
        this.setActiveMode(o_item.sid_mode);
        o_callbacks.fn_onModeChange(o_item.sid_mode);
      });
      this.a_modeButtons.set(o_item.sid_mode, o_btn);
      o_grassRow.appendChild(o_btn);
    }
    o_accBody.appendChild(o_grassRow);

    const o_radiusLabel = document.createElement('div');
    o_radiusLabel.className = 'editor-subtitle';
    o_radiusLabel.textContent = 'Радиус кисти: 8';

    const o_radiusInput = document.createElement('input');
    o_radiusInput.type = 'range';
    o_radiusInput.min = '2';
    o_radiusInput.max = '18';
    o_radiusInput.step = '1';
    o_radiusInput.value = '8';
    o_radiusInput.className = 'editor-slider';
    o_radiusInput.addEventListener('input', () => {
      const f_val = Number(o_radiusInput.value);
      o_radiusLabel.textContent = `Радиус кисти: ${f_val}`;
      o_callbacks.fn_onBrushRadiusChange(f_val);
    });

    const o_densityLabel = document.createElement('div');
    o_densityLabel.className = 'editor-subtitle';
    o_densityLabel.textContent = 'Плотность травы: 20';

    const o_densityInput = document.createElement('input');
    o_densityInput.type = 'range';
    o_densityInput.min = '5';
    o_densityInput.max = '100';
    o_densityInput.step = '5';
    o_densityInput.value = '20';
    o_densityInput.className = 'editor-slider';
    o_densityInput.addEventListener('input', () => {
      const i_val = Number(o_densityInput.value);
      o_densityLabel.textContent = `Плотность травы: ${i_val}`;
      o_callbacks.fn_onBrushDensityChange(i_val);
    });

    o_accBody.appendChild(o_radiusLabel);
    o_accBody.appendChild(o_radiusInput);
    o_accBody.appendChild(o_densityLabel);
    o_accBody.appendChild(o_densityInput);

    o_accordion.appendChild(o_accHeader);
    o_accordion.appendChild(o_accBody);
    this.o_panelEl.appendChild(o_accordion);

    const o_actions = document.createElement('div');
    o_actions.className = 'editor-actions';

    const o_saveBtn = document.createElement('button');
    o_saveBtn.type = 'button';
    o_saveBtn.className = 'editor-btn editor-btn-primary';
    o_saveBtn.textContent = 'Сохранить в map.json';
    o_saveBtn.addEventListener('click', o_callbacks.fn_onSave);

    const o_downloadBtn = document.createElement('button');
    o_downloadBtn.type = 'button';
    o_downloadBtn.className = 'editor-btn';
    o_downloadBtn.textContent = 'Скачать JSON';
    o_downloadBtn.addEventListener('click', o_callbacks.fn_onDownload);

    const o_closeBtn = document.createElement('button');
    o_closeBtn.type = 'button';
    o_closeBtn.className = 'editor-btn';
    o_closeBtn.textContent = 'Закрыть (F2)';
    o_closeBtn.addEventListener('click', o_callbacks.fn_onClose);

    o_actions.appendChild(o_saveBtn);
    o_actions.appendChild(o_downloadBtn);
    o_actions.appendChild(o_closeBtn);
    this.o_panelEl.appendChild(o_actions);

    this.o_statusEl = document.createElement('div');
    this.o_statusEl.className = 'editor-status';
    this.o_statusEl.textContent = 'ЛКМ по карте — действие';
    this.o_panelEl.appendChild(this.o_statusEl);

    o_container.appendChild(this.o_panelEl);
    this.setActiveMode('move');
    this.setActiveTeam('sid_blue');
  }

  public setVisible(is_visible: boolean): void {
    this.o_panelEl.style.display = is_visible ? 'flex' : 'none';
  }

  public setActiveMode(sid_mode: EditorToolMode): void {
    for (const [sid_key, o_btn] of this.a_modeButtons.entries()) {
      o_btn.classList.toggle('is-active', sid_key === sid_mode);
    }
  }

  public setActiveTeam(sid_team: string): void {
    for (const [sid_key, o_btn] of this.a_teamButtons.entries()) {
      o_btn.classList.toggle('is-active', sid_key === sid_team);
    }
  }

  public setStatus(text_message: string): void {
    this.o_statusEl.textContent = text_message;
  }

  public dispose(): void {
    this.o_panelEl.remove();
  }
}

