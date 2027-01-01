import '@babylonjs/core/Layers/effectLayerSceneComponent';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Observer } from '@babylonjs/core/Misc/observable';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { Scene } from '@babylonjs/core/scene';

const A_SHADOW_EXCLUSION_PATTERNS: readonly string[] = [
  'terrain_ground',
  'terrain_rim',
  'merged_lanes',
  'bases_trampled_earth_merged',
  'river',
  'grass',
  'trees_instanced',
  'tree_chunk',
  'outpost_towers',
  'tower_chunk',
  'focusar_towers',
  'focusar_chunk',
  'focusar_orbiter',
  'focusar_crystal',
  'vision',
  'hp_',
  'path_',
  'gizmo',
  'editor_',
  'obj_sel_',
  'selection_',
  'preview_',
  'projectile',
  'vfx',
  '_pad',
];

/**
 * Manages stylized RTS lighting, camera-following soft PCF shadows, and post-processing.
 */
export class SceneLightingRig {
  private readonly o_scene: Scene;
  private readonly o_hemiLight: HemisphericLight;
  private readonly o_sunLight: DirectionalLight;
  private readonly o_sunDirection: Vector3;
  private readonly o_shadowGenerator: ShadowGenerator;
  private readonly o_meshAddedObserver: Observer<AbstractMesh> | null;
  private readonly f_shadowFrustumHalf: number;
  private readonly f_sunDistance: number;
  private readonly f_texelWorldSize: number;
  private o_pipeline: DefaultRenderingPipeline | null;
  private o_glowLayer: GlowLayer | null;

  public constructor(o_scene: Scene) {
    this.o_scene = o_scene;
    this.f_shadowFrustumHalf = 64;
    this.f_sunDistance = 85;
    const i_shadowMapSize = 2048;
    this.f_texelWorldSize = (this.f_shadowFrustumHalf * 2) / i_shadowMapSize;

    // Cool sky fill + warm grassy ground bounce so shadows stay atmospheric rather than black.
    this.o_hemiLight = new HemisphericLight('hemi_light', new Vector3(0, 1, 0), o_scene);
    this.o_hemiLight.intensity = 0.62;
    this.o_hemiLight.diffuse = new Color3(0.84, 0.90, 1.0);
    this.o_hemiLight.groundColor = new Color3(0.32, 0.36, 0.24);
    this.o_hemiLight.specular = Color3.Black();

    // Warm angled directional sun matching stylized fantasy RTS lighting.
    this.o_sunDirection = new Vector3(-0.55, -0.82, 0.42).normalize();
    this.o_sunLight = new DirectionalLight('sun_light', this.o_sunDirection.clone(), o_scene);
    this.o_sunLight.intensity = 1.15;
    this.o_sunLight.diffuse = new Color3(1.0, 0.93, 0.78);
    this.o_sunLight.specular = new Color3(0.28, 0.25, 0.20);
    this.o_sunLight.shadowEnabled = true;
    this.o_sunLight.autoUpdateExtends = false;
    this.o_sunLight.autoCalcShadowZBounds = false;
    this.o_sunLight.shadowMinZ = 1;
    this.o_sunLight.shadowMaxZ = 190;
    this.o_sunLight.orthoLeft = -this.f_shadowFrustumHalf;
    this.o_sunLight.orthoRight = this.f_shadowFrustumHalf;
    this.o_sunLight.orthoTop = this.f_shadowFrustumHalf;
    this.o_sunLight.orthoBottom = -this.f_shadowFrustumHalf;
    this.updateShadowFocus(0, 0);

    // Soft PCF shadows with moderate darkness for readable stylized ground contrast.
    this.o_shadowGenerator = new ShadowGenerator(i_shadowMapSize, this.o_sunLight);
    this.o_shadowGenerator.usePercentageCloserFiltering = true;
    this.o_shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    this.o_shadowGenerator.bias = 0.0006;
    this.o_shadowGenerator.normalBias = 0.02;
    this.o_shadowGenerator.darkness = 0.28;

    this.o_pipeline = null;
    this.o_glowLayer = null;

    this.o_meshAddedObserver = o_scene.onNewMeshAddedObservable.add((o_mesh: AbstractMesh) => {
      this.tryRegisterShadowCaster(o_mesh);
    });
  }

  /**
   * Attaches post-processing (ACES tone mapping, FXAA/MSAA, subtle glow) to the active camera.
   */
  public attachCamera(o_camera: Camera): void {
    if (this.o_pipeline) {
      this.o_pipeline.dispose();
    }
    const o_pipeline = new DefaultRenderingPipeline(
      'scene_render_pipeline',
      true,
      this.o_scene,
      [o_camera]
    );
    o_pipeline.fxaaEnabled = true;
    o_pipeline.samples = 4;
    o_pipeline.imageProcessingEnabled = true;
    o_pipeline.imageProcessing.toneMappingEnabled = true;
    o_pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    o_pipeline.imageProcessing.exposure = 1.06;
    o_pipeline.imageProcessing.contrast = 1.12;
    this.o_pipeline = o_pipeline;

    if (!this.o_glowLayer) {
      const o_glow = new GlowLayer('scene_glow_layer', this.o_scene, {
        mainTextureFixedSize: 256,
        blurKernelSize: 32,
      });
      o_glow.intensity = 0.42;
      this.o_glowLayer = o_glow;
    }
  }

  /**
   * Registers all existing eligible meshes in the scene as shadow casters.
   */
  public syncShadowCasters(): void {
    for (const o_mesh of this.o_scene.meshes) {
      this.tryRegisterShadowCaster(o_mesh);
    }
  }

  /**
   * Keeps the directional shadow frustum centered on the camera target with texel snapping
   * to prevent shadow-edge shimmering during camera panning.
   */
  public updateShadowFocus(f_targetX: number, f_targetZ: number): void {
    const f_snappedX = Math.round(f_targetX / this.f_texelWorldSize) * this.f_texelWorldSize;
    const f_snappedZ = Math.round(f_targetZ / this.f_texelWorldSize) * this.f_texelWorldSize;
    this.o_sunLight.position.set(
      f_snappedX - this.o_sunDirection.x * this.f_sunDistance,
      -this.o_sunDirection.y * this.f_sunDistance,
      f_snappedZ - this.o_sunDirection.z * this.f_sunDistance
    );
  }

  private tryRegisterShadowCaster(o_mesh: AbstractMesh): void {
    if (!this.isEligibleShadowCaster(o_mesh)) {
      return;
    }
    this.o_shadowGenerator.addShadowCaster(o_mesh, false);
  }

  private isEligibleShadowCaster(o_mesh: AbstractMesh): boolean {
    const s_lower = o_mesh.name.toLowerCase();
    for (const s_pattern of A_SHADOW_EXCLUSION_PATTERNS) {
      if (s_lower.includes(s_pattern)) {
        return false;
      }
    }
    return true;
  }

  public dispose(): void {
    if (this.o_meshAddedObserver) {
      this.o_scene.onNewMeshAddedObservable.remove(this.o_meshAddedObserver);
    }
    this.o_glowLayer?.dispose();
    this.o_glowLayer = null;
    this.o_pipeline?.dispose();
    this.o_pipeline = null;
    this.o_shadowGenerator.dispose();
    this.o_sunLight.dispose();
    this.o_hemiLight.dispose();
  }
}

