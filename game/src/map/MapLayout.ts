export interface IMapPoint {
  readonly f_x: number;
  readonly f_z: number;
}

export interface IRgbColor {
  readonly f_r: number;
  readonly f_g: number;
  readonly f_b: number;
}

export interface IBaseDefinition {
  readonly sid_team: string;
  readonly text_name: string;
  readonly o_position: IMapPoint;
  readonly o_color: IRgbColor;
  readonly f_facingAngle: number;
}

export interface ILaneDefinition {
  readonly sid_lane: string;
  readonly a_points: readonly IMapPoint[];
  readonly f_width: number;
}

export interface ITowerDefinition {
  readonly sid_team: string;
  readonly o_position: IMapPoint;
  readonly o_color: IRgbColor;
}

export interface ICampDefinition {
  readonly sid_camp: string;
  readonly o_position: IMapPoint;
  readonly f_radius: number;
}

export interface IMapLayoutData {
  readonly f_mapSize: number;
  readonly f_halfMap: number;
  readonly f_baseRadius: number;
  readonly f_baseStubRadius: number;
  readonly f_centerRadius: number;
  readonly f_riverWidth: number;
  readonly a_bases: readonly IBaseDefinition[];
  readonly a_lanes: readonly ILaneDefinition[];
  readonly a_towers: readonly ITowerDefinition[];
  readonly a_riverPoints: readonly IMapPoint[];
  readonly a_camps: readonly ICampDefinition[];
}

function pointOnCircle(f_radius: number, f_angleDeg: number): IMapPoint {
  const f_rad = (f_angleDeg * Math.PI) / 180;
  return {
    f_x: Math.cos(f_rad) * f_radius,
    f_z: Math.sin(f_rad) * f_radius,
  };
}

function createCurvedOuterLane(o_start: IMapPoint, o_end: IMapPoint): readonly IMapPoint[] {
  const f_midX = (o_start.f_x + o_end.f_x) * 0.5;
  const f_midZ = (o_start.f_z + o_end.f_z) * 0.5;
  const f_len = Math.hypot(f_midX, f_midZ) || 1;
  // Push midpoint slightly outward from map center to form a smooth triangle loop.
  const f_outwardOffset = 14;
  const f_dirX = f_midX / f_len;
  const f_dirZ = f_midZ / f_len;

  const o_ctrlA: IMapPoint = {
    f_x: o_start.f_x * 0.68 + o_end.f_x * 0.32 + f_dirX * (f_outwardOffset * 0.75),
    f_z: o_start.f_z * 0.68 + o_end.f_z * 0.32 + f_dirZ * (f_outwardOffset * 0.75),
  };
  const o_ctrlB: IMapPoint = {
    f_x: o_start.f_x * 0.32 + o_end.f_x * 0.68 + f_dirX * (f_outwardOffset * 0.75),
    f_z: o_start.f_z * 0.32 + o_end.f_z * 0.68 + f_dirZ * (f_outwardOffset * 0.75),
  };

  return [o_start, o_ctrlA, o_ctrlB, o_end];
}

function samplePolyline(a_points: readonly IMapPoint[], f_t: number): IMapPoint {
  let f_totalLen = 0;
  const a_segLengths: number[] = [];
  for (let i_idx = 0; i_idx < a_points.length - 1; i_idx++) {
    const o_curr = a_points[i_idx];
    const o_next = a_points[i_idx + 1];
    const f_segLen = Math.hypot(o_next.f_x - o_curr.f_x, o_next.f_z - o_curr.f_z);
    a_segLengths.push(f_segLen);
    f_totalLen += f_segLen;
  }

  let f_targetDist = f_t * f_totalLen;
  for (let i_idx = 0; i_idx < a_segLengths.length; i_idx++) {
    const f_segLen = a_segLengths[i_idx];
    if (f_targetDist <= f_segLen || i_idx === a_segLengths.length - 1) {
      const f_localT = f_segLen > 0 ? f_targetDist / f_segLen : 0;
      const o_curr = a_points[i_idx];
      const o_next = a_points[i_idx + 1];
      return {
        f_x: o_curr.f_x + (o_next.f_x - o_curr.f_x) * f_localT,
        f_z: o_curr.f_z + (o_next.f_z - o_curr.f_z) * f_localT,
      };
    }
    f_targetDist -= f_segLen;
  }
  return a_points[0];
}

