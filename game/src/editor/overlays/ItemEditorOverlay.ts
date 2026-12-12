import { ItemPreviewCanvas } from '../previews/ItemPreviewCanvas';
import {
  A_AVAILABLE_ITEM_STATS,
  A_ITEM_CATEGORIES,
  IItemDefinition,
  TItemCategory,
  TItemStatKey,
  cloneItem,
} from '../types/ItemTypes';

export interface IItemEditorOverlayCallbacks {
  fn_onItemsChange: (a_items: IItemDefinition[]) => void;
  fn_onSave: () => void;
  fn_onBack: () => void;
  fn_onClose: () => void;
}

/**
 * Developer Mode Item Editor overlay:
 * - Right-side accordion with categories (Staff, Book, Armor) and their items
 * - Central inspector with string ID, dynamic add/remove stats, and 2 visual previews (large & small)
 */
export class ItemEditorOverlay {
  private readonly o_palettePanelEl: HTMLDivElement;
  private readonly o_listContainerEl: HTMLDivElement;
  private readonly o_inspectorEl: HTMLDivElement;
  private readonly o_statusEl: HTMLDivElement;
  private readonly o_callbacks: IItemEditorOverlayCallbacks;
  private readonly a_items: IItemDefinition[];
  private readonly a_itemButtons: Map<string, HTMLButtonElement> = new Map();
  private readonly a_expandedCategories: Set<TItemCategory> = new Set();

  private sid_selectedId: string | null = null;
  private is_statMenuOpen: boolean = false;
  private o_largePreview: ItemPreviewCanvas | null = null;
  private o_smallPreview: ItemPreviewCanvas | null = null;

  public constructor(
    o_container: HTMLElement,
    o_callbacks: IItemEditorOverlayCallbacks,
    a_initialItems: IItemDefinition[]
  ) {
    this.o_callbacks = o_callbacks;
    this.a_items = a_initialItems.map((o_item) => cloneItem(o_item));

    this.o_palettePanelEl = this.createPalettePanel();
    this.o_listContainerEl = this.o_palettePanelEl.querySelector('.item-list-container') as HTMLDivElement;
    this.o_statusEl = this.o_palettePanelEl.querySelector('.editor-status') as HTMLDivElement;
    o_container.appendChild(this.o_palettePanelEl);

    this.o_inspectorEl = document.createElement('div');
    this.o_inspectorEl.id = 'item_inspector_panel';
    this.o_inspectorEl.className = 'editor-panel magic-inspector-panel';
    this.o_inspectorEl.style.display = 'none';
    this.o_inspectorEl.style.position = 'fixed';
    this.o_inspectorEl.style.top = '50%';
    this.o_inspectorEl.style.left = '50%';
    this.o_inspectorEl.style.transform = 'translate(-50%, -50%)';
    this.o_inspectorEl.style.width = '640px';
    this.o_inspectorEl.style.maxWidth = '92vw';
    this.o_inspectorEl.style.maxHeight = '86vh';
    this.o_inspectorEl.style.overflowY = 'auto';
    this.o_inspectorEl.style.flexDirection = 'column';
    this.o_inspectorEl.style.gap = '12px';
    this.o_inspectorEl.style.zIndex = '35';
    o_container.appendChild(this.o_inspectorEl);

    this.renderPalette();
  }

  public setVisible(is_visible: boolean): void {
    const s_display = is_visible ? 'flex' : 'none';
    this.o_palettePanelEl.style.display = s_display;
    if (!is_visible) {
      this.o_inspectorEl.style.display = 'none';
      this.disposePreviews();
    } else if (this.sid_selectedId !== null) {
      this.renderInspector();
    }
  }

  public setStatus(text_message: string): void {
    this.o_statusEl.textContent = text_message;
  }

  public dispose(): void {
    this.disposePreviews();
    this.o_palettePanelEl.remove();
    this.o_inspectorEl.remove();
  }

