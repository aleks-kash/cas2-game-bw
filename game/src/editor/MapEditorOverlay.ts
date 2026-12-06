export type EditorToolMode =
  | 'move'
  | 'delete'
  | 'tree'
  | 'rock'
  | 'tower'
  | 'camp'
  | 'river_node';

export interface IEditorOverlayCallbacks {
  fn_onModeChange: (sid_mode: EditorToolMode) => void;
  fn_onTeamChange: (sid_team: string) => void;
  fn_onSave: () => void;
  fn_onDownload: () => void;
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
    o_headerEl.className = 'editor-title';
    o_headerEl.textContent = 'Редактор карты (F2)';
    this.o_panelEl.appendChild(o_headerEl);

    const o_modesGrid = document.createElement('div');
    o_modesGrid.className = 'editor-grid';

    const a_modes: { sid_mode: EditorToolMode; text_label: string }[] = [
      { sid_mode: 'move', text_label: 'Переместить' },
      { sid_mode: 'delete', text_label: 'Удалить' },
      { sid_mode: 'tree', text_label: '+ Дерево' },
      { sid_mode: 'rock', text_label: '+ Камень' },
      { sid_mode: 'tower', text_label: '+ Башня' },
      { sid_mode: 'camp', text_label: '+ Лагерь' },
      { sid_mode: 'river_node', text_label: '+ Узел реки' },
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

    const o_teamLabel = document.createElement('div');
    o_teamLabel.className = 'editor-subtitle';
    o_teamLabel.textContent = 'Команда башни:';
    this.o_panelEl.appendChild(o_teamLabel);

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
    this.o_panelEl.appendChild(o_teamRow);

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

