import { Engine } from '@babylonjs/core/Engines/engine';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Scene } from '@babylonjs/core/scene';
import { IMapLayoutData, IMapPoint, ISideWidths } from './MapLayout';

interface IPolylineNode {
  f_x: number;
  f_z: number;
  f_left: number;
  f_right: number;
}

function hashCell(i_x: number, i_y: number): number {
  let i_h = (i_x * 374761393 + i_y * 668265263) | 0;
  i_h = Math.imul(i_h ^ (i_h >>> 13), 1274126177);
  i_h = i_h ^ (i_h >>> 16);
  return (i_h >>> 0) / 4294967295;
}

function valueNoise(f_x: number, f_y: number): number {
  const i_x = Math.floor(f_x);
  const i_y = Math.floor(f_y);
  const f_tx = f_x - i_x;
  const f_ty = f_y - i_y;
  const f_sx = f_tx * f_tx * (3 - 2 * f_tx);
  const f_sy = f_ty * f_ty * (3 - 2 * f_ty);

  const f_vAA = hashCell(i_x, i_y);
  const f_vBA = hashCell(i_x + 1, i_y);
  const f_vAB = hashCell(i_x, i_y + 1);
  const f_vBB = hashCell(i_x + 1, i_y + 1);

  const f_top = f_vAA + (f_vBA - f_vAA) * f_sx;
  const f_bot = f_vAB + (f_vBB - f_vAB) * f_sx;
  return f_top + (f_bot - f_top) * f_sy;
}

function smoothLanePolyline(
  a_points: readonly IMapPoint[],
  f_defaultHalf: number,
  a_sideWidths: readonly ISideWidths[] | undefined
): IPolylineNode[] {
  let a_curr: IPolylineNode[] = a_points.map((o_pt, i_idx) => ({
    f_x: o_pt.f_x,
    f_z: o_pt.f_z,
    f_left: a_sideWidths && i_idx < a_sideWidths.length ? a_sideWidths[i_idx].f_left : f_defaultHalf,
    f_right: a_sideWidths && i_idx < a_sideWidths.length ? a_sideWidths[i_idx].f_right : f_defaultHalf,
  }));

  for (let i_pass = 0; i_pass < 2; i_pass++) {
    if (a_curr.length < 3) {
      break;
    }
    const a_next: IPolylineNode[] = [a_curr[0]];
    for (let i_idx = 0; i_idx < a_curr.length - 1; i_idx++) {
      const o_a = a_curr[i_idx];
      const o_b = a_curr[i_idx + 1];
      if (i_idx > 0) {
        a_next.push({
          f_x: o_a.f_x * 0.75 + o_b.f_x * 0.25,
          f_z: o_a.f_z * 0.75 + o_b.f_z * 0.25,
          f_left: o_a.f_left * 0.75 + o_b.f_left * 0.25,
          f_right: o_a.f_right * 0.75 + o_b.f_right * 0.25,
        });
      }
      if (i_idx < a_curr.length - 2) {
        a_next.push({
          f_x: o_a.f_x * 0.25 + o_b.f_x * 0.75,
          f_z: o_a.f_z * 0.25 + o_b.f_z * 0.75,
          f_left: o_a.f_left * 0.25 + o_b.f_left * 0.75,
          f_right: o_a.f_right * 0.25 + o_b.f_right * 0.75,
        });
      }
    }
    a_next.push(a_curr[a_curr.length - 1]);
    a_curr = a_next;
  }
  return a_curr;
}

/**
 * Generates and updates an RGBA terrain splatmap:
 * R = grass, G = road, B = trampled dirt, A = forest floor (under trees)
 * directly from MapLayout data with organic noisy borders.
 */
export class TerrainSplatmapGenerator {
  private readonly i_size: number;
  private readonly o_texture: RawTexture;
  private readonly a_splatBytes: Uint8Array;
  private readonly o_roadCanvas: HTMLCanvasElement;
  private readonly o_dirtCanvas: HTMLCanvasElement;
  private readonly o_forestCanvas: HTMLCanvasElement;
  private readonly a_noiseField: Float32Array;
  private a_cachedRoadData: Uint8ClampedArray | null;
  private a_cachedDirtData: Uint8ClampedArray | null;

