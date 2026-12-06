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

/**
 * Owns the map's runtime meshes and allows rebuilding editable layers without recreating terrain or bases.
 */
export class MapWorld {
  private readonly o_scene: Scene;
  private readonly o_layout: MapLayout;
  private a_editableMeshes: Mesh[];

  public constructor(o_scene: Scene, o_layout: MapLayout) {
    this.o_scene = o_scene;
    this.o_layout = o_layout;
    this.a_editableMeshes = [];
  }

  public buildInitial(o_rng: SeededRandom): void {
    TerrainBuilder.build(this.o_scene, this.o_layout.o_data, o_rng);
    BaseStubBuilder.build(this.o_scene, this.o_layout.o_data);
    VegetationScatterer.scatterGrass(this.o_scene, this.o_layout, o_rng);
    this.rebuildEditableLayers();
  }

  public rebuildEditableLayers(): void {
    for (const o_mesh of this.a_editableMeshes) {
      o_mesh.dispose(false, true);
    }
    this.a_editableMeshes = [];

    this.a_editableMeshes.push(...LaneBuilder.build(this.o_scene, this.o_layout.o_data));
    this.a_editableMeshes.push(...RiverBuilder.build(this.o_scene, this.o_layout.o_data));
    this.a_editableMeshes.push(...TowerBuilder.build(this.o_scene, this.o_layout.o_data));
    this.a_editableMeshes.push(...NeutralCampBuilder.build(this.o_scene, this.o_layout.o_data));
    this.a_editableMeshes.push(...VegetationScatterer.buildTreesAndRocks(this.o_scene, this.o_layout.o_data));
  }
}