function distanceToSegmentSq(
  f_px: number,
  f_pz: number,
  o_start: IMapPoint,
  o_end: IMapPoint
): number {
  const f_dx = o_end.f_x - o_start.f_x;
  const f_dz = o_end.f_z - o_start.f_z;
  const f_lenSq = f_dx * f_dx + f_dz * f_dz;
  if (f_lenSq === 0) {
    const f_ox = f_px - o_start.f_x;
    const f_oz = f_pz - o_start.f_z;
    return f_ox * f_ox + f_oz * f_oz;
  }
  let f_proj = ((f_px - o_start.f_x) * f_dx + (f_pz - o_start.f_z) * f_dz) / f_lenSq;
  if (f_proj < 0) f_proj = 0;
  if (f_proj > 1) f_proj = 1;
  const f_cx = o_start.f_x + f_proj * f_dx;
  const f_cz = o_start.f_z + f_proj * f_dz;
  const f_rx = f_px - f_cx;
  const f_rz = f_pz - f_cz;
  return f_rx * f_rx + f_rz * f_rz;
}

function distanceToPolyline(
  f_px: number,
  f_pz: number,
  a_points: readonly IMapPoint[]
): number {
  let f_minSq = Number.POSITIVE_INFINITY;
  for (let i_idx = 0; i_idx < a_points.length - 1; i_idx++) {
    const f_sq = distanceToSegmentSq(f_px, f_pz, a_points[i_idx], a_points[i_idx + 1]);
    if (f_sq < f_minSq) {
      f_minSq = f_sq;
    }
  }
  return Math.sqrt(f_minSq);
}

/**
 * Pure geometric definition and spatial queries for the Cast & Run map.
 */
export class MapLayout {
  public readonly o_data: IMapLayoutData;

  public constructor() {
    const f_mapSize = 200;
    const f_halfMap = f_mapSize * 0.5;
    const f_baseCircleRadius = 72;
    const f_baseStubRadius = 15;
    const f_centerRadius = 7;
    const f_laneWidth = 8;
    const f_riverWidth = 10;

    const o_redPos = pointOnCircle(f_baseCircleRadius, 90);
    const o_bluePos = pointOnCircle(f_baseCircleRadius, 210);
    const o_greenPos = pointOnCircle(f_baseCircleRadius, 330);

    const o_redBase: IBaseDefinition = {
      sid_team: 'sid_red',
      text_name: 'Красные',
      o_position: o_redPos,
      o_color: { f_r: 0.85, f_g: 0.28, f_b: 0.23 },
      f_facingAngle: Math.atan2(-o_redPos.f_x, -o_redPos.f_z),
    };

    const o_blueBase: IBaseDefinition = {
      sid_team: 'sid_blue',
      text_name: 'Синие',
      o_position: o_bluePos,
      o_color: { f_r: 0.23, f_g: 0.51, f_b: 0.85 },
      f_facingAngle: Math.atan2(-o_bluePos.f_x, -o_bluePos.f_z),
    };

    const o_greenBase: IBaseDefinition = {
      sid_team: 'sid_green',
      text_name: 'Зелёные',
      o_position: o_greenPos,
      o_color: { f_r: 0.23, f_g: 0.72, f_b: 0.36 },
      f_facingAngle: Math.atan2(-o_greenPos.f_x, -o_greenPos.f_z),
    };

    const a_bases: readonly IBaseDefinition[] = [o_redBase, o_blueBase, o_greenBase];
    const o_centerPoint: IMapPoint = { f_x: 0, f_z: 0 };

    const a_outerRedBlue = createCurvedOuterLane(o_redBase.o_position, o_blueBase.o_position);
    const a_outerBlueGreen = createCurvedOuterLane(o_blueBase.o_position, o_greenBase.o_position);
    const a_outerGreenRed = createCurvedOuterLane(o_greenBase.o_position, o_redBase.o_position);

    const a_centerRed: readonly IMapPoint[] = [o_redBase.o_position, o_centerPoint];
    const a_centerBlue: readonly IMapPoint[] = [o_blueBase.o_position, o_centerPoint];
    const a_centerGreen: readonly IMapPoint[] = [o_greenBase.o_position, o_centerPoint];

    const a_lanes: readonly ILaneDefinition[] = [
      { sid_lane: 'red_blue', a_points: a_outerRedBlue, f_width: f_laneWidth },
      { sid_lane: 'blue_green', a_points: a_outerBlueGreen, f_width: f_laneWidth },
      { sid_lane: 'green_red', a_points: a_outerGreenRed, f_width: f_laneWidth },
      { sid_lane: 'red_center', a_points: a_centerRed, f_width: f_laneWidth },
      { sid_lane: 'blue_center', a_points: a_centerBlue, f_width: f_laneWidth },
      { sid_lane: 'green_center', a_points: a_centerGreen, f_width: f_laneWidth },
    ];

    const a_towers: ITowerDefinition[] = [];
    const pushOuterPair = (
      o_baseA: IBaseDefinition,
      o_baseB: IBaseDefinition,
      a_points: readonly IMapPoint[]
    ): void => {
      a_towers.push(
        {
          sid_team: o_baseA.sid_team,
          o_position: samplePolyline(a_points, 0.28),
          o_color: o_baseA.o_color,
        },
        {
          sid_team: o_baseA.sid_team,
          o_position: samplePolyline(a_points, 0.40),
          o_color: o_baseA.o_color,
        },
        {
          sid_team: o_baseB.sid_team,
          o_position: samplePolyline(a_points, 0.72),
          o_color: o_baseB.o_color,
        },
        {
          sid_team: o_baseB.sid_team,
          o_position: samplePolyline(a_points, 0.60),
          o_color: o_baseB.o_color,
        }
      );
    };

    pushOuterPair(o_redBase, o_blueBase, a_outerRedBlue);
    pushOuterPair(o_blueBase, o_greenBase, a_outerBlueGreen);
    pushOuterPair(o_greenBase, o_redBase, a_outerGreenRed);

    a_towers.push(
      {
        sid_team: o_redBase.sid_team,
        o_position: samplePolyline(a_centerRed, 0.38),
        o_color: o_redBase.o_color,
      },
      {
        sid_team: o_blueBase.sid_team,
        o_position: samplePolyline(a_centerBlue, 0.38),
        o_color: o_blueBase.o_color,
      },
      {
        sid_team: o_greenBase.sid_team,
        o_position: samplePolyline(a_centerGreen, 0.38),
        o_color: o_greenBase.o_color,
      }
    );

    const a_riverPoints: readonly IMapPoint[] = [
      { f_x: -100, f_z: -18 },
      { f_x: -55, f_z: -5 },
      { f_x: -18, f_z: 14 },
      { f_x: 18, f_z: -10 },
      { f_x: 58, f_z: 10 },
      { f_x: 100, f_z: 28 },
    ];

    const a_camps: readonly ICampDefinition[] = [
      { sid_camp: 'north_west_camp', o_position: { f_x: -26, f_z: 24 }, f_radius: 6.5 },
      { sid_camp: 'north_east_camp', o_position: { f_x: 26, f_z: 24 }, f_radius: 6.5 },
      { sid_camp: 'south_camp', o_position: { f_x: 0, f_z: -42 }, f_radius: 6.5 },
    ];

    this.o_data = {
      f_mapSize,
      f_halfMap,
      f_baseRadius: f_baseStubRadius,
      f_baseStubRadius,
      f_centerRadius,
      f_riverWidth,
      a_bases,
      a_lanes,
      a_towers,
      a_riverPoints,
      a_camps,
    };
  }