  private createPalettePanel(): HTMLDivElement {
    const o_panel = document.createElement('div');
    o_panel.id = 'item_palette_panel';
    o_panel.className = 'editor-panel';
    o_panel.style.display = 'none';

    const o_headerEl = document.createElement('div');
    o_headerEl.className = 'editor-title editor-breadcrumbs';

    const o_backBtn = document.createElement('button');
    o_backBtn.type = 'button';
    o_backBtn.className = 'editor-breadcrumb-back';
    o_backBtn.textContent = 'Назад';
    o_backBtn.addEventListener('click', () => {
      this.o_callbacks.fn_onBack();
    });
    o_headerEl.appendChild(o_backBtn);

    const o_sep = document.createElement('span');
    o_sep.className = 'editor-breadcrumb-sep';
    o_sep.textContent = ' -> ';
    o_headerEl.appendChild(o_sep);

    const o_current = document.createElement('span');
    o_current.textContent = 'Редактор предметов';
    o_headerEl.appendChild(o_current);
    o_panel.appendChild(o_headerEl);

    const o_listContainer = document.createElement('div');
    o_listContainer.className = 'item-list-container';
    o_listContainer.style.display = 'flex';
    o_listContainer.style.flexDirection = 'column';
    o_listContainer.style.gap = '6px';
    o_listContainer.style.maxHeight = '52vh';
    o_listContainer.style.overflowY = 'auto';
    o_panel.appendChild(o_listContainer);

    const o_actions = document.createElement('div');
    o_actions.className = 'editor-actions';

    const o_saveBtn = document.createElement('button');
    o_saveBtn.type = 'button';
    o_saveBtn.className = 'editor-btn editor-btn-primary';
    o_saveBtn.textContent = 'Сохранить в map.json';
    o_saveBtn.addEventListener('click', () => {
      this.o_callbacks.fn_onSave();
    });
    o_actions.appendChild(o_saveBtn);

    const o_closeBtn = document.createElement('button');
    o_closeBtn.type = 'button';
    o_closeBtn.className = 'editor-btn';
    o_closeBtn.textContent = 'Закрыть (F2)';
    o_closeBtn.addEventListener('click', () => {
      this.o_callbacks.fn_onClose();
    });
    o_actions.appendChild(o_closeBtn);
    o_panel.appendChild(o_actions);

    const o_status = document.createElement('div');
    o_status.className = 'editor-status';
    o_status.textContent = 'Выберите предмет';
    o_panel.appendChild(o_status);

    return o_panel;
  }

  private renderPalette(): void {
    this.o_listContainerEl.innerHTML = '';
    this.a_itemButtons.clear();

    const o_title = document.createElement('div');
    o_title.className = 'editor-section-title';
    o_title.textContent = 'Категории предметов';
    this.o_listContainerEl.appendChild(o_title);

    for (const o_cat of A_ITEM_CATEGORIES) {
      const is_expanded = this.a_expandedCategories.has(o_cat.sid_category);
      const a_catItems = this.a_items.filter(
        (o_item) => o_item.sid_category === o_cat.sid_category
      );

      const o_headerBtn = document.createElement('button');
      o_headerBtn.type = 'button';
      o_headerBtn.className = 'editor-btn';
      o_headerBtn.style.display = 'flex';
      o_headerBtn.style.justifyContent = 'space-between';
      o_headerBtn.style.alignItems = 'center';
      o_headerBtn.style.width = '100%';
      o_headerBtn.style.marginTop = '4px';
      o_headerBtn.textContent = `${is_expanded ? '▾' : '▸'} ${o_cat.text_name} (${a_catItems.length})`;
      o_headerBtn.addEventListener('click', () => {
        if (this.a_expandedCategories.has(o_cat.sid_category)) {
          this.a_expandedCategories.delete(o_cat.sid_category);
        } else {
          this.a_expandedCategories.add(o_cat.sid_category);
        }
        this.renderPalette();
      });
      this.o_listContainerEl.appendChild(o_headerBtn);

      if (is_expanded) {
        const o_list = document.createElement('div');
        o_list.style.display = 'flex';
        o_list.style.flexDirection = 'column';
        o_list.style.gap = '4px';
        o_list.style.paddingLeft = '10px';
        o_list.style.marginTop = '4px';
        o_list.style.marginBottom = '4px';

        for (const o_item of a_catItems) {
          const o_btn = document.createElement('button');
          o_btn.type = 'button';
          o_btn.className = 'editor-btn magic-item-btn';
          if (o_item.sid_id === this.sid_selectedId) {
            o_btn.classList.add('is-active');
          }
          o_btn.textContent = o_item.text_name;
          o_btn.addEventListener('click', () => {
            this.selectItem(o_item.sid_id);
          });
          this.a_itemButtons.set(o_item.sid_id, o_btn);
          o_list.appendChild(o_btn);
        }
        this.o_listContainerEl.appendChild(o_list);
      }
    }
  }

