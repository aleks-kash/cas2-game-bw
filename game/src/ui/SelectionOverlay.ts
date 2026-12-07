import { ISelectableEntity } from '../input/SelectableRegistry';

/**
 * Renders the LMB drag selection box and the selected entity info panel in Russian.
 */
export class SelectionOverlay {
  private readonly o_boxEl: HTMLDivElement;
  private readonly o_panelEl: HTMLDivElement;
  private readonly o_nameEl: HTMLDivElement;
  private readonly o_roleEl: HTMLDivElement;
  private readonly o_hpEl: HTMLDivElement;
  private readonly o_manaEl: HTMLDivElement;

  public constructor(o_container: HTMLElement) {
    this.o_boxEl = document.createElement('div');
    this.o_boxEl.className = 'selection-box';
    this.o_boxEl.style.display = 'none';

    this.o_panelEl = document.createElement('div');
    this.o_panelEl.className = 'selection-panel';
    this.o_panelEl.style.display = 'none';

    this.o_nameEl = document.createElement('div');
    this.o_nameEl.className = 'selection-name';

    this.o_roleEl = document.createElement('div');
    this.o_roleEl.className = 'selection-meta';

    this.o_hpEl = document.createElement('div');
    this.o_hpEl.className = 'selection-meta';

    this.o_manaEl = document.createElement('div');
    this.o_manaEl.className = 'selection-meta';

    this.o_panelEl.appendChild(this.o_nameEl);
    this.o_panelEl.appendChild(this.o_roleEl);
    this.o_panelEl.appendChild(this.o_hpEl);
    this.o_panelEl.appendChild(this.o_manaEl);

    o_container.appendChild(this.o_boxEl);
    o_container.appendChild(this.o_panelEl);
  }

  public showBox(f_left: number, f_top: number, f_width: number, f_height: number): void {
    this.o_boxEl.style.display = 'block';
    this.o_boxEl.style.left = `${f_left}px`;
    this.o_boxEl.style.top = `${f_top}px`;
    this.o_boxEl.style.width = `${f_width}px`;
    this.o_boxEl.style.height = `${f_height}px`;
  }

  public hideBox(): void {
    this.o_boxEl.style.display = 'none';
  }

  public showSelection(a_selected: readonly ISelectableEntity[]): void {
    if (a_selected.length === 0) {
      this.o_panelEl.style.display = 'none';
      return;
    }

    this.o_panelEl.style.display = 'block';
    if (a_selected.length === 1) {
      const o_first = a_selected[0];
      this.o_nameEl.textContent = o_first.text_name;
      this.o_roleEl.textContent = o_first.text_role;
      this.o_hpEl.textContent = o_first.text_hp;
      this.o_manaEl.textContent = o_first.text_mana ?? '';
      return;
    }

    const text_multiName = `Выбрано объектов: ${a_selected.length}`;
    this.o_nameEl.textContent = text_multiName;
    this.o_roleEl.textContent = a_selected.map((o_item) => o_item.text_name).join(', ');
    this.o_hpEl.textContent = '';
    this.o_manaEl.textContent = '';
  }
}

