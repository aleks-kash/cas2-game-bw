import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Rendering/outlineRenderer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IObjectScaleOverride, MapLayout } from '../../map/MapLayout';
import { MapWorld } from '../../map/MapWorld';
import { ObjectCategoryKind, ObjectEditorOverlay } from '../overlays/ObjectEditorOverlay';
import { SelectedObjectOverlay } from '../overlays/SelectedObjectOverlay';

export interface IObjectEditorControllerCallbacks {
  fn_onSave: () => Promise<void>;
  fn_onBack: () => void;
  fn_onClose: () => void;
}

interface ISelectedObjectRef {
  sid_category: ObjectCategoryKind;
  i_index: number;
}

interface IMarkerPosition {
  f_x: number;
  f_y: number;
  f_z: number;
}

const O_CATEGORY_SINGULAR_TITLES: Record<ObjectCategoryKind, string> = {
  trees: 'Дерево',
  rocks: 'Камень',
  towers: 'Башня',
  camps: 'Лагерь',
  bases: 'База',
  grass: 'Трава',
};

/**
 * Controls the Object Editor mode: category scaling, per-object picking,
 * bright-blue selection highlight, left-side inspector, and yellow custom-settings markers.
 */
export class ObjectEditorController {
  private readonly o_scene: Scene;
  private readonly o_layout: MapLayout;
  private readonly o_mapWorld: MapWorld;
  private readonly o_overlay: ObjectEditorOverlay;
  private readonly o_selectedOverlay: SelectedObjectOverlay;
  private readonly o_selectMat: StandardMaterial;
  private readonly o_selectRingMesh: Mesh;
  private readonly o_customMarkerMesh: Mesh;
  private readonly o_customMarkerBorderMesh: Mesh;
  private o_selectProxyMesh: Mesh | null;
  private o_selected: ISelectedObjectRef | null;
  private is_open: boolean;

