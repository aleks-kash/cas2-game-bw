import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { CameraOrbitInput } from '../camera/CameraOrbitInput';
import { RtsCameraController } from '../camera/RtsCameraController';
import { HeroController } from '../hero/HeroController';
import { GroundPicker } from '../input/GroundPicker';
import { KeyboardState } from '../input/KeyboardState';
import { MouseCommandInput } from '../input/MouseCommandInput';
import { SelectableRegistry } from '../input/SelectableRegistry';
import { SelectionInput } from '../input/SelectionInput';
import { MapLayout } from '../map/MapLayout';
import { MapWorld } from '../map/MapWorld';
import { IVisionCircle, MergedVisionIndicator } from '../map/MergedVisionIndicator';
import { HudOverlay } from '../ui/HudOverlay';
import { LoadingScreen } from '../ui/LoadingScreen';
import { SelectionOverlay } from '../ui/SelectionOverlay';
import { EngineFactory } from './EngineFactory';
import { SceneLightingRig } from './SceneLightingRig';
import { SceneSetup } from './SceneSetup';
import { SeededRandom } from './SeededRandom';

interface IDevEditorHandle {
  isActive(): boolean;
  isDevModeOpen(): boolean;
  isDevModeRootOnly(): boolean;
  getVisionMode(): 'off' | 'individual' | 'merged';
  getMobVisionCircles?(): IVisionCircle[];
  getEntityCount?(): number;
  getImpassableEntityObstacles(): { f_x: number; f_z: number; f_radius: number }[];
  update(f_deltaSeconds: number): void;
  dispose(): void;
}

/**
 * Top-level game orchestrator responsible for boot, map assembly, hero, camera, and render loop.
 */
export class Game {
  private readonly o_engine: Engine;
  private readonly o_scene: Scene;
  private readonly o_lightingRig: SceneLightingRig;
  private readonly o_keyboard: KeyboardState;
  private readonly o_cameraController: RtsCameraController;
  private readonly o_cameraOrbitInput: CameraOrbitInput;
  private readonly o_mouseCommandInput: MouseCommandInput;
  private readonly o_selectionInput: SelectionInput;
  private readonly o_heroController: HeroController;
  private readonly o_layout: MapLayout;
  private readonly o_mapWorld: MapWorld;
  private readonly o_mergedVision: MergedVisionIndicator;
  private readonly o_hud: HudOverlay;
  private readonly o_loadingScreen: LoadingScreen;
  private readonly a_combinedObstacles: { f_x: number; f_z: number; f_radius: number }[] = [];
  private readonly a_defeatedTeams: Set<string> = new Set();
  private readonly fn_onResize: () => void;
  private o_devEditor: IDevEditorHandle | null;
  private is_gameOver: boolean = false;
  private is_victorySlowdown: boolean = false;
  private f_victoryElapsed: number = 0;

