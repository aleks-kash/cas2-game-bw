export interface IWaypointPoint {
  f_x: number;
  f_z: number;
  is_avoidance?: boolean;
}

export interface IWaypointTrackedEntity {
  f_x: number;
  f_z: number;
  a_waypoints?: IWaypointPoint[];
  i_waypointIdx?: number;
  f_waypointRadius?: number;
  f_stuckSeconds?: number;
  f_stuckAnchorX?: number;
  f_stuckAnchorZ?: number;
  f_stuckPauseTimer?: number;
  i_avoidSide?: number;
}

export interface IWaypointDirectionResult {
  f_dirX: number;
  f_dirZ: number;
}

/**
 * Управляет логикой достижения промежуточных вейпоинтов (ворота, динамический радиус,
 * сглаживание направления без орбиты и обработка застревания в толпе).
 */
export class MobWaypointHelper {
  public static readonly f_FINAL_ARRIVAL_RADIUS = 2.6;
  public static readonly f_AVOIDANCE_ARRIVAL_RADIUS = 1.2;
  public static readonly f_INTERMEDIATE_ARRIVAL_RADIUS = 4.5;
  public static readonly f_CORRIDOR_HALF_WIDTH = 8.0;
  public static readonly f_CROWD_SKIP_RADIUS = 7.5;
  public static readonly f_CROWD_SKIP_SECONDS = 0.65;
  public static readonly f_STUCK_DETECT_SECONDS = 0.35;
  public static readonly f_STUCK_PAUSE_MIN_SECONDS = 0.5;
  public static readonly f_STUCK_PAUSE_MAX_SECONDS = 1.3;
  public static readonly f_FINAL_STUCK_SECONDS = 5.0;

  /**
   * Возвращает эффективный радиус достижения промежуточной контрольной точки.
   */
  public static getEffectiveArrivalRadius(f_customRadius?: number): number {
    if (f_customRadius !== undefined && Number.isFinite(f_customRadius) && f_customRadius > 0) {
      return f_customRadius;
    }
    return MobWaypointHelper.f_INTERMEDIATE_ARRIVAL_RADIUS;
  }

  /**
   * Возвращает расширенный радиус зоны толкучки (пропуск вейпоинта и сглаживание входа).
   */
  public static getCrowdSkipRadius(f_customRadius?: number): number {
    const f_arrival = MobWaypointHelper.getEffectiveArrivalRadius(f_customRadius);
    return f_arrival + 3.0;
  }

  /**
   * Проверяет, пересёк ли моб контрольную линию (ворота) текущего промежуточного вейпоинта
   * в пределах ширины коридора.
   */
  public static hasCrossedWaypointGate(
    f_mobX: number,
    f_mobZ: number,
    o_curWp: IWaypointPoint,
    o_nextWp: IWaypointPoint,
    f_customRadius?: number
  ): boolean {
    const f_segX = o_nextWp.f_x - o_curWp.f_x;
    const f_segZ = o_nextWp.f_z - o_curWp.f_z;
    const f_segLen = Math.hypot(f_segX, f_segZ);
    if (f_segLen < 0.001) {
      return false;
    }
    const f_arrival = MobWaypointHelper.getEffectiveArrivalRadius(f_customRadius);
    const f_corridorHalfWidth = Math.max(f_arrival * 1.6, 4.0);
    const f_dirX = f_segX / f_segLen;
    const f_dirZ = f_segZ / f_segLen;
    const f_relX = f_mobX - o_curWp.f_x;
    const f_relZ = f_mobZ - o_curWp.f_z;
    const f_along = f_relX * f_dirX + f_relZ * f_dirZ;
    if (f_along < 0 || f_along > f_segLen + f_corridorHalfWidth) {
      return false;
    }
    const f_perpDist = Math.abs(f_relX * -f_dirZ + f_relZ * f_dirX);
    return f_perpDist <= f_corridorHalfWidth;
  }

  /**
   * Проверяет, считается ли текущий вейпоинт достигнутым (радиус или пересечение ворот).
   */
  public static isWaypointReached(
    f_mobX: number,
    f_mobZ: number,
    f_distToCur: number,
    a_waypoints: readonly IWaypointPoint[],
    i_waypointIdx: number,
    f_customRadius?: number
  ): boolean {
    const o_curWp = a_waypoints[i_waypointIdx];
    if (o_curWp?.is_avoidance) {
      return f_distToCur < MobWaypointHelper.f_AVOIDANCE_ARRIVAL_RADIUS;
    }
    const is_final = i_waypointIdx >= a_waypoints.length - 1;
    if (is_final) {
      return f_distToCur < MobWaypointHelper.f_FINAL_ARRIVAL_RADIUS;
    }
    const f_arrivalRadius = MobWaypointHelper.getEffectiveArrivalRadius(f_customRadius);
    if (f_distToCur < f_arrivalRadius) {
      return true;
    }
    return MobWaypointHelper.hasCrossedWaypointGate(
      f_mobX,
      f_mobZ,
      o_curWp,
      a_waypoints[i_waypointIdx + 1],
      f_customRadius
    );
  }

