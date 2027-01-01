import { SeededRandom } from '../core/SeededRandom';
import { IItemDefinition, cloneItem, hydrateItems } from '../editor/types/ItemTypes';
import o_savedMap from './data/map.json';

export interface IMapPoint {
  f_x: number;
  f_z: number;
}

export interface IMapObstacle {
  f_x: number;
  f_z: number;
  f_radius: number;
}

export interface IRgbColor {
  readonly f_r: number;
  readonly f_g: number;
  readonly f_b: number;
}

export interface IObjectScaleOverride {
  f_width: number;
  f_height: number;
  f_turfRadius?: number;
  is_impassable?: boolean;
  i_maxHp?: number;
  f_visionRadius?: number;
  f_collisionRadius?: number;
  f_attackHeightRatio?: number;
  sid_spellId?: string;
  i_attackDamage?: number;
}

export interface IHeroEntityConfig {
  f_height: number;
  f_width: number;
  i_maxHp: number;
  i_maxMana: number;
  f_moveSpeed: number;
  f_visionRadius?: number;
  is_blockedByObstacles?: boolean;
  is_impassable?: boolean;
  sid_spellId?: string;
  i_attackDamage?: number;
}

export interface IFootmanEntityConfig {
  f_height: number;
  f_width: number;
  i_maxHp: number;
  i_damage: number;
  f_attackCooldown: number;
  f_moveSpeed: number;
  f_visionRadius?: number;
  is_blockedByObstacles?: boolean;
  is_impassable?: boolean;
}

export type SpellVisualKind =
  | 'fire_ball'
  | 'fire_comet'
  | 'ice_shard'
  | 'ice_arrow'
  | 'electro_field'
  | 'cannon_shot'
  | 'poison_orb'
  | 'acid_orb';

export interface ISpellIconRect {
  i_x: number;
  i_y: number;
  i_w: number;
  i_h: number;
}

export interface ISpellDefinition {
  sid_id: string;
  text_name: string;
  sid_visual: SpellVisualKind;
  i_damage: number;
  f_projectileSpeed: number;
  f_scale: number;
  i_manaCost: number;
  o_iconRect?: ISpellIconRect;
}

export const O_DEFAULT_SPELLS: readonly ISpellDefinition[] = [
  {
    sid_id: 'fire_ball',
    text_name: 'Фаербол',
    sid_visual: 'fire_ball',
    i_damage: 80,
    f_projectileSpeed: 18,
    f_scale: 1.0,
    i_manaCost: 35,
  },
  {
    sid_id: 'fire_comet',
    text_name: 'Огненная комета',
    sid_visual: 'fire_comet',
    i_damage: 95,
    f_projectileSpeed: 22,
    f_scale: 1.0,
    i_manaCost: 45,
  },
  {
    sid_id: 'ice_shard',
    text_name: 'Ледяной осколок',
    sid_visual: 'ice_shard',
    i_damage: 55,
    f_projectileSpeed: 24,
    f_scale: 1.0,
    i_manaCost: 25,
  },
  {
    sid_id: 'ice_arrow',
    text_name: 'Ледяная стрела',
    sid_visual: 'ice_arrow',
    i_damage: 70,
    f_projectileSpeed: 28,
    f_scale: 1.0,
    i_manaCost: 35,
  },
  {
    sid_id: 'electro_field',
    text_name: 'Область электрошока',
    sid_visual: 'electro_field',
    i_damage: 110,
    f_projectileSpeed: 26,
    f_scale: 1.0,
    i_manaCost: 55,
  },
  {
    sid_id: 'cannon_shot',
    text_name: 'Ядро',
    sid_visual: 'cannon_shot',
    i_damage: 65,
    f_projectileSpeed: 36,
    f_scale: 1.0,
    i_manaCost: 15,
  },
  {
    sid_id: 'poison_orb',
    text_name: 'Ядовитый шар',
    sid_visual: 'poison_orb',
    i_damage: 60,
    f_projectileSpeed: 20,
    f_scale: 1.0,
    i_manaCost: 30,
  },
  {
    sid_id: 'acid_orb',
    text_name: 'Кислотный шар',
    sid_visual: 'acid_orb',
    i_damage: 75,
    f_projectileSpeed: 22,
    f_scale: 1.0,
    i_manaCost: 35,
  },
];

export const O_DEFAULT_HERO_CONFIG: IHeroEntityConfig = {
  f_height: 1.0,
  f_width: 1.0,
  i_maxHp: 500,
  i_maxMana: 200,
  f_moveSpeed: 10,
  f_visionRadius: 16,
  is_blockedByObstacles: true,
};

export const O_DEFAULT_FOOTMAN_CONFIG: IFootmanEntityConfig = {
  f_height: 0.85,
  f_width: 0.9,
  i_maxHp: 220,
  i_damage: 18,
  f_attackCooldown: 1.1,
  f_moveSpeed: 6.5,
  f_visionRadius: 12,
  is_blockedByObstacles: true,
};

export interface IBaseDefinition {
  readonly sid_team: string;
  readonly text_name: string;
  o_position: IMapPoint;
  readonly o_color: IRgbColor;
  f_facingAngle: number;
  a_anchorAngles: number[];
  o_customScale?: IObjectScaleOverride;
}

