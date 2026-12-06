import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';

/**
 * Configures global scene lighting, fog, and render performance flags.
 */
export class SceneSetup {
  public static configureScene(o_scene: Scene): void {
    o_scene.clearColor = new Color4(0.56, 0.72, 0.84, 1);
    o_scene.autoClear = true;
    o_scene.autoClearDepthAndStencil = true;
    o_scene.skipPointerMovePicking = true;

    o_scene.fogMode = Scene.FOGMODE_LINEAR;
    o_scene.fogColor = new Color3(0.58, 0.72, 0.80);
    o_scene.fogStart = 120;
    o_scene.fogEnd = 240;

    const o_hemiLight = new HemisphericLight('hemi_light', new Vector3(0, 1, 0), o_scene);
    o_hemiLight.intensity = 0.78;
    o_hemiLight.diffuse = new Color3(0.95, 0.98, 1.0);
    o_hemiLight.groundColor = new Color3(0.26, 0.34, 0.24);
    o_hemiLight.specular = Color3.Black();

    const o_sunLight = new DirectionalLight('sun_light', new Vector3(-0.45, -0.82, 0.35), o_scene);
    o_sunLight.intensity = 0.72;
    o_sunLight.diffuse = new Color3(1.0, 0.96, 0.86);
    o_sunLight.specular = new Color3(0.25, 0.25, 0.22);
    o_sunLight.shadowEnabled = false;
  }

  public static finalizeStaticScene(o_scene: Scene): void {
    if (!import.meta.env.DEV) {
      o_scene.blockMaterialDirtyMechanism = true;
    }
  }
}

