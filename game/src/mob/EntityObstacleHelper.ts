import { MapLayout } from '../map/MapLayout';

export interface IEntityObstacleSource {
  sid_kind: string;
  f_x: number;
  f_z: number;
}

export interface IEntityObstacle {
  f_x: number;
  f_z: number;
  f_radius: number;
}

/**
 * Вычисляет непроходимые препятствия для размещённых и заспавненных юнитов.
 * Используется в игре и в редакторе.
 */
export function collectImpassableEntityObstacles(
  o_layout: MapLayout,
  a_entities: readonly IEntityObstacleSource[],
  a_outBuffer: IEntityObstacle[] = []
): IEntityObstacle[] {
  a_outBuffer.length = 0;
  const o_heroCfg = o_layout.o_data.o_heroConfig;
  const o_footCfg = o_layout.o_data.o_footmanConfig;
  for (const o_ent of a_entities) {
    const is_impassable =
      o_ent.sid_kind === 'hero'
        ? (o_heroCfg?.is_impassable ?? true)
        : (o_footCfg?.is_impassable ?? true);
    if (is_impassable) {
      const f_width =
        o_ent.sid_kind === 'hero' ? (o_heroCfg?.f_width ?? 1.0) : (o_footCfg?.f_width ?? 0.9);
      a_outBuffer.push({
        f_x: o_ent.f_x,
        f_z: o_ent.f_z,
        f_radius: 0.95 * f_width,
      });
    }
  }
  return a_outBuffer;
}

