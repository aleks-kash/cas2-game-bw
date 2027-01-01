import {
  Color3,
  DynamicTexture,
  Engine,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Texture,
  Vector3,
  VertexData,
} from '@babylonjs/core';
import { SpellVisualKind } from './MapLayout';
import { SpellProjectileRenderer } from './SpellProjectileRenderer';

export interface IWorldTrailPoint {
  f_x: number;
  f_y: number;
  f_z: number;
  f_age: number;
  f_maxAge: number;
}

export interface IRenderedSpellProjectile {
  sid_visual: SpellVisualKind;
  f_x: number;
  f_y: number;
  f_z: number;
  f_scale: number;
  is_impacted?: boolean;
  f_impactProgress?: number;
  a_trail: readonly IWorldTrailPoint[];
}

interface IVisualTrailStyle {
  readonly f_r: number;
  readonly f_g: number;
  readonly f_b: number;
  readonly f_worldHalfWidth: number;
  readonly f_headWorldSize: number;
}

const I_SPRITE_TEX_SIZE = 128;

/**
 * Renders 3D battle projectiles, impact bursts, and world-space trails directly inside
 * the Babylon.js scene so opaque 3D geometry (tower roofs, walls, trees) occludes them
 * via the GPU depth buffer.
 */
export class SpellProjectileOverlayRenderer {
  private readonly o_scene: Scene;
  private readonly o_sharedRenderer: SpellProjectileRenderer;
  private readonly o_headMatCache = new Map<SpellVisualKind, StandardMaterial>();
  private readonly o_impactMatCache = new Map<SpellVisualKind, StandardMaterial>();
  private readonly a_headPool: Mesh[] = [];
  private readonly a_impactPool: Mesh[] = [];
  private readonly o_trailMesh: Mesh;
  private readonly o_trailMat: StandardMaterial;
  private readonly o_tmpDir = new Vector3();
  private readonly o_tmpToCam = new Vector3();
  private readonly o_tmpSide = new Vector3();

  public constructor(o_scene: Scene) {
    this.o_scene = o_scene;
    this.o_sharedRenderer = new SpellProjectileRenderer();

    this.o_trailMat = new StandardMaterial('projectile_trail_mat', o_scene);
    this.o_trailMat.emissiveColor = Color3.White();
    this.o_trailMat.diffuseColor = Color3.Black();
    this.o_trailMat.specularColor = Color3.Black();
    this.o_trailMat.disableLighting = true;
    this.o_trailMat.backFaceCulling = false;
    this.o_trailMat.disableDepthWrite = true;
    this.o_trailMat.alphaMode = Engine.ALPHA_COMBINE;

    this.o_trailMesh = new Mesh('projectile_trails_batch', o_scene);
    this.o_trailMesh.material = this.o_trailMat;
    this.o_trailMesh.isPickable = false;
    this.o_trailMesh.receiveShadows = false;
    this.o_trailMesh.hasVertexAlpha = true;
    this.o_trailMesh.alwaysSelectAsActiveMesh = true;
    this.o_trailMesh.alphaIndex = 0;
    this.o_trailMesh.setEnabled(false);
  }

