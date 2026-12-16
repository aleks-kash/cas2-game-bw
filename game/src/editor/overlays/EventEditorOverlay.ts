import { MobWaypointHelper } from '../../mob/MobWaypointHelper';

export interface ISpawnPointMob {
  sid_id: string;
  text_name: string;
  i_count: number;
}

export interface ISpawnPointWaypoint {
  f_x: number;
  f_z: number;
}

export interface ISpawnPointConfig {
  f_x: number;
  f_z: number;
  sid_team?: string;
  sid_condition: 'continuous' | 'quiet';
  i_intervalSec: number;
  f_quietRadius: number;
  is_quietNoMobs: boolean;
  i_quietTimerSec: number;
  a_mobs: ISpawnPointMob[];
  sid_action: 'none' | 'run_to_point';
  a_waypoints: ISpawnPointWaypoint[];
  f_waypointRadius?: number;
}

export interface IEventEditorOverlayCallbacks {
  fn_onSave: () => void;
  fn_onBack: () => void;
  fn_onClose: () => void;
  fn_onSelectEvent?: (sid_event: string) => void;
  fn_onPickSpawnLocation?: () => void;
  fn_onCreateNewSpawn?: () => void;
  fn_onDeleteSpawnPoint?: (f_x: number, f_z: number) => void;
  fn_onPickWaypoint?: () => void;
  fn_onWaypointsChange?: (
    a_waypoints: ISpawnPointWaypoint[],
    o_spawnCoords: { f_x: number; f_z: number } | null,
    f_waypointRadius?: number
  ) => void;
  fn_onSpawnRadiusChange?: (
    f_radius: number,
    is_visible: boolean,
    o_spawnCoords: { f_x: number; f_z: number } | null
  ) => void;
  fn_onSpawnIntervalChange?: (
    i_intervalSec: number,
    o_spawnCoords: { f_x: number; f_z: number } | null
  ) => void;
}

/**
 * Right-side Event Editor panel with event types (e.g. Spawn Point).
 */
export class EventEditorOverlay {
  private readonly o_panelEl: HTMLDivElement;
  private readonly o_centerPanelEl: HTMLDivElement;
  private readonly o_centerTitleEl: HTMLDivElement;
  private readonly o_centerMobsSummaryEl: HTMLSpanElement;
  private readonly o_statusEl: HTMLDivElement;
  private readonly o_spawnCoordsEl: HTMLSpanElement;
  private readonly o_pickSpawnBtn: HTMLButtonElement;
  private readonly o_deleteSpawnBtn: HTMLButtonElement;
  private readonly o_newSpawnBtn: HTMLButtonElement;
  private readonly a_eventButtons: HTMLButtonElement[];
  private sid_selectedEvent: string | null;
  private has_spawnCoords: boolean;
  private readonly fn_syncTeamVisual: () => void;
  private sid_selectedTeam: string = 'sid_red';
  private readonly a_spawnPoints: ISpawnPointConfig[];
  private a_selectedMobsRef: { sid_id: string; text_name: string; i_count: number }[];
  private a_waypointsRef: ISpawnPointWaypoint[];
  private f_waypointRadiusRef: number;
  private fn_renderWaypoints: () => void;
  private fn_updateWaypointBtnState: () => void;
  private fn_loadConfigToForm: (o_cfg: ISpawnPointConfig) => void;
  private readonly o_callbacks: IEventEditorOverlayCallbacks;