export interface ISideWidths {
  f_left: number;
  f_right: number;
}

export interface ILaneDefinition {
  readonly sid_lane: string;
  a_points: IMapPoint[];
  readonly f_width: number;
  a_sideWidths?: ISideWidths[];
}

export type BuildingKind = 'tower' | 'focusar';

export interface ITowerDefinition {
  sid_team: string;
  sid_kind?: BuildingKind;
  o_position: IMapPoint;
  f_rotY?: number;
  o_color: IRgbColor;
  o_customScale?: IObjectScaleOverride;
}

export interface ICampEdgeSector {
  f_angleA: number;
  f_angleB: number;
  f_radius: number;
}

export interface ICampDefinition {
  readonly sid_camp: string;
  o_position: IMapPoint;
  f_radius: number;
  a_edgeSectors?: ICampEdgeSector[];
  o_customScale?: IObjectScaleOverride;
}

export interface ITreePlacement {
  f_x: number;
  f_z: number;
  f_scale: number;
  f_scaleY: number;
  f_rotY: number;
  o_customScale?: IObjectScaleOverride;
}

export interface IRockPlacement {
  f_x: number;
  f_z: number;
  f_scaleX: number;
  f_scaleY: number;
  f_scaleZ: number;
  f_rotY: number;
  o_customScale?: IObjectScaleOverride;
}

export interface IGrassPlacement {
  f_x: number;
  f_z: number;
  f_widthScale: number;
  f_heightScale: number;
  f_rotY: number;
  o_customScale?: IObjectScaleOverride;
}

export interface IMapSaveData {
  o_centerPosition?: IMapPoint;
  a_bases?: {
    sid_team: string;
    o_position: IMapPoint;
    a_anchorAngles?: number[];
    o_customScale?: IObjectScaleOverride;
  }[];
  a_lanes: ILaneDefinition[];
  a_riverPoints: IMapPoint[];
  a_riverSideWidths?: ISideWidths[];
  a_towers: {
    sid_team: string;
    sid_kind?: BuildingKind;
    o_position: IMapPoint;
    f_rotY?: number;
    o_customScale?: IObjectScaleOverride;
  }[];
  a_camps: ICampDefinition[];
  a_trees: ITreePlacement[];
  a_rocks: IRockPlacement[];
  a_grass?: IGrassPlacement[];
  o_objectScales?: Record<string, IObjectScaleOverride>;
  o_heroConfig?: IHeroEntityConfig;
  o_footmanConfig?: IFootmanEntityConfig;
  a_spells?: ISpellDefinition[];
  a_items?: IItemDefinition[];
  a_spawnPoints?: unknown[];
}

export interface IMapLayoutData {
  readonly f_mapSize: number;
  readonly f_halfMap: number;
  readonly f_baseRadius: number;
  readonly f_baseStubRadius: number;
  readonly f_centerRadius: number;
  o_centerPosition: IMapPoint;
  readonly f_riverWidth: number;
  readonly a_bases: readonly IBaseDefinition[];
  a_lanes: ILaneDefinition[];
  a_towers: ITowerDefinition[];
  a_riverPoints: IMapPoint[];
  a_riverSideWidths?: ISideWidths[];
  a_camps: ICampDefinition[];
  a_trees: ITreePlacement[];
  a_rocks: IRockPlacement[];
  a_grass: IGrassPlacement[];
  o_objectScales?: Record<string, IObjectScaleOverride>;
  o_heroConfig?: IHeroEntityConfig;
  o_footmanConfig?: IFootmanEntityConfig;
  a_spells: ISpellDefinition[];
  a_items: IItemDefinition[];
}

function cloneSpell(o_spell: ISpellDefinition): ISpellDefinition {
  return {
    sid_id: o_spell.sid_id,
    text_name: o_spell.text_name,
    sid_visual:
      o_spell.sid_visual === 'ice_shard' ||
      o_spell.sid_visual === 'ice_arrow' ||
      o_spell.sid_visual === 'electro_field' ||
      o_spell.sid_visual === 'cannon_shot' ||
      o_spell.sid_visual === 'poison_orb' ||
      o_spell.sid_visual === 'acid_orb' ||
      o_spell.sid_visual === 'fire_comet'
        ? o_spell.sid_visual
        : 'fire_ball',
    i_damage: Math.max(0, Math.round(o_spell.i_damage)),
    f_projectileSpeed: Math.max(0.5, Number(o_spell.f_projectileSpeed.toFixed(2))),
    f_scale: Math.max(0.2, Number(o_spell.f_scale.toFixed(2))),
    i_manaCost: Math.max(0, Math.round(o_spell.i_manaCost)),
    ...(o_spell.o_iconRect
      ? {
          o_iconRect: {
            i_x: Math.max(0, Math.round(o_spell.o_iconRect.i_x)),
            i_y: Math.max(0, Math.round(o_spell.o_iconRect.i_y)),
            i_w: Math.max(1, Math.round(o_spell.o_iconRect.i_w)),
            i_h: Math.max(1, Math.round(o_spell.o_iconRect.i_h)),
          },
        }
      : {}),
  };
}

