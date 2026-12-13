import { ISpellDefinition } from '../../map/MapLayout';
import { SpellPreviewCanvas } from '../previews/SpellPreviewCanvas';
import { SpellIconAtlasService } from '../services/SpellIconAtlasService';
import { SpellIconPickerWidget } from '../widgets/SpellIconPickerWidget';

export interface IMagicEditorOverlayCallbacks {
  fn_onSpellsChange: (a_spells: ISpellDefinition[]) => void;
  fn_onSave: () => void;
  fn_onBack: () => void;
  fn_onClose: () => void;
}

interface INumberFieldBindings {
  o_numInput: HTMLInputElement;
  o_sliderInput: HTMLInputElement | null;
}

/**
 * Right-side spell selector panel paired with a large center spell inspector and dual animated previews.
 */
export class MagicEditorOverlay {
  private readonly o_rightPanelEl: HTMLDivElement;
  private readonly o_centerPanelEl: HTMLDivElement;
  private readonly o_centerTitleEl: HTMLDivElement;
  private readonly o_statusEl: HTMLDivElement;
  private readonly o_idInputEl: HTMLInputElement;
  private readonly o_damageInputEl: HTMLInputElement;
  private readonly o_manaInputEl: HTMLInputElement;
  private readonly o_speedField: INumberFieldBindings;
  private readonly o_scaleField: INumberFieldBindings;
  private readonly o_iconAtlasService: SpellIconAtlasService;
  private readonly o_iconPicker: SpellIconPickerWidget;
  private readonly o_inspectPreview: SpellPreviewCanvas;
  private readonly o_flightPreview: SpellPreviewCanvas;
  private readonly a_spellButtons: HTMLButtonElement[];
  private readonly a_spells: ISpellDefinition[];
  private readonly o_callbacks: IMagicEditorOverlayCallbacks;
  private i_selectedIndex: number;
  private i_atlasVersion: number;

  public constructor(
    o_container: HTMLElement,
    o_callbacks: IMagicEditorOverlayCallbacks,
    a_initialSpells: readonly ISpellDefinition[]
  ) {
    this.o_callbacks = o_callbacks;
    this.a_spells = a_initialSpells.map((o_spell) => ({ ...o_spell }));
    this.a_spellButtons = [];
    this.i_selectedIndex = -1;
    this.i_atlasVersion = Date.now();
    this.o_iconAtlasService = new SpellIconAtlasService();

    this.o_rightPanelEl = document.createElement('div');
    this.o_rightPanelEl.id = 'magic_editor_panel';
    this.o_rightPanelEl.className = 'editor-panel';
    this.o_rightPanelEl.style.display = 'none';

    this.o_rightPanelEl.appendChild(this.createBreadcrumbs());

    const o_listEl = document.createElement('div');
    o_listEl.className = 'magic-spell-list';
    this.a_spells.forEach((o_spell, i_idx) => {
      const o_btn = document.createElement('button');
      o_btn.type = 'button';
      o_btn.className = 'editor-btn';
      o_btn.textContent = o_spell.text_name;
      o_btn.addEventListener('click', () => {
        this.selectSpell(i_idx);
      });
      this.a_spellButtons.push(o_btn);
      o_listEl.appendChild(o_btn);
    });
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
    this.o_statusEl.textContent = 'Выберите заклинание';
    this.o_rightPanelEl.appendChild(this.o_statusEl);

    // Center large panel.
    this.o_centerPanelEl = document.createElement('div');
    this.o_centerPanelEl.id = 'magic_editor_center_panel';
    this.o_centerPanelEl.className = 'editor-panel magic-center-panel';
    this.o_centerPanelEl.style.display = 'none';

    const o_centerHeader = document.createElement('div');
    o_centerHeader.className = 'magic-center-header';

    this.o_centerTitleEl = document.createElement('div');
    this.o_centerTitleEl.className = 'editor-title';
    o_centerHeader.appendChild(this.o_centerTitleEl);

    const o_hideCenterBtn = document.createElement('button');
    o_hideCenterBtn.type = 'button';
    o_hideCenterBtn.className = 'editor-btn magic-close-btn';
    o_hideCenterBtn.textContent = '×';
    o_hideCenterBtn.title = 'Закрыть настройки магии';
    o_hideCenterBtn.addEventListener('click', () => {
      this.clearSelection();
    });
    o_centerHeader.appendChild(o_hideCenterBtn);
    this.o_centerPanelEl.appendChild(o_centerHeader);

    const o_fieldsGrid = document.createElement('div');
    o_fieldsGrid.className = 'magic-fields-grid';

    this.o_idInputEl = this.createTextInputField(o_fieldsGrid, 'ID магии', (s_val: string) => {
      const o_spell = this.getSelectedSpell();
      if (!o_spell) return;
      o_spell.sid_id = s_val.trim();
      this.notifySpellUpdated();
    });

    this.o_damageInputEl = this.createManualNumberField(
      o_fieldsGrid,
      'Урон',
      0,
      1,
      (f_val: number) => {
        const o_spell = this.getSelectedSpell();
        if (!o_spell) return;
        o_spell.i_damage = Math.max(0, Math.round(f_val));
        this.notifySpellUpdated();
      }
    );

    this.o_manaInputEl = this.createManualNumberField(
      o_fieldsGrid,
      'Стоимость маны',
      0,
      1,
      (f_val: number) => {
        const o_spell = this.getSelectedSpell();
        if (!o_spell) return;
        o_spell.i_manaCost = Math.max(0, Math.round(f_val));
        this.notifySpellUpdated();
      }
    );

    this.o_speedField = this.createSliderAndNumberField(
      o_fieldsGrid,
      'Скорость полёта',
      4,
      50,
      0.5,
      (f_val: number) => {
        const o_spell = this.getSelectedSpell();
        if (!o_spell) return;
        o_spell.f_projectileSpeed = f_val;
        this.notifySpellUpdated();
      }
    );

    this.o_scaleField = this.createSliderAndNumberField(
      o_fieldsGrid,
      'Размер',
      0.4,
      2.5,
      0.05,
      (f_val: number) => {
        const o_spell = this.getSelectedSpell();
        if (!o_spell) return;
        o_spell.f_scale = f_val;
        this.notifySpellUpdated();
      }
    );

    this.o_iconPicker = new SpellIconPickerWidget(this.o_iconAtlasService, {
      fn_onFileSelected: (o_file: File): void => {
        void this.handleIconFileSelected(o_file);
      },
    });
    o_fieldsGrid.appendChild(this.o_iconPicker.o_rootEl);

    this.o_centerPanelEl.appendChild(o_fieldsGrid);

    const o_previewsGrid = document.createElement('div');
    o_previewsGrid.className = 'magic-previews-grid';

    const o_inspectCanvas = this.createPreviewCard(o_previewsGrid, 'Внешний вид заклинания');
    const o_flightCanvas = this.createPreviewCard(o_previewsGrid, 'Полёт: Точка A → Точка B');
    this.o_inspectPreview = new SpellPreviewCanvas(o_inspectCanvas, 'inspect');
    this.o_flightPreview = new SpellPreviewCanvas(o_flightCanvas, 'flight');

    this.o_centerPanelEl.appendChild(o_previewsGrid);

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
    this.o_inspectPreview.dispose();
    this.o_flightPreview.dispose();
    this.o_rightPanelEl.remove();
    this.o_centerPanelEl.remove();
  }

