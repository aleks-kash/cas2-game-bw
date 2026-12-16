/**
 * Lightweight Russian DOM HUD overlay displaying title, FPS counter, and camera controls.
 */
export class HudOverlay {
  private readonly o_fpsEl: HTMLDivElement;
  private readonly o_entityCountEl: HTMLDivElement;
  private readonly o_defeatBannerEl: HTMLDivElement;
  private i_defeatHideTimer: number | null;
  private i_lastFpsShown: number;
  private i_lastEntityCountShown: number;
  private f_elapsedMs: number;
  private is_goodState: boolean;

  public constructor(o_container: HTMLElement) {
    this.i_lastFpsShown = -1;
    this.i_lastEntityCountShown = -1;
    this.f_elapsedMs = 0;
    this.is_goodState = true;
    this.i_defeatHideTimer = null;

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

    this.o_defeatBannerEl = document.createElement('div');
    this.o_defeatBannerEl.className = 'hud-defeat-banner';
    this.o_defeatBannerEl.style.display = 'none';
    this.o_defeatBannerEl.style.position = 'fixed';
    this.o_defeatBannerEl.style.top = '58px';
    this.o_defeatBannerEl.style.left = '50%';
    this.o_defeatBannerEl.style.transform = 'translateX(-50%)';
    this.o_defeatBannerEl.style.padding = '12px 24px';
    this.o_defeatBannerEl.style.borderRadius = '10px';
    this.o_defeatBannerEl.style.background = 'rgba(15, 18, 28, 0.92)';
    this.o_defeatBannerEl.style.border = '2px solid #ef4444';
    this.o_defeatBannerEl.style.color = '#ffffff';
    this.o_defeatBannerEl.style.fontWeight = '700';
    this.o_defeatBannerEl.style.fontSize = '18px';
    this.o_defeatBannerEl.style.zIndex = '50';
    this.o_defeatBannerEl.style.pointerEvents = 'none';
    this.o_defeatBannerEl.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.5)';

    o_container.appendChild(o_titleEl);
    o_container.appendChild(o_statsEl);
    o_container.appendChild(o_hintEl);
    o_container.appendChild(this.o_defeatBannerEl);

    window.addEventListener('team_defeated', (o_ev: Event) => {
      const o_customEv = o_ev as CustomEvent<{ sid_team?: string }>;
      const sid_team = o_customEv.detail?.sid_team ?? '';
      this.showTeamDefeatBanner(sid_team);
    });
  }

  public showTeamDefeatBanner(sid_team: string): void {
    const o_teamLabels: Record<string, { text_name: string; s_color: string }> = {
      sid_red: { text_name: 'Красные', s_color: '#ef4444' },
      sid_blue: { text_name: 'Синие', s_color: '#3b82f6' },
      sid_green: { text_name: 'Зелёные', s_color: '#22c55e' },
    };
    const o_info = o_teamLabels[sid_team] ?? { text_name: sid_team, s_color: '#ef4444' };
    this.o_defeatBannerEl.style.borderColor = o_info.s_color;
    this.o_defeatBannerEl.textContent = `Команда «${o_info.text_name}» проиграла! Фокусар уничтожен.`;
    this.o_defeatBannerEl.style.display = 'block';
    if (this.i_defeatHideTimer !== null) {
      window.clearTimeout(this.i_defeatHideTimer);
    }
    this.i_defeatHideTimer = window.setTimeout(() => {
      this.o_defeatBannerEl.style.display = 'none';
      this.i_defeatHideTimer = null;
    }, 6000);
  }

  public showVictoryBanner(): void {
    if (this.i_defeatHideTimer !== null) {
      window.clearTimeout(this.i_defeatHideTimer);
      this.i_defeatHideTimer = null;
    }
    this.o_defeatBannerEl.style.top = '58px';
    this.o_defeatBannerEl.style.transform = 'translateX(-50%)';
    this.o_defeatBannerEl.style.borderColor = '#4ade80';
    this.o_defeatBannerEl.style.color = '#ffffff';
    this.o_defeatBannerEl.style.fontSize = '24px';
    this.o_defeatBannerEl.style.letterSpacing = 'normal';
    this.o_defeatBannerEl.style.padding = '16px 32px';
    this.o_defeatBannerEl.textContent = 'Победа! Мы победили!';
    this.o_defeatBannerEl.style.display = 'block';
  }

  public showDefeatBanner(): void {
    if (this.i_defeatHideTimer !== null) {
      window.clearTimeout(this.i_defeatHideTimer);
      this.i_defeatHideTimer = null;
    }
    this.o_defeatBannerEl.style.top = '50%';
    this.o_defeatBannerEl.style.transform = 'translate(-50%, -50%)';
    this.o_defeatBannerEl.style.borderColor = '#ef4444';
    this.o_defeatBannerEl.style.color = '#ef4444';
    this.o_defeatBannerEl.style.fontSize = '42px';
    this.o_defeatBannerEl.style.letterSpacing = '6px';
    this.o_defeatBannerEl.style.padding = '20px 48px';
    this.o_defeatBannerEl.textContent = 'DEFEAT';
    this.o_defeatBannerEl.style.display = 'block';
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

