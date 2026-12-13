import { ISpellDefinition, ISpellIconRect } from '../../map/MapLayout';

export const I_SPELL_ICON_CELL_SIZE = 128;
export const I_SPELL_ICON_ATLAS_COLUMNS = 8;
export const S_SPELL_ICON_ATLAS_URL = './assets/sprites/spell_icons.png';
const S_SAVE_ATLAS_ENDPOINT = '/__dev/save-spell-icons';

export interface ISpellIconUploadResult {
  readonly o_iconRect: ISpellIconRect;
  readonly i_version: number;
}

/**
 * Manages the static spell icon sprite sheet atlas (128x128 fixed grid, append-only slots).
 * Existing icon coordinates never shift when new icons are added.
 */
export class SpellIconAtlasService {
  public getAtlasUrl(i_version?: number): string {
    return i_version ? `${S_SPELL_ICON_ATLAS_URL}?v=${i_version}` : S_SPELL_ICON_ATLAS_URL;
  }

  public async uploadIconForSpell(
    o_file: File,
    o_existingRect: ISpellIconRect | undefined,
    a_allSpells: readonly ISpellDefinition[]
  ): Promise<ISpellIconUploadResult> {
    const o_sourceImg = await this.loadImageFromFile(o_file);
    const o_targetRect = o_existingRect
      ? { ...o_existingRect }
      : this.allocateNextFreeRect(a_allSpells);

    const o_existingAtlas = await this.tryLoadAtlasImage(Date.now());
    const i_atlasWidth = Math.max(
      o_existingAtlas ? o_existingAtlas.naturalWidth : 0,
      I_SPELL_ICON_ATLAS_COLUMNS * I_SPELL_ICON_CELL_SIZE
    );
    const i_atlasHeight = Math.max(
      o_existingAtlas ? o_existingAtlas.naturalHeight : 0,
      o_targetRect.i_y + o_targetRect.i_h
    );

    const o_canvas = document.createElement('canvas');
    o_canvas.width = i_atlasWidth;
    o_canvas.height = i_atlasHeight;
    const o_ctx = o_canvas.getContext('2d');
    if (!o_ctx) {
      throw new Error('Failed to create 2D canvas context for spell icon atlas');
    }

    if (o_existingAtlas) {
      o_ctx.drawImage(o_existingAtlas, 0, 0);
    }

    o_ctx.clearRect(o_targetRect.i_x, o_targetRect.i_y, o_targetRect.i_w, o_targetRect.i_h);
    this.drawFittedImage(o_ctx, o_sourceImg, o_targetRect);

    const s_dataUrl = o_canvas.toDataURL('image/png');
    await this.saveAtlasToDisk(s_dataUrl);

    return {
      o_iconRect: o_targetRect,
      i_version: Date.now(),
    };
  }

  public tryLoadAtlasImage(i_version?: number): Promise<HTMLImageElement | null> {
    return new Promise((fn_resolve) => {
      const o_img = new Image();
      o_img.onload = (): void => {
        fn_resolve(o_img);
      };
      o_img.onerror = (): void => {
        fn_resolve(null);
      };
      o_img.src = this.getAtlasUrl(i_version);
    });
  }

  private allocateNextFreeRect(a_allSpells: readonly ISpellDefinition[]): ISpellIconRect {
    const a_occupiedKeys = new Set<string>();
    for (const o_spell of a_allSpells) {
      if (!o_spell.o_iconRect) {
        continue;
      }
      const i_col = Math.floor(o_spell.o_iconRect.i_x / I_SPELL_ICON_CELL_SIZE);
      const i_row = Math.floor(o_spell.o_iconRect.i_y / I_SPELL_ICON_CELL_SIZE);
      a_occupiedKeys.add(`${i_col}:${i_row}`);
    }

    let i_slotIndex = 0;
    while (true) {
      const i_col = i_slotIndex % I_SPELL_ICON_ATLAS_COLUMNS;
      const i_row = Math.floor(i_slotIndex / I_SPELL_ICON_ATLAS_COLUMNS);
      if (!a_occupiedKeys.has(`${i_col}:${i_row}`)) {
        return {
          i_x: i_col * I_SPELL_ICON_CELL_SIZE,
          i_y: i_row * I_SPELL_ICON_CELL_SIZE,
          i_w: I_SPELL_ICON_CELL_SIZE,
          i_h: I_SPELL_ICON_CELL_SIZE,
        };
      }
      i_slotIndex += 1;
    }
  }

  private drawFittedImage(
    o_ctx: CanvasRenderingContext2D,
    o_img: HTMLImageElement,
    o_rect: ISpellIconRect
  ): void {
    const i_srcW = Math.max(1, o_img.naturalWidth);
    const i_srcH = Math.max(1, o_img.naturalHeight);
    const f_scale = Math.min(o_rect.i_w / i_srcW, o_rect.i_h / i_srcH);
    const f_drawW = i_srcW * f_scale;
    const f_drawH = i_srcH * f_scale;
    const f_offsetX = o_rect.i_x + (o_rect.i_w - f_drawW) * 0.5;
    const f_offsetY = o_rect.i_y + (o_rect.i_h - f_drawH) * 0.5;

    o_ctx.save();
    o_ctx.imageSmoothingEnabled = true;
    o_ctx.imageSmoothingQuality = 'high';
    o_ctx.drawImage(o_img, f_offsetX, f_offsetY, f_drawW, f_drawH);
    o_ctx.restore();
  }

  private loadImageFromFile(o_file: File): Promise<HTMLImageElement> {
    return new Promise((fn_resolve, fn_reject) => {
      const s_objectUrl = URL.createObjectURL(o_file);
      const o_img = new Image();
      o_img.onload = (): void => {
        URL.revokeObjectURL(s_objectUrl);
        fn_resolve(o_img);
      };
      o_img.onerror = (): void => {
        URL.revokeObjectURL(s_objectUrl);
        fn_reject(new Error('Не удалось прочитать изображение'));
      };
      o_img.src = s_objectUrl;
    });
  }

  private async saveAtlasToDisk(s_dataUrl: string): Promise<void> {
    const o_response = await fetch(S_SAVE_ATLAS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ s_dataUrl }),
    });
    if (!o_response.ok) {
      throw new Error(`Ошибка сохранения атласа (HTTP ${o_response.status})`);
    }
  }
}

