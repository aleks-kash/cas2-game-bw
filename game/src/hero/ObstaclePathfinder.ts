import { IMapObstacle, IMapPoint } from '../map/MapLayout';

interface IGridNode {
  i_gx: number;
  i_gz: number;
  f_g: number;
  f_f: number;
  i_parentKey: number;
}

const F_CELL_SIZE = 1.25;
const F_HERO_RADIUS = 0.55;
const I_MAX_ITERATIONS = 3500;

/**
 * Computes a collision-free, line-of-sight smoothed waypoint path around circular obstacles
 * using local-grid A* search.
 */
export class ObstaclePathfinder {
  public static findPath(
    f_startX: number,
    f_startZ: number,
    f_goalX: number,
    f_goalZ: number,
    a_obstacles: readonly IMapObstacle[]
  ): IMapPoint[] {
    if (a_obstacles.length === 0 || this.hasLineOfSight(f_startX, f_startZ, f_goalX, f_goalZ, a_obstacles)) {
      return [{ f_x: f_goalX, f_z: f_goalZ }];
    }

    const o_goal = this.pushOutsideObstacles(f_goalX, f_goalZ, a_obstacles);
    const f_endX = o_goal.f_x;
    const f_endZ = o_goal.f_z;

    if (this.hasLineOfSight(f_startX, f_startZ, f_endX, f_endZ, a_obstacles)) {
      return [{ f_x: f_endX, f_z: f_endZ }];
    }

    const i_startGx = Math.round(f_startX / F_CELL_SIZE);
    const i_startGz = Math.round(f_startZ / F_CELL_SIZE);
    const i_goalGx = Math.round(f_endX / F_CELL_SIZE);
    const i_goalGz = Math.round(f_endZ / F_CELL_SIZE);

    const o_open = new Map<number, IGridNode>();
    const o_closed = new Set<number>();
    const o_parents = new Map<number, number>();

    const i_startKey = this.packKey(i_startGx, i_startGz);
    o_open.set(i_startKey, {
      i_gx: i_startGx,
      i_gz: i_startGz,
      f_g: 0,
      f_f: Math.hypot(i_goalGx - i_startGx, i_goalGz - i_startGz),
      i_parentKey: -1,
    });

    const a_dirs: readonly [number, number, number][] = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, Math.SQRT2],
      [1, -1, Math.SQRT2],
      [-1, 1, Math.SQRT2],
      [-1, -1, Math.SQRT2],
    ];

    let i_iter = 0;
    let o_goalNode: IGridNode | null = null;

    while (o_open.size > 0 && i_iter < I_MAX_ITERATIONS) {
      i_iter += 1;
      let o_best: IGridNode | null = null;
      let i_bestKey = 0;
      for (const [i_key, o_node] of o_open) {
        if (!o_best || o_node.f_f < o_best.f_f) {
          o_best = o_node;
          i_bestKey = i_key;
        }
      }

      if (!o_best) {
        break;
      }

      o_open.delete(i_bestKey);
      o_closed.add(i_bestKey);
      o_parents.set(i_bestKey, o_best.i_parentKey);

      if (o_best.i_gx === i_goalGx && o_best.i_gz === i_goalGz) {
        o_goalNode = o_best;
        break;
      }

      for (const [i_dx, i_dz, f_cost] of a_dirs) {
        const i_nx = o_best.i_gx + i_dx;
        const i_nz = o_best.i_gz + i_dz;
        const i_nKey = this.packKey(i_nx, i_nz);
        if (o_closed.has(i_nKey)) {
          continue;
        }

        const f_wx = i_nx * F_CELL_SIZE;
        const f_wz = i_nz * F_CELL_SIZE;
        if (
          !(i_nx === i_goalGx && i_nz === i_goalGz) &&
          this.isPointBlocked(f_wx, f_wz, a_obstacles)
        ) {
          continue;
        }

        const f_ng = o_best.f_g + f_cost;
        const o_existing = o_open.get(i_nKey);
        if (!o_existing || f_ng < o_existing.f_g) {
          const f_h = Math.hypot(i_goalGx - i_nx, i_goalGz - i_nz);
          o_open.set(i_nKey, {
            i_gx: i_nx,
            i_gz: i_nz,
            f_g: f_ng,
            f_f: f_ng + f_h,
            i_parentKey: i_bestKey,
          });
        }
      }
    }

    if (!o_goalNode) {
      return [{ f_x: f_endX, f_z: f_endZ }];
    }

    const a_raw: IMapPoint[] = [];
    let i_currKey = this.packKey(o_goalNode.i_gx, o_goalNode.i_gz);
    while (i_currKey !== -1 && i_currKey !== i_startKey) {
      const i_gx = this.unpackX(i_currKey);
      const i_gz = this.unpackZ(i_currKey);
      a_raw.push({ f_x: i_gx * F_CELL_SIZE, f_z: i_gz * F_CELL_SIZE });
      i_currKey = o_parents.get(i_currKey) ?? -1;
    }
    a_raw.reverse();
    if (a_raw.length > 0) {
      a_raw[a_raw.length - 1] = { f_x: f_endX, f_z: f_endZ };
    } else {
      a_raw.push({ f_x: f_endX, f_z: f_endZ });
    }

    return this.smoothPath(f_startX, f_startZ, a_raw, a_obstacles);
  }

  private static smoothPath(
    f_startX: number,
    f_startZ: number,
    a_raw: readonly IMapPoint[],
    a_obstacles: readonly IMapObstacle[]
  ): IMapPoint[] {
    const a_smoothed: IMapPoint[] = [];
    let f_currX = f_startX;
    let f_currZ = f_startZ;
    let i_idx = 0;

    while (i_idx < a_raw.length) {
      let i_farthest = i_idx;
      for (let i_probe = a_raw.length - 1; i_probe > i_idx; i_probe -= 1) {
        const o_pt = a_raw[i_probe];
        if (this.hasLineOfSight(f_currX, f_currZ, o_pt.f_x, o_pt.f_z, a_obstacles)) {
          i_farthest = i_probe;
          break;
        }
      }
      const o_next = a_raw[i_farthest];
      a_smoothed.push(o_next);
      f_currX = o_next.f_x;
      f_currZ = o_next.f_z;
      i_idx = i_farthest + 1;
    }

    return a_smoothed;
  }

  private static hasLineOfSight(
    f_ax: number,
    f_az: number,
    f_bx: number,
    f_bz: number,
    a_obstacles: readonly IMapObstacle[]
  ): boolean {
    const f_dx = f_bx - f_ax;
    const f_dz = f_bz - f_az;
    const f_lenSq = f_dx * f_dx + f_dz * f_dz;
    if (f_lenSq < 0.0001) {
      return true;
    }

    for (const o_obs of a_obstacles) {
      const f_minDist = o_obs.f_radius + F_HERO_RADIUS;
      const f_t = Math.max(
        0,
        Math.min(1, ((o_obs.f_x - f_ax) * f_dx + (o_obs.f_z - f_az) * f_dz) / f_lenSq)
      );
      const f_cx = f_ax + f_dx * f_t;
      const f_cz = f_az + f_dz * f_t;
      const f_distSq = (o_obs.f_x - f_cx) ** 2 + (o_obs.f_z - f_cz) ** 2;
      if (f_distSq < f_minDist * f_minDist) {
        return false;
      }
    }
    return true;
  }

  private static isPointBlocked(
    f_x: number,
    f_z: number,
    a_obstacles: readonly IMapObstacle[]
  ): boolean {
    for (const o_obs of a_obstacles) {
      const f_minDist = o_obs.f_radius + F_HERO_RADIUS;
      const f_dx = f_x - o_obs.f_x;
      const f_dz = f_z - o_obs.f_z;
      if (f_dx * f_dx + f_dz * f_dz < f_minDist * f_minDist) {
        return true;
      }
    }
    return false;
  }

  private static pushOutsideObstacles(
    f_x: number,
    f_z: number,
    a_obstacles: readonly IMapObstacle[]
  ): IMapPoint {
    let f_rx = f_x;
    let f_rz = f_z;
    for (const o_obs of a_obstacles) {
      const f_minDist = o_obs.f_radius + F_HERO_RADIUS + 0.1;
      const f_dx = f_rx - o_obs.f_x;
      const f_dz = f_rz - o_obs.f_z;
      const f_dist = Math.hypot(f_dx, f_dz);
      if (f_dist < f_minDist) {
        if (f_dist > 0.0001) {
          const f_scale = f_minDist / f_dist;
          f_rx = o_obs.f_x + f_dx * f_scale;
          f_rz = o_obs.f_z + f_dz * f_scale;
        } else {
          f_rx = o_obs.f_x + f_minDist;
        }
      }
    }
    return { f_x: f_rx, f_z: f_rz };
  }

  private static packKey(i_gx: number, i_gz: number): number {
    return (i_gx + 2048) * 4096 + (i_gz + 2048);
  }

  private static unpackX(i_key: number): number {
    return Math.floor(i_key / 4096) - 2048;
  }

  private static unpackZ(i_key: number): number {
    return (i_key % 4096) - 2048;
  }
}

