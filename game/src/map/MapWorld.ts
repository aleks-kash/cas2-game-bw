import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { SeededRandom } from '../core/SeededRandom';
import { BaseStubBuilder } from './BaseStubBuilder';
import { ChunkedThinInstanceLayer } from './ChunkedThinInstanceLayer';
import { FocusarBuilder, IFocusarAnimatedPartConfig } from './FocusarBuilder';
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

interface IAnimatedThinInstanceState {
  readonly o_mesh: Mesh;
  readonly o_glowMesh?: Mesh | null;
  a_matrices: Float32Array | null;
  a_glowMatrices?: Float32Array | null;
}

const F_FOCUSAR_ORBITER_YAW_SPEED = 0.65;

const O_FOCUSAR_CRYSTAL_ANIM: IFocusarAnimatedPartConfig = {
  f_yawSpeed: -0.22,
  f_bobAmplitude: 0.22,
  f_bobFrequency: 2.1,
  f_bobPhase: 1.1,
};

const F_CRYSTAL_GLOW_PULSE_FREQ = 0.38;
const F_CRYSTAL_GLOW_MAX_ALPHA = 0.26;
const F_CRYSTAL_GLOW_MIN_VISIBLE_ALPHA = 0.004;
const F_LAVA_UV_SCROLL_SPEED = 0.28;
const F_SPIKE_FLAME_SCROLL_SPEED = 0.72;

