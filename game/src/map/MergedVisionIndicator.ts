import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Scene } from '@babylonjs/core/scene';
import { IRgbColor } from './MapLayout';

export interface IVisionCircle {
  f_x: number;
  f_z: number;
  f_radius: number;
  sid_team: string;
  o_color: IRgbColor;
}

interface ITeamMeshState {
  o_mesh: Mesh;
  a_matrices: Float32Array;
  i_count: number;
}

/**
 * Renders merged team vision boundaries (without interior intersections)
 * using thin-instanced ground segments per team.
 */
export class MergedVisionIndicator {
  private readonly i_maxSegmentsPerTeam: number;
  private readonly i_segmentsPerCircle: number;
  private readonly f_lineThickness: number;
  private readonly a_teamMeshes: Map<string, ITeamMeshState>;
  private readonly o_scratchScale: Vector3;
  private readonly o_scratchRot: Quaternion;
  private readonly o_scratchPos: Vector3;
  private readonly o_scratchMatrix: Matrix;

  public constructor(o_scene: Scene) {
    this.i_maxSegmentsPerTeam = 2048;
    this.i_segmentsPerCircle = 128;
    this.f_lineThickness = 0.45;
    this.a_teamMeshes = new Map();

    const a_teams: Array<{ sid_team: string; o_color: Color3 }> = [
      { sid_team: 'sid_blue', o_color: new Color3(0.22, 0.55, 1.0) },
      { sid_team: 'sid_red', o_color: new Color3(0.95, 0.25, 0.25) },
      { sid_team: 'sid_green', o_color: new Color3(0.25, 0.85, 0.35) },
      { sid_team: 'sid_neutral', o_color: new Color3(0.55, 0.35, 0.17) },
    ];

    for (const o_team of a_teams) {
      const o_mat = new StandardMaterial(`merged_vision_mat_${o_team.sid_team}`, o_scene);
      o_mat.emissiveColor = o_team.o_color;
      o_mat.diffuseColor = o_team.o_color;
      o_mat.specularColor = Color3.Black();
      o_mat.disableLighting = true;
      o_mat.alpha = 0.55;
      o_mat.freeze();

      const o_mesh = MeshBuilder.CreateGround(
        `merged_vision_seg_${o_team.sid_team}`,
        { width: 1, height: 1, subdivisions: 1 },
        o_scene
      );
      o_mesh.material = o_mat;
      o_mesh.isPickable = false;
      o_mesh.alwaysSelectAsActiveMesh = true;

      const a_matrices = new Float32Array(this.i_maxSegmentsPerTeam * 16);
      o_mesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
      o_mesh.thinInstanceCount = 0;
      o_mesh.setEnabled(false);

      this.a_teamMeshes.set(o_team.sid_team, {
        o_mesh,
        a_matrices,
        i_count: 0,
      });
    }

    this.o_scratchScale = new Vector3();
    this.o_scratchRot = new Quaternion();
    this.o_scratchPos = new Vector3();
    this.o_scratchMatrix = new Matrix();
  }

  public update(is_visible: boolean, a_circles: readonly IVisionCircle[]): void {
    for (const o_state of this.a_teamMeshes.values()) {
      o_state.i_count = 0;
    }

    if (!is_visible || a_circles.length === 0) {
      for (const o_state of this.a_teamMeshes.values()) {
        o_state.o_mesh.thinInstanceCount = 0;
        o_state.o_mesh.setEnabled(false);
      }
      return;
    }

    const i_segCount = this.i_segmentsPerCircle;
    const f_stepAngle = (Math.PI * 2) / i_segCount;

    for (let i_a = 0; i_a < a_circles.length; i_a++) {
      const o_circle = a_circles[i_a];
      const o_state = this.a_teamMeshes.get(o_circle.sid_team);
      if (!o_state) {
        continue;
      }

      const f_segLen = f_stepAngle * o_circle.f_radius * 1.15;
      this.o_scratchScale.set(f_segLen, 1, this.f_lineThickness);

      for (let i_s = 0; i_s < i_segCount && o_state.i_count < this.i_maxSegmentsPerTeam; i_s++) {
        const f_angle = (i_s + 0.5) * f_stepAngle;
        const f_cos = Math.cos(f_angle);
        const f_sin = Math.sin(f_angle);
        const f_px = o_circle.f_x + o_circle.f_radius * f_cos;
        const f_pz = o_circle.f_z + o_circle.f_radius * f_sin;

        let is_insideSameTeam = false;
        for (let i_b = 0; i_b < a_circles.length; i_b++) {
          if (i_b === i_a) {
            continue;
          }
          const o_other = a_circles[i_b];
          if (o_other.sid_team !== o_circle.sid_team) {
            continue;
          }
          const f_dx = f_px - o_other.f_x;
          const f_dz = f_pz - o_other.f_z;
          const f_r = o_other.f_radius - 0.05;
          if (f_dx * f_dx + f_dz * f_dz < f_r * f_r) {
            is_insideSameTeam = true;
            break;
          }
        }

        if (is_insideSameTeam) {
          continue;
        }

        const f_yaw = Math.atan2(f_cos, f_sin);
        Quaternion.RotationYawPitchRollToRef(f_yaw, 0, 0, this.o_scratchRot);
        this.o_scratchPos.set(f_px, 0.06, f_pz);
        Matrix.ComposeToRef(
          this.o_scratchScale,
          this.o_scratchRot,
          this.o_scratchPos,
          this.o_scratchMatrix
        );
        this.o_scratchMatrix.copyToArray(o_state.a_matrices, o_state.i_count * 16);
        o_state.i_count++;
      }
    }

    for (const o_state of this.a_teamMeshes.values()) {
      o_state.o_mesh.thinInstanceCount = o_state.i_count;
      o_state.o_mesh.setEnabled(o_state.i_count > 0);
      if (o_state.i_count > 0) {
        o_state.o_mesh.thinInstanceBufferUpdated('matrix');
      }
    }
  }

  public dispose(): void {
    for (const o_state of this.a_teamMeshes.values()) {
      o_state.o_mesh.dispose(false, true);
    }
    this.a_teamMeshes.clear();
  }
}