  public constructor(o_scene: Scene, i_size = 512) {
    this.i_size = i_size;
    this.a_splatBytes = new Uint8Array(i_size * i_size * 4);
    this.o_texture = new RawTexture(
      this.a_splatBytes,
      i_size,
      i_size,
      Engine.TEXTUREFORMAT_RGBA,
      o_scene,
      false,
      true,
      Texture.BILINEAR_SAMPLINGMODE
    );
    this.o_texture.name = 'terrain_splatmap_tex';
    this.o_texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    this.o_texture.wrapV = Texture.CLAMP_ADDRESSMODE;

    this.o_roadCanvas = document.createElement('canvas');
    this.o_roadCanvas.width = i_size;
    this.o_roadCanvas.height = i_size;

    this.o_dirtCanvas = document.createElement('canvas');
    this.o_dirtCanvas.width = i_size;
    this.o_dirtCanvas.height = i_size;

    this.o_forestCanvas = document.createElement('canvas');
    this.o_forestCanvas.width = i_size;
    this.o_forestCanvas.height = i_size;
    this.a_cachedRoadData = null;
    this.a_cachedDirtData = null;

    // Precompute multi-octave organic border noise once for fast live updates.
    this.a_noiseField = new Float32Array(i_size * i_size);
    for (let i_y = 0; i_y < i_size; i_y++) {
      for (let i_x = 0; i_x < i_size; i_x++) {
        const f_u = i_x / i_size;
        const f_v = i_y / i_size;
        const f_n =
          valueNoise(f_u * 26, f_v * 26) * 0.55 +
          valueNoise(f_u * 62, f_v * 62) * 0.30 +
          valueNoise(f_u * 130, f_v * 130) * 0.15;
        this.a_noiseField[i_y * i_size + i_x] = f_n;
      }
    }
  }

  public getTexture(): RawTexture {
    return this.o_texture;
  }

  public update(o_layout: IMapLayoutData): void {
    const i_size = this.i_size;
    const f_mapSize = o_layout.f_mapSize;
    const f_halfMap = o_layout.f_halfMap;
    const f_worldToPx = i_size / f_mapSize;

    const toPxX = (f_wx: number): number => (f_wx + f_halfMap) * f_worldToPx;
    const toPxY = (f_wz: number): number => (f_halfMap - f_wz) * f_worldToPx;

    // 1. Render road mask (lanes + subtle edge feather).
    const o_roadCtx = this.o_roadCanvas.getContext('2d', { willReadFrequently: true });
    if (o_roadCtx) {
      o_roadCtx.clearRect(0, 0, i_size, i_size);
      o_roadCtx.fillStyle = '#ffffff';
      o_roadCtx.filter = `blur(${Math.max(2, f_worldToPx * 1.4).toFixed(1)}px)`;

      for (const o_lane of o_layout.a_lanes) {
        const a_nodes = smoothLanePolyline(o_lane.a_points, o_lane.f_width * 0.5, o_lane.a_sideWidths);
        if (a_nodes.length < 2) {
          continue;
        }
        this.fillRibbonPolygon(o_roadCtx, a_nodes, toPxX, toPxY);
      }

      const f_cx = toPxX(o_layout.o_centerPosition.f_x);
      const f_cy = toPxY(o_layout.o_centerPosition.f_z);
      o_roadCtx.beginPath();
      o_roadCtx.arc(f_cx, f_cy, (o_layout.f_centerRadius + 2.5) * f_worldToPx, 0, Math.PI * 2);
      o_roadCtx.fill();
      o_roadCtx.filter = 'none';
    }

    // 2. Render trampled dirt mask (bases, center crossroads, and slight wear around towers).
    const o_dirtCtx = this.o_dirtCanvas.getContext('2d', { willReadFrequently: true });
    if (o_dirtCtx) {
      o_dirtCtx.clearRect(0, 0, i_size, i_size);
      o_dirtCtx.fillStyle = '#ffffff';
      o_dirtCtx.filter = `blur(${Math.max(3, f_worldToPx * 2.1).toFixed(1)}px)`;

      o_dirtCtx.beginPath();
      const f_catBaseW = o_layout.o_objectScales?.bases?.f_width ?? 1.0;
      for (const o_base of o_layout.a_bases) {
        const f_w = o_base.o_customScale?.f_width ?? f_catBaseW;
        const f_bx = toPxX(o_base.o_position.f_x);
        const f_by = toPxY(o_base.o_position.f_z);
        const f_br = o_layout.f_baseStubRadius * f_w * f_worldToPx;
        o_dirtCtx.moveTo(f_bx + f_br, f_by);
        o_dirtCtx.arc(f_bx, f_by, f_br, 0, Math.PI * 2);
      }

      const f_cx = toPxX(o_layout.o_centerPosition.f_x);
      const f_cy = toPxY(o_layout.o_centerPosition.f_z);
      const f_cr = o_layout.f_centerRadius * 0.92 * f_worldToPx;
      o_dirtCtx.moveTo(f_cx + f_cr, f_cy);
      o_dirtCtx.arc(f_cx, f_cy, f_cr, 0, Math.PI * 2);
      o_dirtCtx.fill();

      o_dirtCtx.globalAlpha = 0.65;
      o_dirtCtx.beginPath();
      const f_catTowerW = o_layout.o_objectScales?.towers?.f_width ?? 1.0;
      for (const o_tower of o_layout.a_towers) {
        const f_tw = o_tower.o_customScale?.f_width ?? f_catTowerW;
        const f_tx = toPxX(o_tower.o_position.f_x);
        const f_ty = toPxY(o_tower.o_position.f_z);
        const f_tr = 2.3 * f_tw * f_worldToPx;
        o_dirtCtx.moveTo(f_tx + f_tr, f_ty);
        o_dirtCtx.arc(f_tx, f_ty, f_tr, 0, Math.PI * 2);
      }
      o_dirtCtx.fill();
      o_dirtCtx.globalAlpha = 1.0;
      o_dirtCtx.filter = 'none';
    }

    // 3. Render forest floor mask underneath every tree in a single compound path (1 blur pass).
    const a_forest = this.renderForestMask(o_layout);

    // 4. Combine masks with organic border noise into raw RGBA bytes (no premultiplied alpha).
    const o_roadImg = o_roadCtx?.getImageData(0, 0, i_size, i_size);
    const o_dirtImg = o_dirtCtx?.getImageData(0, 0, i_size, i_size);
    this.a_cachedRoadData = o_roadImg ? o_roadImg.data : null;
    this.a_cachedDirtData = o_dirtImg ? o_dirtImg.data : null;

    this.composeSplatBytes(this.a_cachedRoadData, this.a_cachedDirtData, a_forest);
    this.o_texture.update(this.a_splatBytes);
  }