  public render(_f_dt: number, a_projectiles: readonly IRenderedSpellProjectile[]): void {
    const o_camera = this.o_scene.activeCamera;
    if (!o_camera || a_projectiles.length === 0) {
      this.hideUnusedPoolMeshes(0, 0);
      this.o_trailMesh.setEnabled(false);
      return;
    }

    const o_camPos = o_camera.globalPosition;
    const a_positions: number[] = [];
    const a_colors: number[] = [];
    const a_indices: number[] = [];

    let i_headUsed = 0;
    let i_impactUsed = 0;

    for (const o_proj of a_projectiles) {
      const o_style = this.getTrailStyle(o_proj.sid_visual);

      if (o_proj.a_trail.length >= 2) {
        // Outer dark contour ribbon first, then inner misty ribbon on top (1 draw call total).
        this.appendTrailRibbon(
          o_proj.a_trail,
          {
            f_r: 0.08,
            f_g: 0.11,
            f_b: 0.15,
            f_worldHalfWidth: o_style.f_worldHalfWidth * 1.7,
            f_headWorldSize: o_style.f_headWorldSize,
          },
          o_proj.f_scale,
          o_camPos,
          0.42,
          a_positions,
          a_colors,
          a_indices
        );
        this.appendTrailRibbon(
          o_proj.a_trail,
          o_style,
          o_proj.f_scale,
          o_camPos,
          0.48,
          a_positions,
          a_colors,
          a_indices
        );
      }

      if (o_proj.is_impacted) {
        const f_progress = Math.max(0, Math.min(1, o_proj.f_impactProgress ?? 0));
        const f_alpha = Math.max(0, 1 - f_progress);
        if (f_alpha > 0.02) {
          const o_impactMesh = this.getPooledImpactMesh(i_impactUsed);
          i_impactUsed += 1;
          o_impactMesh.material = this.getOrCreateImpactMaterial(o_proj.sid_visual);
          o_impactMesh.position.set(o_proj.f_x, o_proj.f_y, o_proj.f_z);
          const f_size = (0.7 + f_progress * 2.1) * o_proj.f_scale;
          o_impactMesh.scaling.set(f_size, f_size, 1);
          o_impactMesh.visibility = f_alpha;
          o_impactMesh.setEnabled(true);
        }
        continue;
      }

      const o_headMesh = this.getPooledHeadMesh(i_headUsed);
      i_headUsed += 1;
      o_headMesh.material = this.getOrCreateHeadMaterial(o_proj.sid_visual);
      o_headMesh.position.set(o_proj.f_x, o_proj.f_y, o_proj.f_z);
      const f_headSize = o_style.f_headWorldSize * o_proj.f_scale;
      o_headMesh.scaling.set(f_headSize, f_headSize, 1);
      o_headMesh.visibility = 1;
      o_headMesh.setEnabled(true);
    }

    this.hideUnusedPoolMeshes(i_headUsed, i_impactUsed);

    if (a_indices.length === 0) {
      this.o_trailMesh.setEnabled(false);
      return;
    }

    const o_vertexData = new VertexData();
    o_vertexData.positions = a_positions;
    o_vertexData.colors = a_colors;
    o_vertexData.indices = a_indices;
    o_vertexData.applyToMesh(this.o_trailMesh, true);
    this.o_trailMesh.setEnabled(true);
  }

  public dispose(): void {
    this.o_trailMesh.dispose(false, false);
    this.o_trailMat.dispose(false, true);

    for (const o_mesh of this.a_headPool) {
      o_mesh.dispose(false, false);
    }
    this.a_headPool.length = 0;

    for (const o_mesh of this.a_impactPool) {
      o_mesh.dispose(false, false);
    }
    this.a_impactPool.length = 0;

    for (const o_mat of this.o_headMatCache.values()) {
      o_mat.dispose(false, true);
    }
    this.o_headMatCache.clear();

    for (const o_mat of this.o_impactMatCache.values()) {
      o_mat.dispose(false, true);
    }
    this.o_impactMatCache.clear();
  }

