import '@babylonjs/core/Meshes/thinInstanceMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';

/**
 * Renders the dotted path line and destination ring marker using pre-allocated thin instances.
 */
export class PathIndicator {
  private readonly i_maxDashes: number;
  private readonly f_dashSpacing: number;
  private readonly o_dashMesh: Mesh;
  private readonly o_ringMesh: Mesh;
  private readonly a_matrices: Float32Array;
  private readonly o_scratchScale: Vector3;
  private readonly o_scratchRot: Quaternion;
  private readonly o_scratchPos: Vector3;
  private readonly o_scratchMatrix: Matrix;
  private is_lastVisible: boolean;
  private f_lastFromX: number;
  private f_lastFromZ: number;
  private f_lastToX: number;
  private f_lastToZ: number;

  public constructor(o_scene: Scene) {
    this.i_maxDashes = 120;
    this.f_dashSpacing = 1.2;

    const o_pathMat = new StandardMaterial('path_indicator_mat', o_scene);
    o_pathMat.disableLighting = true;
    o_pathMat.emissiveColor = new Color3(1.0, 0.95, 0.6);
    o_pathMat.specularColor = Color3.Black();
    o_pathMat.freeze();

    this.o_dashMesh = MeshBuilder.CreateGround(
      'path_dash_proto',
      { width: 0.22, height: 0.7, subdivisions: 1 },
      o_scene
    );
    this.o_dashMesh.position.y = 0.07;
    this.o_dashMesh.bakeCurrentTransformIntoVertices();
    this.o_dashMesh.material = o_pathMat;
    this.o_dashMesh.isPickable = false;
    this.o_dashMesh.alwaysSelectAsActiveMesh = true;

    this.a_matrices = new Float32Array(this.i_maxDashes * 16);
    this.o_dashMesh.thinInstanceSetBuffer('matrix', this.a_matrices, 16, false);
    this.o_dashMesh.thinInstanceCount = 0;

    this.o_ringMesh = MeshBuilder.CreateTorus(
      'path_target_ring',
      { diameter: 1.6, thickness: 0.12, tessellation: 16 },
      o_scene
    );
    this.o_ringMesh.position.y = 0.08;
    this.o_ringMesh.material = o_pathMat;
    this.o_ringMesh.isPickable = false;
    this.o_ringMesh.setEnabled(false);

    this.o_scratchScale = Vector3.One();
    this.o_scratchRot = new Quaternion();
    this.o_scratchPos = new Vector3();
    this.o_scratchMatrix = new Matrix();

    this.is_lastVisible = false;
    this.f_lastFromX = Number.NaN;
    this.f_lastFromZ = Number.NaN;
    this.f_lastToX = Number.NaN;
    this.f_lastToZ = Number.NaN;
  }

  public update(
    f_fromX: number,
    f_fromZ: number,
    f_toX: number,
    f_toZ: number,
    is_visible: boolean
  ): void {
    if (
      is_visible === this.is_lastVisible &&
      (!is_visible ||
        (f_fromX === this.f_lastFromX &&
          f_fromZ === this.f_lastFromZ &&
          f_toX === this.f_lastToX &&
          f_toZ === this.f_lastToZ))
    ) {
      return;
    }

    if (is_visible !== this.is_lastVisible) {
      this.o_ringMesh.setEnabled(is_visible);
      this.is_lastVisible = is_visible;
    }

    if (!is_visible) {
      this.o_dashMesh.thinInstanceCount = 0;
      return;
    }

    this.f_lastFromX = f_fromX;
    this.f_lastFromZ = f_fromZ;
    this.f_lastToX = f_toX;
    this.f_lastToZ = f_toZ;

    this.o_ringMesh.position.x = f_toX;
    this.o_ringMesh.position.z = f_toZ;

    const f_dx = f_toX - f_fromX;
    const f_dz = f_toZ - f_fromZ;
    const f_dist = Math.hypot(f_dx, f_dz);

    if (f_dist < 1.2) {
      this.o_dashMesh.thinInstanceCount = 0;
      return;
    }

    const f_dirX = f_dx / f_dist;
    const f_dirZ = f_dz / f_dist;
    const f_yaw = Math.atan2(f_dx, f_dz);
    Quaternion.RotationYawPitchRollToRef(f_yaw, 0, 0, this.o_scratchRot);

    let i_count = 0;
    for (
      let f_offset = 0.9;
      f_offset < f_dist - 0.7 && i_count < this.i_maxDashes;
      f_offset += this.f_dashSpacing
    ) {
      this.o_scratchPos.set(f_fromX + f_dirX * f_offset, 0, f_fromZ + f_dirZ * f_offset);
      Matrix.ComposeToRef(
        this.o_scratchScale,
        this.o_scratchRot,
        this.o_scratchPos,
        this.o_scratchMatrix
      );
      this.o_scratchMatrix.copyToArray(this.a_matrices, i_count * 16);
      i_count++;
    }

    this.o_dashMesh.thinInstanceCount = i_count;
    if (i_count > 0) {
      this.o_dashMesh.thinInstanceBufferUpdated('matrix');
    }
  }
}