  public constructor(o_canvas: HTMLCanvasElement, o_hudRoot: HTMLElement) {
    this.o_loadingScreen = new LoadingScreen();
    this.o_loadingScreen.setProgress(5, 'Инициализация 3D-движка…', 'Запуск WebGL');

    const i_mapSeed = 20261206;
    const o_rng = new SeededRandom(i_mapSeed);

    this.o_engine = EngineFactory.createEngine(o_canvas);
    this.o_scene = new Scene(this.o_engine);
    this.o_lightingRig = SceneSetup.configureScene(this.o_scene);

    this.o_loadingScreen.setProgress(15, 'Построение карты…', 'Ландшафт, дороги и базы');
    const o_layout = new MapLayout(o_rng);
    this.o_layout = o_layout;
    const o_mapWorld = new MapWorld(this.o_scene, o_layout);
    this.o_mapWorld = o_mapWorld;
    this.o_mergedVision = new MergedVisionIndicator(this.o_scene);
    o_mapWorld.buildInitial(o_rng);

    this.o_loadingScreen.setProgress(22, 'Настройка героя и камеры…', 'Освещение и управление');

    // Spawn the player's wizard hero outside the Blue base gate facing map center.
    const o_blueBase = o_layout.o_data.a_bases[1];
    const f_spawnDist = 17;
    const f_spawnX = o_blueBase.o_position.f_x + Math.sin(o_blueBase.f_facingAngle) * f_spawnDist;
    const f_spawnZ = o_blueBase.o_position.f_z + Math.cos(o_blueBase.f_facingAngle) * f_spawnDist;
    this.o_heroController = new HeroController(
      this.o_scene,
      f_spawnX,
      f_spawnZ,
      o_blueBase.f_facingAngle,
      o_layout.o_data.o_heroConfig
    );

    SceneSetup.finalizeStaticScene(this.o_scene);

    this.o_keyboard = new KeyboardState();
    this.o_cameraController = new RtsCameraController(
      this.o_scene,
      o_canvas,
      this.o_keyboard,
      { f_x: f_spawnX, f_z: f_spawnZ },
      o_layout.o_data.f_halfMap
    );
    this.o_lightingRig.attachCamera(this.o_cameraController.getCamera());
    this.o_lightingRig.syncShadowCasters();
    this.o_lightingRig.updateShadowFocus(f_spawnX, f_spawnZ);
    this.o_cameraOrbitInput = new CameraOrbitInput(
      o_canvas,
      this.o_cameraController.getCamera()
    );

    const o_groundPicker = new GroundPicker(
      this.o_scene,
      this.o_cameraController.getCamera(),
      o_layout.o_data.f_halfMap
    );
    this.o_mouseCommandInput = new MouseCommandInput(
      o_canvas,
      o_groundPicker,
      (f_x: number, f_z: number, is_queued: boolean): void => {
        this.o_heroController.commandMove(
          f_x,
          f_z,
          is_queued,
          this.getCombinedObstacles()
        );
      },
      (): boolean => this.o_devEditor?.isActive() ?? false
    );

    this.o_hud = new HudOverlay(o_hudRoot);
    this.o_devEditor = null;

    const o_hero = this.o_heroController;
    const o_registry = new SelectableRegistry();
    o_registry.register({
      sid_id: 'player_hero',
      text_name: 'Синий волшебник',
      get text_role(): string {
        return `Герой · Скорость: ${o_hero.getConfig().f_moveSpeed}`;
      },
      get text_hp(): string {
        const i_hp = o_hero.getConfig().i_maxHp;
        return `Здоровье: ${i_hp} / ${i_hp}`;
      },
      get text_mana(): string {
        const i_mana = o_hero.getConfig().i_maxMana;
        return `Мана: ${i_mana} / ${i_mana}`;
      },
      f_pickRadius: 2.4,
      getPosX: (): number => this.o_heroController.getPosX(),
      getPosZ: (): number => this.o_heroController.getPosZ(),
    });
    for (const o_base of o_layout.o_data.a_bases) {
      o_registry.register({
        sid_id: `${o_base.sid_team}_citadel`,
        text_name: `Цитадель (${o_base.text_name})`,
        text_role: 'Главное здание базы',
        text_hp: 'Здоровье: 2500 / 2500',
        f_pickRadius: 4.5,
        getPosX: (): number => o_base.o_position.f_x,
        getPosZ: (): number => o_base.o_position.f_z,
      });
    }
    const o_teamNames: Record<string, string> = {
      sid_red: 'Красные',
      sid_blue: 'Синие',
      sid_green: 'Зелёные',
    };
    o_layout.o_data.a_towers.forEach((o_tower, i_idx) => {
      const text_team = o_teamNames[o_tower.sid_team] ?? o_tower.sid_team;
      const is_focusar = o_tower.sid_kind === 'focusar';
      o_registry.register({
        sid_id: `${o_tower.sid_team}_${is_focusar ? 'focusar' : 'tower'}_${i_idx}`,
        text_name: `${is_focusar ? 'Фокусар' : 'Башня'} (${text_team})`,
        text_role: is_focusar ? 'Высокая башня магов' : 'Оборонительное сооружение',
        get text_hp(): string {
          const i_defaultHp = is_focusar
            ? o_layout.o_data.o_objectScales?.o_focusar?.i_maxHp ?? 3000
            : o_layout.o_data.o_objectScales?.o_tower?.i_maxHp ?? 1500;
          const i_hp = o_tower.o_customScale?.i_maxHp ?? i_defaultHp;
          return `Здоровье: ${i_hp} / ${i_hp}`;
        },
        f_pickRadius:
          (is_focusar ? 2.8 : 2.4) *
          (o_tower.o_customScale?.f_width ??
            (is_focusar
              ? o_layout.o_data.o_objectScales?.o_focusar?.f_width
              : o_layout.o_data.o_objectScales?.o_tower?.f_width) ??
            1),
        getPosX: (): number => o_tower.o_position.f_x,
        getPosZ: (): number => o_tower.o_position.f_z,
      });
    });

    const o_selectionOverlay = new SelectionOverlay(o_hudRoot);
    this.o_selectionInput = new SelectionInput(
      o_canvas,
      this.o_scene,
      this.o_cameraController.getCamera(),
      o_groundPicker,
      o_registry,
      o_selectionOverlay,
      (): boolean => this.o_devEditor?.isActive() ?? false
    );

    if (import.meta.env.DEV) {
      void import('../editor/controllers/MapEditorController').then(({ MapEditorController }) => {
        this.o_devEditor = new MapEditorController(
          this.o_scene,
          o_canvas,
          o_hudRoot,
          o_layout,
          o_mapWorld,
          o_groundPicker,
          (f_deltaX: number, f_deltaY: number): void => {
            this.o_cameraController.panByScreenDelta(f_deltaX, f_deltaY);
          },
          this.o_heroController,
          o_registry
        );
      });
    }

    this.fn_onResize = (): void => {
      this.o_engine.resize();
    };
    window.addEventListener('resize', this.fn_onResize);

    window.addEventListener('team_defeated', (o_ev: Event) => {
      const o_customEv = o_ev as CustomEvent<{ sid_team?: string }>;
      const sid_raw = o_customEv.detail?.sid_team;
      if (!sid_raw) {
        return;
      }
      const sid_norm = sid_raw.startsWith('sid_') ? sid_raw : `sid_${sid_raw}`;
      this.a_defeatedTeams.add(sid_norm);
      if (sid_norm === 'sid_blue') {
        if (!this.is_victorySlowdown && !this.is_gameOver) {
          this.is_victorySlowdown = true;
          this.f_victoryElapsed = 0;
          this.o_hud.showDefeatBanner();
        }
        return;
      }
      if (this.a_defeatedTeams.has('sid_red') && this.a_defeatedTeams.has('sid_green')) {
        if (!this.is_victorySlowdown && !this.is_gameOver) {
          this.is_victorySlowdown = true;
          this.f_victoryElapsed = 0;
          this.o_hud.showVictoryBanner();
        }
      }
    });
  }

