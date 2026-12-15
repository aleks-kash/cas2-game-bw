import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { HeroController } from '../../hero/HeroController';
import { IFootmanEntityConfig, IHeroEntityConfig, ISpellDefinition, MapLayout } from '../../map/MapLayout';
import { MapWorld } from '../../map/MapWorld';
import { BuildingEditorOverlay } from '../overlays/BuildingEditorOverlay';
import { EditorOverlayCoordinator } from '../overlays/EditorOverlayCoordinator';
import { EntityEditorOverlay } from '../overlays/EntityEditorOverlay';
import { ItemEditorOverlay } from '../overlays/ItemEditorOverlay';
import { MagicEditorOverlay } from '../overlays/MagicEditorOverlay';
import { EditorToolMode } from '../overlays/MapEditorOverlay';
import { IItemDefinition } from '../types/ItemTypes';
import { ObjectEditorController } from './ObjectEditorController';

export interface ISubEditorsControllerDeps {
  readonly o_hudRoot: HTMLElement;
  readonly o_canvas: HTMLCanvasElement;
  readonly o_layout: MapLayout;
  readonly o_mapWorld: MapWorld;
  readonly o_heroController: HeroController;
  readonly o_objectEditor: ObjectEditorController;
  readonly o_overlayCoordinator: EditorOverlayCoordinator;
  readonly o_entityGhostMesh: Mesh;
  readonly o_towerGhostMesh: Mesh;
  readonly sid_initialTeam: string;
  readonly fn_onSave: () => Promise<void>;
  readonly fn_onShowDevMenu: () => void;
  readonly fn_onCloseDevMode: () => void;
  readonly fn_onCloseEventEditor: () => void;
  readonly fn_onModeChange: (sid_mode: EditorToolMode) => void;
  readonly fn_onTeamChange: (sid_team: string) => void;
  readonly fn_onResetPanning: () => void;
}

/**
 * Управляет дочерними оверлеями редактора (сущности, здания, магия, предметы).
 */
export class SubEditorsController {
  public readonly o_entityOverlay: EntityEditorOverlay;
  public readonly o_buildingOverlay: BuildingEditorOverlay;
  public readonly o_magicOverlay: MagicEditorOverlay;
  public readonly o_itemOverlay: ItemEditorOverlay;

  public is_entityEditorOpen: boolean = false;
  public is_buildingEditorOpen: boolean = false;
  public is_magicEditorOpen: boolean = false;

  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_objectEditor: ObjectEditorController;
  private readonly o_overlayCoordinator: EditorOverlayCoordinator;
  private readonly o_towerGhostMesh: Mesh;
  private readonly fn_onResetPanning: () => void;

