import '@babylonjs/loaders/glTF';
import { ISceneLoaderProgressEvent, SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';

export type GlbProgressCallback = (
  f_fraction: number,
  i_loadedBytes: number,
  i_totalBytes: number
) => void;

export interface IGlbPrototypeOptions {
  readonly s_rootUrl: string;
  readonly s_fileName: string;
  readonly s_meshName: string;
  readonly f_targetHeight: number;
  readonly is_pickable?: boolean;
  readonly fn_onProgress?: GlbProgressCallback;
}

/**
 * Loads a GLB asset and normalizes its geometry into a single prototype Mesh
 * grounded at y = 0, centered on X/Z, and scaled to a target height for thin instancing.
 */
export class GlbModelLoader {
  public static async loadNormalizedPrototype(
    o_scene: Scene,
    o_options: IGlbPrototypeOptions
  ): Promise<Mesh | null> {
    const o_result = await SceneLoader.ImportMeshAsync(
      '',
      o_options.s_rootUrl,
      o_options.s_fileName,
      o_scene,
      (o_event: ISceneLoaderProgressEvent): void => {
        if (!o_options.fn_onProgress) {
          return;
        }
        const f_fraction =
          o_event.lengthComputable && o_event.total > 0
            ? Math.min(1, o_event.loaded / o_event.total)
            : 0;
        o_options.fn_onProgress(f_fraction, o_event.loaded, o_event.total);
      }
    );

    const a_renderableMeshes: Mesh[] = [];
    for (const o_abstractMesh of o_result.meshes) {
      if (o_abstractMesh instanceof Mesh && o_abstractMesh.getTotalVertices() > 0) {
        a_renderableMeshes.push(o_abstractMesh);
      }
    }

    if (a_renderableMeshes.length === 0) {
      for (const o_abstractMesh of o_result.meshes) {
        o_abstractMesh.dispose(false, true);
      }
      return null;
    }

    // Detach renderable meshes from the glTF __root__ helper node and dispose non-renderable nodes.
    for (const o_mesh of a_renderableMeshes) {
      o_mesh.parent = null;
      o_mesh.rotationQuaternion = null;
      o_mesh.rotation.setAll(0);
      o_mesh.position.setAll(0);
      o_mesh.scaling.setAll(1);
    }

    for (const o_abstractMesh of o_result.meshes) {
      if (!a_renderableMeshes.includes(o_abstractMesh as Mesh)) {
        o_abstractMesh.dispose(false, false);
      }
    }

    let o_prototype: Mesh | null = null;
    if (a_renderableMeshes.length === 1) {
      o_prototype = a_renderableMeshes[0];
    } else {
      o_prototype = Mesh.MergeMeshes(
        a_renderableMeshes,
        true,
        true,
        undefined,
        false,
        true
      );
    }

    if (!o_prototype) {
      return null;
    }

    GlbModelLoader.normalizePrototypeBounds(o_prototype, o_options.f_targetHeight);

    o_prototype.name = o_options.s_meshName;
    o_prototype.isPickable = o_options.is_pickable ?? false;
    o_prototype.alwaysSelectAsActiveMesh = true;
    o_prototype.freezeWorldMatrix();

    return o_prototype;
  }

  private static normalizePrototypeBounds(o_mesh: Mesh, f_targetHeight: number): void {
    o_mesh.refreshBoundingInfo(false, false);
    const o_bounds = o_mesh.getBoundingInfo().boundingBox;
    const o_min = o_bounds.minimum;
    const o_max = o_bounds.maximum;

    const f_rawHeight = Math.max(o_max.y - o_min.y, 0.0001);
    const f_uniformScale = f_targetHeight / f_rawHeight;
    const f_centerX = (o_min.x + o_max.x) * 0.5;
    const f_centerZ = (o_min.z + o_max.z) * 0.5;

    // Translate bottom-center to origin, then uniformly scale to target height.
    const o_translateMatrix = Matrix.Translation(-f_centerX, -o_min.y, -f_centerZ);
    const o_scaleMatrix = Matrix.Scaling(f_uniformScale, f_uniformScale, f_uniformScale);
    const o_normalizeMatrix = o_translateMatrix.multiply(o_scaleMatrix);

    o_mesh.bakeTransformIntoVertices(o_normalizeMatrix);
    o_mesh.position.copyFrom(Vector3.Zero());
    o_mesh.scaling.setAll(1);
    o_mesh.refreshBoundingInfo(false, false);
  }
}

