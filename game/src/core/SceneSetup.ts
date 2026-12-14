import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Scene } from '@babylonjs/core/scene';
import { SceneLightingRig } from './SceneLightingRig';

/**
 * Configures global scene lighting, fog, and render performance flags.
 */
export class SceneSetup {
  public static configureScene(o_scene: Scene): SceneLightingRig {
    o_scene.clearColor = new Color4(0.56, 0.72, 0.84, 1);
    o_scene.autoClear = true;
    o_scene.autoClearDepthAndStencil = true;
    o_scene.skipPointerMovePicking = true;

    o_scene.fogMode = Scene.FOGMODE_LINEAR;
    o_scene.fogColor = new Color3(0.62, 0.74, 0.80);
    o_scene.fogStart = 135;
    o_scene.fogEnd = 260;

    return new SceneLightingRig(o_scene);
  }

  public static finalizeStaticScene(o_scene: Scene): void {
    if (!import.meta.env.DEV) {
      o_scene.blockMaterialDirtyMechanism = true;
    }
  }
}

