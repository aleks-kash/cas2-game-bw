import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IMapPoint, MapLayout } from '../../map/MapLayout';

/**
 * Инструмент рулетки и отображения длин линий в редакторе карты.
 */
export class MapRulerTool {
  private readonly o_scene: Scene;
  private a_rulerPoints: IMapPoint[] = [];
  private o_rulerLine: Mesh | null = null;
  private a_laneLengthLabels: Mesh[] = [];

  public constructor(o_scene: Scene) {
    this.o_scene = o_scene;
  }

  public handleClick(
    f_x: number,
    f_z: number,
    is_shift: boolean,
    fn_setStatus: (text_status: string) => void
  ): void {
    if (!is_shift && this.a_rulerPoints.length >= 2) {
      this.a_rulerPoints = [{ f_x, f_z }];
    } else {
      this.a_rulerPoints.push({ f_x, f_z });
    }

    if (this.o_rulerLine) {
      this.o_rulerLine.dispose();
      this.o_rulerLine = null;
    }

    const a_dashMeshes: Mesh[] = [];
    for (let i_idx = 0; i_idx < this.a_rulerPoints.length; i_idx++) {
      const o_pt = this.a_rulerPoints[i_idx];
      const o_dot = MeshBuilder.CreateSphere(
        `editor_ruler_dot_${i_idx}`,
        { diameter: 0.75, segments: 8 },
        this.o_scene
      );
      o_dot.position.set(o_pt.f_x, 0.35, o_pt.f_z);
      o_dot.bakeCurrentTransformIntoVertices();
      a_dashMeshes.push(o_dot);
    }

    let f_totalDist = 0;
    for (let i_idx = 0; i_idx < this.a_rulerPoints.length - 1; i_idx++) {
      const o_a = this.a_rulerPoints[i_idx];
      const o_b = this.a_rulerPoints[i_idx + 1];
      const f_dx = o_b.f_x - o_a.f_x;
      const f_dz = o_b.f_z - o_a.f_z;
      const f_segLen = Math.hypot(f_dx, f_dz);
      f_totalDist += f_segLen;
      if (f_segLen < 0.05) {
        continue;
      }

      const f_ang = Math.atan2(f_dx, f_dz);
      const f_step = 1.8;
      const f_dashLen = 1.05;
      for (let f_d = f_dashLen * 0.5; f_d < f_segLen; f_d += f_step) {
        const f_t = f_d / f_segLen;
        const o_dash = MeshBuilder.CreateBox(
          `editor_ruler_dash_${i_idx}_${Math.round(f_d)}`,
          { width: 0.38, height: 0.08, depth: Math.min(f_dashLen, f_segLen - f_d + f_dashLen * 0.5) },
          this.o_scene
        );
        o_dash.position.set(o_a.f_x + f_dx * f_t, 0.25, o_a.f_z + f_dz * f_t);
        o_dash.rotation.y = f_ang;
        o_dash.bakeCurrentTransformIntoVertices();
        a_dashMeshes.push(o_dash);
      }
    }

    if (a_dashMeshes.length > 0) {
      const o_merged = Mesh.MergeMeshes(a_dashMeshes, true, true, undefined, false, false);
      if (o_merged) {
        const o_mat = new StandardMaterial('editor_ruler_mat', this.o_scene);
        o_mat.emissiveColor = new Color3(0.05, 0.05, 0.05);
        o_mat.diffuseColor = new Color3(0.05, 0.05, 0.05);
        o_mat.disableLighting = true;
        o_merged.name = 'editor_ruler_line';
        o_merged.material = o_mat;
        o_merged.isPickable = false;
        o_merged.renderingGroupId = 1;
        this.o_rulerLine = o_merged;
      }
    }

    fn_setStatus(`Расстояние: ${f_totalDist.toFixed(2)} (точек: ${this.a_rulerPoints.length})`);
  }

  public refreshLaneLengthLabels(o_layout: MapLayout, is_visible: boolean): void {
    for (const o_mesh of this.a_laneLengthLabels) {
      o_mesh.dispose();
    }
    this.a_laneLengthLabels = [];

    if (!is_visible) {
      return;
    }

    o_layout.o_data.a_lanes.forEach((o_lane, i_laneIdx) => {
      const a_pts = o_lane.a_points;
      if (a_pts.length < 2) {
        return;
      }

      let f_totalLen = 0;
      const a_segLens: number[] = [];
      for (let i_idx = 0; i_idx < a_pts.length - 1; i_idx++) {
        const f_len = Math.hypot(
          a_pts[i_idx + 1].f_x - a_pts[i_idx].f_x,
          a_pts[i_idx + 1].f_z - a_pts[i_idx].f_z
        );
        a_segLens.push(f_len);
        f_totalLen += f_len;
      }

      let f_half = f_totalLen * 0.5;
      let f_midX = a_pts[0].f_x;
      let f_midZ = a_pts[0].f_z;
      for (let i_idx = 0; i_idx < a_segLens.length; i_idx++) {
        if (f_half <= a_segLens[i_idx] || i_idx === a_segLens.length - 1) {
          const f_t = a_segLens[i_idx] > 0 ? f_half / a_segLens[i_idx] : 0;
          f_midX = a_pts[i_idx].f_x + (a_pts[i_idx + 1].f_x - a_pts[i_idx].f_x) * f_t;
          f_midZ = a_pts[i_idx].f_z + (a_pts[i_idx + 1].f_z - a_pts[i_idx].f_z) * f_t;
          break;
        }
        f_half -= a_segLens[i_idx];
      }

      const o_plane = MeshBuilder.CreatePlane(
        `editor_lane_len_${i_laneIdx}`,
        { width: 6.5, height: 2.4 },
        this.o_scene
      );
      o_plane.rotation.x = Math.PI * 0.5;
      o_plane.position.set(f_midX, 0.55, f_midZ);
      o_plane.isPickable = false;
      o_plane.renderingGroupId = 1;

      const o_tex = new DynamicTexture(
        `editor_lane_len_tex_${i_laneIdx}`,
        { width: 256, height: 96 },
        this.o_scene,
        false
      );
      o_tex.hasAlpha = true;
      const o_ctx = o_tex.getContext() as unknown as CanvasRenderingContext2D;
      o_ctx.clearRect(0, 0, 256, 96);
      o_ctx.font = 'bold 58px Arial, sans-serif';
      o_ctx.textAlign = 'center';
      o_ctx.textBaseline = 'middle';
      o_ctx.fillStyle = '#000000';
      o_ctx.fillText(f_totalLen.toFixed(1), 128, 48);
      o_tex.update();

      const o_mat = new StandardMaterial(`editor_lane_len_mat_${i_laneIdx}`, this.o_scene);
      o_mat.diffuseTexture = o_tex;
      o_mat.emissiveTexture = o_tex;
      o_mat.opacityTexture = o_tex;
      o_mat.disableLighting = true;
      o_mat.useAlphaFromDiffuseTexture = true;
      o_plane.material = o_mat;

      this.a_laneLengthLabels.push(o_plane);
    });
  }

  public dispose(): void {
    if (this.o_rulerLine) {
      this.o_rulerLine.dispose();
      this.o_rulerLine = null;
    }
    for (const o_mesh of this.a_laneLengthLabels) {
      o_mesh.dispose();
    }
    this.a_laneLengthLabels = [];
    this.a_rulerPoints = [];
  }
}

