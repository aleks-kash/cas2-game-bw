import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { SeededRandom } from '../core/SeededRandom';
import { BaseStubBuilder } from './BaseStubBuilder';
import { LaneBuilder } from './LaneBuilder';
import { MapLayout } from './MapLayout';
import { NeutralCampBuilder } from './NeutralCampBuilder';
import { RiverBuilder } from './RiverBuilder';
import { TerrainBuilder } from './TerrainBuilder';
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
  private o_treeMesh: Mesh | null;
  private o_rockMesh: Mesh | null;
  private o_grassMesh: Mesh | null;
  private readonly a_baseMatricesCache: Map<Mesh, Matrix[]>;

  public constructor(o_scene: Scene, o_layout: MapLayout) {
    this.o_scene = o_scene;
    this.o_layout = o_layout;
    this.a_baseMeshes = [];
    this.a_laneMeshes = [];
    this.a_riverMeshes = [];
    this.a_campMeshes = [];
    this.o_towerMesh = null;
    this.o_treeMesh = null;
    this.o_rockMesh = null;
    this.o_grassMesh = null;
    this.a_baseMatricesCache = new Map<Mesh, Matrix[]>();
  }

  public buildInitial(o_rng: SeededRandom): void {
    TerrainBuilder.build(this.o_scene, this.o_layout.o_data, o_rng);

    this.o_towerMesh = TowerBuilder.createMesh(this.o_scene, this.o_layout.o_data);
    this.o_treeMesh = VegetationScatterer.createTreeMesh(this.o_scene, this.o_layout.o_data);
    this.o_rockMesh = VegetationScatterer.createRockMesh(this.o_scene, this.o_layout.o_data);
    this.o_grassMesh = VegetationScatterer.createGrassMesh(this.o_scene, this.o_layout.o_data);

    this.rebuildLayer('bases');
    this.rebuildLayer('lanes');
    this.rebuildLayer('river');
    this.rebuildLayer('camps');
    this.applySavedObjectScales();
  }

  private applySavedObjectScales(): void {
    const o_scales = this.o_layout.o_data.o_objectScales;
    if (!o_scales) {
      return;
    }
    const a_keys: ('trees' | 'rocks' | 'towers' | 'grass')[] = [
      'trees',
      'rocks',
      'towers',
      'grass',
    ];
    for (const sid_key of a_keys) {
      const o_entry = o_scales[sid_key];
      if (o_entry) {
        this.setLayerScale(sid_key, o_entry.f_width, o_entry.f_height);
      }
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

    if ((sid_layer === 'all' || sid_layer === 'towers') && this.o_towerMesh) {
      this.a_baseMatricesCache.delete(this.o_towerMesh);
      TowerBuilder.updateInstances(this.o_towerMesh, this.o_layout.o_data);
    }

    if ((sid_layer === 'all' || sid_layer === 'trees') && this.o_treeMesh) {
      this.a_baseMatricesCache.delete(this.o_treeMesh);
      VegetationScatterer.updateTrees(this.o_treeMesh, this.o_layout.o_data);
    }

    if ((sid_layer === 'all' || sid_layer === 'rocks') && this.o_rockMesh) {
      this.a_baseMatricesCache.delete(this.o_rockMesh);
      VegetationScatterer.updateRocks(this.o_rockMesh, this.o_layout.o_data);
    }

    if (sid_layer === 'bases' || sid_layer === 'lanes' || sid_layer === 'river' || sid_layer === 'camps') {
      const o_pruned = this.o_layout.pruneBlockedDecorations();
      if (o_pruned.has_grass && this.o_grassMesh) {
        VegetationScatterer.updateGrass(this.o_grassMesh, this.o_layout.o_data);
      }
      if (o_pruned.has_trees && this.o_treeMesh) {
        VegetationScatterer.updateTrees(this.o_treeMesh, this.o_layout.o_data);
      }
      if (o_pruned.has_rocks && this.o_rockMesh) {
        VegetationScatterer.updateRocks(this.o_rockMesh, this.o_layout.o_data);
      }
    }

    if ((sid_layer === 'all' || sid_layer === 'grass') && this.o_grassMesh) {
      this.a_baseMatricesCache.delete(this.o_grassMesh);
      VegetationScatterer.updateGrass(this.o_grassMesh, this.o_layout.o_data);
    }

    if (sid_layer === 'all') {
      this.a_baseMatricesCache.clear();
    }
    this.applySavedObjectScales();
  }

  public setLayerScale(
    sid_layer: 'trees' | 'rocks' | 'towers' | 'camps' | 'bases' | 'grass',
    f_widthScale: number,
    f_heightScale: number
  ): void {
    if (sid_layer === 'trees' && this.o_treeMesh) {
      this.applyThinInstanceScale(this.o_treeMesh, f_widthScale, f_heightScale);
      return;
    }
    if (sid_layer === 'rocks' && this.o_rockMesh) {
      this.applyThinInstanceScale(this.o_rockMesh, f_widthScale, f_heightScale);
      return;
    }
    if (sid_layer === 'towers' && this.o_towerMesh) {
      this.applyThinInstanceScale(this.o_towerMesh, f_widthScale, f_heightScale);
      return;
    }
    if (sid_layer === 'grass' && this.o_grassMesh) {
      this.applyThinInstanceScale(this.o_grassMesh, f_widthScale, f_heightScale);
      return;
    }
    if (sid_layer === 'camps') {
      this.rebuildLayer('camps');
      return;
    }
    if (sid_layer === 'bases') {
      this.rebuildLayer('bases');
    }
  }

  private applyThinInstanceScale(
    o_mesh: Mesh,
    f_widthScale: number,
    f_heightScale: number
  ): void {
    let a_baseMatrices = this.a_baseMatricesCache.get(o_mesh);
    if (!a_baseMatrices) {
      a_baseMatrices = o_mesh.thinInstanceGetWorldMatrices().map((o_mat: Matrix) => o_mat.clone());
      this.a_baseMatricesCache.set(o_mesh, a_baseMatrices);
    }
    const i_count = a_baseMatrices.length;
    const a_buffer = new Float32Array(i_count * 16);
    const o_scaleMat = Matrix.Scaling(f_widthScale, f_heightScale, f_widthScale);
    const o_resultMat = new Matrix();
    for (let i_idx = 0; i_idx < i_count; i_idx += 1) {
      o_scaleMat.multiplyToRef(a_baseMatrices[i_idx], o_resultMat);
      o_resultMat.copyToArray(a_buffer, i_idx * 16);
    }
    o_mesh.thinInstanceSetBuffer('matrix', a_buffer, 16, false);
  }
}
