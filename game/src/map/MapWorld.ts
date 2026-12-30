import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { SeededRandom } from '../core/SeededRandom';
import { BaseStubBuilder } from './BaseStubBuilder';
import { FocusarBuilder } from './FocusarBuilder';
import { LaneBuilder } from './LaneBuilder';
import { MapLayout } from './MapLayout';
import { NeutralCampBuilder } from './NeutralCampBuilder';
import { RiverBuilder } from './RiverBuilder';
import { TerrainBuilder } from './TerrainBuilder';
import { TerrainSplatmapGenerator } from './TerrainSplatmapGenerator';
import { TowerBuilder } from './TowerBuilder';
import { VegetationScatterer } from './VegetationScatterer';

export type MapLayerKind =
  | 'bases'
  | 'lanes'
  | 'river'
  | 'towers'
  | 'camps'
  | 'trees'
  | 'rocks'
  | 'grass'
  | 'all';

export interface IMapModelLoadProgress {
  readonly f_fraction: number;
  readonly text_status: string;
  readonly text_detail: string;
}

/**
 * Owns the map's runtime meshes and updates individual layers without recompiling materials.
 */
export class MapWorld {
  private readonly o_scene: Scene;
  private readonly o_layout: MapLayout;
  private a_baseMeshes: Mesh[];
  private a_laneMeshes: Mesh[];
  private a_riverMeshes: Mesh[];
  private a_campMeshes: Mesh[];
  private o_towerMesh: Mesh | null;
  private o_focusarMesh: Mesh | null;
  private o_towerVisionMesh: Mesh | null;
  private o_treeMesh: Mesh | null;
  private o_treeShadowProxyMesh: Mesh | null;
  private o_rockMesh: Mesh | null;
  private o_grassMesh: Mesh | null;
  private o_splatmap: TerrainSplatmapGenerator | null;

  public constructor(o_scene: Scene, o_layout: MapLayout) {
    this.o_scene = o_scene;
    this.o_layout = o_layout;
    this.a_baseMeshes = [];
    this.a_laneMeshes = [];
    this.a_riverMeshes = [];
    this.a_campMeshes = [];
    this.o_towerMesh = null;
    this.o_focusarMesh = null;
    this.o_towerVisionMesh = null;
    this.o_treeMesh = null;
    this.o_treeShadowProxyMesh = null;
    this.o_rockMesh = null;
    this.o_grassMesh = null;
    this.o_splatmap = null;
  }

  public buildInitial(o_rng: SeededRandom): void {
    this.o_splatmap = TerrainBuilder.build(this.o_scene, this.o_layout.o_data, o_rng);

    this.o_towerMesh = TowerBuilder.createMesh(this.o_scene, this.o_layout.o_data);
    this.o_focusarMesh = FocusarBuilder.createMesh(this.o_scene, this.o_layout.o_data);
    this.o_towerVisionMesh = TowerBuilder.buildVisionRings(this.o_scene, this.o_layout.o_data);
    this.o_treeMesh = VegetationScatterer.createTreeMesh(this.o_scene, this.o_layout.o_data);
    this.o_treeShadowProxyMesh = VegetationScatterer.createTreeShadowProxyMesh(
      this.o_scene,
      this.o_layout.o_data
    );
    this.o_rockMesh = VegetationScatterer.createRockMesh(this.o_scene, this.o_layout.o_data);
    this.o_grassMesh = VegetationScatterer.createGrassMesh(this.o_scene, this.o_layout.o_data);

    this.rebuildLayer('bases');
    this.rebuildLayer('lanes');
    this.rebuildLayer('river');
    this.rebuildLayer('camps');
  }