  public constructor(
    o_container: HTMLElement,
    o_callbacks: IEventEditorOverlayCallbacks
  ) {
    this.o_callbacks = o_callbacks;
    this.a_eventButtons = [];
    this.sid_selectedEvent = null;
    this.has_spawnCoords = false;
    this.i_activeSpawnIndex = -1;
    this.a_spawnPoints = [];
    this.a_selectedMobsRef = [];
    this.a_waypointsRef = [];
    this.f_waypointRadiusRef = MobWaypointHelper.f_INTERMEDIATE_ARRIVAL_RADIUS;
    this.fn_renderWaypoints = (): void => {};
    this.fn_updateWaypointBtnState = (): void => {};
    this.fn_loadConfigToForm = (): void => {};

    this.o_panelEl = document.createElement('div');
    this.o_panelEl.id = 'event_editor_panel';
    this.o_panelEl.className = 'editor-panel';
    this.o_panelEl.style.display = 'none';

    this.o_panelEl.appendChild(this.createBreadcrumbs(o_callbacks));

    const o_listEl = document.createElement('div');
    o_listEl.className = 'magic-spell-list';

    const a_events: { sid_id: string; text_label: string }[] = [
      { sid_id: 'spawn_point', text_label: 'Точка спавна' }
    ];

    a_events.forEach((o_event) => {
      const o_btn = document.createElement('button');
      o_btn.type = 'button';
      o_btn.className = 'editor-btn';
      o_btn.textContent = o_event.text_label;
      o_btn.addEventListener('click', () => {
        const is_hadActiveSpawn = this.i_activeSpawnIndex >= 0;
        this.selectEvent(o_event.sid_id, o_btn, o_callbacks);
        if (o_event.sid_id === 'spawn_point' && is_hadActiveSpawn) {
          this.o_newSpawnBtn.click();
        }
      });
      this.a_eventButtons.push(o_btn);
      o_listEl.appendChild(o_btn);
    });

    this.o_panelEl.appendChild(o_listEl);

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
    this.o_statusEl.textContent = 'Выберите событие';
    this.o_panelEl.appendChild(this.o_statusEl);

    this.o_centerPanelEl = document.createElement('div');
    this.o_centerPanelEl.id = 'event_editor_center_panel';
    this.o_centerPanelEl.className = 'editor-panel magic-center-panel';
    this.o_centerPanelEl.style.display = 'none';
    this.o_centerPanelEl.style.width = 'min(920px, calc(100vw - 360px))';
    this.o_centerPanelEl.style.height = 'min(620px, calc(100vh - 140px))';

    const o_centerHeader = document.createElement('div');
    o_centerHeader.className = 'magic-center-header';

    const o_headerLeft = document.createElement('div');
    o_headerLeft.style.display = 'flex';
    o_headerLeft.style.alignItems = 'center';
    o_headerLeft.style.gap = '14px';
    o_headerLeft.style.flexWrap = 'wrap';

    this.o_centerTitleEl = document.createElement('div');
    this.o_centerTitleEl.className = 'editor-title';
    this.o_centerTitleEl.textContent = 'Создать точку спавна';
    o_headerLeft.appendChild(this.o_centerTitleEl);

    this.o_centerMobsSummaryEl = document.createElement('span');
    this.o_centerMobsSummaryEl.className = 'editor-status';
    this.o_centerMobsSummaryEl.style.display = 'none';
    o_headerLeft.appendChild(this.o_centerMobsSummaryEl);

    o_centerHeader.appendChild(o_headerLeft);

    const o_hideCenterBtn = document.createElement('button');
    o_hideCenterBtn.type = 'button';
    o_hideCenterBtn.className = 'editor-btn magic-close-btn';
    o_hideCenterBtn.textContent = '×';
    o_hideCenterBtn.title = 'Закрыть';
    o_hideCenterBtn.addEventListener('click', () => {
      this.clearSelection();
    });
    o_centerHeader.appendChild(o_hideCenterBtn);
    this.o_centerPanelEl.appendChild(o_centerHeader);

    const o_splitLayout = document.createElement('div');
    o_splitLayout.style.display = 'flex';
    o_splitLayout.style.gap = '16px';
    o_splitLayout.style.alignItems = 'stretch';
    o_splitLayout.style.flex = '1';
    o_splitLayout.style.minHeight = '0';

    const o_leftArea = document.createElement('div');
    o_leftArea.style.display = 'flex';
    o_leftArea.style.flexDirection = 'column';
    o_leftArea.style.gap = '8px';
    o_leftArea.style.minWidth = '200px';

    const o_rightArea = document.createElement('div');
    o_rightArea.style.display = 'none';
    o_rightArea.style.flex = '1';
    o_rightArea.style.flexDirection = 'column';
    o_rightArea.style.gap = '8px';
    o_rightArea.style.border = '1px solid rgba(255, 255, 255, 0.14)';
    o_rightArea.style.borderRadius = '8px';
    o_rightArea.style.padding = '12px';
    o_rightArea.style.background = 'rgba(0, 0, 0, 0.2)';
    o_rightArea.style.overflowY = 'auto';
    o_rightArea.style.boxSizing = 'border-box';

    const o_collapseRow = document.createElement('div');
    o_collapseRow.style.display = 'flex';
    o_collapseRow.style.justifyContent = 'flex-end';
    o_collapseRow.style.marginBottom = '6px';

    const o_collapseBtn = document.createElement('button');
    o_collapseBtn.type = 'button';
    o_collapseBtn.className = 'editor-btn';
    o_collapseBtn.textContent = '◀';
    o_collapseBtn.title = 'Свернуть панель';
    o_collapseBtn.style.width = '32px';
    o_collapseBtn.style.height = '26px';
    o_collapseBtn.style.padding = '0';
    o_collapseBtn.style.fontSize = '12px';
    o_collapseBtn.style.lineHeight = '1';
    o_collapseRow.appendChild(o_collapseBtn);

    const o_conditionsBtn = document.createElement('button');
    o_conditionsBtn.type = 'button';
    o_conditionsBtn.className = 'editor-btn';
    o_conditionsBtn.textContent = 'Условия для спавна';

    const o_mobGroupBtn = document.createElement('button');
    o_mobGroupBtn.type = 'button';
    o_mobGroupBtn.className = 'editor-btn';
    o_mobGroupBtn.textContent = 'Группа мобов';

    const o_actionBtn = document.createElement('button');
    o_actionBtn.type = 'button';
    o_actionBtn.className = 'editor-btn';
    o_actionBtn.textContent = 'Действие';

    const o_conditionsSection = document.createElement('div');
    o_conditionsSection.style.display = 'none';
    o_conditionsSection.style.flexDirection = 'column';
    o_conditionsSection.style.gap = '8px';

    const o_mobGroupSection = document.createElement('div');
    o_mobGroupSection.style.display = 'none';
    o_mobGroupSection.style.flexDirection = 'column';
    o_mobGroupSection.style.gap = '10px';
    o_mobGroupSection.style.flex = '1';
    o_mobGroupSection.style.minHeight = '0';

    const o_actionSection = document.createElement('div');
    o_actionSection.style.display = 'none';
    o_actionSection.style.flexDirection = 'column';
    o_actionSection.style.gap = '8px';

    const o_availableMobsCol = document.createElement('div');
    o_availableMobsCol.style.display = 'flex';
    o_availableMobsCol.style.flexDirection = 'column';
    o_availableMobsCol.style.gap = '6px';
    o_availableMobsCol.style.width = '180px';
    o_availableMobsCol.style.borderRight = '1px solid rgba(255, 255, 255, 0.14)';
    o_availableMobsCol.style.paddingRight = '12px';

    const o_availableTitle = document.createElement('div');
    o_availableTitle.className = 'editor-status';
    o_availableTitle.textContent = 'Доступные мобы';
    o_availableMobsCol.appendChild(o_availableTitle);

    const o_availableList = document.createElement('div');
    o_availableList.style.display = 'flex';
    o_availableList.style.flexDirection = 'column';
    o_availableList.style.gap = '6px';
    o_availableMobsCol.appendChild(o_availableList);

    const o_selectedMobsCol = document.createElement('div');
    o_selectedMobsCol.style.display = 'flex';
    o_selectedMobsCol.style.flexDirection = 'column';
    o_selectedMobsCol.style.gap = '8px';
    o_selectedMobsCol.style.flex = '1';

    const o_selectedTitle = document.createElement('div');
    o_selectedTitle.className = 'editor-status';
    o_selectedTitle.textContent = 'Выбранные мобы';
    o_selectedMobsCol.appendChild(o_selectedTitle);

    const o_selectedList = document.createElement('div');
    o_selectedList.style.display = 'flex';
    o_selectedList.style.flexDirection = 'column';
    o_selectedList.style.gap = '8px';
    o_selectedMobsCol.appendChild(o_selectedList);

    const a_availableMobs: { sid_id: string; text_name: string }[] = [
      { sid_id: 'footman', text_name: 'Пехотинец' }
    ];
    const a_selectedMobs = this.a_selectedMobsRef;

    const renderMobLists = (): void => {
      o_availableList.innerHTML = '';
      o_selectedList.innerHTML = '';
      this.updateHeaderMobsSummary();

      a_availableMobs.forEach((o_mob, i_idx) => {
        const o_btn = document.createElement('button');
        o_btn.type = 'button';
        o_btn.className = 'editor-btn';
        o_btn.textContent = o_mob.text_name;
        o_btn.addEventListener('click', () => {
          a_availableMobs.splice(i_idx, 1);
          a_selectedMobs.push({
            sid_id: o_mob.sid_id,
            text_name: o_mob.text_name,
            i_count: 1
          });
          renderMobLists();
        });
        o_availableList.appendChild(o_btn);
      });

      a_selectedMobs.forEach((o_mob, i_idx) => {
        const o_row = document.createElement('div');
        o_row.style.display = 'flex';
        o_row.style.alignItems = 'center';
        o_row.style.justifyContent = 'space-between';
        o_row.style.gap = '8px';
        o_row.style.padding = '6px 8px';
        o_row.style.border = '1px solid rgba(255, 255, 255, 0.14)';
        o_row.style.borderRadius = '6px';
        o_row.style.background = 'rgba(255, 255, 255, 0.04)';

        const o_nameEl = document.createElement('span');
        o_nameEl.textContent = o_mob.text_name;
        o_nameEl.style.fontSize = '12px';
        o_nameEl.style.flex = '1';

        const o_countLabel = document.createElement('span');
        o_countLabel.textContent = 'Кол-во:';
        o_countLabel.style.fontSize = '12px';

        const o_countInput = document.createElement('input');
        o_countInput.type = 'number';
        o_countInput.className = 'editor-input';
        o_countInput.min = '1';
        o_countInput.max = '50';
        o_countInput.step = '1';
        o_countInput.value = String(o_mob.i_count);
        o_countInput.style.width = '60px';
        o_countInput.addEventListener('input', () => {
          o_mob.i_count = Math.max(1, Math.min(50, Math.round(Number(o_countInput.value) || 1)));
          this.updateHeaderMobsSummary();
        });

        const o_removeBtn = document.createElement('button');
        o_removeBtn.type = 'button';
        o_removeBtn.className = 'editor-btn';
        o_removeBtn.textContent = 'Убрать';
        o_removeBtn.addEventListener('click', () => {
          a_selectedMobs.splice(i_idx, 1);
          a_availableMobs.push({
            sid_id: o_mob.sid_id,
            text_name: o_mob.text_name
          });
          renderMobLists();
        });

        o_row.appendChild(o_nameEl);
        o_row.appendChild(o_countLabel);
        o_row.appendChild(o_countInput);
        o_row.appendChild(o_removeBtn);
        o_selectedList.appendChild(o_row);
      });
    };

    renderMobLists();

    const o_teamRow = document.createElement('div');
    o_teamRow.style.display = 'flex';
    o_teamRow.style.alignItems = 'center';
    o_teamRow.style.gap = '8px';
    o_teamRow.style.flexWrap = 'wrap';
    o_teamRow.style.paddingBottom = '8px';
    o_teamRow.style.borderBottom = '1px solid rgba(255, 255, 255, 0.14)';

    const a_teams = [
      { sid_team: 'sid_red', text_label: 'Красные', s_bg: 'rgba(217, 72, 72, 0.25)', s_border: '#d94848' },
      { sid_team: 'sid_blue', text_label: 'Синие', s_bg: 'rgba(74, 133, 232, 0.25)', s_border: '#4a85e8' },
      { sid_team: 'sid_green', text_label: 'Зелёные', s_bg: 'rgba(73, 182, 101, 0.25)', s_border: '#49b665' },
      { sid_team: 'sid_neutral', text_label: 'Нейтральная', s_bg: 'rgba(139, 90, 43, 0.3)', s_border: '#8b5a2b' },
    ];
    const a_teamBtns = new Map<string, HTMLButtonElement>();
    const applyTeamVisual = (): void => {
      for (const [sid_key, o_btn] of a_teamBtns.entries()) {
        const is_sel = sid_key === this.sid_selectedTeam;
        o_btn.classList.toggle('active', is_sel);
        o_btn.style.boxShadow = is_sel ? '0 0 0 2px #ffffff' : 'none';
        o_btn.style.opacity = is_sel ? '1' : '0.55';
      }
    };
    this.fn_syncTeamVisual = (): void => {
      const o_active = this.a_spawnPoints[this.i_activeSpawnIndex];
      const s_raw = o_active?.sid_team ?? 'sid_red';
      this.sid_selectedTeam = s_raw.startsWith('sid_') ? s_raw : `sid_${s_raw}`;
      applyTeamVisual();
    };
    for (const o_team of a_teams) {
      const o_teamBtn = document.createElement('button');
      o_teamBtn.type = 'button';
      o_teamBtn.className = 'editor-btn';
      o_teamBtn.textContent = o_team.text_label;
      o_teamBtn.style.background = o_team.s_bg;
      o_teamBtn.style.borderColor = o_team.s_border;
      o_teamBtn.addEventListener('click', () => {
        this.sid_selectedTeam = o_team.sid_team;
        if (this.i_activeSpawnIndex >= 0 && this.a_spawnPoints[this.i_activeSpawnIndex]) {
          this.a_spawnPoints[this.i_activeSpawnIndex].sid_team = this.sid_selectedTeam;
        }
        applyTeamVisual();
      });
      a_teamBtns.set(o_team.sid_team, o_teamBtn);
      o_teamRow.appendChild(o_teamBtn);
    }
    applyTeamVisual();
    o_mobGroupSection.appendChild(o_teamRow);

    const o_mobsColsRow = document.createElement('div');
    o_mobsColsRow.style.display = 'flex';
    o_mobsColsRow.style.flexDirection = 'row';
    o_mobsColsRow.style.gap = '12px';
    o_mobsColsRow.style.flex = '1';
    o_mobsColsRow.style.minHeight = '0';
    o_mobsColsRow.appendChild(o_availableMobsCol);
    o_mobsColsRow.appendChild(o_selectedMobsCol);
    o_mobGroupSection.appendChild(o_mobsColsRow);

    let is_panelCollapsed = false;
    let sid_activeSection: 'conditions' | 'mob_group' | 'action' | null = null;

    const applyPanelCollapsedState = (is_collapsed: boolean): void => {
      is_panelCollapsed = is_collapsed;
      o_collapseBtn.textContent = is_collapsed ? '▶' : '◀';
      o_collapseBtn.title = is_collapsed ? 'Развернуть панель' : 'Свернуть панель';
      if (is_collapsed) {
        o_rightArea.style.display = 'none';
        this.o_centerPanelEl.style.width = '240px';
        this.o_centerPanelEl.style.left = '24px';
        this.o_centerPanelEl.style.transform = 'translate(0, -50%)';
        o_footerRow.style.flexDirection = 'column';
        o_footerRow.style.alignItems = 'stretch';
        this.o_deleteSpawnBtn.style.marginLeft = '0';
      } else {
        this.o_centerPanelEl.style.width = 'min(920px, calc(100vw - 360px))';
        this.o_centerPanelEl.style.left = '';
        this.o_centerPanelEl.style.transform = '';
        o_footerRow.style.flexDirection = 'row';
        o_footerRow.style.alignItems = 'center';
        this.o_deleteSpawnBtn.style.marginLeft = 'auto';
        if (sid_activeSection !== null) {
          o_rightArea.style.display = 'flex';
          o_conditionsSection.style.display = sid_activeSection === 'conditions' ? 'flex' : 'none';
          o_mobGroupSection.style.display = sid_activeSection === 'mob_group' ? 'flex' : 'none';
          o_actionSection.style.display = sid_activeSection === 'action' ? 'flex' : 'none';
        }
      }
    };

    const selectSection = (sid_section: 'conditions' | 'mob_group' | 'action'): void => {
      const is_conditions = sid_section === 'conditions';
      const is_mobGroup = sid_section === 'mob_group';
      const is_action = sid_section === 'action';
      const is_alreadyActive =
        !is_panelCollapsed &&
        ((is_conditions && o_conditionsBtn.classList.contains('is-active')) ||
          (is_mobGroup && o_mobGroupBtn.classList.contains('is-active')) ||
          (is_action && o_actionBtn.classList.contains('is-active')));

      if (is_alreadyActive) {
        sid_activeSection = null;
        o_conditionsBtn.classList.remove('is-active');
        o_mobGroupBtn.classList.remove('is-active');
        o_actionBtn.classList.remove('is-active');
        o_rightArea.style.display = 'none';
        o_conditionsSection.style.display = 'none';
        o_mobGroupSection.style.display = 'none';
        o_actionSection.style.display = 'none';
        return;
      }

      sid_activeSection = sid_section;
      o_conditionsBtn.classList.toggle('is-active', is_conditions);
      o_mobGroupBtn.classList.toggle('is-active', is_mobGroup);
      o_actionBtn.classList.toggle('is-active', is_action);
      if (is_panelCollapsed) {
        applyPanelCollapsedState(false);
      } else {
        o_rightArea.style.display = 'flex';
        o_conditionsSection.style.display = is_conditions ? 'flex' : 'none';
        o_mobGroupSection.style.display = is_mobGroup ? 'flex' : 'none';
        o_actionSection.style.display = is_action ? 'flex' : 'none';
      }
    };

    o_collapseBtn.addEventListener('click', () => {
      applyPanelCollapsedState(!is_panelCollapsed);
    });

    o_conditionsBtn.addEventListener('click', () => {
      selectSection('conditions');
    });
    o_mobGroupBtn.addEventListener('click', () => {
      selectSection('mob_group');
    });
    o_actionBtn.addEventListener('click', () => {
      selectSection('action');
    });

    o_leftArea.appendChild(o_collapseRow);
    o_leftArea.appendChild(o_conditionsBtn);
    o_leftArea.appendChild(o_mobGroupBtn);
    o_leftArea.appendChild(o_actionBtn);

    const createConditionRadio = (
      sid_value: 'continuous' | 'quiet',
      text_label: string,
      is_checked: boolean
    ): HTMLLabelElement => {
      const o_label = document.createElement('label');
      o_label.className = 'editor-checkbox-row';

      const o_radio = document.createElement('input');
      o_radio.type = 'radio';
      o_radio.name = 'event_spawn_condition';
      o_radio.value = sid_value;
      o_radio.checked = is_checked;
      o_radio.addEventListener('change', () => {
        if (o_radio.checked) {
          o_continuousBody.style.display = sid_value === 'continuous' ? 'flex' : 'none';
          o_quietBody.style.display = sid_value === 'quiet' ? 'flex' : 'none';
        }
      });

      const o_span = document.createElement('span');
      o_span.textContent = text_label;

      o_label.appendChild(o_radio);
      o_label.appendChild(o_span);
      return o_label;
    };

    const o_continuousBody = document.createElement('div');
    o_continuousBody.style.display = 'flex';
    o_continuousBody.style.flexDirection = 'column';
    o_continuousBody.style.gap = '8px';

    const o_intervalRow = document.createElement('div');
    o_intervalRow.style.display = 'flex';
    o_intervalRow.style.flexDirection = 'column';
    o_intervalRow.style.gap = '6px';

    const o_intervalHeader = document.createElement('div');
    o_intervalHeader.style.display = 'flex';
    o_intervalHeader.style.justifyContent = 'space-between';
    o_intervalHeader.style.alignItems = 'center';
    o_intervalHeader.style.gap = '8px';

    const o_intervalLabel = document.createElement('span');
    o_intervalLabel.textContent = 'Интервал спавна (сек)';
    o_intervalLabel.style.fontSize = '12px';

    const o_intervalNum = document.createElement('input');
    o_intervalNum.type = 'number';
    o_intervalNum.className = 'editor-input';
    o_intervalNum.min = '1';
    o_intervalNum.max = '120';
    o_intervalNum.step = '1';
    o_intervalNum.value = '10';
    o_intervalNum.style.width = '70px';

    const o_intervalSlider = document.createElement('input');
    o_intervalSlider.type = 'range';
    o_intervalSlider.className = 'editor-slider';
    o_intervalSlider.min = '1';
    o_intervalSlider.max = '120';
    o_intervalSlider.step = '1';
    o_intervalSlider.value = '10';

    const fn_notifyIntervalChange = (i_val: number): void => {
      const o_coords =
        this.i_activeSpawnIndex >= 0 && this.i_activeSpawnIndex < this.a_spawnPoints.length
          ? this.a_spawnPoints[this.i_activeSpawnIndex].o_coords
          : null;
      o_callbacks.fn_onSpawnIntervalChange?.(i_val, o_coords);
    };

    o_intervalSlider.addEventListener('input', () => {
      o_intervalNum.value = o_intervalSlider.value;
      fn_notifyIntervalChange(Math.max(1, Math.min(120, Math.round(Number(o_intervalSlider.value) || 1))));
    });
    o_intervalNum.addEventListener('input', () => {
      const i_val = Math.max(1, Math.min(120, Math.round(Number(o_intervalNum.value) || 1)));
      o_intervalSlider.value = String(i_val);
      fn_notifyIntervalChange(i_val);
    });

    o_intervalHeader.appendChild(o_intervalLabel);
    o_intervalHeader.appendChild(o_intervalNum);
    o_intervalRow.appendChild(o_intervalHeader);
    o_intervalRow.appendChild(o_intervalSlider);
    o_continuousBody.appendChild(o_intervalRow);

    const o_quietBody = document.createElement('div');
    o_quietBody.style.display = 'none';
    o_quietBody.style.flexDirection = 'column';
    o_quietBody.style.gap = '10px';

    const createSliderField = (
      text_label: string,
      f_min: number,
      f_max: number,
      f_step: number,
      f_default: number
    ): HTMLDivElement => {
      const o_row = document.createElement('div');
      o_row.style.display = 'flex';
      o_row.style.flexDirection = 'column';
      o_row.style.gap = '6px';

      const o_header = document.createElement('div');
      o_header.style.display = 'flex';
      o_header.style.justifyContent = 'space-between';
      o_header.style.alignItems = 'center';
      o_header.style.gap = '8px';

      const o_label = document.createElement('span');
      o_label.textContent = text_label;
      o_label.style.fontSize = '12px';

      const o_num = document.createElement('input');
      o_num.type = 'number';
      o_num.className = 'editor-input';
      o_num.min = String(f_min);
      o_num.max = String(f_max);
      o_num.step = String(f_step);
      o_num.value = String(f_default);
      o_num.style.width = '70px';

      const o_slider = document.createElement('input');
      o_slider.type = 'range';
      o_slider.className = 'editor-slider';
      o_slider.min = String(f_min);
      o_slider.max = String(f_max);
      o_slider.step = String(f_step);
      o_slider.value = String(f_default);

      o_slider.addEventListener('input', () => {
        o_num.value = o_slider.value;
      });
      o_num.addEventListener('input', () => {
        const f_val = Math.max(f_min, Math.min(f_max, Number(o_num.value) || f_min));
        o_slider.value = String(f_val);
      });

      o_header.appendChild(o_label);
      o_header.appendChild(o_num);
      o_row.appendChild(o_header);
      o_row.appendChild(o_slider);
      return o_row;
    };

    o_quietBody.appendChild(
      createSliderField('Радиус видимости спавна', 1, 50, 0.5, 10)
    );

    const o_noMobsLabel = document.createElement('label');
    o_noMobsLabel.className = 'editor-checkbox-row';
    const o_noMobsCheckbox = document.createElement('input');
    o_noMobsCheckbox.type = 'checkbox';
    o_noMobsCheckbox.checked = true;
    const o_noMobsSpan = document.createElement('span');
    o_noMobsSpan.textContent = 'В области видимости нет спавна мобов';
    o_noMobsLabel.appendChild(o_noMobsCheckbox);
    o_noMobsLabel.appendChild(o_noMobsSpan);
    o_quietBody.appendChild(o_noMobsLabel);

    o_quietBody.appendChild(
      createSliderField('Таймер (сек)', 1, 120, 1, 10)
    );

    const o_quietHint = document.createElement('div');
    o_quietHint.className = 'editor-status';
    o_quietHint.textContent =
      'Отсчёт через сколько появятся мобы, при условии что в области видимости нет других мобов';
    o_quietBody.appendChild(o_quietHint);

    o_conditionsSection.appendChild(
      createConditionRadio('continuous', 'Постоянный спавн', true)
    );
    o_conditionsSection.appendChild(
      createConditionRadio('quiet', 'Тихий спавн', false)
    );

    const o_divider = document.createElement('div');
    o_divider.style.height = '1px';
    o_divider.style.width = '100%';
    o_divider.style.background = 'rgba(255, 255, 255, 0.14)';
    o_divider.style.margin = '4px 0';
    o_conditionsSection.appendChild(o_divider);
    o_conditionsSection.appendChild(o_continuousBody);
    o_conditionsSection.appendChild(o_quietBody);

    const o_waypointsBody = document.createElement('div');
    o_waypointsBody.style.display = 'none';
    o_waypointsBody.style.flexDirection = 'column';
    o_waypointsBody.style.gap = '8px';

    const o_addWaypointRow = document.createElement('div');
    o_addWaypointRow.style.display = 'flex';
    o_addWaypointRow.style.alignItems = 'center';
    o_addWaypointRow.style.gap = '12px';

    const o_addWaypointBtn = document.createElement('button');
    o_addWaypointBtn.type = 'button';
    o_addWaypointBtn.className = 'editor-btn';
    o_addWaypointBtn.textContent = '+ Добавить контрольную точку';
    o_addWaypointBtn.style.alignSelf = 'flex-start';
    o_addWaypointBtn.style.width = 'auto';
    o_addWaypointBtn.style.padding = '6px 14px';
    o_addWaypointBtn.addEventListener('click', () => {
      if (!this.has_spawnCoords) {
        return;
      }
      o_callbacks.fn_onPickWaypoint?.();
    });
    o_addWaypointRow.appendChild(o_addWaypointBtn);

    const o_waypointWarningEl = document.createElement('span');
    o_waypointWarningEl.textContent = 'Место спавна еще не выбрано!';
    o_waypointWarningEl.style.fontSize = '12px';
    o_waypointWarningEl.style.color = '#ff8a8a';
    o_addWaypointRow.appendChild(o_waypointWarningEl);

    const o_wpRadiusWrap = document.createElement('div');
    o_wpRadiusWrap.style.display = 'flex';
    o_wpRadiusWrap.style.alignItems = 'center';
    o_wpRadiusWrap.style.gap = '8px';
    o_wpRadiusWrap.style.marginLeft = 'auto';

    const o_wpRadiusLabel = document.createElement('span');
    o_wpRadiusLabel.textContent = 'Радиус точки:';
    o_wpRadiusLabel.style.fontSize = '12px';
    o_wpRadiusLabel.style.color = '#cbd5e1';

    const o_wpRadiusRange = document.createElement('input');
    o_wpRadiusRange.type = 'range';
    o_wpRadiusRange.min = '1.5';
    o_wpRadiusRange.max = '15';
    o_wpRadiusRange.step = '0.5';
    o_wpRadiusRange.value = String(this.f_waypointRadiusRef);
    o_wpRadiusRange.style.width = '120px';
    o_wpRadiusRange.style.cursor = 'pointer';

    const o_wpRadiusVal = document.createElement('span');
    o_wpRadiusVal.textContent = this.f_waypointRadiusRef.toFixed(1);
    o_wpRadiusVal.style.fontSize = '12px';
    o_wpRadiusVal.style.minWidth = '30px';
    o_wpRadiusVal.style.textAlign = 'right';
    o_wpRadiusVal.style.color = '#38bdf8';

    o_wpRadiusRange.addEventListener('input', () => {
      const f_val = Number(o_wpRadiusRange.value);
      this.f_waypointRadiusRef = MobWaypointHelper.getEffectiveArrivalRadius(f_val);
      o_wpRadiusVal.textContent = this.f_waypointRadiusRef.toFixed(1);
      this.syncActiveSpawnFromForm();
      this.notifyWaypointsChanged();
    });

    o_wpRadiusWrap.appendChild(o_wpRadiusLabel);
    o_wpRadiusWrap.appendChild(o_wpRadiusRange);
    o_wpRadiusWrap.appendChild(o_wpRadiusVal);
    o_addWaypointRow.appendChild(o_wpRadiusWrap);

    o_waypointsBody.appendChild(o_addWaypointRow);

    this.fn_updateWaypointBtnState = (): void => {
      o_addWaypointBtn.disabled = !this.has_spawnCoords;
      o_addWaypointBtn.style.opacity = this.has_spawnCoords ? '1' : '0.5';
      o_addWaypointBtn.style.cursor = this.has_spawnCoords ? 'pointer' : 'not-allowed';
      o_waypointWarningEl.style.display = this.has_spawnCoords ? 'none' : 'inline';
    };
    this.fn_updateWaypointBtnState();

    const o_waypointsList = document.createElement('div');
    o_waypointsList.style.display = 'flex';
    o_waypointsList.style.flexDirection = 'column';
    o_waypointsList.style.gap = '6px';
    o_waypointsBody.appendChild(o_waypointsList);

    this.fn_renderWaypoints = (): void => {
      o_waypointsList.innerHTML = '';
      this.a_waypointsRef.forEach((o_wp, i_idx) => {
        const o_row = document.createElement('div');
        o_row.style.display = 'flex';
        o_row.style.alignItems = 'center';
        o_row.style.justifyContent = 'space-between';
        o_row.style.gap = '10px';
        o_row.style.padding = '4px 8px';
        o_row.style.borderRadius = '6px';
        o_row.style.background = 'rgba(255, 255, 255, 0.04)';

        const o_coordsSpan = document.createElement('span');
        o_coordsSpan.textContent = `${i_idx + 1}. X: ${o_wp.f_x.toFixed(1)}, Z: ${o_wp.f_z.toFixed(1)}`;
        o_coordsSpan.style.fontSize = '12px';

        const o_delBtn = document.createElement('button');
        o_delBtn.type = 'button';
        o_delBtn.className = 'editor-btn';
        o_delBtn.textContent = 'Удалить';
        o_delBtn.style.width = 'auto';
        o_delBtn.style.padding = '3px 10px';
        o_delBtn.style.borderColor = 'rgba(255, 110, 110, 0.55)';
        o_delBtn.style.color = '#ff8a8a';
        o_delBtn.addEventListener('click', () => {
          this.a_waypointsRef.splice(i_idx, 1);
          this.fn_renderWaypoints();
          this.syncActiveSpawnFromForm();
          this.notifyWaypointsChanged();
        });

        o_row.appendChild(o_coordsSpan);
        o_row.appendChild(o_delBtn);
        o_waypointsList.appendChild(o_row);
      });
    };

    const createActionRadio = (
      sid_value: 'none' | 'run_to_point',
      text_label: string,
      is_checked: boolean
    ): HTMLLabelElement => {
      const o_label = document.createElement('label');
      o_label.className = 'editor-checkbox-row';

      const o_radio = document.createElement('input');
      o_radio.type = 'radio';
      o_radio.name = 'event_spawn_action';
      o_radio.value = sid_value;
      o_radio.checked = is_checked;
      o_radio.addEventListener('change', () => {
        if (o_radio.checked) {
          o_waypointsBody.style.display = sid_value === 'run_to_point' ? 'flex' : 'none';
        }
      });

      const o_span = document.createElement('span');
      o_span.textContent = text_label;

      o_label.appendChild(o_radio);
      o_label.appendChild(o_span);
      return o_label;
    };

    o_actionSection.appendChild(
      createActionRadio('none', 'Без действия', true)
    );
    o_actionSection.appendChild(
      createActionRadio('run_to_point', 'Бежать к выбранной точке', false)
    );

    const o_actionDivider = document.createElement('div');
    o_actionDivider.style.height = '1px';
    o_actionDivider.style.width = '100%';
    o_actionDivider.style.background = 'rgba(255, 255, 255, 0.14)';
    o_actionDivider.style.margin = '4px 0';
    o_actionSection.appendChild(o_actionDivider);
    o_actionSection.appendChild(o_waypointsBody);

    o_rightArea.appendChild(o_conditionsSection);
    o_rightArea.appendChild(o_mobGroupSection);
    o_rightArea.appendChild(o_actionSection);

    o_splitLayout.appendChild(o_leftArea);
    o_splitLayout.appendChild(o_rightArea);
    this.o_centerPanelEl.appendChild(o_splitLayout);

    const o_footerDivider = document.createElement('div');
    o_footerDivider.style.height = '1px';
    o_footerDivider.style.width = '100%';
    o_footerDivider.style.background = 'rgba(255, 255, 255, 0.14)';
    o_footerDivider.style.margin = '4px 0';
    this.o_centerPanelEl.appendChild(o_footerDivider);

    const o_footerRow = document.createElement('div');
    o_footerRow.style.display = 'flex';
    o_footerRow.style.alignItems = 'center';
    o_footerRow.style.gap = '12px';

    this.o_pickSpawnBtn = document.createElement('button');
    this.o_pickSpawnBtn.type = 'button';
    this.o_pickSpawnBtn.className = 'editor-btn';
    this.o_pickSpawnBtn.textContent = 'Указать место спавна';
    this.o_pickSpawnBtn.style.width = 'auto';
    this.o_pickSpawnBtn.style.padding = '6px 14px';
    this.o_pickSpawnBtn.addEventListener('click', () => {
      o_callbacks.fn_onPickSpawnLocation?.();
    });
    o_footerRow.appendChild(this.o_pickSpawnBtn);

    this.o_spawnCoordsEl = document.createElement('span');
    this.o_spawnCoordsEl.className = 'editor-status';
    this.o_spawnCoordsEl.textContent = 'Место не выбрано';
    o_footerRow.appendChild(this.o_spawnCoordsEl);

    this.o_deleteSpawnBtn = document.createElement('button');
    this.o_deleteSpawnBtn.type = 'button';
    this.o_deleteSpawnBtn.className = 'editor-btn';
    this.o_deleteSpawnBtn.textContent = 'Удалить спавн';
    this.o_deleteSpawnBtn.style.width = 'auto';
    this.o_deleteSpawnBtn.style.padding = '6px 14px';
    this.o_deleteSpawnBtn.style.marginLeft = 'auto';
    this.o_deleteSpawnBtn.style.borderColor = 'rgba(255, 110, 110, 0.55)';
    this.o_deleteSpawnBtn.style.color = '#ff8a8a';
    this.o_deleteSpawnBtn.style.display = 'none';
    this.o_deleteSpawnBtn.addEventListener('click', () => {
      if (this.i_activeSpawnIndex >= 0 && this.a_spawnPoints[this.i_activeSpawnIndex]) {
        const o_removed = this.a_spawnPoints.splice(this.i_activeSpawnIndex, 1)[0];
        if (o_removed) {
          this.o_callbacks.fn_onDeleteSpawnPoint?.(o_removed.f_x, o_removed.f_z);
        }
      }
      this.o_newSpawnBtn.click();
      this.setStatus('Точка спавна удалена');
    });
    o_footerRow.appendChild(this.o_deleteSpawnBtn);

    this.o_newSpawnBtn = document.createElement('button');
    this.o_newSpawnBtn.type = 'button';
    this.o_newSpawnBtn.className = 'editor-btn editor-btn-primary';
    this.o_newSpawnBtn.textContent = 'Создать новую точку спавна';
    this.o_newSpawnBtn.style.width = 'auto';
    this.o_newSpawnBtn.style.padding = '6px 14px';
    this.o_newSpawnBtn.style.display = 'none';
    this.o_newSpawnBtn.addEventListener('click', () => {
      this.has_spawnCoords = false;
      this.o_centerTitleEl.textContent = 'Создать точку спавна';
      this.o_centerMobsSummaryEl.style.display = 'none';
      this.o_spawnCoordsEl.textContent = 'Место не выбрано';
      this.o_pickSpawnBtn.textContent = 'Указать место спавна';
      this.o_deleteSpawnBtn.style.display = 'none';
      this.o_newSpawnBtn.style.display = 'none';

      // Reset condition radios
      const o_continuousRadio = this.o_centerPanelEl.querySelector<HTMLInputElement>(
        'input[name="event_spawn_condition"][value="continuous"]'
      );
      if (o_continuousRadio) {
        o_continuousRadio.checked = true;
        o_continuousRadio.dispatchEvent(new Event('change'));
      }

      // Reset action radios
      const o_noneActionRadio = this.o_centerPanelEl.querySelector<HTMLInputElement>(
        'input[name="event_spawn_action"][value="none"]'
      );
      if (o_noneActionRadio) {
        o_noneActionRadio.checked = true;
        o_noneActionRadio.dispatchEvent(new Event('change'));
      }

      // Reset all sliders, number inputs, and checkboxes to their default attributes
      this.i_activeSpawnIndex = -1;
      const a_numInputs = this.o_centerPanelEl.querySelectorAll<HTMLInputElement>('input[type="number"]');
      const a_rangeInputs = this.o_centerPanelEl.querySelectorAll<HTMLInputElement>('input[type="range"]');
      a_numInputs.forEach((o_input) => {
        o_input.value = '10';
      });
      a_rangeInputs.forEach((o_input) => {
        o_input.value = '10';
      });
      this.o_centerPanelEl.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((o_input) => {
        o_input.checked = true;
      });

      // Reset selected mobs
      while (a_selectedMobs.length > 0) {
        const o_removed = a_selectedMobs.pop();
        if (o_removed) {
          a_availableMobs.push({ sid_id: o_removed.sid_id, text_name: o_removed.text_name });
        }
      }
      renderMobLists();
      this.a_waypointsRef = [];
      this.f_waypointRadiusRef = MobWaypointHelper.f_INTERMEDIATE_ARRIVAL_RADIUS;
      o_wpRadiusRange.value = String(this.f_waypointRadiusRef);
      o_wpRadiusVal.textContent = this.f_waypointRadiusRef.toFixed(1);
      this.fn_renderWaypoints();
      this.fn_updateWaypointBtnState();
      this.notifyWaypointsChanged();
      this.notifySpawnRadiusChanged();
      this.o_callbacks.fn_onCreateNewSpawn?.();

      this.setStatus('Создание новой точки спавна');
    });
    o_footerRow.appendChild(this.o_newSpawnBtn);

    this.o_centerPanelEl.appendChild(o_footerRow);

    this.fn_loadConfigToForm = (o_cfg: ISpawnPointConfig): void => {
      const o_condRadio = this.o_centerPanelEl.querySelector<HTMLInputElement>(
        `input[name="event_spawn_condition"][value="${o_cfg.sid_condition}"]`
      );
      if (o_condRadio) {
        o_condRadio.checked = true;
        o_condRadio.dispatchEvent(new Event('change'));
      }
      const o_actRadio = this.o_centerPanelEl.querySelector<HTMLInputElement>(
        `input[name="event_spawn_action"][value="${o_cfg.sid_action}"]`
      );
      if (o_actRadio) {
        o_actRadio.checked = true;
        o_actRadio.dispatchEvent(new Event('change'));
      }
      const a_nums = this.o_centerPanelEl.querySelectorAll<HTMLInputElement>('input[type="number"]');
      const a_ranges = this.o_centerPanelEl.querySelectorAll<HTMLInputElement>('input[type="range"]');
      if (a_nums[0] && a_ranges[0]) {
        a_nums[0].value = String(o_cfg.i_intervalSec);
        a_ranges[0].value = String(o_cfg.i_intervalSec);
      }
      if (a_nums[1] && a_ranges[1]) {
        a_nums[1].value = String(o_cfg.f_quietRadius);
        a_ranges[1].value = String(o_cfg.f_quietRadius);
      }
      if (a_nums[2] && a_ranges[2]) {
        a_nums[2].value = String(o_cfg.i_quietTimerSec);
        a_ranges[2].value = String(o_cfg.i_quietTimerSec);
      }
      const o_chk = this.o_centerPanelEl.querySelector<HTMLInputElement>('input[type="checkbox"]');
      if (o_chk) {
        o_chk.checked = o_cfg.is_quietNoMobs;
      }

      while (a_selectedMobs.length > 0) {
        const o_removed = a_selectedMobs.pop();
        if (o_removed) {
          a_availableMobs.push({ sid_id: o_removed.sid_id, text_name: o_removed.text_name });
        }
      }
      o_cfg.a_mobs.forEach((o_savedMob) => {
        const i_availIdx = a_availableMobs.findIndex((o_m) => o_m.sid_id === o_savedMob.sid_id);
        if (i_availIdx >= 0) {
          a_availableMobs.splice(i_availIdx, 1);
        }
        a_selectedMobs.push({ ...o_savedMob });
      });
      renderMobLists();
      this.a_waypointsRef = (o_cfg.a_waypoints ?? []).map((o_wp) => ({ ...o_wp }));
      this.f_waypointRadiusRef = MobWaypointHelper.getEffectiveArrivalRadius(o_cfg.f_waypointRadius);
      o_wpRadiusRange.value = String(this.f_waypointRadiusRef);
      o_wpRadiusVal.textContent = this.f_waypointRadiusRef.toFixed(1);
      this.fn_renderWaypoints();
      this.notifyWaypointsChanged();
    };

    this.o_centerPanelEl.addEventListener('input', () => {
      this.syncActiveSpawnFromForm();
    });
    this.o_centerPanelEl.addEventListener('change', () => {
      this.syncActiveSpawnFromForm();
    });

    o_container.appendChild(this.o_panelEl);
    o_container.appendChild(this.o_centerPanelEl);
  }