  public constructor(
    o_scene: Scene,
    o_hudRoot: HTMLElement,
    o_layout: MapLayout,
    o_mapWorld: MapWorld,
    o_callbacks: IObjectEditorControllerCallbacks
  ) {
    this.o_scene = o_scene;
    this.o_layout = o_layout;
    this.o_mapWorld = o_mapWorld;
    this.o_selectProxyMesh = null;
    this.o_selected = null;
    this.is_open = false;

    this.o_selectMat = new StandardMaterial('object_editor_select_mat', o_scene);
    this.o_selectMat.emissiveColor = new Color3(0.12, 0.62, 1.0);
    this.o_selectMat.diffuseColor = new Color3(0.12, 0.62, 1.0);
    this.o_selectMat.disableLighting = true;
    this.o_selectMat.alpha = 0.28;
    this.o_selectMat.freeze();

    const o_ringMat = new StandardMaterial('object_editor_ring_mat', o_scene);
    o_ringMat.emissiveColor = new Color3(0.15, 0.78, 1.0);
    o_ringMat.diffuseColor = new Color3(0.15, 0.78, 1.0);
    o_ringMat.disableLighting = true;
    o_ringMat.freeze();

    this.o_selectRingMesh = MeshBuilder.CreateTorus(
      'object_editor_select_ring',
      { diameter: 2, thickness: 0.12, tessellation: 28 },
      o_scene
    );
    this.o_selectRingMesh.position.y = 0.16;
    this.o_selectRingMesh.material = o_ringMat;
    this.o_selectRingMesh.isPickable = false;
    this.o_selectRingMesh.renderingGroupId = 1;
    this.o_selectRingMesh.setEnabled(false);

    const o_markerMat = new StandardMaterial('object_editor_custom_marker_mat', o_scene);
    o_markerMat.emissiveColor = new Color3(1.0, 0.9, 0.1);
    o_markerMat.diffuseColor = new Color3(1.0, 0.9, 0.1);
    o_markerMat.disableLighting = true;
    o_markerMat.freeze();

    this.o_customMarkerMesh = MeshBuilder.CreateSphere(
      'object_editor_custom_marker',
      { diameter: 0.9, segments: 10 },
      o_scene
    );
    this.o_customMarkerMesh.material = o_markerMat;
    this.o_customMarkerMesh.isPickable = false;
    this.o_customMarkerMesh.alwaysSelectAsActiveMesh = true;
    this.o_customMarkerMesh.renderingGroupId = 1;
    this.o_customMarkerMesh.thinInstanceCount = 0;
    this.o_customMarkerMesh.setEnabled(false);

    const o_markerBorderMat = new StandardMaterial('object_editor_custom_marker_border_mat', o_scene);
    o_markerBorderMat.emissiveColor = Color3.Black();
    o_markerBorderMat.diffuseColor = Color3.Black();
    o_markerBorderMat.disableLighting = true;
    o_markerBorderMat.freeze();

    this.o_customMarkerBorderMesh = MeshBuilder.CreateSphere(
      'object_editor_custom_marker_border',
      { diameter: 1.08, segments: 10, sideOrientation: Mesh.BACKSIDE },
      o_scene
    );
    this.o_customMarkerBorderMesh.material = o_markerBorderMat;
    this.o_customMarkerBorderMesh.isPickable = false;
    this.o_customMarkerBorderMesh.alwaysSelectAsActiveMesh = true;
    this.o_customMarkerBorderMesh.renderingGroupId = 1;
    this.o_customMarkerBorderMesh.thinInstanceCount = 0;
    this.o_customMarkerBorderMesh.setEnabled(false);

    this.o_overlay = new ObjectEditorOverlay(
      o_hudRoot,
      {
        fn_onScaleChange: (
          sid_category: ObjectCategoryKind,
          f_widthScale: number,
          f_heightScale: number
        ): void => {
          if (!this.o_layout.o_data.o_objectScales) {
            this.o_layout.o_data.o_objectScales = {};
          }
          const o_prev = this.o_layout.o_data.o_objectScales[sid_category];
          this.o_layout.o_data.o_objectScales[sid_category] = {
            ...o_prev,
            f_width: Number(f_widthScale.toFixed(2)),
            f_height: Number(f_heightScale.toFixed(2)),
            is_impassable: o_prev?.is_impassable,
          };
          this.o_mapWorld.rebuildLayer(sid_category);
          this.syncSelectedWithCategoryChange(sid_category);
          this.o_overlay.setStatus('Изменено (не забудьте сохранить)');
        },
        fn_onTurfRadiusChange: (f_turfRadius: number): void => {
          if (!this.o_layout.o_data.o_objectScales) {
            this.o_layout.o_data.o_objectScales = {};
          }
          const o_prev = this.o_layout.o_data.o_objectScales.trees;
          this.o_layout.o_data.o_objectScales.trees = {
            ...o_prev,
            f_width: o_prev?.f_width ?? 1.0,
            f_height: o_prev?.f_height ?? 1.0,
            f_turfRadius: Number(f_turfRadius.toFixed(2)),
          };
          this.o_mapWorld.updateTreeTurfOnly();
          this.syncSelectedWithCategoryChange('trees');
          this.o_overlay.setStatus('Изменено (не забудьте сохранить)');
        },
        fn_onImpassableChange: (
          sid_category: ObjectCategoryKind,
          is_impassable: boolean
        ): void => {
          if (!this.o_layout.o_data.o_objectScales) {
            this.o_layout.o_data.o_objectScales = {};
          }
          const o_prev = this.o_layout.o_data.o_objectScales[sid_category];
          this.o_layout.o_data.o_objectScales[sid_category] = {
            ...o_prev,
            f_width: o_prev?.f_width ?? 1.0,
            f_height: o_prev?.f_height ?? 1.0,
            is_impassable,
          };
          this.syncSelectedWithCategoryChange(sid_category);
          this.o_overlay.setStatus('Изменено (не забудьте сохранить)');
        },
        fn_onSave: (): void => {
          void o_callbacks.fn_onSave().then(() => {
            this.o_overlay.setStatus('Сохранено в map.json');
          });
        },
        fn_onBack: (): void => {
          o_callbacks.fn_onBack();
        },
        fn_onClose: (): void => {
          o_callbacks.fn_onClose();
        },
      },
      this.o_layout.o_data.o_objectScales
    );

    this.o_selectedOverlay = new SelectedObjectOverlay(o_hudRoot, {
      fn_onScaleChange: (f_width: number, f_height: number): void => {
        if (!this.o_selected) {
          return;
        }
        const { sid_category, i_index } = this.o_selected;
        const o_prev = this.getObjectCustomScale(sid_category, i_index);
        const o_cat = this.getCategoryScale(sid_category);
        const is_impassable = o_prev?.is_impassable ?? o_cat.is_impassable ?? false;
        const f_turfRadius =
          sid_category === 'trees'
            ? o_prev?.f_turfRadius ?? o_cat.f_turfRadius ?? 1.0
            : undefined;
        this.setObjectCustomScale(sid_category, i_index, {
          ...o_prev,
          f_width: Number(f_width.toFixed(2)),
          f_height: Number(f_height.toFixed(2)),
          ...(f_turfRadius !== undefined ? { f_turfRadius } : {}),
          is_impassable,
        });
        this.o_mapWorld.rebuildLayer(sid_category);
        this.showSelectionVisual(sid_category, i_index);
        this.refreshCustomMarkers();
        this.o_selectedOverlay.updateState(f_width, f_height, is_impassable, true, f_turfRadius);
        this.o_overlay.setStatus('Изменено (не забудьте сохранить)');
      },
      fn_onRotationChange: (f_rotY: number): void => {
        if (!this.o_selected || this.o_selected.sid_category !== 'towers') {
          return;
        }
        const o_tower = this.o_layout.o_data.a_towers[this.o_selected.i_index];
        if (!o_tower) {
          return;
        }
        // Stored directly on the tower definition (NOT o_customScale) so global settings still apply.
        o_tower.f_rotY = Number(f_rotY.toFixed(4));
        this.o_mapWorld.updateTowerInstancesOnly();
        this.o_overlay.setStatus('Изменено (не забудьте сохранить)');
      },
      fn_onTurfRadiusChange: (f_turfRadius: number): void => {
        if (!this.o_selected || this.o_selected.sid_category !== 'trees') {
          return;
        }
        const { sid_category, i_index } = this.o_selected;
        const o_prev = this.getObjectCustomScale(sid_category, i_index);
        const o_cat = this.getCategoryScale(sid_category);
        const f_width = o_prev?.f_width ?? o_cat.f_width;
        const f_height = o_prev?.f_height ?? o_cat.f_height;
        const is_impassable = o_prev?.is_impassable ?? o_cat.is_impassable ?? false;
        const f_roundedTurf = Number(f_turfRadius.toFixed(2));
        this.setObjectCustomScale(sid_category, i_index, {
          ...o_prev,
          f_width,
          f_height,
          f_turfRadius: f_roundedTurf,
          is_impassable,
        });
        this.o_mapWorld.updateTreeTurfOnly();
        this.refreshCustomMarkers();
        this.o_selectedOverlay.updateState(f_width, f_height, is_impassable, true, f_roundedTurf);
        this.o_overlay.setStatus('Изменено (не забудьте сохранить)');
      },
      fn_onImpassableChange: (is_impassable: boolean): void => {
        if (!this.o_selected) {
          return;
        }
        const { sid_category, i_index } = this.o_selected;
        const o_prev = this.getObjectCustomScale(sid_category, i_index);
        const o_cat = this.getCategoryScale(sid_category);
        const f_width = o_prev?.f_width ?? o_cat.f_width;
        const f_height = o_prev?.f_height ?? o_cat.f_height;
        const f_turfRadius =
          sid_category === 'trees'
            ? o_prev?.f_turfRadius ?? o_cat.f_turfRadius ?? 1.0
            : undefined;
        this.setObjectCustomScale(sid_category, i_index, {
          ...o_prev,
          f_width: Number(f_width.toFixed(2)),
          f_height: Number(f_height.toFixed(2)),
          ...(f_turfRadius !== undefined ? { f_turfRadius } : {}),
          is_impassable,
        });
        this.refreshCustomMarkers();
        this.o_selectedOverlay.updateState(f_width, f_height, is_impassable, true, f_turfRadius);
        this.o_overlay.setStatus('Изменено (не забудьте сохранить)');
      },
      fn_onResetConfirm: (): void => {
        if (!this.o_selected) {
          return;
        }
        const { sid_category, i_index } = this.o_selected;
        this.setObjectCustomScale(sid_category, i_index, undefined);
        this.o_mapWorld.rebuildLayer(sid_category);
        const o_catScale = this.getCategoryScale(sid_category);
        const f_turfRadius =
          sid_category === 'trees' ? o_catScale.f_turfRadius ?? 1.0 : undefined;
        this.o_selectedOverlay.updateState(
          o_catScale.f_width,
          o_catScale.f_height,
          o_catScale.is_impassable ?? false,
          false,
          f_turfRadius
        );
        this.showSelectionVisual(sid_category, i_index);
        this.refreshCustomMarkers();
        this.o_overlay.setStatus('Настройки объекта сброшены (не забудьте сохранить)');
      },
      fn_onTeamChange: (sid_team: string): void => {
        if (!this.o_selected || this.o_selected.sid_category !== 'towers') {
          return;
        }
        const o_tower = this.o_layout.o_data.a_towers[this.o_selected.i_index];
        if (!o_tower) {
          return;
        }
        o_tower.sid_team = sid_team;
        o_tower.o_color = this.o_layout.getTeamColor(sid_team);
        this.o_mapWorld.rebuildLayer('towers');
        this.showSelectionVisual('towers', this.o_selected.i_index);
      },
      fn_onDelete: (): void => {
        if (!this.o_selected || this.o_selected.sid_category !== 'towers') {
          return;
        }
        this.o_layout.o_data.a_towers.splice(this.o_selected.i_index, 1);
        this.o_mapWorld.rebuildLayer('towers');
        this.clearSelection();
      },
    });
  }

