import '@babylonjs/core/Meshes/thinInstanceMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IHeroOrder } from './HeroController';

/**
 * Renders the dotted path line and waypoint ring markers for the active target and all queued orders.
 */
export class PathIndicator {
  private readonly i_maxDashes: number;
  private readonly i_maxWaypoints: number;
  private readonly f_dashSpacing: number;
  private readonly o_dashMesh: Mesh;
  private readonly o_ringMesh: Mesh;
  private readonly a_dashMatrices: Float32Array;
  private readonly a_ringMatrices: Float32Array;
  private readonly o_scratchScale: Vector3;
  private readonly o_scratchRot: Quaternion;
  private readonly o_scratchPos: Vector3;
  private readonly o_scratchMatrix: Matrix;
  private is_lastVisible: boolean;
  private f_lastFromX: number;
  private f_lastFromZ: number;
  private f_lastToX: number;
  private f_lastToZ: number;
  private i_lastQueueLen: number;

  public constructor(o_scene: Scene) {
    this.i_maxDashes = 240;
    this.i_maxWaypoints = 24;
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

    this.a_dashMatrices = new Float32Array(this.i_maxDashes * 16);
    this.o_dashMesh.thinInstanceSetBuffer('matrix', this.a_dashMatrices, 16, false);
    this.o_dashMesh.thinInstanceCount = 0;

    this.o_ringMesh = MeshBuilder.CreateTorus(
      'path_target_ring',
      { diameter: 1.6, thickness: 0.12, tessellation: 16 },
      o_scene
    );
    this.o_ringMesh.position.y = 0.08;
    this.o_ringMesh.bakeCurrentTransformIntoVertices();
    this.o_ringMesh.material = o_pathMat;
    this.o_ringMesh.isPickable = false;
    this.o_ringMesh.alwaysSelectAsActiveMesh = true;

    this.a_ringMatrices = new Float32Array(this.i_maxWaypoints * 16);
    this.o_ringMesh.thinInstanceSetBuffer('matrix', this.a_ringMatrices, 16, false);
    this.o_ringMesh.thinInstanceCount = 0;

    this.o_scratchScale = Vector3.One();
    this.o_scratchRot = new Quaternion();
    this.o_scratchPos = new Vector3();
    this.o_scratchMatrix = new Matrix();

    this.is_lastVisible = false;
    this.f_lastFromX = Number.NaN;
    this.f_lastFromZ = Number.NaN;
    this.f_lastToX = Number.NaN;
    this.f_lastToZ = Number.NaN;
    this.i_lastQueueLen = -1;
  }

  private appendSegmentDashes(
    f_startX: number,
    f_startZ: number,
    f_endX: number,
    f_endZ: number,
    i_dashCount: number
  ): number {
    const f_dx = f_endX - f_startX;
    const f_dz = f_endZ - f_startZ;
    const f_dist = Math.hypot(f_dx, f_dz);
    if (f_dist < 1.2) {
      return i_dashCount;
    }

    const f_dirX = f_dx / f_dist;
    const f_dirZ = f_dz / f_dist;
    const f_yaw = Math.atan2(f_dx, f_dz);
    Quaternion.RotationYawPitchRollToRef(f_yaw, 0, 0, this.o_scratchRot);

    let i_count = i_dashCount;
    for (
      let f_offset = 0.9;
      f_offset < f_dist - 0.7 && i_count < this.i_maxDashes;
      f_offset += this.f_dashSpacing
    ) {
      this.o_scratchPos.set(f_startX + f_dirX * f_offset, 0, f_startZ + f_dirZ * f_offset);
      Matrix.ComposeToRef(
        this.o_scratchScale,
        this.o_scratchRot,
        this.o_scratchPos,
        this.o_scratchMatrix
      );
      this.o_scratchMatrix.copyToArray(this.a_dashMatrices, i_count * 16);
      i_count++;
    }
    return i_count;
  }

  public update(
    f_fromX: number,
    f_fromZ: number,
    f_toX: number,
    f_toZ: number,
    a_queuedOrders: readonly IHeroOrder[],
    is_visible: boolean
  ): void {
    const i_queueLen = a_queuedOrders.length;
    if (
      is_visible === this.is_lastVisible &&
      (!is_visible ||
        (f_fromX === this.f_lastFromX &&
          f_fromZ === this.f_lastFromZ &&
          f_toX === this.f_lastToX &&
          f_toZ === this.f_lastToZ &&
          i_queueLen === this.i_lastQueueLen))
    ) {
      return;
    }

    this.is_lastVisible = is_visible;
    if (!is_visible) {
      this.o_dashMesh.thinInstanceCount = 0;
      this.o_ringMesh.thinInstanceCount = 0;
      return;
    }

    this.f_lastFromX = f_fromX;
    this.f_lastFromZ = f_fromZ;
    this.f_lastToX = f_toX;
    this.f_lastToZ = f_toZ;
    this.i_lastQueueLen = i_queueLen;

    let i_dashCount = this.appendSegmentDashes(f_fromX, f_fromZ, f_toX, f_toZ, 0);

    let i_ringCount = 0;
    Matrix.TranslationToRef(f_toX, 0, f_toZ, this.o_scratchMatrix);
    this.o_scratchMatrix.copyToArray(this.a_ringMatrices, i_ringCount * 16);
    i_ringCount++;

    let f_prevX = f_toX;
    let f_prevZ = f_toZ;
    for (const o_order of a_queuedOrders) {
      i_dashCount = this.appendSegmentDashes(f_prevX, f_prevZ, o_order.f_x, o_order.f_z, i_dashCount);
      if (i_ringCount < this.i_maxWaypoints) {
        Matrix.TranslationToRef(o_order.f_x, 0, o_order.f_z, this.o_scratchMatrix);
        this.o_scratchMatrix.copyToArray(this.a_ringMatrices, i_ringCount * 16);
        i_ringCount++;
      }
      f_prevX = o_order.f_x;
      f_prevZ = o_order.f_z;
    }

    this.o_dashMesh.thinInstanceCount = i_dashCount;
    if (i_dashCount > 0) {
      this.o_dashMesh.thinInstanceBufferUpdated('matrix');
    }

    this.o_ringMesh.thinInstanceCount = i_ringCount;
    if (i_ringCount > 0) {
      this.o_ringMesh.thinInstanceBufferUpdated('matrix');
    }
  }
}