  public setVisible(is_visible: boolean): void {
    this.o_panelEl.style.display = is_visible ? 'flex' : 'none';
    if (!is_visible) {
      this.o_centerPanelEl.style.display = 'none';
    } else if (this.sid_selectedEvent !== null) {
      this.o_centerPanelEl.style.display = 'flex';
    }
  }

  public setStatus(text_status: string): void {
    this.o_statusEl.textContent = text_status;
  }

  public setPickSpawnActive(is_active: boolean): void {
    this.o_pickSpawnBtn.classList.toggle('is-active', is_active);
    this.o_centerPanelEl.style.display = is_active ? 'none' : 'flex';
    if (is_active) {
      this.setStatus('Кликните по карте, чтобы указать место спавна');
    }
  }

  public setPickWaypointActive(is_active: boolean): void {
    this.o_centerPanelEl.style.display = is_active ? 'none' : 'flex';
    if (is_active) {
      this.setStatus('Кликните по карте (Shift — несколько точек, Esc — отмена)');
    }
  }

  public addWaypoint(f_x: number, f_z: number): void {
    this.a_waypointsRef.push({ f_x, f_z });
    this.fn_renderWaypoints();
    this.syncActiveSpawnFromForm();
    this.notifyWaypointsChanged();
  }

  private notifyWaypointsChanged(): void {
    const o_active = this.i_activeSpawnIndex >= 0 ? this.a_spawnPoints[this.i_activeSpawnIndex] : null;
    const o_spawnCoords = o_active ? { f_x: o_active.f_x, f_z: o_active.f_z } : null;
    this.o_callbacks.fn_onWaypointsChange?.(
      this.a_waypointsRef.map((o_wp) => ({ ...o_wp })),
      o_spawnCoords,
      this.f_waypointRadiusRef
    );
  }