  public isOpen(): boolean {
    return this.is_open;
  }

  public setOpen(is_open: boolean): void {
    this.is_open = is_open;
    this.o_overlay.setVisible(is_open);
    if (!is_open) {
      this.clearSelection();
    }
    this.refreshCustomMarkers();
  }

  public handleLeftClick(f_x: number, f_z: number, is_buildingsOnly: boolean = false): void {
    if (!this.is_open && !is_buildingsOnly) {
      return;
    }
    const o_picked = this.findNearestObject(f_x, f_z, is_buildingsOnly);
    if (!o_picked) {
      this.clearSelection();
      return;
    }
    this.selectObject(o_picked.sid_category, o_picked.i_index);
  }

  public clearSelection(): void {
    this.o_selected = null;
    this.o_selectedOverlay.hide();
    this.o_selectRingMesh.setEnabled(false);
    this.hideSelectionProxy();
  }

  public dispose(): void {
    this.clearSelection();
    this.o_selectRingMesh.dispose();
    this.o_customMarkerMesh.dispose();
    this.o_customMarkerBorderMesh.dispose();
    this.o_overlay.dispose();
    this.o_selectedOverlay.dispose();
  }

  private selectObject(sid_category: ObjectCategoryKind, i_index: number): void {
    this.o_selected = { sid_category, i_index };
    const o_custom = this.getObjectCustomScale(sid_category, i_index);
    const o_cat = this.getCategoryScale(sid_category);
    const f_width = o_custom?.f_width ?? o_cat.f_width;
    const f_height = o_custom?.f_height ?? o_cat.f_height;
    const f_turfRadius =
      sid_category === 'trees' ? o_custom?.f_turfRadius ?? o_cat.f_turfRadius ?? 1.0 : undefined;
    const is_impassable = o_custom?.is_impassable ?? o_cat.is_impassable ?? false;
    const sid_team =
      sid_category === 'towers' ? this.o_layout.o_data.a_towers[i_index]?.sid_team : undefined;
    const f_rotY =
      sid_category === 'towers' ? this.o_layout.o_data.a_towers[i_index]?.f_rotY ?? 0 : undefined;
    this.o_selectedOverlay.show(
      O_CATEGORY_SINGULAR_TITLES[sid_category],
      f_width,
      f_height,
      is_impassable,
      o_custom !== undefined,
      sid_team,
      sid_category === 'towers',
      f_turfRadius,
      f_rotY
    );
    this.showSelectionVisual(sid_category, i_index);
  }