  private appendTrailRibbon(
    a_trail: readonly IWorldTrailPoint[],
    o_style: IVisualTrailStyle,
    f_scale: number,
    o_camPos: Vector3,
    f_maxAlpha: number,
    a_positions: number[],
    a_colors: number[],
    a_indices: number[]
  ): void {
    const i_count = a_trail.length;
    const i_baseVertex = a_positions.length / 3;
    let i_emittedPoints = 0;

    for (let i_idx = 0; i_idx < i_count; i_idx += 1) {
      const o_curr = a_trail[i_idx];
      const o_prev = i_idx > 0 ? a_trail[i_idx - 1] : o_curr;
      const o_next = i_idx < i_count - 1 ? a_trail[i_idx + 1] : o_curr;

      this.o_tmpDir.set(o_next.f_x - o_prev.f_x, o_next.f_y - o_prev.f_y, o_next.f_z - o_prev.f_z);
      if (this.o_tmpDir.lengthSquared() < 0.00001) {
        this.o_tmpDir.set(0, 1, 0);
      } else {
        this.o_tmpDir.normalize();
      }

      this.o_tmpToCam.set(
        o_camPos.x - o_curr.f_x,
        o_camPos.y - o_curr.f_y,
        o_camPos.z - o_curr.f_z
      );
      Vector3.CrossToRef(this.o_tmpDir, this.o_tmpToCam, this.o_tmpSide);
      if (this.o_tmpSide.lengthSquared() < 0.00001) {
        this.o_tmpSide.set(1, 0, 0);
      } else {
        this.o_tmpSide.normalize();
      }

      const f_lifeRatio = Math.max(0, 1 - o_curr.f_age / Math.max(0.01, o_curr.f_maxAge));
      const f_halfWidth = o_style.f_worldHalfWidth * f_scale * Math.max(0.12, f_lifeRatio);
      const f_alpha = f_lifeRatio * f_lifeRatio * f_maxAlpha;

      const f_lx = o_curr.f_x - this.o_tmpSide.x * f_halfWidth;
      const f_ly = o_curr.f_y - this.o_tmpSide.y * f_halfWidth;
      const f_lz = o_curr.f_z - this.o_tmpSide.z * f_halfWidth;

      const f_rx = o_curr.f_x + this.o_tmpSide.x * f_halfWidth;
      const f_ry = o_curr.f_y + this.o_tmpSide.y * f_halfWidth;
      const f_rz = o_curr.f_z + this.o_tmpSide.z * f_halfWidth;

      a_positions.push(f_lx, f_ly, f_lz, f_rx, f_ry, f_rz);
      a_colors.push(
        o_style.f_r,
        o_style.f_g,
        o_style.f_b,
        f_alpha,
        o_style.f_r,
        o_style.f_g,
        o_style.f_b,
        f_alpha
      );

      if (i_emittedPoints > 0) {
        const i_vPrevLeft = i_baseVertex + (i_emittedPoints - 1) * 2;
        const i_vPrevRight = i_vPrevLeft + 1;
        const i_vCurrLeft = i_vPrevLeft + 2;
        const i_vCurrRight = i_vCurrLeft + 1;
        a_indices.push(
          i_vPrevLeft,
          i_vPrevRight,
          i_vCurrLeft,
          i_vPrevRight,
          i_vCurrRight,
          i_vCurrLeft
        );
      }
      i_emittedPoints += 1;
    }
  }

  private getPooledHeadMesh(i_index: number): Mesh {
    if (i_index < this.a_headPool.length) {
      return this.a_headPool[i_index];
    }
    const o_plane = MeshBuilder.CreatePlane(
      `projectile_head_${i_index}`,
      { size: 1 },
      this.o_scene
    );
    o_plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
    o_plane.isPickable = false;
    o_plane.receiveShadows = false;
    o_plane.alphaIndex = 10;
    o_plane.setEnabled(false);
    this.a_headPool.push(o_plane);
    return o_plane;
  }

  private getPooledImpactMesh(i_index: number): Mesh {
    if (i_index < this.a_impactPool.length) {
      return this.a_impactPool[i_index];
    }
    const o_plane = MeshBuilder.CreatePlane(
      `projectile_impact_${i_index}`,
      { size: 1 },
      this.o_scene
    );
    o_plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
    o_plane.isPickable = false;
    o_plane.receiveShadows = false;
    o_plane.alphaIndex = 10;
    o_plane.setEnabled(false);
    this.a_impactPool.push(o_plane);
    return o_plane;
  }

  private hideUnusedPoolMeshes(i_headUsed: number, i_impactUsed: number): void {
    for (let i_idx = i_headUsed; i_idx < this.a_headPool.length; i_idx += 1) {
      if (this.a_headPool[i_idx].isEnabled()) {
        this.a_headPool[i_idx].setEnabled(false);
      }
    }
    for (let i_idx = i_impactUsed; i_idx < this.a_impactPool.length; i_idx += 1) {
      if (this.a_impactPool[i_idx].isEnabled()) {
        this.a_impactPool[i_idx].setEnabled(false);
      }
    }
  }