  private selectItem(sid_id: string): void {
    this.sid_selectedId = sid_id;
    this.is_statMenuOpen = false;
    for (const [sid_key, o_btn] of this.a_itemButtons.entries()) {
      o_btn.classList.toggle('is-active', sid_key === sid_id);
    }
    this.renderInspector();
  }

  private getSelectedItem(): IItemDefinition | null {
    if (this.sid_selectedId === null) {
      return null;
    }
    return this.a_items.find((o_item) => o_item.sid_id === this.sid_selectedId) ?? null;
  }

  private renderInspector(): void {
    const o_item = this.getSelectedItem();
    this.disposePreviews();
    this.o_inspectorEl.innerHTML = '';

    if (!o_item) {
      this.o_inspectorEl.style.display = 'none';
      return;
    }

    this.o_inspectorEl.style.display = 'flex';

    // Header
    const o_header = document.createElement('div');
    o_header.className = 'magic-inspector-header';

    const o_title = document.createElement('span');
    o_title.className = 'magic-inspector-title';
    o_title.textContent = o_item.text_name;
    o_header.appendChild(o_title);

    const o_closeBtn = document.createElement('button');
    o_closeBtn.type = 'button';
    o_closeBtn.className = 'editor-btn';
    o_closeBtn.textContent = '×';
    o_closeBtn.addEventListener('click', () => {
      this.sid_selectedId = null;
      this.o_inspectorEl.style.display = 'none';
      this.renderPalette();
    });
    o_header.appendChild(o_closeBtn);
    this.o_inspectorEl.appendChild(o_header);

    // String ID
    const o_idRow = document.createElement('div');
    o_idRow.className = 'magic-field-box';
    const o_idLabel = document.createElement('label');
    o_idLabel.className = 'magic-field-label';
    o_idLabel.textContent = 'ID предмета';
    const o_idInput = document.createElement('input');
    o_idInput.type = 'text';
    o_idInput.className = 'editor-input';
    o_idInput.value = o_item.sid_id;
    o_idInput.readOnly = true;
    o_idRow.appendChild(o_idLabel);
    o_idRow.appendChild(o_idInput);
    this.o_inspectorEl.appendChild(o_idRow);

    // Stats section
    const o_statsSection = document.createElement('div');
    o_statsSection.style.display = 'flex';
    o_statsSection.style.flexDirection = 'column';
    o_statsSection.style.gap = '6px';

    const o_statsHeader = document.createElement('div');
    o_statsHeader.style.display = 'flex';
    o_statsHeader.style.justifyContent = 'space-between';
    o_statsHeader.style.alignItems = 'center';

    const o_statsTitle = document.createElement('span');
    o_statsTitle.className = 'magic-field-label';
    o_statsTitle.textContent = 'Характеристики';
    o_statsHeader.appendChild(o_statsTitle);

    const a_usedKeys = new Set(o_item.a_stats.map((o_s) => o_s.sid_key));
    const a_availableStats = A_AVAILABLE_ITEM_STATS.filter(
      (o_def) => !a_usedKeys.has(o_def.sid_key)
    );

    const o_addBtn = document.createElement('button');
    o_addBtn.type = 'button';
    o_addBtn.className = 'editor-btn editor-btn-primary';
    o_addBtn.textContent = '+ Добавить';
    o_addBtn.disabled = a_availableStats.length === 0;
    o_addBtn.addEventListener('click', () => {
      this.is_statMenuOpen = !this.is_statMenuOpen;
      this.renderInspector();
    });
    o_statsHeader.appendChild(o_addBtn);
    o_statsSection.appendChild(o_statsHeader);

    // Dropdown of available stats
    if (this.is_statMenuOpen && a_availableStats.length > 0) {
      const o_menu = document.createElement('div');
      o_menu.style.display = 'flex';
      o_menu.style.flexWrap = 'wrap';
      o_menu.style.gap = '4px';
      o_menu.style.padding = '6px';
      o_menu.style.background = 'rgba(0, 0, 0, 0.35)';
      o_menu.style.borderRadius = '6px';

      for (const o_statDef of a_availableStats) {
        const o_statBtn = document.createElement('button');
        o_statBtn.type = 'button';
        o_statBtn.className = 'editor-btn';
        o_statBtn.textContent = o_statDef.text_name;
        o_statBtn.addEventListener('click', () => {
          o_item.a_stats.push({
            sid_key: o_statDef.sid_key,
            i_value: o_statDef.i_defaultValue,
          });
          this.is_statMenuOpen = false;
          this.emitItemsChange();
          this.renderInspector();
        });
        o_menu.appendChild(o_statBtn);
      }
      o_statsSection.appendChild(o_menu);
    }

    // Active stats list
    for (const o_statEntry of o_item.a_stats) {
      const o_statDef = A_AVAILABLE_ITEM_STATS.find(
        (o_def) => o_def.sid_key === o_statEntry.sid_key
      );
      if (!o_statDef) {
        continue;
      }

      const o_row = document.createElement('div');
      o_row.style.display = 'flex';
      o_row.style.alignItems = 'center';
      o_row.style.gap = '8px';

      const o_label = document.createElement('span');
      o_label.className = 'magic-field-label';
      o_label.style.flex = '1';
      o_label.textContent = o_statDef.text_name;

      const o_numInput = document.createElement('input');
      o_numInput.type = 'number';
      o_numInput.className = 'editor-input';
      o_numInput.style.width = '90px';
      o_numInput.min = String(o_statDef.i_min);
      o_numInput.max = String(o_statDef.i_max);
      o_numInput.value = String(o_statEntry.i_value);
      o_numInput.addEventListener('input', () => {
        const i_parsed = Number.parseInt(o_numInput.value, 10);
        if (!Number.isNaN(i_parsed)) {
          o_statEntry.i_value = Math.max(o_statDef.i_min, Math.min(o_statDef.i_max, i_parsed));
          this.emitItemsChange();
        }
      });

      const o_removeBtn = document.createElement('button');
      o_removeBtn.type = 'button';
      o_removeBtn.className = 'editor-btn';
      o_removeBtn.textContent = '✕';
      o_removeBtn.title = 'Удалить характеристику';
      o_removeBtn.addEventListener('click', () => {
        this.removeStatFromItem(o_item, o_statEntry.sid_key);
      });

      o_row.appendChild(o_label);
      o_row.appendChild(o_numInput);
      o_row.appendChild(o_removeBtn);
      o_statsSection.appendChild(o_row);
    }

    this.o_inspectorEl.appendChild(o_statsSection);

    // Two visual preview areas: Large & Small side by side
    const o_previewRow = document.createElement('div');
    o_previewRow.className = 'magic-preview-row';
    o_previewRow.style.display = 'flex';
    o_previewRow.style.gap = '12px';

    const o_largeBox = document.createElement('div');
    o_largeBox.className = 'magic-preview-box';
    o_largeBox.style.flex = '1';
    o_largeBox.style.minWidth = '0';
    const o_largeTitle = document.createElement('div');
    o_largeTitle.className = 'magic-preview-label';
    o_largeTitle.textContent = 'Большой вариант';
    o_largeBox.appendChild(o_largeTitle);
    this.o_largePreview = new ItemPreviewCanvas(
      o_largeBox,
      'large',
      o_item.sid_id,
      o_item.sid_category,
      260,
      150
    );

    const o_smallBox = document.createElement('div');
    o_smallBox.className = 'magic-preview-box';
    o_smallBox.style.flex = '1';
    o_smallBox.style.minWidth = '0';
    const o_smallTitle = document.createElement('div');
    o_smallTitle.className = 'magic-preview-label';
    o_smallTitle.textContent = 'Небольшой вариант';
    o_smallBox.appendChild(o_smallTitle);
    this.o_smallPreview = new ItemPreviewCanvas(
      o_smallBox,
      'small',
      o_item.sid_id,
      o_item.sid_category,
      260,
      150
    );

    o_previewRow.appendChild(o_largeBox);
    o_previewRow.appendChild(o_smallBox);
    this.o_inspectorEl.appendChild(o_previewRow);
  }

  private removeStatFromItem(o_item: IItemDefinition, sid_key: TItemStatKey): void {
    o_item.a_stats = o_item.a_stats.filter((o_stat) => o_stat.sid_key !== sid_key);
    this.emitItemsChange();
    this.renderInspector();
  }

  private emitItemsChange(): void {
    this.o_callbacks.fn_onItemsChange(this.a_items.map((o_item) => cloneItem(o_item)));
  }

  private disposePreviews(): void {
    this.o_largePreview?.dispose();
    this.o_largePreview = null;
    this.o_smallPreview?.dispose();
    this.o_smallPreview = null;
  }
}

