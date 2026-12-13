import { ISpellIconRect } from '../../map/MapLayout';
import {
  I_SPELL_ICON_CELL_SIZE,
  SpellIconAtlasService,
} from '../services/SpellIconAtlasService';

export interface ISpellIconPickerCallbacks {
  fn_onFileSelected: (o_file: File) => void;
}

/**
 * Compact static spell item icon slot with click-to-upload and drag-and-drop support.
 */
export class SpellIconPickerWidget {
  public readonly o_rootEl: HTMLDivElement;
  private readonly o_previewBtnEl: HTMLButtonElement;
  private readonly o_canvasEl: HTMLCanvasElement;
  private readonly o_placeholderEl: HTMLSpanElement;
  private readonly o_uploadBtnEl: HTMLButtonElement;
  private readonly o_metaEl: HTMLDivElement;
  private readonly o_fileInputEl: HTMLInputElement;
  private readonly o_atlasService: SpellIconAtlasService;
  private i_renderToken: number;

  public constructor(
    o_atlasService: SpellIconAtlasService,
    o_callbacks: ISpellIconPickerCallbacks
  ) {
    this.o_atlasService = o_atlasService;
    this.i_renderToken = 0;

    this.o_rootEl = document.createElement('div');
    this.o_rootEl.className = 'magic-field magic-icon-field';

    const o_labelEl = document.createElement('div');
    o_labelEl.className = 'editor-subtitle';
    o_labelEl.textContent = 'Иконка предмета';
    this.o_rootEl.appendChild(o_labelEl);

    const o_rowEl = document.createElement('div');
    o_rowEl.className = 'magic-icon-row';

    this.o_previewBtnEl = document.createElement('button');
    this.o_previewBtnEl.type = 'button';
    this.o_previewBtnEl.className = 'magic-icon-slot';
    this.o_previewBtnEl.title = 'Нажмите или перетащите картинку (авто-масштаб 128×128)';

    this.o_canvasEl = document.createElement('canvas');
    this.o_canvasEl.width = I_SPELL_ICON_CELL_SIZE;
    this.o_canvasEl.height = I_SPELL_ICON_CELL_SIZE;
    this.o_canvasEl.className = 'magic-icon-canvas';
    this.o_previewBtnEl.appendChild(this.o_canvasEl);

    this.o_placeholderEl = document.createElement('span');
    this.o_placeholderEl.className = 'magic-icon-placeholder';
    this.o_placeholderEl.textContent = '+';
    this.o_previewBtnEl.appendChild(this.o_placeholderEl);

    const o_controlsEl = document.createElement('div');
    o_controlsEl.className = 'magic-icon-controls';

    this.o_uploadBtnEl = document.createElement('button');
    this.o_uploadBtnEl.type = 'button';
    this.o_uploadBtnEl.className = 'editor-btn magic-icon-upload-btn';
    this.o_uploadBtnEl.textContent = 'Загрузить';

    this.o_metaEl = document.createElement('div');
    this.o_metaEl.className = 'magic-icon-meta';
    this.o_metaEl.textContent = 'Нет иконки';

    o_controlsEl.appendChild(this.o_uploadBtnEl);
    o_controlsEl.appendChild(this.o_metaEl);

    this.o_fileInputEl = document.createElement('input');
    this.o_fileInputEl.type = 'file';
    this.o_fileInputEl.accept = 'image/png,image/jpeg,image/webp';
    this.o_fileInputEl.style.display = 'none';

    const fn_openPicker = (): void => {
      this.o_fileInputEl.value = '';
      this.o_fileInputEl.click();
    };

    this.o_previewBtnEl.addEventListener('click', fn_openPicker);
    this.o_uploadBtnEl.addEventListener('click', fn_openPicker);

    this.o_fileInputEl.addEventListener('change', () => {
      const o_file = this.o_fileInputEl.files?.[0];
      if (o_file) {
        o_callbacks.fn_onFileSelected(o_file);
      }
    });

    this.o_previewBtnEl.addEventListener('dragover', (o_ev: DragEvent) => {
      o_ev.preventDefault();
      this.o_previewBtnEl.classList.add('is-dragover');
    });
    this.o_previewBtnEl.addEventListener('dragleave', () => {
      this.o_previewBtnEl.classList.remove('is-dragover');
    });
    this.o_previewBtnEl.addEventListener('drop', (o_ev: DragEvent) => {
      o_ev.preventDefault();
      this.o_previewBtnEl.classList.remove('is-dragover');
      const o_file = o_ev.dataTransfer?.files?.[0];
      if (o_file && o_file.type.startsWith('image/')) {
        o_callbacks.fn_onFileSelected(o_file);
      }
    });

    o_rowEl.appendChild(this.o_previewBtnEl);
    o_rowEl.appendChild(o_controlsEl);
    this.o_rootEl.appendChild(o_rowEl);
    this.o_rootEl.appendChild(this.o_fileInputEl);
  }

  public setBusy(is_busy: boolean): void {
    this.o_previewBtnEl.disabled = is_busy;
    this.o_uploadBtnEl.disabled = is_busy;
    if (is_busy) {
      this.o_metaEl.textContent = 'Сохранение...';
    }
  }

  public setIcon(o_iconRect: ISpellIconRect | undefined, i_version?: number): void {
    this.i_renderToken += 1;
    const i_token = this.i_renderToken;
    const o_ctx = this.o_canvasEl.getContext('2d');
    if (o_ctx) {
      o_ctx.clearRect(0, 0, this.o_canvasEl.width, this.o_canvasEl.height);
    }

    if (!o_iconRect) {
      this.o_placeholderEl.style.display = 'flex';
      this.o_metaEl.textContent = 'Нет иконки';
      return;
    }

    this.o_placeholderEl.style.display = 'none';
    this.o_metaEl.textContent = `Спрайт: ${o_iconRect.i_x}, ${o_iconRect.i_y}`;

    void this.o_atlasService.tryLoadAtlasImage(i_version).then((o_atlasImg) => {
      if (i_token !== this.i_renderToken || !o_ctx) {
        return;
      }
      if (!o_atlasImg) {
        this.o_placeholderEl.style.display = 'flex';
        this.o_metaEl.textContent = 'Файл спрайта не найден';
        return;
      }
      o_ctx.clearRect(0, 0, this.o_canvasEl.width, this.o_canvasEl.height);
      o_ctx.drawImage(
        o_atlasImg,
        o_iconRect.i_x,
        o_iconRect.i_y,
        o_iconRect.i_w,
        o_iconRect.i_h,
        0,
        0,
        this.o_canvasEl.width,
        this.o_canvasEl.height
      );
    });
  }
}