  /**
   * Fast path when only tree turf radii or tree positions/widths changed:
   * reuses cached road & dirt masks and runs a single compound-path blur for forest floor.
   */
  public updateForestFloorOnly(o_layout: IMapLayoutData): void {
    if (!this.a_cachedRoadData || !this.a_cachedDirtData) {
      this.update(o_layout);
      return;
    }
    const a_forest = this.renderForestMask(o_layout);
    this.composeSplatBytes(this.a_cachedRoadData, this.a_cachedDirtData, a_forest);
    this.o_texture.update(this.a_splatBytes);
  }

  private renderForestMask(o_layout: IMapLayoutData): Uint8ClampedArray | null {
    const i_size = this.i_size;
    const f_halfMap = o_layout.f_halfMap;
    const f_worldToPx = i_size / o_layout.f_mapSize;

    const o_forestCtx = this.o_forestCanvas.getContext('2d', { willReadFrequently: true });
    if (!o_forestCtx) {
      return null;
    }

    o_forestCtx.clearRect(0, 0, i_size, i_size);
    o_forestCtx.fillStyle = '#ffffff';
    o_forestCtx.filter = `blur(${Math.max(2, f_worldToPx * 1.6).toFixed(1)}px)`;
    o_forestCtx.beginPath();

    const f_catTurfRadius = o_layout.o_objectScales?.trees?.f_turfRadius ?? 1.0;
    for (const o_tree of o_layout.a_trees) {
      const f_turfRadius = o_tree.o_customScale?.f_turfRadius ?? f_catTurfRadius;
      if (f_turfRadius <= 0.01) {
        continue;
      }
      const f_tx = (o_tree.f_x + f_halfMap) * f_worldToPx;
      const f_ty = (f_halfMap - o_tree.f_z) * f_worldToPx;
      const f_tr = 3.1 * o_tree.f_scale * f_turfRadius * f_worldToPx;
      o_forestCtx.moveTo(f_tx + f_tr, f_ty);
      o_forestCtx.arc(f_tx, f_ty, f_tr, 0, Math.PI * 2);
    }
    o_forestCtx.fill();
    o_forestCtx.filter = 'none';

    return o_forestCtx.getImageData(0, 0, i_size, i_size).data;
  }