  public start(): void {
    void this.runBootLoadingSequenceAsync();

    let f_smoothDeltaSeconds = 1 / 60;
    let is_lastIndividualVision: boolean | null = null;
    let is_lastMergedVision = false;

    this.o_engine.runRenderLoop((): void => {
      const f_deltaMs = this.o_engine.getDeltaTime();
      const f_rawDeltaSeconds = Math.min(Math.max(f_deltaMs * 0.001, 0), 0.05);
      f_smoothDeltaSeconds += (f_rawDeltaSeconds - f_smoothDeltaSeconds) * 0.25;

      if (this.o_keyboard.isPressed('Space')) {
        this.o_cameraController.focusOn(
          this.o_heroController.getPosX(),
          this.o_heroController.getPosZ()
        );
      }
      this.o_cameraController.update(f_smoothDeltaSeconds);
      const o_cameraTarget = this.o_cameraController.getCamera().target;
      this.o_lightingRig.updateShadowFocus(o_cameraTarget.x, o_cameraTarget.z);
      const is_devMode = this.o_devEditor?.isDevModeOpen() ?? false;
      const is_devModeRootOnly = this.o_devEditor?.isDevModeRootOnly() ?? false;
      const sid_visionMode = this.o_devEditor?.getVisionMode() ?? 'off';
      const is_individualVision = is_devModeRootOnly && sid_visionMode === 'individual';
      const is_mergedVision = is_devModeRootOnly && sid_visionMode === 'merged';

      if (this.is_gameOver) {
        f_smoothDeltaSeconds = 0;
      } else if (this.is_victorySlowdown) {
        this.f_victoryElapsed += f_rawDeltaSeconds;
        const f_progress = Math.min(1, this.f_victoryElapsed / 3.0);
        const f_timeScale = Math.max(0, 1 - f_progress);
        f_smoothDeltaSeconds *= f_timeScale * f_timeScale;
        if (f_progress >= 1) {
          this.is_victorySlowdown = false;
          this.is_gameOver = true;
          f_smoothDeltaSeconds = 0;
        }
      }

      if (is_individualVision !== is_lastIndividualVision) {
        is_lastIndividualVision = is_individualVision;
        this.o_mapWorld.setTowerVisionVisible(is_individualVision);
      }
      this.o_devEditor?.update(f_smoothDeltaSeconds);
      this.o_heroController.update(
        f_smoothDeltaSeconds,
        this.getCombinedObstacles(),
        is_devMode,
        is_individualVision
      );

      if (is_mergedVision) {
        is_lastMergedVision = true;
        const f_defaultTowerRadius = this.o_layout.o_data.o_objectScales?.o_tower?.f_visionRadius ?? 14;
        const f_defaultFocusarRadius = this.o_layout.o_data.o_objectScales?.o_focusar?.f_visionRadius ?? 16;
        const a_circles: IVisionCircle[] = this.o_layout.o_data.a_towers.map((o_tower) => ({
          f_x: o_tower.o_position.f_x,
          f_z: o_tower.o_position.f_z,
          f_radius:
            o_tower.o_customScale?.f_visionRadius ??
            (o_tower.sid_kind === 'focusar' ? f_defaultFocusarRadius : f_defaultTowerRadius),
          sid_team: o_tower.sid_team,
          o_color: o_tower.o_color,
        }));
        a_circles.push({
          f_x: this.o_heroController.getPosX(),
          f_z: this.o_heroController.getPosZ(),
          f_radius: this.o_heroController.getConfig().f_visionRadius ?? 16,
          sid_team: 'sid_blue',
          o_color: this.o_layout.getTeamColor('sid_blue'),
        });
        if (this.o_devEditor?.getMobVisionCircles) {
          a_circles.push(...this.o_devEditor.getMobVisionCircles());
        }
        this.o_mergedVision.update(true, a_circles);
      } else if (is_lastMergedVision) {
        is_lastMergedVision = false;
        this.o_mergedVision.update(false, []);
      }
      this.o_mapWorld.updateAnimations(f_smoothDeltaSeconds);
      this.o_scene.render();
      const i_entityCount = this.o_devEditor?.getEntityCount?.() ?? 0;
      this.o_hud.update(f_deltaMs, this.o_engine.getFps(), i_entityCount);
    });
  }