  private syncSelectedWithCategoryChange(sid_category: ObjectCategoryKind): void {
    if (!this.o_selected || this.o_selected.sid_category !== sid_category) {
      return;
    }
    const o_custom = this.getObjectCustomScale(sid_category, this.o_selected.i_index);
    if (o_custom) {
      return;
    }
    const o_cat = this.getCategoryScale(sid_category);
    const f_turfRadius = sid_category === 'trees' ? o_cat.f_turfRadius ?? 1.0 : undefined;
    this.o_selectedOverlay.updateState(
      o_cat.f_width,
      o_cat.f_height,
      o_cat.is_impassable ?? false,
      false,
      f_turfRadius
    );
    this.showSelectionVisual(sid_category, this.o_selected.i_index);
  }

  private findNearestObject(
    f_x: number,
    f_z: number,
    is_buildingsOnly: boolean = false
  ): ISelectedObjectRef | null {
    const o_data = this.o_layout.o_data;
    let o_best: ISelectedObjectRef | null = null;
    let f_bestDistRatio = 1.0;

    const consider = (
      sid_category: ObjectCategoryKind,
      i_index: number,
      f_objX: number,
      f_objZ: number,
      f_radius: number
    ): void => {
      if (f_radius <= 0) {
        return;
      }
      const f_dx = f_x - f_objX;
      const f_dz = f_z - f_objZ;
      const f_dist = Math.hypot(f_dx, f_dz);
      const f_ratio = f_dist / f_radius;
      if (f_ratio <= f_bestDistRatio) {
        f_bestDistRatio = f_ratio;
        o_best = { sid_category, i_index };
      }
    };

    if (is_buildingsOnly) {
      const f_towerCatW = this.getCategoryScale('towers').f_width;
      o_data.a_towers.forEach((o_tower, i_idx) => {
        const f_w = o_tower.o_customScale?.f_width ?? f_towerCatW;
        consider('towers', i_idx, o_tower.o_position.f_x, o_tower.o_position.f_z, 2.4 * f_w);
      });
      return o_best;
    }

    const f_treeCatW = this.getCategoryScale('trees').f_width;
    o_data.a_trees.forEach((o_tree, i_idx) => {
      const f_w = o_tree.o_customScale?.f_width ?? f_treeCatW;
      consider('trees', i_idx, o_tree.f_x, o_tree.f_z, 2.1 * o_tree.f_scale * f_w);
    });

    const f_rockCatW = this.getCategoryScale('rocks').f_width;
    o_data.a_rocks.forEach((o_rock, i_idx) => {
      const f_w = o_rock.o_customScale?.f_width ?? f_rockCatW;
      const f_maxScale = Math.max(o_rock.f_scaleX, o_rock.f_scaleZ);
      consider('rocks', i_idx, o_rock.f_x, o_rock.f_z, 1.5 * f_maxScale * f_w);
    });

    const f_grassCatW = this.getCategoryScale('grass').f_width;
    o_data.a_grass.forEach((o_grass, i_idx) => {
      const f_w = o_grass.o_customScale?.f_width ?? f_grassCatW;
      consider('grass', i_idx, o_grass.f_x, o_grass.f_z, 1.1 * o_grass.f_widthScale * f_w);
    });

    if (o_best) {
      return o_best;
    }

    const f_campCatW = this.getCategoryScale('camps').f_width;
    o_data.a_camps.forEach((o_camp, i_idx) => {
      const f_w = o_camp.o_customScale?.f_width ?? f_campCatW;
      consider('camps', i_idx, o_camp.o_position.f_x, o_camp.o_position.f_z, o_camp.f_radius * f_w);
    });

    if (o_best) {
      return o_best;
    }

    const f_baseCatW = this.getCategoryScale('bases').f_width;
    o_data.a_bases.forEach((o_base, i_idx) => {
      const f_w = o_base.o_customScale?.f_width ?? f_baseCatW;
      consider(
        'bases',
        i_idx,
        o_base.o_position.f_x,
        o_base.o_position.f_z,
        o_data.f_baseStubRadius * f_w
      );
    });

    return o_best;
  }

