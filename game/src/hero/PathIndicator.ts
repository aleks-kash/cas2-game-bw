import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Scene } from '@babylonjs/core/scene';
import { MeshColorHelper } from '../map/MeshColorHelper';
import { IHeroOrder } from './HeroController';

/**
 * Renders the dotted path line with a black outline and 3D floating crystal + pulsing ring markers.
 */
export class PathIndicator {
  private readonly i_maxDashes: number;
  private readonly i_maxWaypoints: number;
  private readonly f_dashSpacing: number;
  private readonly o_dashMesh: Mesh;
  private readonly o_ringMesh: Mesh;
  private readonly o_crystalMesh: Mesh;
  private readonly o_glowLayer: GlowLayer;
  private readonly a_dashMatrices: Float32Array;
  private readonly a_ringMatrices: Float32Array;
  private readonly a_crystalMatrices: Float32Array;
  private readonly o_scratchScale: Vector3;
  private readonly o_scratchRot: Quaternion;
  private readonly o_scratchPos: Vector3;
  private readonly o_scratchMatrix: Matrix;
  private f_animTime: number;
  private is_lastVisible: boolean;
  private is_lastDevMode: boolean;
  private f_lastFromX: number;
  private f_lastFromZ: number;
  private f_lastToX: number;
  private f_lastToZ: number;
  private i_lastQueueLen: number;

  public constructor(o_scene: Scene) {
    this.i_maxDashes = 240;
    this.i_maxWaypoints = 24;
    this.f_dashSpacing = 1.2;
    this.f_animTime = 0;

    const o_dashMat = new StandardMaterial('path_dash_mat', o_scene);
    o_dashMat.diffuseColor = Color3.White();
    o_dashMat.specularColor = Color3.Black();
    o_dashMat.disableLighting = true;
    o_dashMat.freeze();

    const o_outline = MeshBuilder.CreateGround(
      'path_dash_outline',
      { width: 0.36, height: 0.84, subdivisions: 1 },
      o_scene
    );
    o_outline.position.y = 0.17;
    o_outline.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_outline, 0.05, 0.05, 0.05);

