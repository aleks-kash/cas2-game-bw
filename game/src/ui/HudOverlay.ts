/**
 * Lightweight Russian DOM HUD overlay displaying title, FPS counter, and camera controls.
 */
export class HudOverlay {
  private readonly o_fpsEl: HTMLDivElement;
  private readonly o_entityCountEl: HTMLDivElement;
  private i_lastFpsShown: number;
  private i_lastEntityCountShown: number;
  private f_elapsedMs: number;
  private is_goodState: boolean;

  public constructor(o_container: HTMLElement) {
    this.i_lastFpsShown = -1;
    this.i_lastEntityCountShown = -1;
    this.f_elapsedMs = 0;
    this.is_goodState = true;

    const o_titleEl = document.createElement('div');
    o_titleEl.className = 'hud-title';
    const text_title = 'Cast & Run';
    o_titleEl.textContent = text_title;

    const o_statsEl = document.createElement('div');
    o_statsEl.className = 'hud-stats';

    this.o_entityCountEl = document.createElement('div');
    this.o_entityCountEl.className = 'hud-entity-count';
    this.o_entityCountEl.textContent = 'Сущностей: 0';

    this.o_fpsEl = document.createElement('div');
    this.o_fpsEl.className = 'hud-fps hud-fps-good';
    const text_initialFps = 'FPS: --';
    this.o_fpsEl.textContent = text_initialFps;

    o_statsEl.appendChild(this.o_entityCountEl);
    o_statsEl.appendChild(this.o_fpsEl);

    const o_hintEl = document.createElement('div');
    o_hintEl.className = 'hud-hint';
    const text_baseHint =
      'ПКМ — идти (Shift + ПКМ — очередь) · ЛКМ — выбор / рамка · WASD — камера · Колесо — зум · Alt + ЛКМ — поворот и наклон · Пробел — к герою';
    const text_hint = import.meta.env.DEV
      ? `${text_baseHint} · F2 — редактор карты`
      : text_baseHint;
    o_hintEl.textContent = text_hint;

    o_container.appendChild(o_titleEl);
    o_container.appendChild(o_statsEl);
    o_container.appendChild(o_hintEl);
  }

  public update(f_deltaMs: number, f_currentFps: number, i_entityCount = 0): void {
    this.f_elapsedMs += f_deltaMs;
    if (this.f_elapsedMs < 500) {
      return;
    }
    this.f_elapsedMs = 0;

    if (i_entityCount !== this.i_lastEntityCountShown) {
      this.i_lastEntityCountShown = i_entityCount;
      this.o_entityCountEl.textContent = `Сущностей: ${i_entityCount}`;
    }

    const i_rounded = Math.round(f_currentFps);
    if (i_rounded !== this.i_lastFpsShown) {
      this.i_lastFpsShown = i_rounded;
      const text_fps = `FPS: ${i_rounded}`;
      this.o_fpsEl.textContent = text_fps;
    }

    const is_nowGood = i_rounded >= 60;
    if (is_nowGood !== this.is_goodState) {
      this.is_goodState = is_nowGood;
      this.o_fpsEl.className = is_nowGood ? 'hud-fps hud-fps-good' : 'hud-fps hud-fps-warn';
    }
  }
}