  private getCategoryScale(sid_category: ObjectCategoryKind): IObjectScaleOverride {
    const o_entry = this.o_layout.o_data.o_objectScales?.[sid_category];
    return {
      f_width: o_entry?.f_width ?? 1.0,
      f_height: o_entry?.f_height ?? 1.0,
      f_turfRadius: o_entry?.f_turfRadius,
      is_impassable: o_entry?.is_impassable ?? false,
    };
  }

  private getObjectCustomScale(
    sid_category: ObjectCategoryKind,
    i_index: number
  ): IObjectScaleOverride | undefined {
    const o_data = this.o_layout.o_data;
    if (sid_category === 'trees') return o_data.a_trees[i_index]?.o_customScale;
    if (sid_category === 'rocks') return o_data.a_rocks[i_index]?.o_customScale;
    if (sid_category === 'towers') return o_data.a_towers[i_index]?.o_customScale;
    if (sid_category === 'camps') return o_data.a_camps[i_index]?.o_customScale;
    if (sid_category === 'bases') return o_data.a_bases[i_index]?.o_customScale;
    return o_data.a_grass[i_index]?.o_customScale;
  }

  private setObjectCustomScale(
    sid_category: ObjectCategoryKind,
    i_index: number,
    o_scale: IObjectScaleOverride | undefined
  ): void {
    const o_data = this.o_layout.o_data;
    if (sid_category === 'trees' && o_data.a_trees[i_index]) {
      o_data.a_trees[i_index].o_customScale = o_scale;
      return;
    }
    if (sid_category === 'rocks' && o_data.a_rocks[i_index]) {
      o_data.a_rocks[i_index].o_customScale = o_scale;
      return;
    }
    if (sid_category === 'towers' && o_data.a_towers[i_index]) {
      o_data.a_towers[i_index].o_customScale = o_scale;
      return;
    }
    if (sid_category === 'camps' && o_data.a_camps[i_index]) {
      o_data.a_camps[i_index].o_customScale = o_scale;
      return;
    }
    if (sid_category === 'bases' && o_data.a_bases[i_index]) {
      o_data.a_bases[i_index].o_customScale = o_scale;
      return;
    }
    if (sid_category === 'grass' && o_data.a_grass[i_index]) {
      o_data.a_grass[i_index].o_customScale = o_scale;
    }
  }