  private createBreadcrumbs(): HTMLDivElement {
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

    const o_sepEl = document.createElement('span');
    o_sepEl.className = 'editor-breadcrumb-sep';
    o_sepEl.textContent = ' -> ';
    o_headerEl.appendChild(o_sepEl);

    const o_currentEl = document.createElement('span');
    o_currentEl.textContent = 'Редактор магии';
    o_headerEl.appendChild(o_currentEl);
    return o_headerEl;
  }

  private createTextInputField(
    o_parent: HTMLElement,
    text_label: string,
    fn_onInput: (s_val: string) => void
  ): HTMLInputElement {
    const o_field = document.createElement('div');
    o_field.className = 'magic-field';

    const o_label = document.createElement('label');
    o_label.className = 'editor-subtitle';
    o_label.textContent = text_label;
    o_field.appendChild(o_label);

    const o_input = document.createElement('input');
    o_input.type = 'text';
    o_input.className = 'magic-text-input';
    o_input.addEventListener('input', () => {
      fn_onInput(o_input.value);
    });
    o_field.appendChild(o_input);

    o_parent.appendChild(o_field);
    return o_input;
  }

  private createManualNumberField(
    o_parent: HTMLElement,
    text_label: string,
    f_min: number,
    f_step: number,
    fn_onInput: (f_val: number) => void
  ): HTMLInputElement {
    const o_field = document.createElement('div');
    o_field.className = 'magic-field';

    const o_label = document.createElement('label');
    o_label.className = 'editor-subtitle';
    o_label.textContent = text_label;
    o_field.appendChild(o_label);

    const o_input = document.createElement('input');
    o_input.type = 'number';
    o_input.min = String(f_min);
    o_input.step = String(f_step);
    o_input.className = 'magic-text-input';
    o_input.addEventListener('input', () => {
      const f_parsed = Number(o_input.value);
      if (Number.isFinite(f_parsed)) {
        fn_onInput(Math.max(f_min, f_parsed));
      }
    });
    o_field.appendChild(o_input);

    o_parent.appendChild(o_field);
    return o_input;
  }

