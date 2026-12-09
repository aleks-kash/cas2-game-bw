export interface IDevModeOverlayCallbacks {
  fn_onOpenMapEditor: () => void;
  fn_onOpenObjectEditor?: () => void;
  fn_onOpenEntityEditor?: () => void;
  fn_onOpenBuildingEditor?: () => void;
  fn_onOpenMagicEditor?: () => void;
  fn_onOpenItemEditor?: () => void;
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

