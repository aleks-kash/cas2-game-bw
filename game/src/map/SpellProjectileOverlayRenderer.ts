import { Matrix, Scene, Vector3 } from '@babylonjs/core';
import { SpellVisualKind } from './MapLayout';
import { IScreenTrailPoint, SpellProjectileRenderer } from './SpellProjectileRenderer';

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

/**
 * Projects 3D battle projectiles and their world-space trail points to 2D screen space
 * and delegates drawing to the shared SpellProjectileRenderer.
 */
export class SpellProjectileOverlayRenderer {
  private readonly o_scene: Scene;
  private readonly o_canvas: HTMLCanvasElement;
  private readonly o_ctx: CanvasRenderingContext2D | null;
  private readonly o_sharedRenderer: SpellProjectileRenderer;
  private readonly o_identityMatrix: Matrix;
  private f_time: number;

  public constructor(o_scene: Scene) {
    this.o_scene = o_scene;
    this.o_canvas = document.createElement('canvas');
    this.o_canvas.id = 'spell_vfx_overlay';
    this.o_canvas.style.position = 'fixed';
    this.o_canvas.style.inset = '0';
    this.o_canvas.style.width = '100%';
    this.o_canvas.style.height = '100%';
    this.o_canvas.style.pointerEvents = 'none';
    this.o_canvas.style.zIndex = '9';
    document.body.appendChild(this.o_canvas);

    this.o_ctx = this.o_canvas.getContext('2d');
    this.o_sharedRenderer = new SpellProjectileRenderer();
    this.o_identityMatrix = Matrix.Identity();
    this.f_time = 0;
  }

  public render(f_dt: number, a_projectiles: readonly IRenderedSpellProjectile[]): void {
    this.f_time += f_dt;
    const o_ctx = this.o_ctx;
    if (!o_ctx) {
      return;
    }

    const i_w = window.innerWidth;
    const i_h = window.innerHeight;
    if (this.o_canvas.width !== i_w || this.o_canvas.height !== i_h) {
      this.o_canvas.width = i_w;
      this.o_canvas.height = i_h;
    }

    o_ctx.clearRect(0, 0, i_w, i_h);
    if (a_projectiles.length === 0) {
      return;
    }

    const o_camera = this.o_scene.activeCamera;
    if (!o_camera) {
      return;
    }

    const o_viewport = o_camera.viewport.toGlobal(i_w, i_h);
    const o_transform = this.o_scene.getTransformMatrix();
    const o_camPos = o_camera.globalPosition;

    for (const o_proj of a_projectiles) {
      const f_camDist = Math.hypot(
        o_proj.f_x - o_camPos.x,
        o_proj.f_y - o_camPos.y,
        o_proj.f_z - o_camPos.z
      );
      const f_distScale = Math.max(0.25, Math.min(2.5, 35 / Math.max(5, f_camDist)));
      const f_effectiveScale = o_proj.f_scale * f_distScale;
      const o_headScreen = Vector3.Project(
        new Vector3(o_proj.f_x, o_proj.f_y, o_proj.f_z),
        this.o_identityMatrix,
        o_transform,
        o_viewport
      );
      if (o_headScreen.z < 0 || o_headScreen.z > 1) {
        continue;
      }

      const a_screenTrail: IScreenTrailPoint[] = [];
      for (const o_pt of o_proj.a_trail) {
        const o_pScreen = Vector3.Project(
          new Vector3(o_pt.f_x, o_pt.f_y, o_pt.f_z),
          this.o_identityMatrix,
          o_transform,
          o_viewport
        );
        if (o_pScreen.z >= 0 && o_pScreen.z <= 1) {
          a_screenTrail.push({
            f_x: o_pScreen.x,
            f_y: o_pScreen.y,
            f_age: o_pt.f_age,
            f_maxAge: o_pt.f_maxAge,
          });
        }
      }

      let f_angle = 0;
      for (let i_t = a_screenTrail.length - 1; i_t >= 0; i_t -= 1) {
        const o_prev = a_screenTrail[i_t];
        const f_dx = o_headScreen.x - o_prev.f_x;
        const f_dy = o_headScreen.y - o_prev.f_y;
        if (Math.hypot(f_dx, f_dy) > 0.5) {
          f_angle = Math.atan2(f_dy, f_dx);
          break;
        }
      }

      if (o_proj.is_impacted) {
        this.o_sharedRenderer.render(o_ctx, {
          sid_visual: o_proj.sid_visual,
          f_headX: o_headScreen.x,
          f_headY: o_headScreen.y,
          f_angle,
          f_scale: f_effectiveScale,
          f_time: this.f_time,
          is_impacted: true,
          a_trail: a_screenTrail,
        });
        this.o_sharedRenderer.renderImpact(
          o_ctx,
          o_proj.sid_visual,
          o_headScreen.x,
          o_headScreen.y,
          f_effectiveScale,
          o_proj.f_impactProgress ?? 0
        );
        continue;
      }

      this.o_sharedRenderer.render(o_ctx, {
        sid_visual: o_proj.sid_visual,
        f_headX: o_headScreen.x,
        f_headY: o_headScreen.y,
        f_angle,
        f_scale: f_effectiveScale,
        f_time: this.f_time,
        a_trail: a_screenTrail,
      });
    }
  }

  public dispose(): void {
    this.o_canvas.remove();
  }
}