  public setSpawnCoordinates(f_x: number, f_z: number): void {
    this.has_spawnCoords = true;
    if (this.i_activeSpawnIndex === -1) {
      const o_newCfg = this.readFormConfig(f_x, f_z);
      o_newCfg.sid_team = this.sid_selectedTeam;
      this.a_spawnPoints.push(o_newCfg);
      this.i_activeSpawnIndex = this.a_spawnPoints.length - 1;
    } else if (this.a_spawnPoints[this.i_activeSpawnIndex]) {
      this.a_spawnPoints[this.i_activeSpawnIndex].f_x = f_x;
      this.a_spawnPoints[this.i_activeSpawnIndex].f_z = f_z;
    }
    this.o_centerTitleEl.textContent = `X: ${f_x.toFixed(1)}, Z: ${f_z.toFixed(1)}`;
    this.o_spawnCoordsEl.textContent = '';
    this.o_pickSpawnBtn.textContent = 'Установить новую точку спавна';
    this.o_deleteSpawnBtn.style.display = 'inline-block';
    this.o_newSpawnBtn.style.display = 'inline-block';
    this.fn_updateWaypointBtnState();
    this.updateHeaderMobsSummary();
    this.notifySpawnRadiusChanged();
    this.setStatus('Место спавна указано');
  }

