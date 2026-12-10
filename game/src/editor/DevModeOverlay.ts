export interface IDevModeOverlayCallbacks {
  fn_onOpenMapEditor: () => void;
  fn_onOpenObjectEditor?: () => void;
  fn_onOpenEntityEditor?: () => void;
  fn_onOpenBuildingEditor?: () => void;
  fn_onOpenMagicEditor?: () => void;
  fn_onOpenItemEditor?: () => void;
  fn_onOpenEventEditor?: () => void;
  fn_onVisionModeChange?: (sid_mode: 'individual' | 'merged') => void;
  fn_onShowMobHealthBarChange?: (is_visible: boolean) => void;
  fn_onShowDamageNumbersChange?: (is_visible: boolean) => void;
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

    const createRadio = (
      sid_value: 'individual' | 'merged',
      text_label: string,
      is_checked: boolean
    ): HTMLLabelElement => {
      const o_label = document.createElement('label');
      o_label.className = 'editor-checkbox-row';
      const o_radio = document.createElement('input');
      o_radio.type = 'radio';
      o_radio.name = 'dev_vision_mode';
      o_radio.value = sid_value;
      o_radio.checked = is_checked;
      o_radio.addEventListener('change', () => {
        if (o_radio.checked) {
          o_callbacks.fn_onVisionModeChange?.(sid_value);
        }
      });
      const o_span = document.createElement('span');
      o_span.textContent = text_label;
      o_label.appendChild(o_radio);
      o_label.appendChild(o_span);
      return o_label;
    };

    o_visionGroup.appendChild(
      createRadio('individual', 'Отображать радиус видимости', true)
    );
    o_visionGroup.appendChild(
      createRadio('merged', 'Объединённая область видимости', false)
    );

    const o_hpLabel = document.createElement('label');
    o_hpLabel.className = 'editor-checkbox-row';
    const o_hpCheckbox = document.createElement('input');
    o_hpCheckbox.type = 'checkbox';
    o_hpCheckbox.checked = false;
    o_hpCheckbox.addEventListener('change', () => {
      o_callbacks.fn_onShowMobHealthBarChange?.(o_hpCheckbox.checked);
    });
    const o_hpSpan = document.createElement('span');
    o_hpSpan.textContent = 'Полоска здоровья над мобами';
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