function hydrateSpells(a_savedSpells?: readonly ISpellDefinition[]): ISpellDefinition[] {
  if (!Array.isArray(a_savedSpells) || a_savedSpells.length === 0) {
    return O_DEFAULT_SPELLS.map((o_spell) => cloneSpell(o_spell));
  }
  const a_result = a_savedSpells.map((o_spell) => cloneSpell(o_spell));
  const a_existingVisuals = new Set<string>(a_result.map((o_spell) => o_spell.sid_visual));
  for (const o_default of O_DEFAULT_SPELLS) {
    if (!a_existingVisuals.has(o_default.sid_visual)) {
      a_result.push(cloneSpell(o_default));
    }
  }
  return a_result;
}

function cloneHeroConfig(o_cfg?: Partial<IHeroEntityConfig>): IHeroEntityConfig | undefined {
  if (!o_cfg) {
    return undefined;
  }
  return {
    f_height: Number((o_cfg.f_height ?? O_DEFAULT_HERO_CONFIG.f_height).toFixed(2)),
    f_width: Number((o_cfg.f_width ?? O_DEFAULT_HERO_CONFIG.f_width).toFixed(2)),
    i_maxHp: Math.round(o_cfg.i_maxHp ?? O_DEFAULT_HERO_CONFIG.i_maxHp),
    i_maxMana: Math.round(o_cfg.i_maxMana ?? O_DEFAULT_HERO_CONFIG.i_maxMana),
    f_moveSpeed: Number((o_cfg.f_moveSpeed ?? O_DEFAULT_HERO_CONFIG.f_moveSpeed).toFixed(2)),
    f_visionRadius: Number((o_cfg.f_visionRadius ?? O_DEFAULT_HERO_CONFIG.f_visionRadius ?? 16).toFixed(2)),
    is_blockedByObstacles: o_cfg.is_blockedByObstacles ?? O_DEFAULT_HERO_CONFIG.is_blockedByObstacles,
    is_impassable: o_cfg.is_impassable ?? O_DEFAULT_HERO_CONFIG.is_impassable,
    ...(o_cfg.sid_spellId !== undefined ? { sid_spellId: o_cfg.sid_spellId } : {}),
    ...(o_cfg.i_attackDamage !== undefined
      ? { i_attackDamage: Math.max(0, Math.round(o_cfg.i_attackDamage)) }
      : {}),
  };
}

function cloneFootmanConfig(o_cfg?: Partial<IFootmanEntityConfig>): IFootmanEntityConfig | undefined {
  if (!o_cfg) {
    return undefined;
  }
  return {
    f_height: Number((o_cfg.f_height ?? O_DEFAULT_FOOTMAN_CONFIG.f_height).toFixed(2)),
    f_width: Number((o_cfg.f_width ?? O_DEFAULT_FOOTMAN_CONFIG.f_width).toFixed(2)),
    i_maxHp: Math.round(o_cfg.i_maxHp ?? O_DEFAULT_FOOTMAN_CONFIG.i_maxHp),
    i_damage: Math.round(o_cfg.i_damage ?? O_DEFAULT_FOOTMAN_CONFIG.i_damage),
    f_attackCooldown: Number((o_cfg.f_attackCooldown ?? O_DEFAULT_FOOTMAN_CONFIG.f_attackCooldown).toFixed(2)),
    f_moveSpeed: Number((o_cfg.f_moveSpeed ?? O_DEFAULT_FOOTMAN_CONFIG.f_moveSpeed).toFixed(2)),
    f_visionRadius: Number((o_cfg.f_visionRadius ?? O_DEFAULT_FOOTMAN_CONFIG.f_visionRadius ?? 12).toFixed(2)),
    is_blockedByObstacles: o_cfg.is_blockedByObstacles ?? O_DEFAULT_FOOTMAN_CONFIG.is_blockedByObstacles,
  };
}

function cloneScaleOverride(o_scale?: IObjectScaleOverride): IObjectScaleOverride | undefined {
  if (!o_scale) {
    return undefined;
  }
  const o_cloned: IObjectScaleOverride = {
    f_width: Number(o_scale.f_width.toFixed(2)),
    f_height: Number(o_scale.f_height.toFixed(2)),
  };
  if (o_scale.f_turfRadius !== undefined) {
    o_cloned.f_turfRadius = Number(o_scale.f_turfRadius.toFixed(2));
  }
  if (o_scale.is_impassable !== undefined) {
    o_cloned.is_impassable = Boolean(o_scale.is_impassable);
  }
  if (o_scale.f_collisionRadius !== undefined) {
    o_cloned.f_collisionRadius = Number(o_scale.f_collisionRadius.toFixed(2));
  }
  if (o_scale.f_attackHeightRatio !== undefined) {
    o_cloned.f_attackHeightRatio = Math.max(
      0,
      Math.min(1, Number(o_scale.f_attackHeightRatio.toFixed(2)))
    );
  }
  if (o_scale.sid_spellId !== undefined) {
    o_cloned.sid_spellId = o_scale.sid_spellId;
  }
  if (o_scale.i_attackDamage !== undefined) {
    o_cloned.i_attackDamage = Math.max(0, Math.round(o_scale.i_attackDamage));
  }
  return o_cloned;
}