  public openSpawnPoint(f_x: number, f_z: number): void {
    this.sid_selectedEvent = 'spawn_point';
    if (this.a_eventButtons[0]) {
      this.a_eventButtons[0].classList.add('is-active');
    }
    this.o_centerPanelEl.style.display = 'flex';

    let i_bestIdx = -1;
    let f_bestDistSq = 1.0;
    this.a_spawnPoints.forEach((o_cfg, i_idx) => {
      const f_dx = o_cfg.f_x - f_x;
      const f_dz = o_cfg.f_z - f_z;
      const f_dSq = f_dx * f_dx + f_dz * f_dz;
      if (f_dSq < f_bestDistSq) {
        f_bestDistSq = f_dSq;
        i_bestIdx = i_idx;
      }
    });

    if (i_bestIdx >= 0 && this.a_spawnPoints[i_bestIdx]) {
      this.i_activeSpawnIndex = i_bestIdx;
      this.fn_syncTeamVisual();
      this.fn_loadConfigToForm(this.a_spawnPoints[i_bestIdx]);
    }
    this.setSpawnCoordinates(f_x, f_z);
  }

  private readFormConfig(f_x: number, f_z: number): ISpawnPointConfig {
    const o_condRadio = this.o_centerPanelEl.querySelector<HTMLInputElement>(
      'input[name="event_spawn_condition"]:checked'
    );
    const o_actRadio = this.o_centerPanelEl.querySelector<HTMLInputElement>(
      'input[name="event_spawn_action"]:checked'
    );
    const a_nums = this.o_centerPanelEl.querySelectorAll<HTMLInputElement>('input[type="number"]');
    const o_chk = this.o_centerPanelEl.querySelector<HTMLInputElement>('input[type="checkbox"]');

    return {
      f_x,
      f_z,
      sid_condition: o_condRadio?.value === 'quiet' ? 'quiet' : 'continuous',
      i_intervalSec: Number(a_nums[0]?.value) || 10,
      f_quietRadius: Number(a_nums[1]?.value) || 10,
      is_quietNoMobs: o_chk?.checked ?? true,
      i_quietTimerSec: Number(a_nums[2]?.value) || 10,
      a_mobs: this.a_selectedMobsRef.map((o_m) => ({ ...o_m })),
      sid_team: this.sid_selectedTeam,
      sid_action: o_actRadio?.value === 'run_to_point' ? 'run_to_point' : 'none',
      a_waypoints: this.a_waypointsRef.map((o_wp) => ({ ...o_wp })),
      f_waypointRadius: this.f_waypointRadiusRef,
    };
  }