  private hideSelectionProxy(): void {
    if (this.o_selectProxyMesh) {
      this.o_selectProxyMesh.dispose();
      this.o_selectProxyMesh = null;
    }
  }

  private showSelectionVisual(sid_category: ObjectCategoryKind, i_index: number): void {
    this.hideSelectionProxy();

    const o_data = this.o_layout.o_data;
    const o_cat = this.getCategoryScale(sid_category);
    const o_custom = this.getObjectCustomScale(sid_category, i_index);
    const f_w = o_custom?.f_width ?? o_cat.f_width;
    const f_h = o_custom?.f_height ?? o_cat.f_height;

    let o_proxy: Mesh | null = null;
    let f_posX = 0;
    let f_posZ = 0;
    let f_ringRadius = 1.5;

    if (sid_category === 'trees') {
      const o_tree = o_data.a_trees[i_index];
      if (!o_tree) return;
      f_posX = o_tree.f_x;
      f_posZ = o_tree.f_z;
      f_ringRadius = 1.6 * o_tree.f_scale * f_w;
      const o_trunk = MeshBuilder.CreateCylinder(
        'obj_sel_tree_trunk',
        { diameterTop: 0.4, diameterBottom: 0.65, height: 1.8, tessellation: 5 },
        this.o_scene
      );
      o_trunk.position.y = 0.9;
      o_trunk.bakeCurrentTransformIntoVertices();
      const o_lower = MeshBuilder.CreateCylinder(
        'obj_sel_tree_lower',
        { diameterTop: 0.5, diameterBottom: 2.6, height: 2.3, tessellation: 6 },
        this.o_scene
      );
      o_lower.position.y = 2.55;
      o_lower.bakeCurrentTransformIntoVertices();
      const o_upper = MeshBuilder.CreateCylinder(
        'obj_sel_tree_upper',
        { diameterTop: 0.1, diameterBottom: 1.9, height: 1.9, tessellation: 6 },
        this.o_scene
      );
      o_upper.position.y = 3.9;
      o_upper.bakeCurrentTransformIntoVertices();
      o_proxy = Mesh.MergeMeshes([o_trunk, o_lower, o_upper], true, true);
      if (o_proxy) {
        o_proxy.scaling.set(o_tree.f_scale * f_w, o_tree.f_scaleY * f_h, o_tree.f_scale * f_w);
        o_proxy.rotation.y = o_tree.f_rotY;
      }
    } else if (sid_category === 'rocks') {
      const o_rock = o_data.a_rocks[i_index];
      if (!o_rock) return;
      f_posX = o_rock.f_x;
      f_posZ = o_rock.f_z;
      f_ringRadius = 1.1 * Math.max(o_rock.f_scaleX, o_rock.f_scaleZ) * f_w;
      o_proxy = MeshBuilder.CreateIcoSphere(
        'obj_sel_rock',
        { radius: 0.75, subdivisions: 1, flat: true },
        this.o_scene
      );
      o_proxy.scaling.set(o_rock.f_scaleX * f_w, o_rock.f_scaleY * f_h, o_rock.f_scaleZ * f_w);
      o_proxy.rotation.y = o_rock.f_rotY;
      o_proxy.position.y = o_rock.f_scaleY * f_h * 0.28;
    } else if (sid_category === 'towers') {
      const o_tower = o_data.a_towers[i_index];
      if (!o_tower) return;
      f_posX = o_tower.o_position.f_x;
      f_posZ = o_tower.o_position.f_z;
      f_ringRadius = 1.5 * f_w;
      const o_body = MeshBuilder.CreateCylinder(
        'obj_sel_tower_body',
        { diameterTop: 1.5, diameterBottom: 2.0, height: 3.4, tessellation: 8 },
        this.o_scene
      );
      o_body.position.y = 1.7;
      o_body.bakeCurrentTransformIntoVertices();
      const o_crown = MeshBuilder.CreateCylinder(
        'obj_sel_tower_crown',
        { diameterTop: 0.25, diameterBottom: 2.1, height: 1.5, tessellation: 8 },
        this.o_scene
      );
      o_crown.position.y = 4.15;
      o_crown.bakeCurrentTransformIntoVertices();
      o_proxy = Mesh.MergeMeshes([o_body, o_crown], true, true);
      if (o_proxy) {
        o_proxy.scaling.set(f_w, f_h, f_w);
      }
    } else if (sid_category === 'camps') {
      const o_camp = o_data.a_camps[i_index];
      if (!o_camp) return;
      f_posX = o_camp.o_position.f_x;
      f_posZ = o_camp.o_position.f_z;
      f_ringRadius = o_camp.f_radius * f_w;
      o_proxy = MeshBuilder.CreateCylinder(
        'obj_sel_camp',
        { diameter: o_camp.f_radius * 2, height: 0.3, tessellation: 24 },
        this.o_scene
      );
      o_proxy.scaling.set(f_w, f_h, f_w);
      o_proxy.position.y = 0.16 * f_h;
    } else if (sid_category === 'bases') {
      const o_base = o_data.a_bases[i_index];
      if (!o_base) return;
      f_posX = o_base.o_position.f_x;
      f_posZ = o_base.o_position.f_z;
      f_ringRadius = o_data.f_baseStubRadius * f_w;
      const o_pad = MeshBuilder.CreateCylinder(
        'obj_sel_base_pad',
        { diameter: o_data.f_baseStubRadius * 2, height: 0.24, tessellation: 24 },
        this.o_scene
      );
      o_pad.position.y = 0.14;
      o_pad.bakeCurrentTransformIntoVertices();
      const o_citadel = MeshBuilder.CreateCylinder(
        'obj_sel_base_citadel',
        { diameterTop: 0.4, diameterBottom: 5.4, height: 6.4, tessellation: 10 },
        this.o_scene
      );
      o_citadel.position.y = 3.2;
      o_citadel.bakeCurrentTransformIntoVertices();
      o_proxy = Mesh.MergeMeshes([o_pad, o_citadel], true, true);
      if (o_proxy) {
        o_proxy.scaling.set(f_w, f_h, f_w);
      }
    } else {
      const o_grass = o_data.a_grass[i_index];
      if (!o_grass) return;
      f_posX = o_grass.f_x;
      f_posZ = o_grass.f_z;
      f_ringRadius = 0.8 * o_grass.f_widthScale * f_w;
      const o_bladeA = MeshBuilder.CreatePlane('obj_sel_grass_a', { width: 0.7, height: 0.45 }, this.o_scene);
      o_bladeA.position.y = 0.22;
      o_bladeA.bakeCurrentTransformIntoVertices();
      const o_bladeB = MeshBuilder.CreatePlane('obj_sel_grass_b', { width: 0.7, height: 0.45 }, this.o_scene);
      o_bladeB.position.y = 0.22;
      o_bladeB.rotation.y = Math.PI * 0.5;
      o_bladeB.bakeCurrentTransformIntoVertices();
      o_proxy = Mesh.MergeMeshes([o_bladeA, o_bladeB], true, true);
      if (o_proxy) {
        o_proxy.scaling.set(
          o_grass.f_widthScale * f_w,
          o_grass.f_heightScale * f_h,
          o_grass.f_widthScale * f_w
        );
        o_proxy.rotation.y = o_grass.f_rotY;
      }
    }

    this.o_selectRingMesh.position.x = f_posX;
    this.o_selectRingMesh.position.z = f_posZ;
    this.o_selectRingMesh.scaling.set(f_ringRadius, 1, f_ringRadius);
    this.o_selectRingMesh.setEnabled(true);

    if (!o_proxy) {
      return;
    }
    o_proxy.position.x = f_posX;
    o_proxy.position.z = f_posZ;
    o_proxy.material = this.o_selectMat;
    o_proxy.isPickable = false;
    o_proxy.renderOutline = true;
    o_proxy.outlineColor = new Color3(0.15, 0.75, 1.0);
    o_proxy.outlineWidth = 0.36;
    this.o_selectProxyMesh = o_proxy;
  }

