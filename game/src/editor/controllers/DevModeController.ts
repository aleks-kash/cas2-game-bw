import { HeroController } from '../../hero/HeroController';
import { MapLayout } from '../../map/MapLayout';
import { TowerCombatManager } from '../../map/TowerCombatManager';
import { FootmanView } from '../../mob/FootmanView';
import { DevModeOverlay } from '../overlays/DevModeOverlay';
import { PlacedEntityManager } from '../simulation/PlacedEntityManager';

export interface IDevModeNavigationCallbacks {
  readonly fn_onOpenMapEditor: () => void;
  readonly fn_onOpenObjectEditor: () => void;
  readonly fn_onOpenEntityEditor: () => void;
  readonly fn_onOpenBuildingEditor: () => void;
  readonly fn_onOpenMagicEditor: () => void;
  readonly fn_onOpenItemEditor: () => void;
  readonly fn_onOpenEventEditor: () => void;
}

/**
 * Управляет DevModeOverlay и отладочными флагами визуализации (зрение, HP-бары, урон, хитбоксы).
 */
export class DevModeController {
  public readonly o_overlay: DevModeOverlay;
  public sid_visionMode: 'off' | 'individual' | 'merged' = 'off';
  public is_showMobHealthBar: boolean = false;
  public is_showMobVision: boolean = false;
  public is_showDamageNumbers: boolean = true;
  public is_showHitboxes: boolean = false;
  public is_spawnsPaused: boolean = false;

  public constructor(
    o_hudRoot: HTMLElement,
    o_layout: MapLayout,
    o_heroRef: HeroController,
    o_entityManager: PlacedEntityManager,
    o_towerCombatManager: TowerCombatManager,
    o_nav: IDevModeNavigationCallbacks
  ) {
    this.o_overlay = new DevModeOverlay(o_hudRoot, {
      fn_onOpenMapEditor: (): void => {
        this.o_overlay.setMenuVisible(false);
        o_nav.fn_onOpenMapEditor();
      },
      fn_onOpenObjectEditor: (): void => {
        this.o_overlay.setMenuVisible(false);
        o_nav.fn_onOpenObjectEditor();
      },
      fn_onOpenEntityEditor: (): void => {
        this.o_overlay.setMenuVisible(false);
        o_nav.fn_onOpenEntityEditor();
      },
      fn_onOpenBuildingEditor: (): void => {
        this.o_overlay.setMenuVisible(false);
        o_nav.fn_onOpenBuildingEditor();
      },
      fn_onOpenMagicEditor: (): void => {
        this.o_overlay.setMenuVisible(false);
        o_nav.fn_onOpenMagicEditor();
      },
      fn_onOpenItemEditor: (): void => {
        this.o_overlay.setMenuVisible(false);
        o_nav.fn_onOpenItemEditor();
      },
      fn_onOpenEventEditor: (): void => {
        this.o_overlay.setMenuVisible(false);
        o_nav.fn_onOpenEventEditor();
      },
      fn_onVisionModeChange: (sid_mode): void => {
        this.sid_visionMode = sid_mode;
      },
      fn_onShowMobVisionChange: (is_visible): void => {
        this.is_showMobVision = is_visible;
        const f_mobVisionRadius = o_layout.o_data.o_footmanConfig?.f_visionRadius ?? 12;
        for (const o_ent of o_entityManager.a_entities) {
          if (o_ent.o_view instanceof FootmanView) {
            o_ent.o_view.setVisionArea(is_visible, f_mobVisionRadius);
          }
        }
      },
      fn_onShowMobHealthBarChange: (is_visible): void => {
        this.is_showMobHealthBar = is_visible;
        o_heroRef.setHealthBarVisible(is_visible, 1);
        for (const o_ent of o_entityManager.a_entities) {
          if (o_ent.o_view instanceof FootmanView) {
            o_ent.o_view.setHealthBarVisible(is_visible, 1);
          }
        }
        o_towerCombatManager.syncAllHealthBars(is_visible);
      },
      fn_onShowDamageNumbersChange: (is_visible): void => {
        this.is_showDamageNumbers = is_visible;
      },
      fn_onShowHitboxesChange: (is_visible): void => {
        this.is_showHitboxes = is_visible;
      },
      fn_onPauseSpawnsChange: (is_paused): void => {
        this.is_spawnsPaused = is_paused;
      },
    });
  }

  public setMenuVisible(is_visible: boolean): void {
    this.o_overlay.setMenuVisible(is_visible);
  }

  public setBannerVisible(is_visible: boolean): void {
    this.o_overlay.setBannerVisible(is_visible);
  }

  public dispose(): void {
    this.o_overlay.dispose();
  }
}