  private syncActiveSpawnFromForm(): void {
    if (this.i_activeSpawnIndex < 0) {
      return;
    }
    const o_existing = this.a_spawnPoints[this.i_activeSpawnIndex];
    if (!o_existing) {
      return;
    }
    this.a_spawnPoints[this.i_activeSpawnIndex] = this.readFormConfig(o_existing.f_x, o_existing.f_z);
    this.notifySpawnRadiusChanged();
  }

  private notifySpawnRadiusChanged(): void {
    const o_active = this.i_activeSpawnIndex >= 0 ? this.a_spawnPoints[this.i_activeSpawnIndex] : null;
    if (!o_active) {
      this.o_callbacks.fn_onSpawnRadiusChange?.(0, false, null);
      return;
    }
    const is_quiet = o_active.sid_condition === 'quiet';
    this.o_callbacks.fn_onSpawnRadiusChange?.(
      o_active.f_quietRadius,
      is_quiet,
      { f_x: o_active.f_x, f_z: o_active.f_z }
    );
  }

  private updateHeaderMobsSummary(): void {
    if (!this.has_spawnCoords) {
      this.o_centerMobsSummaryEl.style.display = 'none';
      return;
    }
    this.o_centerMobsSummaryEl.style.display = 'inline';
    if (this.a_selectedMobsRef.length === 0) {
      this.o_centerMobsSummaryEl.textContent = 'None';
      return;
    }
    const a_preview = this.a_selectedMobsRef
      .slice(0, 3)
      .map((o_mob) => `${o_mob.text_name} ×${o_mob.i_count}`);
    const text_suffix = this.a_selectedMobsRef.length > 3 ? ' ...' : '';
    this.o_centerMobsSummaryEl.textContent = `${a_preview.join(', ')}${text_suffix}`;
  }