  /**
   * Loads external GLB map models sequentially and reports human-readable progress.
   */
  public async loadModelsAsync(
    fn_onProgress?: (o_progress: IMapModelLoadProgress) => void
  ): Promise<void> {
    const a_tasks: readonly {
      readonly text_label: string;
      readonly fn_load: (
        fn_itemProgress: (f_frac: number, i_loaded: number, i_total: number) => void
      ) => Promise<void>;
    }[] = [
      {
        text_label: 'Дерево',
        fn_load: async (fn_itemProgress): Promise<void> => {
          await this.loadTreeModelAsync(fn_itemProgress);
        },
      },
    ];

    const i_totalTasks = a_tasks.length;
    for (let i_idx = 0; i_idx < i_totalTasks; i_idx++) {
      const o_task = a_tasks[i_idx];
      const text_stepCounter = `${i_idx + 1} / ${i_totalTasks}`;
      fn_onProgress?.({
        f_fraction: i_idx / i_totalTasks,
        text_status: `Загрузка модели: ${o_task.text_label}`,
        text_detail: `Ассет ${text_stepCounter}`,
      });

      await o_task.fn_load((f_frac: number, i_loaded: number, i_total: number): void => {
        const f_overall = (i_idx + f_frac) / i_totalTasks;
        let text_detail = `Ассет ${text_stepCounter}`;
        if (i_total > 0) {
          const f_loadedMb = i_loaded / 1048576;
          const f_totalMb = i_total / 1048576;
          text_detail =
            f_totalMb >= 0.5
              ? `${f_loadedMb.toFixed(1)} / ${f_totalMb.toFixed(1)} МБ (${text_stepCounter})`
              : `${Math.round(i_loaded / 1024)} / ${Math.round(i_total / 1024)} КБ (${text_stepCounter})`;
        }
        fn_onProgress?.({
          f_fraction: f_overall,
          text_status: `Загрузка модели: ${o_task.text_label}`,
          text_detail,
        });
      });

      fn_onProgress?.({
        f_fraction: (i_idx + 1) / i_totalTasks,
        text_status: `Загружено: ${o_task.text_label}`,
        text_detail: `Ассет ${text_stepCounter}`,
      });
    }
  }

  private async loadTreeModelAsync(
    fn_onProgress?: (f_fraction: number, i_loadedBytes: number, i_totalBytes: number) => void
  ): Promise<void> {
    try {
      const o_loadedTreeMesh = await VegetationScatterer.loadTreeModelMesh(
        this.o_scene,
        this.o_layout.o_data,
        fn_onProgress
      );
      if (!o_loadedTreeMesh) {
        return;
      }
      if (this.o_scene.isDisposed) {
        o_loadedTreeMesh.dispose(false, true);
        return;
      }
      const o_previousTreeMesh = this.o_treeMesh;
      this.o_treeMesh = o_loadedTreeMesh;
      this.syncTreeInstances();
      o_previousTreeMesh?.dispose(false, true);
    } catch (e_error) {
      console.warn(
        '[MapWorld] Не удалось загрузить GLB-модель дерева, используется процедурный меш:',
        e_error
      );
    }
  }

  public setTowerVisionVisible(is_visible: boolean): void {
    this.o_towerVisionMesh?.setEnabled(is_visible);
  }

  /** Fast path for runtime tower destruction: updates GPU instances without rebuilding the terrain splatmap. */
  public updateTowerInstancesOnly(): void {
    if (this.o_towerMesh) {
      TowerBuilder.updateInstances(this.o_towerMesh, this.o_layout.o_data);
    }
    if (this.o_focusarMesh) {
      FocusarBuilder.updateInstances(this.o_focusarMesh, this.o_layout.o_data);
    }
    if (this.o_towerVisionMesh) {
      TowerBuilder.updateVisionInstances(this.o_towerVisionMesh, this.o_layout.o_data);
    }
  }