    const o_inner = MeshBuilder.CreateGround(
      'path_dash_inner',
      { width: 0.22, height: 0.7, subdivisions: 1 },
      o_scene
    );
    o_inner.position.y = 0.18;
    o_inner.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_inner, 1.0, 0.92, 0.35);

    const o_mergedDash = Mesh.MergeMeshes([o_outline, o_inner], true, true, undefined, false, false);
    if (!o_mergedDash) {
      throw new Error('Не удалось собрать меш штриха маршрута');
    }
    this.o_dashMesh = o_mergedDash;
    this.o_dashMesh.name = 'path_dash_proto';
    this.o_dashMesh.material = o_dashMat;
    this.o_dashMesh.isPickable = false;
    this.o_dashMesh.alwaysSelectAsActiveMesh = true;

    this.a_dashMatrices = new Float32Array(this.i_maxDashes * 16);
    this.o_dashMesh.thinInstanceSetBuffer('matrix', this.a_dashMatrices, 16, false);
    this.o_dashMesh.thinInstanceCount = 0;
    this.o_dashMesh.setEnabled(false);

    const o_markerMat = new StandardMaterial('path_marker_mat', o_scene);
    o_markerMat.emissiveColor = new Color3(1.0, 0.68, 0.12);
    o_markerMat.diffuseColor = new Color3(1.0, 0.68, 0.12);
    o_markerMat.specularColor = Color3.Black();
    o_markerMat.disableLighting = true;
    o_markerMat.alpha = 0.88;
    o_markerMat.freeze();

    this.o_ringMesh = MeshBuilder.CreateTorus(
      'path_target_ring',
      { diameter: 1.7, thickness: 0.14, tessellation: 18 },
      o_scene
    );
    this.o_ringMesh.position.y = 0.09;
    this.o_ringMesh.bakeCurrentTransformIntoVertices();
    this.o_ringMesh.material = o_markerMat;
    this.o_ringMesh.isPickable = false;
    this.o_ringMesh.alwaysSelectAsActiveMesh = true;

    this.o_crystalMesh = MeshBuilder.CreatePolyhedron(
      'path_target_crystal',
      { type: 1, size: 0.42 },
      o_scene
    );
    this.o_crystalMesh.scaling.y = 1.6;
    this.o_crystalMesh.bakeCurrentTransformIntoVertices();
    this.o_crystalMesh.material = o_markerMat;
    this.o_crystalMesh.isPickable = false;
    this.o_crystalMesh.alwaysSelectAsActiveMesh = true;

    this.a_ringMatrices = new Float32Array(this.i_maxWaypoints * 16);
    this.a_crystalMatrices = new Float32Array(this.i_maxWaypoints * 16);
    this.o_ringMesh.thinInstanceSetBuffer('matrix', this.a_ringMatrices, 16, false);
    this.o_crystalMesh.thinInstanceSetBuffer('matrix', this.a_crystalMatrices, 16, false);
    this.o_ringMesh.thinInstanceCount = 0;
    this.o_crystalMesh.thinInstanceCount = 0;
    this.o_ringMesh.setEnabled(false);
    this.o_crystalMesh.setEnabled(false);

    this.o_glowLayer = new GlowLayer('path_glow', o_scene, {
      mainTextureFixedSize: 256,
      blurKernelSize: 32,
    });
    this.o_glowLayer.intensity = 0.45;
    this.o_glowLayer.addIncludedOnlyMesh(this.o_ringMesh);
    this.o_glowLayer.addIncludedOnlyMesh(this.o_crystalMesh);

    this.o_scratchScale = Vector3.One();
    this.o_scratchRot = new Quaternion();
    this.o_scratchPos = new Vector3();
    this.o_scratchMatrix = new Matrix();

    this.is_lastVisible = false;
    this.is_lastDevMode = false;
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
    f_deltaSeconds: number,
    f_fromX: number,
    f_fromZ: number,
    f_toX: number,
    f_toZ: number,
    a_queuedOrders: readonly IHeroOrder[],
    is_visible: boolean,
    is_devMode: boolean = false
  ): void {
    if (!is_visible) {
      if (this.is_lastVisible) {
        this.is_lastVisible = false;
        this.o_dashMesh.thinInstanceCount = 0;
    this.o_dashMesh.setEnabled(false);
        this.o_ringMesh.thinInstanceCount = 0;
        this.o_crystalMesh.thinInstanceCount = 0;
        this.o_dashMesh.setEnabled(false);
        this.o_ringMesh.setEnabled(false);
        this.o_crystalMesh.setEnabled(false);
      }
      return;
    }

    this.f_animTime += f_deltaSeconds;

    const i_queueLen = a_queuedOrders.length;
    const is_pathChanged =
      !this.is_lastVisible ||
      is_devMode !== this.is_lastDevMode ||
      f_fromX !== this.f_lastFromX ||
      f_fromZ !== this.f_lastFromZ ||
      f_toX !== this.f_lastToX ||
      f_toZ !== this.f_lastToZ ||
      i_queueLen !== this.i_lastQueueLen;

    if (is_pathChanged) {
      this.is_lastVisible = true;
      this.is_lastDevMode = is_devMode;
      this.f_lastFromX = f_fromX;
      this.f_lastFromZ = f_fromZ;
      this.f_lastToX = f_toX;
      this.f_lastToZ = f_toZ;
      this.i_lastQueueLen = i_queueLen;

      let i_dashCount = 0;
      if (is_devMode) {
        i_dashCount = this.appendSegmentDashes(f_fromX, f_fromZ, f_toX, f_toZ, 0);
        let f_prevX = f_toX;
        let f_prevZ = f_toZ;
        for (const o_order of a_queuedOrders) {
          i_dashCount = this.appendSegmentDashes(f_prevX, f_prevZ, o_order.f_x, o_order.f_z, i_dashCount);
          f_prevX = o_order.f_x;
          f_prevZ = o_order.f_z;
        }
      }

      this.o_dashMesh.thinInstanceCount = i_dashCount;
      this.o_dashMesh.setEnabled(i_dashCount > 0);
      if (i_dashCount > 0) {
        this.o_dashMesh.thinInstanceBufferUpdated('matrix');
      }
    }

    // Animate pulsing ground rings and bobbing 3D crystals at every waypoint.
    const f_pulse = 0.85 + 0.2 * Math.sin(this.f_animTime * 6.0);
    const f_bobY = 1.35 + 0.22 * Math.sin(this.f_animTime * 4.0);

    let i_markerCount = 0;
    const writeMarker = (f_wx: number, f_wz: number): void => {
      if (i_markerCount >= this.i_maxWaypoints) {
        return;
      }
      Matrix.ScalingToRef(f_pulse, 1, f_pulse, this.o_scratchMatrix);
      this.o_scratchMatrix.setTranslationFromFloats(f_wx, 0, f_wz);
      this.o_scratchMatrix.copyToArray(this.a_ringMatrices, i_markerCount * 16);

      Matrix.TranslationToRef(f_wx, f_bobY, f_wz, this.o_scratchMatrix);
      this.o_scratchMatrix.copyToArray(this.a_crystalMatrices, i_markerCount * 16);
      i_markerCount++;
    };

    if (is_devMode) {
      writeMarker(f_toX, f_toZ);
      for (const o_order of a_queuedOrders) {
        writeMarker(o_order.f_x, o_order.f_z);
      }
    } else if (a_queuedOrders.length > 0) {
      const o_finalOrder = a_queuedOrders[a_queuedOrders.length - 1];
      writeMarker(o_finalOrder.f_x, o_finalOrder.f_z);
    } else {
      writeMarker(f_toX, f_toZ);
    }

    this.o_ringMesh.thinInstanceCount = i_markerCount;
    this.o_crystalMesh.thinInstanceCount = i_markerCount;
    this.o_ringMesh.setEnabled(i_markerCount > 0);
    this.o_crystalMesh.setEnabled(i_markerCount > 0);
    if (i_markerCount > 0) {
      this.o_ringMesh.thinInstanceBufferUpdated('matrix');
      this.o_crystalMesh.thinInstanceBufferUpdated('matrix');
    }
  }
}