  public constructor(o_deps: ISubEditorsControllerDeps) {
    this.o_canvas = o_deps.o_canvas;
    this.o_objectEditor = o_deps.o_objectEditor;
    this.o_overlayCoordinator = o_deps.o_overlayCoordinator;
    this.o_towerGhostMesh = o_deps.o_towerGhostMesh;
    this.fn_onResetPanning = o_deps.fn_onResetPanning;

    this.o_entityOverlay = new EntityEditorOverlay(
      o_deps.o_hudRoot,
      {
        fn_onHeroConfigChange: (o_config: IHeroEntityConfig): void => {
          o_deps.o_layout.o_data.o_heroConfig = { ...o_config };
          o_deps.o_heroController.applyConfig(o_config);
          this.o_entityOverlay.setStatus('Изменено (не забудьте сохранить)');
        },
        fn_onFootmanConfigChange: (o_config: IFootmanEntityConfig): void => {
          o_deps.o_layout.o_data.o_footmanConfig = { ...o_config };
          this.o_entityOverlay.setStatus('Изменено (не забудьте сохранить)');
        },
        fn_onSave: (): void => {
          void o_deps.fn_onSave().then(() => {
            this.o_entityOverlay.setStatus('Сохранено в map.json');
          });
        },
        fn_onBack: (): void => {
          this.setEntityEditorOpen(false);
          o_deps.fn_onShowDevMenu();
        },
        fn_onClose: (): void => {
          o_deps.fn_onCloseDevMode();
        },
        fn_onPlaceEntityModeChange: (is_active: boolean): void => {
          if (!is_active) {
            o_deps.o_entityGhostMesh.setEnabled(false);
          }
        },
      },
      o_deps.o_layout.o_data.o_heroConfig,
      o_deps.o_layout.o_data.o_footmanConfig,
      o_deps.o_layout.o_data.a_spells
    );

    this.o_buildingOverlay = new BuildingEditorOverlay(
      o_deps.o_hudRoot,
      {
        fn_onBack: (): void => {
          this.setBuildingEditorOpen(false);
          o_deps.fn_onShowDevMenu();
        },
        fn_onClose: (): void => {
          o_deps.fn_onCloseDevMode();
        },
        fn_onSaveToProject: (): void => {
          void o_deps.fn_onSave().then(() => {
            this.o_buildingOverlay.setStatus('Сохранено в map.json');
          });
        },
        fn_onTowerScaleChange: (o_scale): void => {
          if (!o_deps.o_layout.o_data.o_objectScales) {
            o_deps.o_layout.o_data.o_objectScales = {};
          }
          const is_prevImpassable =
            o_deps.o_layout.o_data.o_objectScales.o_tower?.is_impassable ?? true;
          o_deps.o_layout.o_data.o_objectScales.o_tower = {
            ...o_scale,
            is_impassable: o_scale.is_impassable ?? is_prevImpassable,
          };
          o_deps.o_layout.invalidateObstacleCache();
          o_deps.o_mapWorld.updateTowerInstancesOnly();
        },
        fn_onTowerBlockedChange: (is_blocked: boolean): void => {
          if (!o_deps.o_layout.o_data.o_objectScales) {
            o_deps.o_layout.o_data.o_objectScales = {};
          }
          const o_cur = o_deps.o_layout.o_data.o_objectScales.o_tower ?? { f_width: 1, f_height: 1 };
          o_deps.o_layout.o_data.o_objectScales.o_tower = {
            ...o_cur,
            is_impassable: is_blocked,
          };
          o_deps.o_layout.invalidateObstacleCache();
        },
        fn_onFocusarScaleChange: (o_scale): void => {
          if (!o_deps.o_layout.o_data.o_objectScales) {
            o_deps.o_layout.o_data.o_objectScales = {};
          }
          const is_prevImpassable =
            o_deps.o_layout.o_data.o_objectScales.o_focusar?.is_impassable ?? true;
          o_deps.o_layout.o_data.o_objectScales.o_focusar = {
            ...o_scale,
            is_impassable: o_scale.is_impassable ?? is_prevImpassable,
          };
          o_deps.o_layout.invalidateObstacleCache();
          o_deps.o_mapWorld.updateTowerInstancesOnly();
        },
        fn_onFocusarBlockedChange: (is_blocked: boolean): void => {
          if (!o_deps.o_layout.o_data.o_objectScales) {
            o_deps.o_layout.o_data.o_objectScales = {};
          }
          const o_cur = o_deps.o_layout.o_data.o_objectScales.o_focusar ?? { f_width: 1, f_height: 1 };
          o_deps.o_layout.o_data.o_objectScales.o_focusar = {
            ...o_cur,
            is_impassable: is_blocked,
          };
          o_deps.o_layout.invalidateObstacleCache();
        },
        fn_onPlaceTowerModeChange: (is_active: boolean, sid_kind): void => {
          o_deps.fn_onModeChange(is_active ? sid_kind : 'move');
          if (!is_active) {
            this.o_towerGhostMesh.setEnabled(false);
          }
        },
        fn_onTeamChange: (sid_team: string): void => {
          o_deps.fn_onTeamChange(sid_team);
        },
      },
      o_deps.o_layout.o_data.o_objectScales?.o_tower,
      o_deps.o_layout.o_data.o_objectScales?.o_tower?.is_impassable ?? true,
      o_deps.sid_initialTeam,
      o_deps.o_layout.o_data.a_spells,
      o_deps.o_layout.o_data.o_objectScales?.o_focusar,
      o_deps.o_layout.o_data.o_objectScales?.o_focusar?.is_impassable ?? true
    );

    this.o_magicOverlay = new MagicEditorOverlay(
      o_deps.o_hudRoot,
      {
        fn_onSpellsChange: (a_spells: ISpellDefinition[]): void => {
          o_deps.o_layout.o_data.a_spells = a_spells;
        },
        fn_onSave: (): void => {
          void o_deps.fn_onSave().then(() => {
            this.o_magicOverlay.setStatus('Сохранено в map.json');
          });
        },
        fn_onBack: (): void => {
          this.setMagicEditorOpen(false);
          o_deps.fn_onShowDevMenu();
        },
        fn_onClose: (): void => {
          o_deps.fn_onCloseDevMode();
        },
      },
      o_deps.o_layout.o_data.a_spells
    );

    this.o_itemOverlay = new ItemEditorOverlay(
      o_deps.o_hudRoot,
      {
        fn_onItemsChange: (a_items: IItemDefinition[]): void => {
          o_deps.o_layout.o_data.a_items = a_items;
        },
        fn_onSave: (): void => {
          void o_deps.fn_onSave().then(() => {
            this.o_itemOverlay.setStatus('Сохранено в map.json');
          });
        },
        fn_onBack: (): void => {
          this.setItemEditorOpen(false);
          o_deps.fn_onCloseEventEditor();
          o_deps.fn_onShowDevMenu();
        },
        fn_onClose: (): void => {
          o_deps.fn_onCloseDevMode();
        },
      },
      o_deps.o_layout.o_data.a_items
    );
  }

