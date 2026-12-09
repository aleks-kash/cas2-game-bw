export interface IEventEditorOverlayCallbacks {
  fn_onSave: () => void;
  fn_onBack: () => void;
  fn_onClose: () => void;
  fn_onSelectEvent?: (sid_event: string) => void;
}

/**
 * Right-side Event Editor panel with event types (e.g. Spawn Point).
 */
export class EventEditorOverlay {
  private readonly o_panelEl: HTMLDivElement;
  private readonly o_centerPanelEl: HTMLDivElement;
  private readonly o_statusEl: HTMLDivElement;
  private readonly a_eventButtons: HTMLButtonElement[];
  private sid_selectedEvent: string | null;

  public constructor(
    o_container: HTMLElement,
    o_callbacks: IEventEditorOverlayCallbacks
  ) {
    this.a_eventButtons = [];
    this.sid_selectedEvent = null;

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
        this.selectEvent(o_event.sid_id, o_btn, o_callbacks);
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

    const o_centerTitle = document.createElement('div');
    o_centerTitle.className = 'editor-title';
    o_centerTitle.textContent = 'Создать точку спавна';
    o_centerHeader.appendChild(o_centerTitle);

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

    const o_conditionsBtn = document.createElement('button');
    o_conditionsBtn.type = 'button';
    o_conditionsBtn.className = 'editor-btn';
    o_conditionsBtn.textContent = 'Условия для спавна';
    o_conditionsBtn.addEventListener('click', () => {
      const is_nextActive = !o_conditionsBtn.classList.contains('is-active');
      o_conditionsBtn.classList.toggle('is-active', is_nextActive);
      o_rightArea.style.display = is_nextActive ? 'flex' : 'none';
    });
    o_leftArea.appendChild(o_conditionsBtn);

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

    o_intervalSlider.addEventListener('input', () => {
      o_intervalNum.value = o_intervalSlider.value;
    });
    o_intervalNum.addEventListener('input', () => {
      const i_val = Math.max(1, Math.min(120, Math.round(Number(o_intervalNum.value) || 1)));
      o_intervalSlider.value = String(i_val);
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

    o_rightArea.appendChild(
      createConditionRadio('continuous', 'Постоянный спавн', true)
    );
    o_rightArea.appendChild(
      createConditionRadio('quiet', 'Тихий спавн', false)
    );

    const o_divider = document.createElement('div');
    o_divider.style.height = '1px';
    o_divider.style.width = '100%';
    o_divider.style.background = 'rgba(255, 255, 255, 0.14)';
    o_divider.style.margin = '4px 0';
    o_rightArea.appendChild(o_divider);
    o_rightArea.appendChild(o_continuousBody);
    o_rightArea.appendChild(o_quietBody);

    o_splitLayout.appendChild(o_leftArea);
    o_splitLayout.appendChild(o_rightArea);
    this.o_centerPanelEl.appendChild(o_splitLayout);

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