  public rebuildLayer(sid_layer: MapLayerKind): void {
    if (sid_layer === 'all' || sid_layer === 'bases') {
      for (const o_mesh of this.a_baseMeshes) {
        o_mesh.dispose(false, false);
      }
      this.a_baseMeshes = BaseStubBuilder.build(this.o_scene, this.o_layout.o_data);
    }
    if (sid_layer === 'all' || sid_layer === 'lanes') {
      for (const o_mesh of this.a_laneMeshes) {
        o_mesh.dispose(false, false);
      }
      this.a_laneMeshes = LaneBuilder.build(this.o_scene, this.o_layout.o_data);
    }

    if (sid_layer === 'all' || sid_layer === 'river') {
      for (const o_mesh of this.a_riverMeshes) {
        o_mesh.dispose(false, false);
      }
      this.a_riverMeshes = RiverBuilder.build(this.o_scene, this.o_layout.o_data);
    }

    if (sid_layer === 'all' || sid_layer === 'camps') {
      for (const o_mesh of this.a_campMeshes) {
        o_mesh.dispose(false, false);
      }
      this.a_campMeshes = NeutralCampBuilder.build(this.o_scene, this.o_layout.o_data);
    }

    if (sid_layer === 'all' || sid_layer === 'towers') {
      if (this.o_towerMesh) {
        TowerBuilder.updateInstances(this.o_towerMesh, this.o_layout.o_data);
      }
      if (this.o_focusarMesh) {
        FocusarBuilder.updateInstances(this.o_focusarMesh, this.o_layout.o_data);
      }
      if (this.o_towerVisionMesh) {
        TowerBuilder.updateVisionInstances(this.o_towerVisionMesh, this.o_layout.o_data);
      }
    }

    if (sid_layer === 'all' || sid_layer === 'trees') {
      this.syncTreeInstances();
    }

    if ((sid_layer === 'all' || sid_layer === 'rocks') && this.o_rockMesh) {
      VegetationScatterer.updateRocks(this.o_rockMesh, this.o_layout.o_data);
    }

    if (sid_layer === 'bases' || sid_layer === 'lanes' || sid_layer === 'river' || sid_layer === 'camps') {
      const o_pruned = this.o_layout.pruneBlockedDecorations();
      if (o_pruned.has_grass && this.o_grassMesh) {
        VegetationScatterer.updateGrass(this.o_grassMesh, this.o_layout.o_data);
      }
      if (o_pruned.has_trees) {
        this.syncTreeInstances();
      }
      if (o_pruned.has_rocks && this.o_rockMesh) {
        VegetationScatterer.updateRocks(this.o_rockMesh, this.o_layout.o_data);
      }
    }

    if ((sid_layer === 'all' || sid_layer === 'grass') && this.o_grassMesh) {
      VegetationScatterer.updateGrass(this.o_grassMesh, this.o_layout.o_data);
    }

    if (
      this.o_splatmap &&
      (sid_layer === 'all' ||
        sid_layer === 'bases' ||
        sid_layer === 'lanes' ||
        sid_layer === 'towers' ||
        sid_layer === 'trees')
    ) {
      this.o_splatmap.update(this.o_layout.o_data);
    }
  }

  public setLayerScale(
    sid_layer: 'trees' | 'rocks' | 'towers' | 'camps' | 'bases' | 'grass',
    _f_widthScale?: number,
    _f_heightScale?: number
  ): void {
    this.rebuildLayer(sid_layer);
  }

  private syncTreeInstances(): void {
    if (!this.o_treeMesh && !this.o_treeShadowProxyMesh) {
      return;
    }
    const a_matrices = VegetationScatterer.buildTreeMatrices(this.o_layout.o_data);
    const i_treeCount = this.o_layout.o_data.a_trees.length;
    if (this.o_treeMesh) {
      VegetationScatterer.applyTreeMatrices(this.o_treeMesh, a_matrices, i_treeCount);
    }
    if (this.o_treeShadowProxyMesh) {
      VegetationScatterer.applyTreeMatrices(this.o_treeShadowProxyMesh, a_matrices, i_treeCount);
    }
  }
}
