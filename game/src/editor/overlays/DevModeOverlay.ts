export interface IDevModeOverlayCallbacks {
  fn_onOpenMapEditor: () => void;
  fn_onOpenObjectEditor?: () => void;
  fn_onOpenEntityEditor?: () => void;
  fn_onOpenBuildingEditor?: () => void;
  fn_onOpenMagicEditor?: () => void;
  fn_onOpenItemEditor?: () => void;
  fn_onOpenEventEditor?: () => void;
  fn_onVisionModeChange?: (sid_mode: 'off' | 'individual' | 'merged') => void;
  fn_onShowMobVisionChange?: (is_visible: boolean) => void;
  fn_onShowMobHealthBarChange?: (is_visible: boolean) => void;
  fn_onShowDamageNumbersChange?: (is_visible: boolean) => void;
  fn_onShowHitboxesChange?: (is_visible: boolean) => void;
  fn_onPauseSpawnsChange?: (is_paused: boolean) => void;
}

/**
 * Top banner and root menu for Developer Mode (toggled via F2).
 */
export class DevModeOverlay {
  private readonly o_bannerEl: HTMLDivElement;
  private readonly o_menuPanelEl: HTMLDivElement;

  public constructor(o_container: HTMLElement, o_callbacks: IDevModeOverlayCallbacks) {
    this.o_bannerEl = document.createElement('div');
    this.o_bannerEl.id = 'dev_mode_banner';
    this.o_bannerEl.className = 'dev-mode-banner';
    this.o_bannerEl.textContent = 'Режим разработчика';
    this.o_bannerEl.style.display = 'none';
    o_container.appendChild(this.o_bannerEl);

    this.o_menuPanelEl = document.createElement('div');
    this.o_menuPanelEl.id = 'dev_mode_menu_panel';
    this.o_menuPanelEl.className = 'editor-panel dev-mode-panel';
    this.o_menuPanelEl.style.display = 'none';

    this.o_menuPanelEl.appendChild(
      this.createMenuItem('Редактор карты', () => {
        o_callbacks.fn_onOpenMapEditor();
      })
    );
    this.o_menuPanelEl.appendChild(
      this.createMenuItem('Редактор объектов', () => {
        o_callbacks.fn_onOpenObjectEditor?.();
      })
    );
    this.o_menuPanelEl.appendChild(
      this.createMenuItem('Редактор сущностей', () => {
        o_callbacks.fn_onOpenEntityEditor?.();
      })
    );
    this.o_menuPanelEl.appendChild(
      this.createMenuItem('Редактор зданий', () => {
        o_callbacks.fn_onOpenBuildingEditor?.();
      })
    );
    this.o_menuPanelEl.appendChild(
      this.createMenuItem('Редактор магии', () => {
        o_callbacks.fn_onOpenMagicEditor?.();
      })
    );
    this.o_menuPanelEl.appendChild(
      this.createMenuItem('Редактор предметов', () => {
        o_callbacks.fn_onOpenItemEditor?.();
      })
    );
    this.o_menuPanelEl.appendChild(
      this.createMenuItem('Редактор событий', () => {
        o_callbacks.fn_onOpenEventEditor?.();
      })
    );

    const o_visionGroup = document.createElement('div');
    o_visionGroup.style.display = 'flex';
    o_visionGroup.style.flexDirection = 'column';
    o_visionGroup.style.gap = '6px';
    o_visionGroup.style.marginTop = '8px';
    o_visionGroup.style.paddingTop = '8px';
    o_visionGroup.style.borderTop = '1px solid rgba(255, 255, 255, 0.12)';

    let is_visionExpanded = false;
    const o_visionAccordionBox = document.createElement('div');
    o_visionAccordionBox.style.display = 'flex';
    o_visionAccordionBox.style.flexDirection = 'column';
    o_visionAccordionBox.style.border = '1px solid rgba(255, 255, 255, 0.14)';
    o_visionAccordionBox.style.borderRadius = '8px';
    o_visionAccordionBox.style.background = 'rgba(255, 255, 255, 0.03)';
    o_visionAccordionBox.style.overflow = 'hidden';

    const o_visionAccordionBtn = document.createElement('button');
    o_visionAccordionBtn.type = 'button';
    o_visionAccordionBtn.className = 'editor-btn';
    o_visionAccordionBtn.style.width = '100%';
    o_visionAccordionBtn.style.textAlign = 'left';
    o_visionAccordionBtn.style.border = 'none';
    o_visionAccordionBtn.style.borderRadius = '0';
    o_visionAccordionBtn.textContent = '▸ Радиус видимости';

    const o_visionBody = document.createElement('div');
    o_visionBody.style.display = 'none';
    o_visionBody.style.flexDirection = 'column';
    o_visionBody.style.gap = '8px';
    o_visionBody.style.padding = '8px';
    o_visionBody.style.borderTop = '1px solid rgba(255, 255, 255, 0.12)';
    o_visionBody.style.background = 'rgba(0, 0, 0, 0.2)';

    const o_visionBtnsRow = document.createElement('div');
    o_visionBtnsRow.style.display = 'flex';
    o_visionBtnsRow.style.gap = '6px';

    o_visionAccordionBtn.addEventListener('click', () => {
      is_visionExpanded = !is_visionExpanded;
      o_visionBody.style.display = is_visionExpanded ? 'flex' : 'none';
      o_visionAccordionBtn.textContent = is_visionExpanded
        ? '▾ Радиус видимости'
        : '▸ Радиус видимости';
    });

    let sid_activeVision: 'off' | 'individual' | 'merged' = 'off';
    const o_offBtn = document.createElement('button');
    o_offBtn.type = 'button';
    o_offBtn.className = 'editor-btn active';
    o_offBtn.textContent = 'Выкл.';
    o_offBtn.style.flex = '1';

    const o_personalBtn = document.createElement('button');
    o_personalBtn.type = 'button';
    o_personalBtn.className = 'editor-btn';
    o_personalBtn.textContent = 'Вкл. всем';
    o_personalBtn.style.flex = '1';

    const o_mergedBtn = document.createElement('button');
    o_mergedBtn.type = 'button';
    o_mergedBtn.className = 'editor-btn';
    o_mergedBtn.textContent = 'Объединить';
    o_mergedBtn.style.flex = '1';

    const applyVisionBtnVisual = (o_btn: HTMLButtonElement, is_active: boolean): void => {
      o_btn.classList.toggle('active', is_active);
      o_btn.style.background = is_active ? 'rgba(74, 222, 128, 0.22)' : 'rgba(255, 255, 255, 0.04)';
      o_btn.style.borderColor = is_active ? '#4ade80' : 'rgba(255, 255, 255, 0.18)';
      o_btn.style.boxShadow = is_active ? '0 0 0 1px #4ade80' : 'none';
      o_btn.style.color = is_active ? '#ffffff' : 'rgba(255, 255, 255, 0.72)';
    };

    const setVisionMode = (sid_mode: 'off' | 'individual' | 'merged'): void => {
      if (sid_activeVision === sid_mode) {
        return;
      }
      sid_activeVision = sid_mode;
      applyVisionBtnVisual(o_offBtn, sid_mode === 'off');
      applyVisionBtnVisual(o_personalBtn, sid_mode === 'individual');
      applyVisionBtnVisual(o_mergedBtn, sid_mode === 'merged');
      o_callbacks.fn_onVisionModeChange?.(sid_mode);
    };

    applyVisionBtnVisual(o_offBtn, true);
    applyVisionBtnVisual(o_personalBtn, false);
    applyVisionBtnVisual(o_mergedBtn, false);

    o_offBtn.addEventListener('click', () => setVisionMode('off'));
    o_personalBtn.addEventListener('click', () => setVisionMode('individual'));
    o_mergedBtn.addEventListener('click', () => setVisionMode('merged'));

    o_visionBtnsRow.appendChild(o_offBtn);
    o_visionBtnsRow.appendChild(o_personalBtn);
    o_visionBtnsRow.appendChild(o_mergedBtn);
    o_visionBody.appendChild(o_visionBtnsRow);

    const o_mobVisionLabel = document.createElement('label');
    o_mobVisionLabel.className = 'editor-checkbox-row';
    const o_mobVisionCheckbox = document.createElement('input');
    o_mobVisionCheckbox.type = 'checkbox';
    o_mobVisionCheckbox.checked = false;
    o_mobVisionCheckbox.addEventListener('change', () => {
      o_callbacks.fn_onShowMobVisionChange?.(o_mobVisionCheckbox.checked);
    });
    const o_mobVisionSpan = document.createElement('span');
    o_mobVisionSpan.textContent = 'Область видимости мобов';
    o_mobVisionLabel.appendChild(o_mobVisionCheckbox);
    o_mobVisionLabel.appendChild(o_mobVisionSpan);
    o_visionBody.appendChild(o_mobVisionLabel);

    o_visionAccordionBox.appendChild(o_visionAccordionBtn);
    o_visionAccordionBox.appendChild(o_visionBody);
    o_visionGroup.appendChild(o_visionAccordionBox);

    const o_hpLabel = document.createElement('label');
    o_hpLabel.className = 'editor-checkbox-row';
    const o_hpCheckbox = document.createElement('input');
    o_hpCheckbox.type = 'checkbox';
    o_hpCheckbox.checked = false;
    o_hpCheckbox.addEventListener('change', () => {
      o_callbacks.fn_onShowMobHealthBarChange?.(o_hpCheckbox.checked);
    });
    const o_hpSpan = document.createElement('span');
    o_hpSpan.textContent = 'Полоска здоровья';
    o_hpLabel.appendChild(o_hpCheckbox);
    o_hpLabel.appendChild(o_hpSpan);
    o_visionGroup.appendChild(o_hpLabel);

    const o_dmgLabel = document.createElement('label');
    o_dmgLabel.className = 'editor-checkbox-row';
    const o_dmgCheckbox = document.createElement('input');
    o_dmgCheckbox.type = 'checkbox';
    o_dmgCheckbox.checked = true;
    o_dmgCheckbox.addEventListener('change', () => {
      o_callbacks.fn_onShowDamageNumbersChange?.(o_dmgCheckbox.checked);
    });
    const o_dmgSpan = document.createElement('span');
    o_dmgSpan.textContent = 'Цифры урона';
    o_dmgLabel.appendChild(o_dmgCheckbox);
    o_dmgLabel.appendChild(o_dmgSpan);
    o_visionGroup.appendChild(o_dmgLabel);

    const o_hitboxLabel = document.createElement('label');
    o_hitboxLabel.className = 'editor-checkbox-row';
    const o_hitboxCheckbox = document.createElement('input');
    o_hitboxCheckbox.type = 'checkbox';
    o_hitboxCheckbox.checked = false;
    o_hitboxCheckbox.addEventListener('change', () => {
      o_callbacks.fn_onShowHitboxesChange?.(o_hitboxCheckbox.checked);
    });
    const o_hitboxSpan = document.createElement('span');
    o_hitboxSpan.textContent = 'Показать хитбоксы';
    o_hitboxLabel.appendChild(o_hitboxCheckbox);
    o_hitboxLabel.appendChild(o_hitboxSpan);
    o_visionGroup.appendChild(o_hitboxLabel);

    const o_pauseSpawnsLabel = document.createElement('label');
    o_pauseSpawnsLabel.className = 'editor-checkbox-row';
    const o_pauseSpawnsCheckbox = document.createElement('input');
    o_pauseSpawnsCheckbox.type = 'checkbox';
    o_pauseSpawnsCheckbox.checked = false;
    o_pauseSpawnsCheckbox.addEventListener('change', () => {
      o_callbacks.fn_onPauseSpawnsChange?.(o_pauseSpawnsCheckbox.checked);
    });
    const o_pauseSpawnsSpan = document.createElement('span');
    o_pauseSpawnsSpan.textContent = 'Поставить спавн на паузу';
    o_pauseSpawnsLabel.appendChild(o_pauseSpawnsCheckbox);
    o_pauseSpawnsLabel.appendChild(o_pauseSpawnsSpan);
    o_visionGroup.appendChild(o_pauseSpawnsLabel);

    this.o_menuPanelEl.appendChild(o_visionGroup);

    o_container.appendChild(this.o_menuPanelEl);
  }

  private createMenuItem(text_label: string, fn_onClick: () => void): HTMLDivElement {
    const o_row = document.createElement('div');
    o_row.className = 'dev-mode-item';

    const o_bulletEl = document.createElement('span');
    o_bulletEl.className = 'dev-mode-bullet';
    o_row.appendChild(o_bulletEl);

    const o_btn = document.createElement('button');
    o_btn.type = 'button';
    o_btn.className = 'editor-btn dev-mode-btn';
    o_btn.textContent = text_label;
    o_btn.addEventListener('click', fn_onClick);
    o_row.appendChild(o_btn);

    return o_row;
  }

  public setBannerVisible(is_visible: boolean): void {
    this.o_bannerEl.style.display = is_visible ? 'block' : 'none';
  }

  public setMenuVisible(is_visible: boolean): void {
    this.o_menuPanelEl.style.display = is_visible ? 'flex' : 'none';
  }

  public dispose(): void {
    this.o_bannerEl.remove();
    this.o_menuPanelEl.remove();
  }
}