const O_FOCUSAR_RIBBON_ANIM: IFocusarAnimatedPartConfig = {
  f_yawSpeed: -1.65,
  f_bobAmplitude: 0.26,
  f_bobFrequency: 1.45,
  f_bobPhase: 3.8,
};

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
  private o_towerLayersByTeam: Map<string, ChunkedThinInstanceLayer>;
  private o_towerShadowProxyMesh: Mesh | null;
  private a_towerShadowMatrices: Float32Array | null;
  private o_focusarLayersByTeam: Map<string, ChunkedThinInstanceLayer>;
  private o_focusarOrbitersByTeam: Map<string, IAnimatedThinInstanceState>;
  private o_focusarCrystalsByTeam: Map<string, IAnimatedThinInstanceState>;
  private o_focusarRibbonsByTeam: Map<string, IAnimatedThinInstanceState>;
  private o_focusarBasinGlowsByTeam: Map<string, Mesh>;
  private o_focusarSpikeFlamesByTeam: Map<string, Mesh>;
  private o_focusarShadowProxyMesh: Mesh | null;
  private a_focusarShadowMatrices: Float32Array | null;
  private o_towerVisionMesh: Mesh | null;
  private o_treeLayer: ChunkedThinInstanceLayer | null;
  private o_treeShadowProxyMesh: Mesh | null;
  private a_treeShadowMatrices: Float32Array | null;
  private o_rockMesh: Mesh | null;
  private o_grassMesh: Mesh | null;
  private o_splatmap: TerrainSplatmapGenerator | null;
  private i_splatmapRafId: number | null;
  private f_animTime: number;

  public constructor(o_scene: Scene, o_layout: MapLayout) {
    this.o_scene = o_scene;
    this.o_layout = o_layout;
    this.a_baseMeshes = [];
    this.a_laneMeshes = [];
    this.a_riverMeshes = [];
    this.a_campMeshes = [];
    this.o_towerLayersByTeam = new Map();
    this.o_towerShadowProxyMesh = null;
    this.a_towerShadowMatrices = null;
    this.o_focusarLayersByTeam = new Map();
    this.o_focusarOrbitersByTeam = new Map();
    this.o_focusarCrystalsByTeam = new Map();
    this.o_focusarRibbonsByTeam = new Map();
    this.o_focusarBasinGlowsByTeam = new Map();
    this.o_focusarSpikeFlamesByTeam = new Map();
    this.o_focusarShadowProxyMesh = null;
    this.a_focusarShadowMatrices = null;
    this.o_towerVisionMesh = null;
    this.o_treeLayer = null;
    this.o_treeShadowProxyMesh = null;
    this.a_treeShadowMatrices = null;
    this.o_rockMesh = null;
    this.o_grassMesh = null;
    this.o_splatmap = null;
    this.i_splatmapRafId = null;
    this.f_animTime = 0;
  }

  public buildInitial(o_rng: SeededRandom): void {
    this.o_splatmap = TerrainBuilder.build(this.o_scene, this.o_layout.o_data, o_rng);

    this.o_towerLayersByTeam = TowerBuilder.createTeamChunkLayers(
      this.o_scene,
      this.o_layout.o_data
    );
    this.o_towerShadowProxyMesh = TowerBuilder.createShadowProxyMesh(
      this.o_scene,
      this.o_layout.o_data
    );
    this.o_focusarLayersByTeam = FocusarBuilder.createTeamChunkLayers(
      this.o_scene,
      this.o_layout.o_data
    );
    this.o_focusarShadowProxyMesh = FocusarBuilder.createShadowProxyMesh(
      this.o_scene,
      this.o_layout.o_data
    );
    this.o_towerVisionMesh = TowerBuilder.buildVisionRings(this.o_scene, this.o_layout.o_data);
    this.o_treeLayer = VegetationScatterer.createTreeChunkLayer(this.o_scene, this.o_layout.o_data);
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
      {
        text_label: 'Башня',
        fn_load: async (fn_itemProgress): Promise<void> => {
          await this.loadTowerModelAsync(fn_itemProgress);
        },
      },
      {
        text_label: 'Главное здание (Фокусар)',
        fn_load: async (fn_itemProgress): Promise<void> => {
          await this.loadFocusarModelAsync(fn_itemProgress);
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
      const o_loadedTreeProto = await VegetationScatterer.loadTreePrototypeMesh(
        this.o_scene,
        fn_onProgress
      );
      if (!o_loadedTreeProto) {
        return;
      }
      if (this.o_scene.isDisposed) {
        o_loadedTreeProto.dispose(false, true);
        return;
      }
      const a_matrices = VegetationScatterer.buildTreeMatrices(this.o_layout.o_data);
      if (this.o_treeLayer) {
        this.o_treeLayer.replacePrototype(
          o_loadedTreeProto,
          a_matrices,
          this.o_layout.o_data.a_trees
        );
      } else {
        o_loadedTreeProto.dispose(false, true);
      }
      if (this.o_treeShadowProxyMesh) {
        VegetationScatterer.applyTreeMatrices(
          this.o_treeShadowProxyMesh,
          a_matrices,
          this.o_layout.o_data.a_trees.length
        );
      }
    } catch (e_error) {
      console.warn(
        '[MapWorld] Не удалось загрузить GLB-модель дерева, используется процедурный меш:',
        e_error
      );
    }
  }

  private async loadTowerModelAsync(
    fn_onProgress?: (f_fraction: number, i_loadedBytes: number, i_totalBytes: number) => void
  ): Promise<void> {
    try {
      const o_teamProtos = await TowerBuilder.loadTeamPrototypeMeshes(
        this.o_scene,
        fn_onProgress
      );
      if (!o_teamProtos || o_teamProtos.size === 0) {
        return;
      }
      if (this.o_scene.isDisposed) {
        for (const o_proto of o_teamProtos.values()) {
          o_proto.dispose(false, true);
        }
        return;
      }
      for (const [sid_team, o_proto] of o_teamProtos.entries()) {
        const o_layer = this.o_towerLayersByTeam.get(sid_team);
        if (o_layer) {
          const o_teamBatch = TowerBuilder.buildOutpostBatchForTeam(
            this.o_layout.o_data,
            sid_team
          );
          o_layer.replacePrototype(o_proto, o_teamBatch.a_matrices, o_teamBatch.a_positions);
        } else {
          o_proto.dispose(false, true);
        }
      }
      const o_allBatch = TowerBuilder.buildOutpostBatch(this.o_layout.o_data);
      this.updateTowerShadowProxyMatrices(o_allBatch.a_matrices, o_allBatch.a_positions.length);
    } catch (e_error) {
      console.warn(
        '[MapWorld] Не удалось загрузить GLB-модель башни, используется процедурный меш:',
        e_error
      );
    }
  }

  private async loadFocusarModelAsync(
    fn_onProgress?: (f_fraction: number, i_loadedBytes: number, i_totalBytes: number) => void
  ): Promise<void> {
    try {
      const o_teamProtos = await FocusarBuilder.loadTeamPrototypeMeshes(
        this.o_scene,
        fn_onProgress
      );
      if (!o_teamProtos || o_teamProtos.size === 0) {
        return;
      }
      if (this.o_scene.isDisposed) {
        for (const o_protoSet of o_teamProtos.values()) {
          o_protoSet.o_bodyProto.dispose(false, true);
          o_protoSet.o_orbitersProto?.dispose(false, true);
          o_protoSet.o_orbiterGlowProto?.dispose(false, true);
          o_protoSet.o_crystalProto?.dispose(false, true);
          o_protoSet.o_crystalGlowProto?.dispose(false, true);
          o_protoSet.o_crystalRibbonProto?.dispose(false, true);
          o_protoSet.o_basinGlowProto?.dispose(false, true);
          o_protoSet.o_spikeFlamesProto?.dispose(false, true);
        }
        return;
      }
      this.disposeFocusarAnimatedParts();
      for (const [sid_team, o_protoSet] of o_teamProtos.entries()) {
        const o_layer = this.o_focusarLayersByTeam.get(sid_team);
        if (o_layer) {
          const o_teamBatch = FocusarBuilder.buildBatchForTeam(this.o_layout.o_data, sid_team);
          o_layer.replacePrototype(
            o_protoSet.o_bodyProto,
            o_teamBatch.a_matrices,
            o_teamBatch.a_positions
          );
          if (o_protoSet.o_orbitersProto) {
            this.o_focusarOrbitersByTeam.set(sid_team, {
              o_mesh: o_protoSet.o_orbitersProto,
              o_glowMesh: o_protoSet.o_orbiterGlowProto,
              a_matrices: null,
            });
          } else {
            o_protoSet.o_orbiterGlowProto?.dispose(false, true);
          }
          if (o_protoSet.o_crystalProto) {
            this.o_focusarCrystalsByTeam.set(sid_team, {
              o_mesh: o_protoSet.o_crystalProto,
              o_glowMesh: o_protoSet.o_crystalGlowProto,
              a_matrices: null,
            });
          } else {
            o_protoSet.o_crystalGlowProto?.dispose(false, true);
          }
          if (o_protoSet.o_crystalRibbonProto) {
            this.o_focusarRibbonsByTeam.set(sid_team, {
              o_mesh: o_protoSet.o_crystalRibbonProto,
              a_matrices: null,
            });
          }
          if (o_protoSet.o_basinGlowProto) {
            this.o_focusarBasinGlowsByTeam.set(sid_team, o_protoSet.o_basinGlowProto);
            FocusarBuilder.applyMatrices(
              o_protoSet.o_basinGlowProto,
              o_teamBatch.a_matrices,
              o_teamBatch.a_positions.length
            );
          }
          if (o_protoSet.o_spikeFlamesProto) {
            this.o_focusarSpikeFlamesByTeam.set(sid_team, o_protoSet.o_spikeFlamesProto);
            FocusarBuilder.applyMatrices(
              o_protoSet.o_spikeFlamesProto,
              o_teamBatch.a_matrices,
              o_teamBatch.a_positions.length
            );
          }
        } else {
          o_protoSet.o_bodyProto.dispose(false, true);
          o_protoSet.o_orbitersProto?.dispose(false, true);
          o_protoSet.o_orbiterGlowProto?.dispose(false, true);
          o_protoSet.o_crystalProto?.dispose(false, true);
          o_protoSet.o_crystalGlowProto?.dispose(false, true);
          o_protoSet.o_crystalRibbonProto?.dispose(false, true);
          o_protoSet.o_basinGlowProto?.dispose(false, true);
          o_protoSet.o_spikeFlamesProto?.dispose(false, true);
        }
      }
      this.syncFocusarAnimatedParts();
      const o_allBatch = FocusarBuilder.buildAllBatch(this.o_layout.o_data);
      this.updateFocusarShadowProxyMatrices(o_allBatch.a_matrices, o_allBatch.a_positions.length);
    } catch (e_error) {
      console.warn(
        '[MapWorld] Не удалось загрузить GLB-модель Фокусара, используется процедурный меш:',
        e_error
      );
    }
  }

  public updateAnimations(f_deltaSeconds: number): void {
    if (
      f_deltaSeconds <= 0 ||
      (this.o_focusarOrbitersByTeam.size === 0 &&
        this.o_focusarCrystalsByTeam.size === 0 &&
        this.o_focusarRibbonsByTeam.size === 0)
    ) {
      return;
    }
    this.f_animTime += f_deltaSeconds;
    this.scrollFocusarLavaTexture(f_deltaSeconds);
    this.scrollFocusarSpikeFlames(f_deltaSeconds);
    this.syncFocusarAnimatedParts();
  }

  private scrollFocusarSpikeFlames(f_deltaSeconds: number): void {
    for (const o_flameMesh of this.o_focusarSpikeFlamesByTeam.values()) {
      const o_mat = o_flameMesh.material;
      if (o_mat instanceof StandardMaterial && o_mat.emissiveTexture instanceof Texture) {
        // Decreasing vOffset shifts the flame tongues smoothly upward (+Y) along the spikes.
        o_mat.emissiveTexture.vOffset =
          (o_mat.emissiveTexture.vOffset - f_deltaSeconds * F_SPIKE_FLAME_SCROLL_SPEED + 1) % 1;
        o_mat.emissiveTexture.uOffset =
          (o_mat.emissiveTexture.uOffset + f_deltaSeconds * 0.14) % 1;
      }
    }
  }

  private scrollFocusarLavaTexture(f_deltaSeconds: number): void {
    const f_emberPulse =
      0.5 +
      0.5 *
        Math.sin(this.f_animTime * 1.35) *
        (0.65 + 0.35 * Math.cos(this.f_animTime * 0.58));

    for (const [sid_team, o_state] of this.o_focusarRibbonsByTeam.entries()) {
      const o_mat = o_state.o_mesh.material;
      if (o_mat instanceof StandardMaterial && o_mat.emissiveTexture instanceof Texture) {
        o_mat.emissiveTexture.uOffset =
          (o_mat.emissiveTexture.uOffset + f_deltaSeconds * F_LAVA_UV_SCROLL_SPEED) % 1;
        o_mat.emissiveTexture.vOffset =
          (o_mat.emissiveTexture.vOffset + f_deltaSeconds * F_LAVA_UV_SCROLL_SPEED * 0.4) % 1;

        if (sid_team === 'sid_blue') {
          o_mat.emissiveColor.set(
            0.02 + f_emberPulse * 0.14,
            0.07 + f_emberPulse * 0.32,
            0.14 + f_emberPulse * 0.52
          );
        } else if (sid_team === 'sid_green') {
          o_mat.emissiveColor.set(
            0.02 + f_emberPulse * 0.14,
            0.14 + f_emberPulse * 0.5,
            0.04 + f_emberPulse * 0.18
          );
        } else {
          o_mat.emissiveColor.set(
            0.12 + f_emberPulse * 0.52,
            0.02 + f_emberPulse * 0.18,
            0.005 + f_emberPulse * 0.02
          );
        }
      }
    }
  }

  public setTowerVisionVisible(is_visible: boolean): void {
    this.o_towerVisionMesh?.setEnabled(is_visible);
  }

  /** Fast path for runtime tower destruction: updates GPU instances without rebuilding the terrain splatmap. */
  public updateTowerInstancesOnly(): void {
    this.syncTowerInstances();
    this.syncFocusarInstances();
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
      this.syncTowerInstances();
      this.syncFocusarInstances();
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

    if (this.o_splatmap) {
      if (sid_layer === 'trees') {
        this.scheduleForestSplatmapUpdate();
      } else if (
        sid_layer === 'all' ||
        sid_layer === 'bases' ||
        sid_layer === 'lanes' ||
        sid_layer === 'towers'
      ) {
        if (this.i_splatmapRafId !== null) {
          window.cancelAnimationFrame(this.i_splatmapRafId);
          this.i_splatmapRafId = null;
        }
        this.o_splatmap.update(this.o_layout.o_data);
      }
    }
  }

  public updateTreeTurfOnly(): void {
    if (!this.o_splatmap) {
      return;
    }
    this.scheduleForestSplatmapUpdate();
  }

  public setLayerScale(
    sid_layer: 'trees' | 'rocks' | 'towers' | 'camps' | 'bases' | 'grass',
    _f_widthScale?: number,
    _f_heightScale?: number
  ): void {
    this.rebuildLayer(sid_layer);
  }

  private scheduleForestSplatmapUpdate(): void {
    if (this.i_splatmapRafId !== null) {
      return;
    }
    this.i_splatmapRafId = window.requestAnimationFrame((): void => {
      this.i_splatmapRafId = null;
      if (!this.o_scene.isDisposed && this.o_splatmap) {
        this.o_splatmap.updateForestFloorOnly(this.o_layout.o_data);
      }
    });
  }

  private syncTowerInstances(): void {
    if (this.o_towerLayersByTeam.size === 0 && !this.o_towerShadowProxyMesh) {
      return;
    }
    for (const [sid_team, o_layer] of this.o_towerLayersByTeam.entries()) {
      const o_teamBatch = TowerBuilder.buildOutpostBatchForTeam(this.o_layout.o_data, sid_team);
      o_layer.updateInstances(o_teamBatch.a_matrices, o_teamBatch.a_positions);
    }
    const o_allBatch = TowerBuilder.buildOutpostBatch(this.o_layout.o_data);
    this.updateTowerShadowProxyMatrices(o_allBatch.a_matrices, o_allBatch.a_positions.length);
  }

  private updateTowerShadowProxyMatrices(a_matrices: Float32Array, i_towerCount: number): void {
    const o_proxy = this.o_towerShadowProxyMesh;
    if (!o_proxy) {
      return;
    }
    if (i_towerCount === 0) {
      o_proxy.thinInstanceCount = 0;
      o_proxy.setEnabled(false);
      this.a_towerShadowMatrices = null;
      return;
    }
    if (
      this.a_towerShadowMatrices &&
      this.a_towerShadowMatrices.length === a_matrices.length &&
      o_proxy.thinInstanceCount === i_towerCount
    ) {
      this.a_towerShadowMatrices.set(a_matrices);
      o_proxy.thinInstanceBufferUpdated('matrix');
      return;
    }
    this.a_towerShadowMatrices = a_matrices;
    TowerBuilder.applyMatrices(o_proxy, a_matrices, i_towerCount);
  }

  private syncFocusarInstances(): void {
    if (this.o_focusarLayersByTeam.size === 0 && !this.o_focusarShadowProxyMesh) {
      return;
    }
    for (const [sid_team, o_layer] of this.o_focusarLayersByTeam.entries()) {
      const o_teamBatch = FocusarBuilder.buildBatchForTeam(this.o_layout.o_data, sid_team);
      o_layer.updateInstances(o_teamBatch.a_matrices, o_teamBatch.a_positions);
      const o_basinGlow = this.o_focusarBasinGlowsByTeam.get(sid_team);
      if (o_basinGlow) {
        FocusarBuilder.applyMatrices(
          o_basinGlow,
          o_teamBatch.a_matrices,
          o_teamBatch.a_positions.length
        );
      }
      const o_spikeFlames = this.o_focusarSpikeFlamesByTeam.get(sid_team);
      if (o_spikeFlames) {
        FocusarBuilder.applyMatrices(
          o_spikeFlames,
          o_teamBatch.a_matrices,
          o_teamBatch.a_positions.length
        );
      }
    }
    this.syncFocusarAnimatedParts();
    const o_allBatch = FocusarBuilder.buildAllBatch(this.o_layout.o_data);
    this.updateFocusarShadowProxyMatrices(o_allBatch.a_matrices, o_allBatch.a_positions.length);
  }

  private syncFocusarAnimatedParts(): void {
    this.updateOrbitersMap();
    this.updateAnimatedPartMap(this.o_focusarCrystalsByTeam, O_FOCUSAR_CRYSTAL_ANIM);
    this.updateAnimatedPartMap(this.o_focusarRibbonsByTeam, O_FOCUSAR_RIBBON_ANIM);
  }

  private updateOrbitersMap(): void {
    for (const [sid_team, o_state] of this.o_focusarOrbitersByTeam.entries()) {
      const o_batch = FocusarBuilder.buildOrbiterMatricesForTeam(
        this.o_layout.o_data,
        sid_team,
        this.f_animTime,
        F_FOCUSAR_ORBITER_YAW_SPEED,
        o_state.a_matrices
      );
      if (o_batch.i_count === 0) {
        o_state.o_mesh.thinInstanceCount = 0;
        o_state.o_mesh.setEnabled(false);
        if (o_state.o_glowMesh) {
          o_state.o_glowMesh.thinInstanceCount = 0;
          o_state.o_glowMesh.setEnabled(false);
        }
        o_state.a_matrices = null;
        continue;
      }
      if (!o_batch.is_bufferReallocated && o_state.o_mesh.thinInstanceCount === o_batch.i_count) {
        o_state.o_mesh.thinInstanceBufferUpdated('matrix');
        o_state.o_glowMesh?.thinInstanceBufferUpdated('matrix');
        continue;
      }
      o_state.a_matrices = o_batch.a_matrices;
      FocusarBuilder.applyMatrices(o_state.o_mesh, o_batch.a_matrices, o_batch.i_count);
      if (o_state.o_glowMesh) {
        FocusarBuilder.applyMatrices(o_state.o_glowMesh, o_batch.a_matrices, o_batch.i_count);
      }
    }
  }

  private updateAnimatedPartMap(
    o_map: Map<string, IAnimatedThinInstanceState>,
    o_config: IFocusarAnimatedPartConfig
  ): void {
    const f_rawPulse = Math.max(0, Math.sin(this.f_animTime * F_CRYSTAL_GLOW_PULSE_FREQ));
    const f_glowAlpha = Math.pow(f_rawPulse, 3.0) * F_CRYSTAL_GLOW_MAX_ALPHA;
    const is_glowVisible = f_glowAlpha >= F_CRYSTAL_GLOW_MIN_VISIBLE_ALPHA;
    const o_cameraPos = this.o_scene.activeCamera?.globalPosition ?? null;

    for (const [sid_team, o_state] of o_map.entries()) {
      const o_batch = FocusarBuilder.buildAnimatedPartMatricesForTeam(
        this.o_layout.o_data,
        sid_team,
        this.f_animTime,
        o_config,
        o_state.a_matrices
      );
      if (o_batch.i_count === 0) {
        o_state.o_mesh.thinInstanceCount = 0;
        o_state.o_mesh.setEnabled(false);
        if (o_state.o_glowMesh) {
          o_state.o_glowMesh.thinInstanceCount = 0;
          o_state.o_glowMesh.setEnabled(false);
          o_state.a_glowMatrices = null;
        }
        o_state.a_matrices = null;
        continue;
      }

      if (!o_batch.is_bufferReallocated && o_state.o_mesh.thinInstanceCount === o_batch.i_count) {
        o_state.o_mesh.thinInstanceBufferUpdated('matrix');
      } else {
        o_state.a_matrices = o_batch.a_matrices;
        FocusarBuilder.applyMatrices(o_state.o_mesh, o_batch.a_matrices, o_batch.i_count);
      }

      const o_glowMesh = o_state.o_glowMesh;
      if (o_glowMesh) {
        if (!is_glowVisible || !o_cameraPos) {
          o_glowMesh.setEnabled(false);
          continue;
        }
        if (o_glowMesh.material) {
          o_glowMesh.material.alpha = f_glowAlpha;
        }
        const o_meta = o_glowMesh.metadata as
          | { readonly f_centerY?: number; readonly f_cameraPull?: number }
          | undefined;
        const o_glowBatch = FocusarBuilder.buildCrystalGlowMatricesForTeam(
          this.o_layout.o_data,
          sid_team,
          this.f_animTime,
          o_config,
          o_cameraPos,
          o_meta?.f_centerY ?? 10.6,
          o_meta?.f_cameraPull ?? 0.65,
          o_state.a_glowMatrices ?? null
        );
        if (
          !o_glowBatch.is_bufferReallocated &&
          o_glowMesh.thinInstanceCount === o_glowBatch.i_count
        ) {
          o_glowMesh.setEnabled(true);
          o_glowMesh.thinInstanceBufferUpdated('matrix');
        } else {
          o_state.a_glowMatrices = o_glowBatch.a_matrices;
          FocusarBuilder.applyMatrices(o_glowMesh, o_glowBatch.a_matrices, o_glowBatch.i_count);
        }
      }
    }
  }

  private disposeFocusarAnimatedParts(): void {
    for (const o_state of this.o_focusarOrbitersByTeam.values()) {
      o_state.o_mesh.dispose(false, false);
      o_state.o_glowMesh?.dispose(false, true);
    }
    this.o_focusarOrbitersByTeam.clear();
    for (const o_state of this.o_focusarCrystalsByTeam.values()) {
      o_state.o_mesh.dispose(false, false);
      o_state.o_glowMesh?.dispose(false, true);
    }
    this.o_focusarCrystalsByTeam.clear();
    for (const o_state of this.o_focusarRibbonsByTeam.values()) {
      o_state.o_mesh.dispose(false, false);
    }
    this.o_focusarRibbonsByTeam.clear();
    for (const o_basinMesh of this.o_focusarBasinGlowsByTeam.values()) {
      o_basinMesh.dispose(false, true);
    }
    this.o_focusarBasinGlowsByTeam.clear();
    for (const o_flameMesh of this.o_focusarSpikeFlamesByTeam.values()) {
      o_flameMesh.dispose(false, true);
    }
    this.o_focusarSpikeFlamesByTeam.clear();
  }

  private updateFocusarShadowProxyMatrices(a_matrices: Float32Array, i_count: number): void {
    const o_proxy = this.o_focusarShadowProxyMesh;
    if (!o_proxy) {
      return;
    }
    if (i_count === 0) {
      o_proxy.thinInstanceCount = 0;
      o_proxy.setEnabled(false);
      this.a_focusarShadowMatrices = null;
      return;
    }
    if (
      this.a_focusarShadowMatrices &&
      this.a_focusarShadowMatrices.length === a_matrices.length &&
      o_proxy.thinInstanceCount === i_count
    ) {
      this.a_focusarShadowMatrices.set(a_matrices);
      o_proxy.thinInstanceBufferUpdated('matrix');
      return;
    }
    this.a_focusarShadowMatrices = a_matrices;
    FocusarBuilder.applyMatrices(o_proxy, a_matrices, i_count);
  }

  private syncTreeInstances(): void {
    if (!this.o_treeLayer && !this.o_treeShadowProxyMesh) {
      return;
    }
    const a_matrices = VegetationScatterer.buildTreeMatrices(this.o_layout.o_data);
    const a_trees = this.o_layout.o_data.a_trees;
    if (this.o_treeLayer) {
      this.o_treeLayer.updateInstances(a_matrices, a_trees);
    }
    if (this.o_treeShadowProxyMesh) {
      this.updateTreeShadowProxyMatrices(a_matrices, a_trees.length);
    }
  }

  private updateTreeShadowProxyMatrices(a_matrices: Float32Array, i_treeCount: number): void {
    const o_proxy = this.o_treeShadowProxyMesh;
    if (!o_proxy) {
      return;
    }
    if (i_treeCount === 0) {
      o_proxy.thinInstanceCount = 0;
      o_proxy.setEnabled(false);
      this.a_treeShadowMatrices = null;
      return;
    }
    if (
      this.a_treeShadowMatrices &&
      this.a_treeShadowMatrices.length === a_matrices.length &&
      o_proxy.thinInstanceCount === i_treeCount
    ) {
      this.a_treeShadowMatrices.set(a_matrices);
      o_proxy.thinInstanceBufferUpdated('matrix');
      return;
    }
    this.a_treeShadowMatrices = a_matrices;
    VegetationScatterer.applyTreeMatrices(o_proxy, a_matrices, i_treeCount);
  }
}