  private createSliderAndNumberField(
    o_parent: HTMLElement,
    text_label: string,
    f_min: number,
    f_max: number,
    f_step: number,
    fn_onInput: (f_val: number) => void
  ): INumberFieldBindings {
    const o_field = document.createElement('div');
    o_field.className = 'magic-field';

    const o_header = document.createElement('div');
    o_header.className = 'editor-stat-header';

    const o_label = document.createElement('span');
    o_label.className = 'editor-subtitle';
    o_label.textContent = text_label;
    o_header.appendChild(o_label);

    const o_numInput = document.createElement('input');
    o_numInput.type = 'number';
    o_numInput.min = String(f_min);
    o_numInput.max = String(f_max);
    o_numInput.step = String(f_step);
    o_numInput.className = 'editor-num-input';
    o_header.appendChild(o_numInput);
    o_field.appendChild(o_header);

    const o_sliderInput = document.createElement('input');
    o_sliderInput.type = 'range';
    o_sliderInput.min = String(f_min);
    o_sliderInput.max = String(f_max);
    o_sliderInput.step = String(f_step);
    o_sliderInput.className = 'editor-slider';

    o_sliderInput.addEventListener('input', () => {
      const f_val = Number(o_sliderInput.value);
      o_numInput.value = String(f_val);
      fn_onInput(f_val);
    });

    o_numInput.addEventListener('change', () => {
      const f_parsed = Number(o_numInput.value);
      if (Number.isFinite(f_parsed)) {
        const f_clamped = Math.max(f_min, Math.min(f_max, f_parsed));
        o_numInput.value = String(f_clamped);
        o_sliderInput.value = String(f_clamped);
        fn_onInput(f_clamped);
      }
    });

    o_field.appendChild(o_sliderInput);
    o_parent.appendChild(o_field);
    return { o_numInput, o_sliderInput };
  }

  private createPreviewCard(o_parent: HTMLElement, text_title: string): HTMLCanvasElement {
    const o_card = document.createElement('div');
    o_card.className = 'magic-preview-card';

    const o_title = document.createElement('div');
    o_title.className = 'editor-subtitle';
    o_title.textContent = text_title;
    o_card.appendChild(o_title);

    const o_canvas = document.createElement('canvas');
    o_canvas.className = 'magic-preview-canvas';
    o_canvas.width = 340;
    o_canvas.height = 220;
    o_card.appendChild(o_canvas);

    o_parent.appendChild(o_card);
    return o_canvas;
  }

  private selectSpell(i_index: number): void {
    const o_spell = this.a_spells[i_index];
    if (!o_spell) {
      return;
    }
    this.i_selectedIndex = i_index;
    this.a_spellButtons.forEach((o_btn, i_btnIdx) => {
      o_btn.classList.toggle('is-active', i_btnIdx === i_index);
    });

    this.o_centerTitleEl.textContent = o_spell.text_name;
    this.o_idInputEl.value = o_spell.sid_id;
    this.o_damageInputEl.value = String(o_spell.i_damage);
    this.o_manaInputEl.value = String(o_spell.i_manaCost);
    this.o_speedField.o_numInput.value = String(o_spell.f_projectileSpeed);
    if (this.o_speedField.o_sliderInput) {
      this.o_speedField.o_sliderInput.value = String(o_spell.f_projectileSpeed);
    }
    this.o_scaleField.o_numInput.value = String(o_spell.f_scale);
    if (this.o_scaleField.o_sliderInput) {
      this.o_scaleField.o_sliderInput.value = String(o_spell.f_scale);
    }

    this.o_centerPanelEl.style.display = 'flex';
    this.o_iconPicker.setIcon(o_spell.o_iconRect, this.i_atlasVersion);
    this.o_inspectPreview.setSpell(o_spell);
    this.o_flightPreview.setSpell(o_spell);
    this.o_inspectPreview.start();
    this.o_flightPreview.start();
  }

  private clearSelection(): void {
    this.i_selectedIndex = -1;
    for (const o_btn of this.a_spellButtons) {
      o_btn.classList.remove('is-active');
    }
    this.o_centerPanelEl.style.display = 'none';
    this.o_inspectPreview.stop();
    this.o_flightPreview.stop();
  }

  private getSelectedSpell(): ISpellDefinition | null {
    return this.a_spells[this.i_selectedIndex] ?? null;
  }

  private notifySpellUpdated(): void {
    const o_spell = this.getSelectedSpell();
    if (o_spell) {
      this.o_inspectPreview.setSpell(o_spell);
      this.o_flightPreview.setSpell(o_spell);
    }
    this.o_statusEl.textContent = 'Изменено (не забудьте сохранить)';
    this.o_callbacks.fn_onSpellsChange(this.a_spells.map((o_item) => ({ ...o_item })));
  }

  private async handleIconFileSelected(o_file: File): Promise<void> {
    const o_spell = this.getSelectedSpell();
    if (!o_spell) {
      return;
    }
    this.o_iconPicker.setBusy(true);
    this.setStatus('Сохранение иконки в спрайт...');
    try {
      const o_result = await this.o_iconAtlasService.uploadIconForSpell(
        o_file,
        o_spell.o_iconRect,
        this.a_spells
      );
      o_spell.o_iconRect = o_result.o_iconRect;
      this.i_atlasVersion = o_result.i_version;
      this.o_iconPicker.setIcon(o_spell.o_iconRect, this.i_atlasVersion);
      this.o_callbacks.fn_onSpellsChange(this.a_spells.map((o_item) => ({ ...o_item })));
      this.o_callbacks.fn_onSave();
    } catch (e_err) {
      this.o_iconPicker.setIcon(o_spell.o_iconRect, this.i_atlasVersion);
      this.setStatus(`Ошибка загрузки иконки: ${String(e_err)}`);
    } finally {
      this.o_iconPicker.setBusy(false);
    }
  }
}

