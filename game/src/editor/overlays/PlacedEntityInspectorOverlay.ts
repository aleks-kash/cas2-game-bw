export interface IPlacedEntityInspectorCallbacks {
  readonly fn_onTeamChange: (sid_team: string) => void;
  readonly fn_onDelete: () => void;
}

interface ITeamButtonConfig {
  readonly sid_team: string;
  readonly text_label: string;
  readonly s_bg: string;
  readonly s_border: string;
}

const A_ENTITY_TEAMS: readonly ITeamButtonConfig[] = [
  { sid_team: 'sid_red', text_label: 'Красные', s_bg: 'rgba(217, 72, 72, 0.25)', s_border: '#d94848' },
  { sid_team: 'sid_blue', text_label: 'Синие', s_bg: 'rgba(74, 133, 232, 0.25)', s_border: '#4a85e8' },
  { sid_team: 'sid_green', text_label: 'Зелёные', s_bg: 'rgba(73, 182, 101, 0.25)', s_border: '#49b665' },
];

/**
 * DOM-инспектор для выбранной на карте размещённой сущности (героя или пехотинца).
 */
export class PlacedEntityInspectorOverlay {
  private readonly o_rootEl: HTMLDivElement;
  private readonly o_titleEl: HTMLDivElement;
  private readonly a_teamBtns: Map<string, HTMLButtonElement>;

  public constructor(o_hudRoot: HTMLElement, o_callbacks: IPlacedEntityInspectorCallbacks) {
    this.o_rootEl = document.createElement('div');
    this.o_rootEl.className = 'editor-panel object-inspector-panel';
    this.o_rootEl.style.display = 'none';

    this.o_titleEl = document.createElement('div');
    this.o_titleEl.className = 'editor-title';
    this.o_rootEl.appendChild(this.o_titleEl);

    const o_teamLabel = document.createElement('div');
    o_teamLabel.className = 'editor-subtitle';
    o_teamLabel.textContent = 'Команда';
    this.o_rootEl.appendChild(o_teamLabel);

    const o_teamRow = document.createElement('div');
    o_teamRow.className = 'editor-row';
    this.a_teamBtns = new Map();

    for (const o_team of A_ENTITY_TEAMS) {
      const o_btn = document.createElement('button');
      o_btn.type = 'button';
      o_btn.className = 'editor-btn';
      o_btn.textContent = o_team.text_label;
      o_btn.style.backgroundColor = o_team.s_bg;
      o_btn.style.borderColor = o_team.s_border;
      o_btn.addEventListener('click', () => {
        o_callbacks.fn_onTeamChange(o_team.sid_team);
      });
      this.a_teamBtns.set(o_team.sid_team, o_btn);
      o_teamRow.appendChild(o_btn);
    }
    this.o_rootEl.appendChild(o_teamRow);

    const o_delBtn = document.createElement('button');
    o_delBtn.type = 'button';
    o_delBtn.className = 'editor-btn editor-btn-danger';
    o_delBtn.textContent = 'Удалить';
    o_delBtn.style.marginTop = '8px';
    o_delBtn.addEventListener('click', () => {
      o_callbacks.fn_onDelete();
    });
    this.o_rootEl.appendChild(o_delBtn);

    o_hudRoot.appendChild(this.o_rootEl);
  }

  public show(text_title: string, sid_team: string): void {
    this.o_titleEl.textContent = text_title;
    this.syncTeam(sid_team);
    this.o_rootEl.style.display = 'flex';
  }

  public hide(): void {
    this.o_rootEl.style.display = 'none';
  }

  public syncTeam(sid_team: string): void {
    for (const [sid_key, o_btn] of this.a_teamBtns.entries()) {
      const is_sel = sid_key === sid_team;
      o_btn.classList.toggle('active', is_sel);
      o_btn.style.boxShadow = is_sel ? '0 0 0 2px #ffffff' : 'none';
      o_btn.style.opacity = is_sel ? '1' : '0.55';
    }
  }

  public dispose(): void {
    this.o_rootEl.remove();
  }
}