  /**
   * Вычисляет направление движения к вейпоинту.
   * Вблизи промежуточного вейпоинта плавно подмешивает направление к следующему,
   * чтобы убрать орбитальное закручивание вокруг центра точки.
   */
  public static computeWaypointSeekDirection(
    f_mobX: number,
    f_mobZ: number,
    f_dx: number,
    f_dz: number,
    f_dist: number,
    a_waypoints: readonly IWaypointPoint[],
    i_waypointIdx: number,
    f_customRadius?: number
  ): IWaypointDirectionResult {
    const f_baseDirX = f_dist > 0.0001 ? f_dx / f_dist : 0;
    const f_baseDirZ = f_dist > 0.0001 ? f_dz / f_dist : 0;
    if (a_waypoints[i_waypointIdx]?.is_avoidance) {
      return { f_dirX: f_baseDirX, f_dirZ: f_baseDirZ };
    }
    const is_intermediate = i_waypointIdx < a_waypoints.length - 1;
    const f_crowdSkipRadius = MobWaypointHelper.getCrowdSkipRadius(f_customRadius);
    if (!is_intermediate || f_dist >= f_crowdSkipRadius) {
      return { f_dirX: f_baseDirX, f_dirZ: f_baseDirZ };
    }
    const o_nextWp = a_waypoints[i_waypointIdx + 1];
    const f_nextDx = o_nextWp.f_x - f_mobX;
    const f_nextDz = o_nextWp.f_z - f_mobZ;
    const f_nextDist = Math.hypot(f_nextDx, f_nextDz);
    if (f_nextDist < 0.0001) {
      return { f_dirX: f_baseDirX, f_dirZ: f_baseDirZ };
    }
    const f_nextDirX = f_nextDx / f_nextDist;
    const f_nextDirZ = f_nextDz / f_nextDist;
    const f_closeness = 1 - f_dist / f_crowdSkipRadius;
    const f_nextWeight = 0.35 + 0.35 * f_closeness;
    const f_blendX = f_baseDirX * (1 - f_nextWeight) + f_nextDirX * f_nextWeight;
    const f_blendZ = f_baseDirZ * (1 - f_nextWeight) + f_nextDirZ * f_nextWeight;
    const f_blendLen = Math.hypot(f_blendX, f_blendZ) || 1;
    return {
      f_dirX: f_blendX / f_blendLen,
      f_dirZ: f_blendZ / f_blendLen,
    };
  }

  /**
   * Сбрасывает состояние отслеживания застревания (при переключении вейпоинта или выходе из паузы).
   */
  public static resetStuckState(o_ent: IWaypointTrackedEntity): void {
    o_ent.f_stuckSeconds = 0;
    o_ent.f_stuckAnchorX = undefined;
    o_ent.f_stuckAnchorZ = undefined;
    o_ent.i_avoidSide = undefined;
  }

  /**
   * Обновляет таймеры застревания:
   * - у промежуточного вейпоинта в толкучке принудительно переключает на следующий;
   * - вдали от промежуточного вейпоинта включает разсинхронизированную паузу 0.5–1.3 сек;
   * - на финальной точке завершает маршрут через 5 сек.
   */
  public static updateStuckHandling(
    o_ent: IWaypointTrackedEntity,
    f_dt: number,
    f_distToCurWp: number
  ): void {
    if (
      !o_ent.a_waypoints ||
      o_ent.i_waypointIdx === undefined ||
      o_ent.i_waypointIdx >= o_ent.a_waypoints.length
    ) {
      return;
    }
    const is_finalWaypoint = o_ent.i_waypointIdx === o_ent.a_waypoints.length - 1;
    if (o_ent.f_stuckAnchorX === undefined || o_ent.f_stuckAnchorZ === undefined) {
      o_ent.f_stuckAnchorX = o_ent.f_x;
      o_ent.f_stuckAnchorZ = o_ent.f_z;
      o_ent.f_stuckSeconds = 0;
      return;
    }
    const f_moved = Math.hypot(
      o_ent.f_x - o_ent.f_stuckAnchorX,
      o_ent.f_z - o_ent.f_stuckAnchorZ
    );
    if (f_moved > 0.25) {
      o_ent.f_stuckAnchorX = o_ent.f_x;
      o_ent.f_stuckAnchorZ = o_ent.f_z;
      o_ent.f_stuckSeconds = 0;
      return;
    }
    o_ent.f_stuckSeconds = (o_ent.f_stuckSeconds ?? 0) + f_dt;
    if (is_finalWaypoint) {
      if (o_ent.f_stuckSeconds >= MobWaypointHelper.f_FINAL_STUCK_SECONDS) {
        o_ent.i_waypointIdx = o_ent.a_waypoints.length;
      }
      return;
    }
    const f_crowdSkipRadius = MobWaypointHelper.getCrowdSkipRadius(o_ent.f_waypointRadius);
    if (f_distToCurWp < f_crowdSkipRadius) {
      if (o_ent.f_stuckSeconds >= MobWaypointHelper.f_CROWD_SKIP_SECONDS) {
        o_ent.i_waypointIdx += 1;
        MobWaypointHelper.resetStuckState(o_ent);
      }
      return;
    }
    if (o_ent.f_stuckSeconds >= MobWaypointHelper.f_STUCK_DETECT_SECONDS) {
      const f_span =
        MobWaypointHelper.f_STUCK_PAUSE_MAX_SECONDS -
        MobWaypointHelper.f_STUCK_PAUSE_MIN_SECONDS;
      o_ent.f_stuckPauseTimer =
        MobWaypointHelper.f_STUCK_PAUSE_MIN_SECONDS + Math.random() * f_span;
      MobWaypointHelper.resetStuckState(o_ent);
    }
  }
}