  private refreshCustomMarkers(): void {
    if (!this.is_open) {
      this.clearMarkerMeshes();
      return;
    }

    const a_positions: IMarkerPosition[] = [];
    const o_data = this.o_layout.o_data;

    for (const o_tree of o_data.a_trees) {
      if (o_tree.o_customScale) {
        a_positions.push({
          f_x: o_tree.f_x,
          f_y: 5.2 * o_tree.f_scaleY * o_tree.o_customScale.f_height + 0.8,
          f_z: o_tree.f_z,
        });
      }
    }
    for (const o_rock of o_data.a_rocks) {
      if (o_rock.o_customScale) {
        a_positions.push({
          f_x: o_rock.f_x,
          f_y: 1.1 * o_rock.f_scaleY * o_rock.o_customScale.f_height + 0.8,
          f_z: o_rock.f_z,
        });
      }
    }
    for (const o_tower of o_data.a_towers) {
      if (o_tower.o_customScale) {
        a_positions.push({
          f_x: o_tower.o_position.f_x,
          f_y: 5.0 * o_tower.o_customScale.f_height + 0.8,
          f_z: o_tower.o_position.f_z,
        });
      }
    }
    for (const o_camp of o_data.a_camps) {
      if (o_camp.o_customScale) {
        a_positions.push({
          f_x: o_camp.o_position.f_x,
          f_y: 2.0 * o_camp.o_customScale.f_height + 0.8,
          f_z: o_camp.o_position.f_z,
        });
      }
    }
    for (const o_base of o_data.a_bases) {
      if (o_base.o_customScale) {
        a_positions.push({
          f_x: o_base.o_position.f_x,
          f_y: 6.5 * o_base.o_customScale.f_height + 0.8,
          f_z: o_base.o_position.f_z,
        });
      }
    }
    for (const o_grass of o_data.a_grass) {
      if (o_grass.o_customScale) {
        a_positions.push({
          f_x: o_grass.f_x,
          f_y: 0.6 * o_grass.f_heightScale * o_grass.o_customScale.f_height + 0.6,
          f_z: o_grass.f_z,
        });
      }
    }

    const i_count = a_positions.length;
    if (i_count === 0) {
      this.clearMarkerMeshes();
      return;
    }

    const a_matrices = new Float32Array(i_count * 16);
    const o_matrix = new Matrix();
    for (let i_idx = 0; i_idx < i_count; i_idx++) {
      const o_pos = a_positions[i_idx];
      Matrix.TranslationToRef(o_pos.f_x, o_pos.f_y, o_pos.f_z, o_matrix);
      o_matrix.copyToArray(a_matrices, i_idx * 16);
    }

    for (const o_mesh of [this.o_customMarkerMesh, this.o_customMarkerBorderMesh]) {
      o_mesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
      o_mesh.thinInstanceCount = i_count;
      o_mesh.setEnabled(true);
    }
  }

  private clearMarkerMeshes(): void {
    for (const o_mesh of [this.o_customMarkerMesh, this.o_customMarkerBorderMesh]) {
      o_mesh.thinInstanceCount = 0;
      o_mesh.setEnabled(false);
    }
  }
}