  public getSelectedEvent(): string | null {
    return this.sid_selectedEvent;
  }

  public dispose(): void {
    this.o_panelEl.remove();
    this.o_centerPanelEl.remove();
  }

  private clearSelection(): void {
    this.sid_selectedEvent = null;
    this.a_eventButtons.forEach((o_btn) => {
      o_btn.classList.remove('is-active');
    });
    this.o_centerPanelEl.style.display = 'none';
    this.setStatus('Выберите событие');
  }

  private selectEvent(
    sid_event: string,
    o_activeBtn: HTMLButtonElement,
    o_callbacks: IEventEditorOverlayCallbacks
  ): void {
    this.sid_selectedEvent = sid_event;
    this.a_eventButtons.forEach((o_btn) => {
      o_btn.classList.toggle('is-active', o_btn === o_activeBtn);
    });
    this.o_centerPanelEl.style.display = 'flex';
    this.setStatus(`Выбрано: ${o_activeBtn.textContent ?? sid_event}`);
    o_callbacks.fn_onSelectEvent?.(sid_event);
  }

  public getSpawnPoints(): ISpawnPointConfig[] {
    if (this.i_activeSpawnIndex >= 0 && this.i_activeSpawnIndex < this.a_spawnPoints.length) {
      this.a_spawnPoints[this.i_activeSpawnIndex].a_mobs = this.a_selectedMobsRef.map((o_m) => ({
        ...o_m,
      }));
    }
    return this.a_spawnPoints.map((o_pt) => structuredClone(o_pt));
  }

  public setSpawnPoints(a_spawnPoints: ISpawnPointConfig[]): void {
    this.a_spawnPoints.length = 0;
    for (const o_pt of a_spawnPoints) {
      this.a_spawnPoints.push(structuredClone(o_pt));
    }
    this.i_activeSpawnIndex = this.a_spawnPoints.length > 0 ? 0 : -1;
    this.fn_syncTeamVisual();
    if (this.i_activeSpawnIndex >= 0) {
      this.fn_loadConfigToForm(this.a_spawnPoints[this.i_activeSpawnIndex]);
    }
  }

  private createBreadcrumbs(o_callbacks: IEventEditorOverlayCallbacks): HTMLDivElement {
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
    o_currentEl.textContent = 'Редактор событий';
    o_headerEl.appendChild(o_currentEl);

    return o_headerEl;
  }
}