  private getOrCreateHeadMaterial(sid_visual: SpellVisualKind): StandardMaterial {
    const o_cached = this.o_headMatCache.get(sid_visual);
    if (o_cached) {
      return o_cached;
    }

    const o_tex = new DynamicTexture(
      `projectile_head_tex_${sid_visual}`,
      { width: I_SPRITE_TEX_SIZE, height: I_SPRITE_TEX_SIZE },
      this.o_scene,
      false,
      Texture.BILINEAR_SAMPLINGMODE
    );
    o_tex.hasAlpha = true;
    const o_ctx = o_tex.getContext();
    o_ctx.clearRect(0, 0, I_SPRITE_TEX_SIZE, I_SPRITE_TEX_SIZE);

    const f_center = I_SPRITE_TEX_SIZE * 0.5;
    this.o_sharedRenderer.render(o_ctx as unknown as CanvasRenderingContext2D, {
      sid_visual,
      f_headX: f_center,
      f_headY: f_center,
      f_angle: 0,
      f_scale: 2.6,
      f_time: 0.4,
      is_omitShortTail: true,
      a_trail: [],
    });
    o_tex.update();

    const o_mat = new StandardMaterial(`projectile_head_mat_${sid_visual}`, this.o_scene);
    o_mat.diffuseTexture = o_tex;
    o_mat.emissiveTexture = o_tex;
    o_mat.useAlphaFromDiffuseTexture = true;
    o_mat.diffuseColor = Color3.White();
    o_mat.emissiveColor = Color3.White();
    o_mat.specularColor = Color3.Black();
    o_mat.disableLighting = true;
    o_mat.backFaceCulling = false;
    o_mat.disableDepthWrite = true;
    o_mat.freeze();

    this.o_headMatCache.set(sid_visual, o_mat);
    return o_mat;
  }

  private getOrCreateImpactMaterial(sid_visual: SpellVisualKind): StandardMaterial {
    const o_cached = this.o_impactMatCache.get(sid_visual);
    if (o_cached) {
      return o_cached;
    }

    const o_tex = new DynamicTexture(
      `projectile_impact_tex_${sid_visual}`,
      { width: I_SPRITE_TEX_SIZE, height: I_SPRITE_TEX_SIZE },
      this.o_scene,
      false,
      Texture.BILINEAR_SAMPLINGMODE
    );
    o_tex.hasAlpha = true;
    const o_ctx = o_tex.getContext();
    o_ctx.clearRect(0, 0, I_SPRITE_TEX_SIZE, I_SPRITE_TEX_SIZE);

    const f_center = I_SPRITE_TEX_SIZE * 0.5;
    this.o_sharedRenderer.renderImpact(
      o_ctx as unknown as CanvasRenderingContext2D,
      sid_visual,
      f_center,
      f_center,
      1.6,
      0.35
    );
    o_tex.update();

    const o_mat = new StandardMaterial(`projectile_impact_mat_${sid_visual}`, this.o_scene);
    o_mat.diffuseTexture = o_tex;
    o_mat.emissiveTexture = o_tex;
    o_mat.useAlphaFromDiffuseTexture = true;
    o_mat.diffuseColor = Color3.White();
    o_mat.emissiveColor = Color3.White();
    o_mat.specularColor = Color3.Black();
    o_mat.disableLighting = true;
    o_mat.backFaceCulling = false;
    o_mat.disableDepthWrite = true;
    o_mat.freeze();

    this.o_impactMatCache.set(sid_visual, o_mat);
    return o_mat;
  }

  private getTrailStyle(sid_visual: SpellVisualKind): IVisualTrailStyle {
    switch (sid_visual) {
      case 'fire_ball':
      case 'fire_comet':
        return { f_r: 1.0, f_g: 0.65, f_b: 0.25, f_worldHalfWidth: 0.155, f_headWorldSize: 2.1 };
      case 'ice_shard':
      case 'ice_arrow':
        return { f_r: 0.72, f_g: 0.92, f_b: 1.0, f_worldHalfWidth: 0.105, f_headWorldSize: 2.0 };
      case 'electro_field':
        return { f_r: 0.55, f_g: 0.78, f_b: 1.0, f_worldHalfWidth: 0.12, f_headWorldSize: 2.1 };
      case 'poison_orb':
        return { f_r: 0.55, f_g: 0.95, f_b: 0.52, f_worldHalfWidth: 0.125, f_headWorldSize: 1.9 };
      case 'acid_orb':
        return { f_r: 0.85, f_g: 1.0, f_b: 0.45, f_worldHalfWidth: 0.125, f_headWorldSize: 1.9 };
      case 'cannon_shot':
      default:
        return { f_r: 0.84, f_g: 0.88, f_b: 0.92, f_worldHalfWidth: 0.077, f_headWorldSize: 1.85 };
    }
  }
}