  public isAnyOpen(): boolean {
    return this.is_entityEditorOpen || this.is_buildingEditorOpen || this.is_magicEditorOpen;
  }

  public setBuildingEditorOpen(is_open: boolean): void {
    this.is_buildingEditorOpen = is_open;
    this.o_buildingOverlay.setVisible(is_open);
    if (!is_open) {
      this.o_objectEditor.clearSelection();
      this.o_towerGhostMesh.setEnabled(false);
    }
    this.o_canvas.style.cursor = is_open ? 'crosshair' : 'default';
  }

  public setMagicEditorOpen(is_open: boolean): void {
    this.is_magicEditorOpen = is_open;
    this.o_overlayCoordinator.toggleModalEditor(
      'magic',
      is_open,
      (is_vis) => this.o_magicOverlay.setVisible(is_vis),
      () => this.fn_onResetPanning()
    );
  }

  public setItemEditorOpen(is_open: boolean): void {
    this.o_overlayCoordinator.toggleModalEditor(
      'item',
      is_open,
      (is_vis) => this.o_itemOverlay.setVisible(is_vis),
      () => this.fn_onResetPanning()
    );
  }

  public setEntityEditorOpen(is_open: boolean): void {
    this.is_entityEditorOpen = is_open;
    this.fn_onResetPanning();
    document.body.style.cursor = '';
    this.o_canvas.style.cursor = '';
    this.o_entityOverlay.setVisible(is_open);
    if (is_open) {
      sessionStorage.setItem('cast_run_editor_open', 'entities');
    } else if (sessionStorage.getItem('cast_run_editor_open') === 'entities') {
      sessionStorage.removeItem('cast_run_editor_open');
    }
  }

  public closeAll(): void {
    this.setEntityEditorOpen(false);
    this.setBuildingEditorOpen(false);
    this.setMagicEditorOpen(false);
    this.setItemEditorOpen(false);
  }

  public dispose(): void {
    this.o_entityOverlay.dispose();
    this.o_buildingOverlay.dispose();
    this.o_magicOverlay.dispose();
    this.o_itemOverlay.dispose();
  }
}

