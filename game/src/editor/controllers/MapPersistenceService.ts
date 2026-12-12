import { MapLayout } from '../../map/MapLayout';

/**
 * Handles saving map layout data to disk via dev server or downloading as JSON.
 */
export class MapPersistenceService {
  public async saveToDisk(o_layout: MapLayout): Promise<string> {
    try {
      const o_res = await fetch('/__dev/save-map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(o_layout.toSaveData()),
      });
      if (!o_res.ok) {
        throw new Error(`HTTP ${o_res.status}`);
      }
      return 'Сохранено в map.json';
    } catch (e_err) {
      return `Ошибка сохранения: ${String(e_err)}`;
    }
  }

  public downloadJson(o_layout: MapLayout): string {
    const s_json = JSON.stringify(o_layout.toSaveData(), null, 2);
    const o_blob = new Blob([s_json], { type: 'application/json' });
    const s_url = URL.createObjectURL(o_blob);
    const o_link = document.createElement('a');
    o_link.href = s_url;
    o_link.download = 'map.json';
    o_link.click();
    URL.revokeObjectURL(s_url);
    return 'Файл map.json скачан';
  }
}

