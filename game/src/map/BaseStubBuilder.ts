import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { IMapLayoutData } from './MapLayout';

/**
 * Base grounds are now rendered as height-blended trampled earth directly in the
 * unified terrain splatmap (TerrainSplatmapGenerator).
 */
export class BaseStubBuilder {
  public static build(_o_scene: Scene, _o_layout: IMapLayoutData): Mesh[] {
    return [];
  }
}