function pointOnCircle(f_radius: number, f_angleDeg: number): IMapPoint {
  const f_rad = (f_angleDeg * Math.PI) / 180;
  return {
    f_x: Math.cos(f_rad) * f_radius,
    f_z: Math.sin(f_rad) * f_radius,
  };
}

function createCurvedOuterLane(o_start: IMapPoint, o_end: IMapPoint): IMapPoint[] {
  const f_midX = (o_start.f_x + o_end.f_x) * 0.5;
  const f_midZ = (o_start.f_z + o_end.f_z) * 0.5;
  const f_len = Math.hypot(f_midX, f_midZ) || 1;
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

  return [{ f_x: o_start.f_x, f_z: o_start.f_z }, o_ctrlA, o_ctrlB, { f_x: o_end.f_x, f_z: o_end.f_z }];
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
  return { f_x: a_points[0].f_x, f_z: a_points[0].f_z };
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
 * Pure geometric definition, JSON serialization, and spatial queries for the Cast & Run map.
 */
export class MapLayout {
  public readonly o_data: IMapLayoutData;
  private a_spawnPoints: unknown[];
  private a_cachedObstacles: IMapObstacle[] | null = null;

  public constructor(o_rng: SeededRandom) {
    const f_mapSize = 312;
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
      a_anchorAngles: [0, Math.PI * 0.65, -Math.PI * 0.65],
    };

    const o_blueBase: IBaseDefinition = {
      sid_team: 'sid_blue',
      text_name: 'Синие',
      o_position: o_bluePos,
      o_color: { f_r: 0.23, f_g: 0.51, f_b: 0.85 },
      f_facingAngle: Math.atan2(-o_bluePos.f_x, -o_bluePos.f_z),
      a_anchorAngles: [0, Math.PI * 0.65, -Math.PI * 0.65],
    };

    const o_greenBase: IBaseDefinition = {
      sid_team: 'sid_green',
      text_name: 'Зелёные',
      o_position: o_greenPos,
      o_color: { f_r: 0.23, f_g: 0.72, f_b: 0.36 },
      f_facingAngle: Math.atan2(-o_greenPos.f_x, -o_greenPos.f_z),
      a_anchorAngles: [0, Math.PI * 0.65, -Math.PI * 0.65],
    };

    const a_bases: readonly IBaseDefinition[] = [o_redBase, o_blueBase, o_greenBase];
    const o_centerPoint: IMapPoint = { f_x: 0, f_z: 0 };

    const a_outerRedBlue = createCurvedOuterLane(o_redBase.o_position, o_blueBase.o_position);
    const a_outerBlueGreen = createCurvedOuterLane(o_blueBase.o_position, o_greenBase.o_position);
    const a_outerGreenRed = createCurvedOuterLane(o_greenBase.o_position, o_redBase.o_position);

    const a_centerRed: IMapPoint[] = [{ ...o_redBase.o_position }, { ...o_centerPoint }];
    const a_centerBlue: IMapPoint[] = [{ ...o_blueBase.o_position }, { ...o_centerPoint }];
    const a_centerGreen: IMapPoint[] = [{ ...o_greenBase.o_position }, { ...o_centerPoint }];

    const a_defaultLanes: ILaneDefinition[] = [
      { sid_lane: 'red_blue', a_points: a_outerRedBlue, f_width: f_laneWidth },
      { sid_lane: 'blue_green', a_points: a_outerBlueGreen, f_width: f_laneWidth },
      { sid_lane: 'green_red', a_points: a_outerGreenRed, f_width: f_laneWidth },
      { sid_lane: 'red_center', a_points: a_centerRed, f_width: f_laneWidth },
      { sid_lane: 'blue_center', a_points: a_centerBlue, f_width: f_laneWidth },
      { sid_lane: 'green_center', a_points: a_centerGreen, f_width: f_laneWidth },
    ];

    const a_defaultTowers: ITowerDefinition[] = [];
    const pushOuterPair = (
      o_baseA: IBaseDefinition,
      o_baseB: IBaseDefinition,
      a_points: readonly IMapPoint[]
    ): void => {
      a_defaultTowers.push(
        { sid_team: o_baseA.sid_team, o_position: samplePolyline(a_points, 0.28), o_color: o_baseA.o_color },
        { sid_team: o_baseA.sid_team, o_position: samplePolyline(a_points, 0.40), o_color: o_baseA.o_color },
        { sid_team: o_baseB.sid_team, o_position: samplePolyline(a_points, 0.72), o_color: o_baseB.o_color },
        { sid_team: o_baseB.sid_team, o_position: samplePolyline(a_points, 0.60), o_color: o_baseB.o_color }
      );
    };

    pushOuterPair(o_redBase, o_blueBase, a_outerRedBlue);
    pushOuterPair(o_blueBase, o_greenBase, a_outerBlueGreen);
    pushOuterPair(o_greenBase, o_redBase, a_outerGreenRed);

    a_defaultTowers.push(
      { sid_team: o_redBase.sid_team, o_position: samplePolyline(a_centerRed, 0.38), o_color: o_redBase.o_color },
      { sid_team: o_blueBase.sid_team, o_position: samplePolyline(a_centerBlue, 0.38), o_color: o_blueBase.o_color },
      { sid_team: o_greenBase.sid_team, o_position: samplePolyline(a_centerGreen, 0.38), o_color: o_greenBase.o_color }
    );

    const a_defaultRiver: IMapPoint[] = [
      { f_x: -100, f_z: -18 },
      { f_x: -55, f_z: -5 },
      { f_x: -18, f_z: 14 },
      { f_x: 18, f_z: -10 },
      { f_x: 58, f_z: 10 },
      { f_x: 100, f_z: 28 },
    ];

    const a_defaultCamps: ICampDefinition[] = [
      { sid_camp: 'north_west_camp', o_position: { f_x: -26, f_z: 24 }, f_radius: 6.5 },
      { sid_camp: 'north_east_camp', o_position: { f_x: 26, f_z: 24 }, f_radius: 6.5 },
      { sid_camp: 'south_camp', o_position: { f_x: 0, f_z: -42 }, f_radius: 6.5 },
    ];

    const o_rawSaved = o_savedMap as Partial<IMapSaveData>;
    const has_savedData =
      Array.isArray(o_rawSaved.a_lanes) &&
      Array.isArray(o_rawSaved.a_riverPoints) &&
      Array.isArray(o_rawSaved.a_towers) &&
      Array.isArray(o_rawSaved.a_camps) &&
      Array.isArray(o_rawSaved.a_trees) &&
      Array.isArray(o_rawSaved.a_rocks);

    const o_centerPos = o_rawSaved.o_centerPosition
      ? { f_x: o_rawSaved.o_centerPosition.f_x, f_z: o_rawSaved.o_centerPosition.f_z }
      : { f_x: 0, f_z: 0 };

    if (Array.isArray(o_rawSaved.a_bases)) {
      for (const o_savedBase of o_rawSaved.a_bases) {
        const o_target = a_bases.find((o_b) => o_b.sid_team === o_savedBase.sid_team);
        if (o_target) {
          o_target.o_position = { f_x: o_savedBase.o_position.f_x, f_z: o_savedBase.o_position.f_z };
          o_target.f_facingAngle = Math.atan2(
            o_centerPos.f_x - o_target.o_position.f_x,
            o_centerPos.f_z - o_target.o_position.f_z
          );
          if (Array.isArray(o_savedBase.a_anchorAngles) && o_savedBase.a_anchorAngles.length === 3) {
            o_target.a_anchorAngles = [...o_savedBase.a_anchorAngles];
          }
          o_target.o_customScale = cloneScaleOverride(o_savedBase.o_customScale);
        }
      }
    }

    this.o_data = {
      f_mapSize,
      f_halfMap,
      f_baseRadius: f_baseStubRadius,
      f_baseStubRadius,
      f_centerRadius,
      o_centerPosition: o_centerPos,
      f_riverWidth,
      a_bases,
      a_lanes: has_savedData ? this.cloneLanes(o_rawSaved.a_lanes!) : a_defaultLanes,
      a_towers: has_savedData
        ? this.hydrateTowers(o_rawSaved.a_towers!, a_bases)
        : a_defaultTowers,
      a_riverPoints: has_savedData
        ? o_rawSaved.a_riverPoints!.map((o_pt) => ({ f_x: o_pt.f_x, f_z: o_pt.f_z }))
        : a_defaultRiver,
      a_riverSideWidths: Array.isArray(o_rawSaved.a_riverSideWidths)
        ? o_rawSaved.a_riverSideWidths.map((o_sw) => ({ ...o_sw }))
        : undefined,
      a_camps: has_savedData
        ? o_rawSaved.a_camps!.map((o_camp) => ({
            sid_camp: o_camp.sid_camp,
            o_position: { f_x: o_camp.o_position.f_x, f_z: o_camp.o_position.f_z },
            f_radius: o_camp.f_radius,
            a_edgeSectors: Array.isArray(o_camp.a_edgeSectors)
              ? o_camp.a_edgeSectors.map((o_sec) => ({ ...o_sec }))
              : undefined,
            o_customScale: cloneScaleOverride(o_camp.o_customScale),
          }))
        : a_defaultCamps,
      a_trees: has_savedData
        ? o_rawSaved.a_trees!.map((o_tree) => ({
            ...o_tree,
            o_customScale: cloneScaleOverride(o_tree.o_customScale),
          }))
        : [],
      a_rocks: has_savedData
        ? o_rawSaved.a_rocks!.map((o_rock) => ({
            ...o_rock,
            o_customScale: cloneScaleOverride(o_rock.o_customScale),
          }))
        : [],
      a_grass: Array.isArray(o_rawSaved.a_grass)
        ? o_rawSaved.a_grass.map((o_grass) => ({
            ...o_grass,
            o_customScale: cloneScaleOverride(o_grass.o_customScale),
          }))
        : [],
      o_objectScales: o_rawSaved.o_objectScales ? { ...o_rawSaved.o_objectScales } : undefined,
      o_heroConfig: cloneHeroConfig(o_rawSaved.o_heroConfig),
      o_footmanConfig: cloneFootmanConfig(o_rawSaved.o_footmanConfig),
      a_spells: hydrateSpells(o_rawSaved.a_spells),
      a_items: hydrateItems(o_rawSaved.a_items),
    };

    this.a_spawnPoints = Array.isArray(o_rawSaved.a_spawnPoints)
      ? o_rawSaved.a_spawnPoints
      : [];

    if (!has_savedData) {
      this.generateDefaultTreesAndRocks(o_rng);
    }
    if (!Array.isArray(o_rawSaved.a_grass)) {
      this.generateDefaultGrass(o_rng);
    }
    this.pruneOutsideCircle();
  }

  private pruneOutsideCircle(): void {
    const f_treeLimit = this.o_data.f_halfMap - 2.5;
    const f_rockLimit = this.o_data.f_halfMap - 2.2;
    const f_grassLimit = this.o_data.f_halfMap - 1.5;

    this.o_data.a_trees = this.o_data.a_trees.filter(
      (o_tree) => Math.hypot(o_tree.f_x, o_tree.f_z) <= f_treeLimit
    );
    this.o_data.a_rocks = this.o_data.a_rocks.filter(
      (o_rock) => Math.hypot(o_rock.f_x, o_rock.f_z) <= f_rockLimit
    );
    this.o_data.a_grass = this.o_data.a_grass.filter(
      (o_grass) => Math.hypot(o_grass.f_x, o_grass.f_z) <= f_grassLimit
    );
  }

  private cloneLanes(a_lanes: readonly ILaneDefinition[]): ILaneDefinition[] {
    return a_lanes.map((o_lane) => ({
      sid_lane: o_lane.sid_lane,
      f_width: o_lane.f_width,
      a_points: o_lane.a_points.map((o_pt) => ({ f_x: o_pt.f_x, f_z: o_pt.f_z })),
      a_sideWidths: o_lane.a_sideWidths ? o_lane.a_sideWidths.map((o_sw) => ({ ...o_sw })) : undefined,
    }));
  }

  private hydrateTowers(
    a_savedTowers: readonly {
      sid_team: string;
      sid_kind?: BuildingKind;
      o_position: IMapPoint;
      o_customScale?: IObjectScaleOverride;
    }[],
    a_bases: readonly IBaseDefinition[]
  ): ITowerDefinition[] {
    return a_savedTowers.map((o_tower) => ({
      sid_team: o_tower.sid_team,
      sid_kind: o_tower.sid_kind,
      o_position: { f_x: o_tower.o_position.f_x, f_z: o_tower.o_position.f_z },
      ...(o_tower.f_rotY !== undefined ? { f_rotY: o_tower.f_rotY } : {}),
      o_color: this.getTeamColor(o_tower.sid_team, a_bases),
      o_customScale: cloneScaleOverride(o_tower.o_customScale),
    }));
  }

  public getTeamColor(sid_team: string, a_bases: readonly IBaseDefinition[] = this.o_data.a_bases): IRgbColor {
    for (const o_base of a_bases) {
      if (o_base.sid_team === sid_team) {
        return o_base.o_color;
      }
    }
    return a_bases[0].o_color;
  }

  private generateDefaultTreesAndRocks(o_rng: SeededRandom): void {
    const f_halfMap = this.o_data.f_halfMap;

    let i_attempts = 0;
    while (this.o_data.a_trees.length < 560 && i_attempts < 4500) {
      i_attempts++;
      const f_x = o_rng.nextRange(-f_halfMap + 3, f_halfMap - 3);
      const f_z = o_rng.nextRange(-f_halfMap + 3, f_halfMap - 3);
      if (!this.isForestPocket(f_x, f_z) && o_rng.nextFloat() < 0.72) {
        continue;
      }
      if (this.isPointBlocked(f_x, f_z, 1.8)) {
        continue;
      }
      const f_scale = o_rng.nextRange(0.82, 1.35);
      this.o_data.a_trees.push({
        f_x,
        f_z,
        f_scale,
        f_scaleY: f_scale * o_rng.nextRange(0.92, 1.15),
        f_rotY: o_rng.nextRange(0, Math.PI * 2),
      });
    }

    i_attempts = 0;
    while (this.o_data.a_rocks.length < 240 && i_attempts < 2400) {
      i_attempts++;
      const f_x = o_rng.nextRange(-f_halfMap + 3, f_halfMap - 3);
      const f_z = o_rng.nextRange(-f_halfMap + 3, f_halfMap - 3);
      if (this.isPointBlocked(f_x, f_z, 0.9)) {
        continue;
      }
      this.o_data.a_rocks.push({
        f_x,
        f_z,
        f_scaleX: o_rng.nextRange(0.7, 1.7),
        f_scaleY: o_rng.nextRange(0.45, 0.95),
        f_scaleZ: o_rng.nextRange(0.7, 1.7),
        f_rotY: o_rng.nextRange(0, Math.PI * 2),
      });
    }
  }

  private generateDefaultGrass(o_rng: SeededRandom): void {
    const f_halfMap = this.o_data.f_halfMap;
    let i_attempts = 0;
    while (this.o_data.a_grass.length < 2400 && i_attempts < 8000) {
      i_attempts++;
      const f_x = o_rng.nextRange(-f_halfMap + 2, f_halfMap - 2);
      const f_z = o_rng.nextRange(-f_halfMap + 2, f_halfMap - 2);
      if (this.isPointBlocked(f_x, f_z, 0.3)) {
        continue;
      }
      this.o_data.a_grass.push({
        f_x,
        f_z,
        f_widthScale: o_rng.nextRange(0.75, 1.45),
        f_heightScale: o_rng.nextRange(0.7, 1.35),
        f_rotY: o_rng.nextRange(0, Math.PI * 2),
      });
    }
  }

  public pruneBlockedDecorations(): { has_grass: boolean; has_trees: boolean; has_rocks: boolean } {
    const i_grassBefore = this.o_data.a_grass.length;
    this.o_data.a_grass = this.o_data.a_grass.filter(
      (o_grass) => !this.isPointBlocked(o_grass.f_x, o_grass.f_z, 0.3)
    );

    const i_treesBefore = this.o_data.a_trees.length;
    this.o_data.a_trees = this.o_data.a_trees.filter(
      (o_tree) => !this.isPointBlocked(o_tree.f_x, o_tree.f_z, 1.2)
    );

    const i_rocksBefore = this.o_data.a_rocks.length;
    this.o_data.a_rocks = this.o_data.a_rocks.filter(
      (o_rock) => !this.isPointBlocked(o_rock.f_x, o_rock.f_z, 0.6)
    );

    return {
      has_grass: this.o_data.a_grass.length !== i_grassBefore,
      has_trees: this.o_data.a_trees.length !== i_treesBefore,
      has_rocks: this.o_data.a_rocks.length !== i_rocksBefore,
    };
  }

  public toSaveData(): IMapSaveData {
    return {
      o_centerPosition: {
        f_x: Number(this.o_data.o_centerPosition.f_x.toFixed(2)),
        f_z: Number(this.o_data.o_centerPosition.f_z.toFixed(2)),
      },
      a_bases: this.o_data.a_bases.map((o_base) => ({
        sid_team: o_base.sid_team,
        o_position: {
          f_x: Number(o_base.o_position.f_x.toFixed(2)),
          f_z: Number(o_base.o_position.f_z.toFixed(2)),
        },
        a_anchorAngles: o_base.a_anchorAngles.map((f_ang) => Number(f_ang.toFixed(4))),
        o_customScale: cloneScaleOverride(o_base.o_customScale),
      })),
      a_lanes: this.cloneLanes(this.o_data.a_lanes),
      a_riverPoints: this.o_data.a_riverPoints.map((o_pt) => ({
        f_x: Number(o_pt.f_x.toFixed(2)),
        f_z: Number(o_pt.f_z.toFixed(2)),
      })),
      a_riverSideWidths: this.o_data.a_riverSideWidths
        ? this.o_data.a_riverSideWidths.map((o_sw) => ({
            f_left: Number(o_sw.f_left.toFixed(2)),
            f_right: Number(o_sw.f_right.toFixed(2)),
          }))
        : undefined,
      a_towers: this.o_data.a_towers.map((o_tower) => ({
        sid_team: o_tower.sid_team,
        ...(o_tower.sid_kind ? { sid_kind: o_tower.sid_kind } : {}),
        o_position: {
          f_x: Number(o_tower.o_position.f_x.toFixed(2)),
          f_z: Number(o_tower.o_position.f_z.toFixed(2)),
        },
        ...(o_tower.f_rotY ? { f_rotY: Number(o_tower.f_rotY.toFixed(4)) } : {}),
        o_customScale: cloneScaleOverride(o_tower.o_customScale),
      })),
      a_camps: this.o_data.a_camps.map((o_camp) => ({
        sid_camp: o_camp.sid_camp,
        o_position: {
          f_x: Number(o_camp.o_position.f_x.toFixed(2)),
          f_z: Number(o_camp.o_position.f_z.toFixed(2)),
        },
        f_radius: o_camp.f_radius,
        a_edgeSectors: o_camp.a_edgeSectors
          ? o_camp.a_edgeSectors.map((o_sec) => ({
              f_angleA: Number(o_sec.f_angleA.toFixed(4)),
              f_angleB: Number(o_sec.f_angleB.toFixed(4)),
              f_radius: Number(o_sec.f_radius.toFixed(2)),
            }))
          : undefined,
        o_customScale: cloneScaleOverride(o_camp.o_customScale),
      })),
      a_trees: this.o_data.a_trees.map((o_tree) => ({
        f_x: Number(o_tree.f_x.toFixed(2)),
        f_z: Number(o_tree.f_z.toFixed(2)),
        f_scale: Number(o_tree.f_scale.toFixed(3)),
        f_scaleY: Number(o_tree.f_scaleY.toFixed(3)),
        f_rotY: Number(o_tree.f_rotY.toFixed(3)),
        o_customScale: cloneScaleOverride(o_tree.o_customScale),
      })),
      a_rocks: this.o_data.a_rocks.map((o_rock) => ({
        f_x: Number(o_rock.f_x.toFixed(2)),
        f_z: Number(o_rock.f_z.toFixed(2)),
        f_scaleX: Number(o_rock.f_scaleX.toFixed(3)),
        f_scaleY: Number(o_rock.f_scaleY.toFixed(3)),
        f_scaleZ: Number(o_rock.f_scaleZ.toFixed(3)),
        f_rotY: Number(o_rock.f_rotY.toFixed(3)),
        o_customScale: cloneScaleOverride(o_rock.o_customScale),
      })),
      a_grass: this.o_data.a_grass.map((o_grass) => ({
        f_x: Number(o_grass.f_x.toFixed(2)),
        f_z: Number(o_grass.f_z.toFixed(2)),
        f_widthScale: Number(o_grass.f_widthScale.toFixed(3)),
        f_heightScale: Number(o_grass.f_heightScale.toFixed(3)),
        f_rotY: Number(o_grass.f_rotY.toFixed(3)),
        o_customScale: cloneScaleOverride(o_grass.o_customScale),
      })),
      o_objectScales: this.o_data.o_objectScales,
      o_heroConfig: cloneHeroConfig(this.o_data.o_heroConfig),
      o_footmanConfig: cloneFootmanConfig(this.o_data.o_footmanConfig),
      a_spells: this.o_data.a_spells.map((o_spell) => cloneSpell(o_spell)),
      a_items: this.o_data.a_items.map((o_item) => cloneItem(o_item)),
      a_spawnPoints: this.a_spawnPoints.length > 0 ? this.a_spawnPoints : undefined,
    };
  }

  public getSpawnPoints(): unknown[] {
    return this.a_spawnPoints;
  }

  public setSpawnPoints(a_spawnPoints: unknown[]): void {
    this.a_spawnPoints = a_spawnPoints;
  }

  public invalidateObstacleCache(): void {
    this.a_cachedObstacles = null;
  }

  public getImpassableObstacles(): IMapObstacle[] {
    if (this.a_cachedObstacles) {
      return this.a_cachedObstacles;
    }
    const a_obstacles: IMapObstacle[] = [];
    const o_scales = this.o_data.o_objectScales;

    const collect = (
      sid_cat: string,
      f_baseRadius: number,
      a_items: readonly {
        f_x?: number;
        f_z?: number;
        o_position?: IMapPoint;
        o_customScale?: IObjectScaleOverride;
      }[]
    ): void => {
      const o_cat = sid_cat === 'towers' ? (o_scales?.o_tower ?? o_scales?.[sid_cat]) : o_scales?.[sid_cat];
      const f_catW = o_cat?.f_width ?? 1.0;
      const is_catImpassable = o_cat?.is_impassable ?? false;

      for (const o_item of a_items) {
        const is_impassable = o_item.o_customScale?.is_impassable ?? is_catImpassable;
        if (!is_impassable) {
          continue;
        }
        const f_x = o_item.o_position?.f_x ?? o_item.f_x;
        const f_z = o_item.o_position?.f_z ?? o_item.f_z;
        if (f_x === undefined || f_z === undefined) {
          continue;
        }
        const f_w = o_item.o_customScale?.f_width ?? f_catW;
        const f_radius = o_item.o_customScale?.f_collisionRadius ?? o_cat?.f_collisionRadius ?? f_baseRadius * f_w;
        a_obstacles.push({
          f_x,
          f_z,
          f_radius,
        });
      }
    };

    collect('trees', 1.1, this.o_data.a_trees);
    collect('rocks', 1.2, this.o_data.a_rocks);
    collect(
      'towers',
      2.2,
      this.o_data.a_towers.filter((o_tower) => o_tower.sid_kind !== 'focusar')
    );
    const o_focusarCat = o_scales?.o_focusar;
    const f_focusarCatW = o_focusarCat?.f_width ?? 1.0;
    const is_focusarCatImpassable = o_focusarCat?.is_impassable ?? true;
    for (const o_tower of this.o_data.a_towers) {
      if (o_tower.sid_kind !== 'focusar') {
        continue;
      }
      const is_impassable = o_tower.o_customScale?.is_impassable ?? is_focusarCatImpassable;
      if (!is_impassable) {
        continue;
      }
      const f_w = o_tower.o_customScale?.f_width ?? f_focusarCatW;
      const f_radius =
        o_tower.o_customScale?.f_collisionRadius ?? o_focusarCat?.f_collisionRadius ?? 2.6 * f_w;
      a_obstacles.push({
        f_x: o_tower.o_position.f_x,
        f_z: o_tower.o_position.f_z,
        f_radius,
      });
    }
    collect('camps', 2.4, this.o_data.a_camps);
    collect('bases', 6.5, this.o_data.a_bases);
    collect('grass', 0.6, this.o_data.a_grass);

    this.a_cachedObstacles = a_obstacles;
    return a_obstacles;
  }

  public isPointBlocked(f_x: number, f_z: number, f_margin: number): boolean {
    const f_edgeLimit = this.o_data.f_halfMap - f_margin - 1.5;
    if (Math.hypot(f_x, f_z) > f_edgeLimit) {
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

  public isForestPocket(f_x: number, f_z: number): boolean {
    const f_distCenter = Math.hypot(f_x, f_z);
    if (f_distCenter > 16 && f_distCenter < 68) {
      return true;
    }
    return f_distCenter > 82;
  }
}
