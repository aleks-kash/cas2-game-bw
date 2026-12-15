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
    this.o_rockMesh = VegetationScatterer.createRockMesh(this.o_scene, this.o_layout.o_data);
    this.o_grassMesh = VegetationScatterer.createGrassMesh(this.o_scene, this.o_layout.o_data);

    this.rebuildLayer('bases');
    this.rebuildLayer('lanes');
    this.rebuildLayer('river');
    this.rebuildLayer('camps');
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

    if ((sid_layer === 'all' || sid_layer === 'trees') && this.o_treeMesh) {
      VegetationScatterer.updateTrees(this.o_treeMesh, this.o_layout.o_data);
    }

    if ((sid_layer === 'all' || sid_layer === 'rocks') && this.o_rockMesh) {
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
}