  private composeSplatBytes(
    a_road: Uint8ClampedArray | null,
    a_dirt: Uint8ClampedArray | null,
    a_forest: Uint8ClampedArray | null
  ): void {
    const a_out = this.a_splatBytes;
    const a_noise = this.a_noiseField;
    const i_total = this.i_size * this.i_size;

    for (let i_px = 0; i_px < i_total; i_px++) {
      const i_off = i_px * 4;
      const f_rawRoad = a_road ? a_road[i_off + 3] / 255 : 0;
      const f_rawDirt = a_dirt ? a_dirt[i_off + 3] / 255 : 0;
      const f_rawForest = a_forest ? a_forest[i_off + 3] / 255 : 0;
      const f_noise = a_noise[i_px];

      const f_edgeWarp = (f_noise - 0.5) * 0.52;
      const f_dirt = Math.min(
        1,
        Math.max(0, (f_rawDirt + f_edgeWarp * (1 - Math.abs(f_rawDirt * 2 - 1))) * 1.15 - 0.08)
      );
      const f_roadBase = Math.min(
        1,
        Math.max(0, (f_rawRoad + f_edgeWarp * (1 - Math.abs(f_rawRoad * 2 - 1))) * 1.15 - 0.08)
      );
      const f_forestBase = Math.min(
        1,
        Math.max(0, (f_rawForest + f_edgeWarp * (1 - Math.abs(f_rawForest * 2 - 1))) * 1.15 - 0.06)
      );

      // Priority: trampled dirt > road > forest floor > grass.
      const f_wDirt = f_dirt;
      const f_remAfterDirt = 1 - f_wDirt;
      const f_wRoad = f_roadBase * f_remAfterDirt;
      const f_remAfterRoad = f_remAfterDirt - f_wRoad;
      const f_wForest = f_forestBase * f_remAfterRoad;
      const f_wGrass = Math.max(0, f_remAfterRoad - f_wForest);

      a_out[i_off] = Math.round(f_wGrass * 255);
      a_out[i_off + 1] = Math.round(f_wRoad * 255);
      a_out[i_off + 2] = Math.round(f_wDirt * 255);
      a_out[i_off + 3] = Math.round(f_wForest * 255);
    }
  }

  private fillRibbonPolygon(
    o_ctx: CanvasRenderingContext2D,
    a_nodes: readonly IPolylineNode[],
    fn_toPxX: (f_wx: number) => number,
    fn_toPxY: (f_wz: number) => number
  ): void {
    const a_leftX: number[] = [];
    const a_leftY: number[] = [];
    const a_rightX: number[] = [];
    const a_rightY: number[] = [];

    for (let i_idx = 0; i_idx < a_nodes.length; i_idx++) {
      const o_curr = a_nodes[i_idx];
      const o_prev = a_nodes[Math.max(0, i_idx - 1)];
      const o_next = a_nodes[Math.min(a_nodes.length - 1, i_idx + 1)];

      let f_tx = o_next.f_x - o_prev.f_x;
      let f_tz = o_next.f_z - o_prev.f_z;
      const f_len = Math.hypot(f_tx, f_tz);
      if (f_len > 0.0001) {
        f_tx /= f_len;
        f_tz /= f_len;
      } else {
        f_tx = 1;
        f_tz = 0;
      }

      const f_nx = -f_tz;
      const f_nz = f_tx;

      a_leftX.push(fn_toPxX(o_curr.f_x + f_nx * o_curr.f_left));
      a_leftY.push(fn_toPxY(o_curr.f_z + f_nz * o_curr.f_left));
      a_rightX.push(fn_toPxX(o_curr.f_x - f_nx * o_curr.f_right));
      a_rightY.push(fn_toPxY(o_curr.f_z - f_nz * o_curr.f_right));
    }

    o_ctx.beginPath();
    o_ctx.moveTo(a_leftX[0], a_leftY[0]);
    for (let i_idx = 1; i_idx < a_leftX.length; i_idx++) {
      o_ctx.lineTo(a_leftX[i_idx], a_leftY[i_idx]);
    }
    for (let i_idx = a_rightX.length - 1; i_idx >= 0; i_idx--) {
      o_ctx.lineTo(a_rightX[i_idx], a_rightY[i_idx]);
    }
    o_ctx.closePath();
    o_ctx.fill();
  }
}
