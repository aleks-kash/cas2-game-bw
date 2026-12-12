import { MapLayout } from '../../map/MapLayout';
import { MapWorld } from '../../map/MapWorld';

/**
 * Инструмент кисти травы (добавление и удаление травы в радиусе) для редактора карты.
 */
export class GrassBrushTool {
  public applyStroke(
    o_layout: MapLayout,
    o_mapWorld: MapWorld,
    f_cx: number,
    f_cz: number,
    f_radius: number,
    i_density: number,
    is_erase: boolean
  ): void {
    const a_grass = o_layout.o_data.a_grass;
    const f_radiusSq = f_radius * f_radius;

    if (is_erase) {
      const i_before = a_grass.length;
      o_layout.o_data.a_grass = a_grass.filter((o_grass) => {
        const f_dx = o_grass.f_x - f_cx;
        const f_dz = o_grass.f_z - f_cz;
        return f_dx * f_dx + f_dz * f_dz > f_radiusSq;
      });
      if (o_layout.o_data.a_grass.length !== i_before) {
        o_mapWorld.rebuildLayer('grass');
      }
      return;
    }

    let i_existingInRadius = 0;
    for (const o_grass of a_grass) {
      const f_dx = o_grass.f_x - f_cx;
      const f_dz = o_grass.f_z - f_cz;
      if (f_dx * f_dx + f_dz * f_dz <= f_radiusSq) {
        i_existingInRadius++;
      }
    }

    const i_needed = i_density - i_existingInRadius;
    if (i_needed <= 0) {
      return;
    }

    let i_added = 0;
    for (let i_try = 0; i_try < i_needed * 4 && i_added < i_needed; i_try++) {
      const f_angle = Math.random() * Math.PI * 2;
      const f_dist = Math.sqrt(Math.random()) * f_radius;
      const f_gx = f_cx + Math.cos(f_angle) * f_dist;
      const f_gz = f_cz + Math.sin(f_angle) * f_dist;
      if (o_layout.isPointBlocked(f_gx, f_gz, 0.3)) {
        continue;
      }
      a_grass.push({
        f_x: f_gx,
        f_z: f_gz,
        f_widthScale: 0.75 + Math.random() * 0.7,
        f_heightScale: 0.7 + Math.random() * 0.65,
        f_rotY: Math.random() * Math.PI * 2,
      });
      i_added++;
    }
    if (i_added > 0) {
      o_mapWorld.rebuildLayer('grass');
    }
  }
}