  private async runBootLoadingSequenceAsync(): Promise<void> {
    await this.o_mapWorld.loadModelsAsync((o_progress) => {
      const f_percent = 25 + o_progress.f_fraction * 65;
      this.o_loadingScreen.setProgress(
        f_percent,
        o_progress.text_status,
        o_progress.text_detail
      );
    });

    if (this.o_scene.isDisposed) {
      return;
    }

    this.o_lightingRig.syncShadowCasters();
    this.o_loadingScreen.setProgress(94, 'Компиляция шейдеров…', 'Подготовка первого кадра');

    this.o_scene.executeWhenReady((): void => {
      this.o_loadingScreen.setProgress(100, 'Готово!', 'Запуск игры');
      window.setTimeout((): void => {
        this.o_loadingScreen.hide();
      }, 120);
      if (import.meta.env.DEV) {
        const i_activeMeshes = this.o_scene.getActiveMeshes().length;
        const i_drawCalls = this.o_engine._drawCalls.current;
        console.info(
          `[Cast & Run] Готово. Активных мешей: ${i_activeMeshes}, draw calls (после 1-го кадра): ${i_drawCalls}`
        );
      }
    });
  }

  private getCombinedObstacles(): readonly { f_x: number; f_z: number; f_radius: number }[] {
    const a_static = this.o_layout.getImpassableObstacles();
    const a_entities = this.o_devEditor?.getImpassableEntityObstacles();
    if (!a_entities || a_entities.length === 0) {
      return a_static;
    }
    this.a_combinedObstacles.length = 0;
    for (let i_i = 0; i_i < a_static.length; i_i++) {
      this.a_combinedObstacles.push(a_static[i_i]);
    }
    for (let i_i = 0; i_i < a_entities.length; i_i++) {
      this.a_combinedObstacles.push(a_entities[i_i]);
    }
    return this.a_combinedObstacles;
  }

  public dispose(): void {
    window.removeEventListener('resize', this.fn_onResize);
    this.o_devEditor?.dispose();
    this.o_mergedVision.dispose();
    this.o_selectionInput.dispose();
    this.o_mouseCommandInput.dispose();
    this.o_cameraOrbitInput.dispose();
    this.o_cameraController.dispose();
    this.o_lightingRig.dispose();
    this.o_keyboard.dispose();
    this.o_scene.dispose();
    this.o_engine.dispose();
  }
}