  /**
   * Returns true if (f_x, f_z) overlaps bases, lanes, river, camps, center plaza, or map border.
   */
  public isPointBlocked(f_x: number, f_z: number, f_margin: number): boolean {
    const f_edgeLimit = this.o_data.f_halfMap - f_margin - 1.5;
    if (Math.abs(f_x) > f_edgeLimit || Math.abs(f_z) > f_edgeLimit) {
      return true;
    }

    if (Math.hypot(f_x, f_z) < this.o_data.f_centerRadius + f_margin) {
      return true;
    }

    for (const o_base of this.o_data.a_bases) {
      const f_dist = Math.hypot(f_x - o_base.o_position.f_x, f_z - o_base.o_position.f_z);
      if (f_dist < this.o_data.f_baseStubRadius + f_margin) {
        return true;
      }
    }

    for (const o_camp of this.o_data.a_camps) {
      const f_dist = Math.hypot(f_x - o_camp.o_position.f_x, f_z - o_camp.o_position.f_z);
      if (f_dist < o_camp.f_radius + f_margin) {
        return true;
      }
    }

    const f_riverLimit = this.o_data.f_riverWidth * 0.5 + 1.2 + f_margin;
    if (distanceToPolyline(f_x, f_z, this.o_data.a_riverPoints) < f_riverLimit) {
      return true;
    }

    for (const o_lane of this.o_data.a_lanes) {
      const f_laneLimit = o_lane.f_width * 0.5 + f_margin;
      if (distanceToPolyline(f_x, f_z, o_lane.a_points) < f_laneLimit) {
        return true;
      }
    }

    return false;
  }

  /**
   * Returns true if the point lies inside one of the inner forest pockets between lanes.
   */
  public isForestPocket(f_x: number, f_z: number): boolean {
    const f_distCenter = Math.hypot(f_x, f_z);
    if (f_distCenter > 16 && f_distCenter < 68) {
      return true;
    }
    return f_distCenter > 82;
  }
}

