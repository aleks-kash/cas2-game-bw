import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { RtsCameraController } from '../camera/RtsCameraController';
import { KeyboardState } from '../input/KeyboardState';
import { BaseStubBuilder } from '../map/BaseStubBuilder';
import { LaneBuilder } from '../map/LaneBuilder';
import { MapLayout } from '../map/MapLayout';
import { NeutralCampBuilder } from '../map/NeutralCampBuilder';
import { RiverBuilder } from '../map/RiverBuilder';
import { TerrainBuilder } from '../map/TerrainBuilder';
import { TowerBuilder } from '../map/TowerBuilder';
import { VegetationScatterer } from '../map/VegetationScatterer';
import { HudOverlay } from '../ui/HudOverlay';
import { LoadingScreen } from '../ui/LoadingScreen';
import { EngineFactory } from './EngineFactory';
import { SceneSetup } from './SceneSetup';
import { SeededRandom } from './SeededRandom';

/**
 * Top-level game orchestrator responsible for boot, map assembly, and render loop.
 */
export class Game {
  private readonly o_engine: Engine;
  private readonly o_scene: Scene;
  private readonly o_keyboard: KeyboardState;
  private readonly o_cameraController: RtsCameraController;
  private readonly o_hud: HudOverlay;
  private readonly o_loadingScreen: LoadingScreen;
  private readonly fn_onResize: () => void;

  public constructor(o_canvas: HTMLCanvasElement, o_hudRoot: HTMLElement) {
    const i_mapSeed = 20261206;
    const o_rng = new SeededRandom(i_mapSeed);

    this.o_engine = EngineFactory.createEngine(o_canvas);
    this.o_scene = new Scene(this.o_engine);
    SceneSetup.configureScene(this.o_scene);

    const o_layout = new MapLayout();
    TerrainBuilder.build(this.o_scene, o_layout.o_data, o_rng);
    LaneBuilder.build(this.o_scene, o_layout.o_data);
    RiverBuilder.build(this.o_scene, o_layout.o_data);
    BaseStubBuilder.build(this.o_scene, o_layout.o_data);
    TowerBuilder.build(this.o_scene, o_layout.o_data);
    NeutralCampBuilder.build(this.o_scene, o_layout.o_data);
    VegetationScatterer.build(this.o_scene, o_layout, o_rng);

    SceneSetup.finalizeStaticScene(this.o_scene);

    // Start camera centered over the player's Blue base.
    const o_blueBase = o_layout.o_data.a_bases[1];
    this.o_keyboard = new KeyboardState();
    this.o_cameraController = new RtsCameraController(
      this.o_scene,
      o_canvas,
      this.o_keyboard,
      o_blueBase.o_position,
      o_layout.o_data.f_halfMap
    );

    this.o_hud = new HudOverlay(o_hudRoot);
    this.o_loadingScreen = new LoadingScreen();

    this.fn_onResize = (): void => {
      this.o_engine.resize();
    };
    window.addEventListener('resize', this.fn_onResize);
  }

  public start(): void {
    this.o_scene.executeWhenReady((): void => {
      this.o_loadingScreen.hide();
      if (import.meta.env.DEV) {
        const i_activeMeshes = this.o_scene.getActiveMeshes().length;
        const i_drawCalls = this.o_engine._drawCalls.current;
        console.info(
          `[Cast & Run] Готово. Активных мешей: ${i_activeMeshes}, draw calls (после 1-го кадра): ${i_drawCalls}`
        );
      }
    });

    this.o_engine.runRenderLoop((): void => {
      const f_deltaMs = this.o_engine.getDeltaTime();
      const f_deltaSeconds = f_deltaMs * 0.001;
      this.o_cameraController.update(f_deltaSeconds);
      this.o_scene.render();
      this.o_hud.update(f_deltaMs, this.o_engine.getFps());
    });
  }

  public dispose(): void {
    window.removeEventListener('resize', this.fn_onResize);
    this.o_cameraController.dispose();
    this.o_keyboard.dispose();
    this.o_scene.dispose();
    this.o_engine.dispose();
  }
}

