import '@babylonjs/core/Meshes/thinInstanceMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Observer } from '@babylonjs/core/Misc/observable';
import { Scene } from '@babylonjs/core/scene';
import { MeshColorHelper } from '../map/MeshColorHelper';

export interface IFootmanSlot {
  i_slotIndex: number;
  f_x: number;
  f_y: number;
  f_z: number;
  f_facing: number;
  f_deathRotX: number;
  f_scaleW: number;
  f_scaleH: number;
  f_r: number;
  f_g: number;
  f_b: number;
  is_visionVisible: boolean;
  f_visionRadius: number;
  is_hpVisible: boolean;
  f_hpRatio: number;
}

/**
 * Renders all footman mobs in a scene using Thin Instances (2-5 draw calls total
 * for body, team-colored gear, optional HP bars, and optional vision rings).
 */
export class FootmanBatchRenderer {
  private static readonly o_sceneMap = new WeakMap<Scene, FootmanBatchRenderer>();

  private readonly o_scene: Scene;
  private readonly o_bodyMesh: Mesh;
  private readonly o_gearMesh: Mesh;
  private readonly o_visionMesh: Mesh;
  private readonly o_hpBgMesh: Mesh;
  private readonly o_hpFillMesh: Mesh;
  private readonly o_beforeRenderObs: Observer<Scene> | null;

  private readonly a_slots: IFootmanSlot[] = [];
  private i_capacity = 256;
  private a_bodyMatrices = new Float32Array(256 * 16);
  private a_gearColors = new Float32Array(256 * 4);
  private a_visionMatrices = new Float32Array(256 * 16);
  private a_visionColors = new Float32Array(256 * 4);
  private a_hpBgMatrices = new Float32Array(256 * 16);
  private a_hpFillMatrices = new Float32Array(256 * 16);

  private readonly o_tmpScale = new Vector3();
  private readonly o_tmpRot = new Quaternion();
  private readonly o_tmpPos = new Vector3();
  private readonly o_tmpMatrix = new Matrix();

  private is_bodyDirty = false;
  private i_hpVisibleCount = 0;

  public static getForScene(o_scene: Scene): FootmanBatchRenderer {
    let o_renderer = FootmanBatchRenderer.o_sceneMap.get(o_scene);
    if (!o_renderer || o_renderer.o_bodyMesh.isDisposed()) {
      o_renderer = new FootmanBatchRenderer(o_scene);
      FootmanBatchRenderer.o_sceneMap.set(o_scene, o_renderer);
    }
    return o_renderer;
  }

  private constructor(o_scene: Scene) {
    this.o_scene = o_scene;
    this.o_bodyMesh = this.createBodyPrototype(o_scene);
    this.o_gearMesh = this.createGearPrototype(o_scene);
    this.o_visionMesh = this.createVisionPrototype(o_scene);
    const o_hpMeshes = this.createHpPrototypes(o_scene);
    this.o_hpBgMesh = o_hpMeshes.o_bg;
    this.o_hpFillMesh = o_hpMeshes.o_fill;

    this.o_beforeRenderObs = o_scene.onBeforeRenderObservable.add(() => {
      this.flush();
    });
    o_scene.onDisposeObservable.addOnce(() => {
      this.dispose();
    });
  }

  public registerSlot(o_slot: IFootmanSlot): void {
    o_slot.i_slotIndex = this.a_slots.length;
    this.a_slots.push(o_slot);
    if (o_slot.is_hpVisible) {
      this.i_hpVisibleCount += 1;
    }
    this.ensureCapacity(this.a_slots.length);
    this.is_bodyDirty = true;
  }

  public unregisterSlot(o_slot: IFootmanSlot): void {
    const i_idx = o_slot.i_slotIndex;
    if (i_idx < 0 || i_idx >= this.a_slots.length) {
      return;
    }
    if (o_slot.is_hpVisible) {
      this.i_hpVisibleCount = Math.max(0, this.i_hpVisibleCount - 1);
    }
    const i_lastIdx = this.a_slots.length - 1;
    if (i_idx !== i_lastIdx) {
      const o_last = this.a_slots[i_lastIdx];
      this.a_slots[i_idx] = o_last;
      o_last.i_slotIndex = i_idx;
    }
    this.a_slots.pop();
    o_slot.i_slotIndex = -1;
    this.is_bodyDirty = true;
  }

  public markDirty(): void {
    this.is_bodyDirty = true;
  }

  public setSlotHpVisible(o_slot: IFootmanSlot, is_visible: boolean, f_hpRatio: number): void {
    if (o_slot.is_hpVisible !== is_visible) {
      o_slot.is_hpVisible = is_visible;
      this.i_hpVisibleCount += is_visible ? 1 : -1;
      if (this.i_hpVisibleCount < 0) {
        this.i_hpVisibleCount = 0;
      }
    }
    o_slot.f_hpRatio = f_hpRatio;
  }

  private ensureCapacity(i_needed: number): void {
    if (i_needed <= this.i_capacity) {
      return;
    }
    let i_next = this.i_capacity;
    while (i_next < i_needed) {
      i_next *= 2;
    }
    this.i_capacity = i_next;
    this.a_bodyMatrices = new Float32Array(i_next * 16);
    this.a_gearColors = new Float32Array(i_next * 4);
    this.a_visionMatrices = new Float32Array(i_next * 16);
    this.a_visionColors = new Float32Array(i_next * 4);
    this.a_hpBgMatrices = new Float32Array(i_next * 16);
    this.a_hpFillMatrices = new Float32Array(i_next * 16);
  }

  private flush(): void {
    const i_count = this.a_slots.length;
    if (i_count === 0) {
      if (this.o_bodyMesh.isEnabled()) {
        this.o_bodyMesh.thinInstanceCount = 0;
        this.o_bodyMesh.setEnabled(false);
        this.o_gearMesh.thinInstanceCount = 0;
        this.o_gearMesh.setEnabled(false);
        this.o_visionMesh.thinInstanceCount = 0;
        this.o_visionMesh.setEnabled(false);
        this.o_hpBgMesh.thinInstanceCount = 0;
        this.o_hpBgMesh.setEnabled(false);
        this.o_hpFillMesh.thinInstanceCount = 0;
        this.o_hpFillMesh.setEnabled(false);
      }
      this.is_bodyDirty = false;
      return;
    }

    if (this.is_bodyDirty) {
      this.is_bodyDirty = false;
      let i_visionCount = 0;

      for (let i_idx = 0; i_idx < i_count; i_idx += 1) {
        const o_slot = this.a_slots[i_idx];
        this.o_tmpScale.set(o_slot.f_scaleW, o_slot.f_scaleH, o_slot.f_scaleW);
        Quaternion.RotationYawPitchRollToRef(o_slot.f_facing, o_slot.f_deathRotX, 0, this.o_tmpRot);
        this.o_tmpPos.set(o_slot.f_x, o_slot.f_y, o_slot.f_z);
        Matrix.ComposeToRef(this.o_tmpScale, this.o_tmpRot, this.o_tmpPos, this.o_tmpMatrix);
        this.o_tmpMatrix.copyToArray(this.a_bodyMatrices, i_idx * 16);

        const i_colorOff = i_idx * 4;
        this.a_gearColors[i_colorOff] = o_slot.f_r;
        this.a_gearColors[i_colorOff + 1] = o_slot.f_g;
        this.a_gearColors[i_colorOff + 2] = o_slot.f_b;
        this.a_gearColors[i_colorOff + 3] = 1;

        if (o_slot.is_visionVisible) {
          const i_vMatOff = i_visionCount * 16;
          this.a_visionMatrices[i_vMatOff] = o_slot.f_visionRadius;
          this.a_visionMatrices[i_vMatOff + 1] = 0;
          this.a_visionMatrices[i_vMatOff + 2] = 0;
          this.a_visionMatrices[i_vMatOff + 3] = 0;
          this.a_visionMatrices[i_vMatOff + 4] = 0;
          this.a_visionMatrices[i_vMatOff + 5] = 1;
          this.a_visionMatrices[i_vMatOff + 6] = 0;
          this.a_visionMatrices[i_vMatOff + 7] = 0;
          this.a_visionMatrices[i_vMatOff + 8] = 0;
          this.a_visionMatrices[i_vMatOff + 9] = 0;
          this.a_visionMatrices[i_vMatOff + 10] = o_slot.f_visionRadius;
          this.a_visionMatrices[i_vMatOff + 11] = 0;
          this.a_visionMatrices[i_vMatOff + 12] = o_slot.f_x;
          this.a_visionMatrices[i_vMatOff + 13] = 0.06;
          this.a_visionMatrices[i_vMatOff + 14] = o_slot.f_z;
          this.a_visionMatrices[i_vMatOff + 15] = 1;

          const i_vColOff = i_visionCount * 4;
          this.a_visionColors[i_vColOff] = o_slot.f_r;
          this.a_visionColors[i_vColOff + 1] = o_slot.f_g;
          this.a_visionColors[i_vColOff + 2] = o_slot.f_b;
          this.a_visionColors[i_vColOff + 3] = 1;
          i_visionCount += 1;
        }
      }

      this.o_bodyMesh.setEnabled(true);
      this.o_bodyMesh.thinInstanceSetBuffer('matrix', this.a_bodyMatrices, 16, false);
      this.o_bodyMesh.thinInstanceCount = i_count;

      this.o_gearMesh.setEnabled(true);
      this.o_gearMesh.thinInstanceSetBuffer('matrix', this.a_bodyMatrices, 16, false);
      this.o_gearMesh.thinInstanceSetBuffer('color', this.a_gearColors, 4, false);
      this.o_gearMesh.thinInstanceCount = i_count;

      if (i_visionCount > 0) {
        this.o_visionMesh.setEnabled(true);
        this.o_visionMesh.thinInstanceSetBuffer('matrix', this.a_visionMatrices, 16, false);
        this.o_visionMesh.thinInstanceSetBuffer('color', this.a_visionColors, 4, false);
        this.o_visionMesh.thinInstanceCount = i_visionCount;
      } else if (this.o_visionMesh.isEnabled()) {
        this.o_visionMesh.thinInstanceCount = 0;
        this.o_visionMesh.setEnabled(false);
      }
    }

    this.flushHpBars(i_count);
  }

  private flushHpBars(i_count: number): void {
    if (this.i_hpVisibleCount <= 0) {
      if (this.o_hpBgMesh.isEnabled()) {
        this.o_hpBgMesh.thinInstanceCount = 0;
        this.o_hpBgMesh.setEnabled(false);
        this.o_hpFillMesh.thinInstanceCount = 0;
        this.o_hpFillMesh.setEnabled(false);
      }
      return;
    }

    const o_cam = this.o_scene.activeCamera;
    if (!o_cam) {
      return;
    }
    const a_cm = o_cam.getWorldMatrix().m;
    const f_rx = a_cm[0];
    const f_ry = a_cm[1];
    const f_rz = a_cm[2];
    const f_ux = a_cm[4];
    const f_uy = a_cm[5];
    const f_uz = a_cm[6];
    const f_fx = a_cm[8];
    const f_fy = a_cm[9];
    const f_fz = a_cm[10];

    let i_hpIdx = 0;
    for (let i_idx = 0; i_idx < i_count; i_idx += 1) {
      const o_slot = this.a_slots[i_idx];
      if (!o_slot.is_hpVisible) {
        continue;
      }
      const f_px = o_slot.f_x;
      const f_py = o_slot.f_y + 2.55 * o_slot.f_scaleH;
      const f_pz = o_slot.f_z;
      const i_off = i_hpIdx * 16;

      this.a_hpBgMatrices[i_off] = f_rx;
      this.a_hpBgMatrices[i_off + 1] = f_ry;
      this.a_hpBgMatrices[i_off + 2] = f_rz;
      this.a_hpBgMatrices[i_off + 3] = 0;
      this.a_hpBgMatrices[i_off + 4] = f_ux;
      this.a_hpBgMatrices[i_off + 5] = f_uy;
      this.a_hpBgMatrices[i_off + 6] = f_uz;
      this.a_hpBgMatrices[i_off + 7] = 0;
      this.a_hpBgMatrices[i_off + 8] = f_fx;
      this.a_hpBgMatrices[i_off + 9] = f_fy;
      this.a_hpBgMatrices[i_off + 10] = f_fz;
      this.a_hpBgMatrices[i_off + 11] = 0;
      this.a_hpBgMatrices[i_off + 12] = f_px;
      this.a_hpBgMatrices[i_off + 13] = f_py;
      this.a_hpBgMatrices[i_off + 14] = f_pz;
      this.a_hpBgMatrices[i_off + 15] = 1;

      const f_ratio = o_slot.f_hpRatio;
      const f_shift = -0.625 * (1 - f_ratio);
      this.a_hpFillMatrices[i_off] = f_rx * f_ratio;
      this.a_hpFillMatrices[i_off + 1] = f_ry * f_ratio;
      this.a_hpFillMatrices[i_off + 2] = f_rz * f_ratio;
      this.a_hpFillMatrices[i_off + 3] = 0;
      this.a_hpFillMatrices[i_off + 4] = f_ux;
      this.a_hpFillMatrices[i_off + 5] = f_uy;
      this.a_hpFillMatrices[i_off + 6] = f_uz;
      this.a_hpFillMatrices[i_off + 7] = 0;
      this.a_hpFillMatrices[i_off + 8] = f_fx;
      this.a_hpFillMatrices[i_off + 9] = f_fy;
      this.a_hpFillMatrices[i_off + 10] = f_fz;
      this.a_hpFillMatrices[i_off + 11] = 0;
      this.a_hpFillMatrices[i_off + 12] = f_px + f_rx * f_shift - f_fx * 0.02;
      this.a_hpFillMatrices[i_off + 13] = f_py + f_ry * f_shift - f_fy * 0.02;
      this.a_hpFillMatrices[i_off + 14] = f_pz + f_rz * f_shift - f_fz * 0.02;
      this.a_hpFillMatrices[i_off + 15] = 1;

      i_hpIdx += 1;
    }

    this.o_hpBgMesh.setEnabled(true);
    this.o_hpBgMesh.thinInstanceSetBuffer('matrix', this.a_hpBgMatrices, 16, false);
    this.o_hpBgMesh.thinInstanceCount = i_hpIdx;

    this.o_hpFillMesh.setEnabled(true);
    this.o_hpFillMesh.thinInstanceSetBuffer('matrix', this.a_hpFillMatrices, 16, false);
    this.o_hpFillMesh.thinInstanceCount = i_hpIdx;
  }

  private createBodyPrototype(o_scene: Scene): Mesh {
    const o_torso = MeshBuilder.CreateBox(
      'footman_proto_torso',
      { width: 0.72, height: 1.05, depth: 0.45 },
      o_scene
    );
    o_torso.position.y = 1.05;
    o_torso.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_torso, 0.42, 0.48, 0.54);

    const o_legs = MeshBuilder.CreateBox(
      'footman_proto_legs',
      { width: 0.56, height: 0.55, depth: 0.36 },
      o_scene
    );
    o_legs.position.y = 0.275;
    o_legs.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_legs, 0.23, 0.26, 0.32);

    const o_head = MeshBuilder.CreateSphere(
      'footman_proto_head',
      { diameter: 0.52, segments: 6 },
      o_scene
    );
    o_head.position.y = 1.85;
    o_head.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_head, 0.92, 0.75, 0.63);

    const o_swordBlade = MeshBuilder.CreateBox(
      'footman_proto_sword',
      { width: 0.08, height: 0.95, depth: 0.14 },
      o_scene
    );
    o_swordBlade.position.set(0.48, 1.52, 0.22);
    o_swordBlade.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_swordBlade, 0.81, 0.85, 0.86);

    const o_merged = Mesh.MergeMeshes(
      [o_torso, o_legs, o_head, o_swordBlade],
      true,
      true,
      undefined,
      false,
      false
    );
    if (!o_merged) {
      throw new Error('Не удалось собрать прототип тела пехотинца');
    }
    o_merged.name = 'footman_batch_body';
    o_merged.isPickable = false;
    o_merged.alwaysSelectAsActiveMesh = true;

    const o_bodyMat = new StandardMaterial('footman_batch_body_mat', o_scene);
    o_bodyMat.diffuseColor = Color3.White();
    o_bodyMat.specularColor = new Color3(0.2, 0.2, 0.2);
    o_bodyMat.freeze();
    o_merged.material = o_bodyMat;
    o_merged.freezeWorldMatrix();
    o_merged.setEnabled(false);
    return o_merged;
  }

  private createGearPrototype(o_scene: Scene): Mesh {
    const o_shield = MeshBuilder.CreateBox(
      'footman_proto_shield',
      { width: 0.14, height: 0.85, depth: 0.58 },
      o_scene
    );
    o_shield.position.set(-0.48, 1.08, 0.14);
    o_shield.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_shield, 1, 1, 1);

    const o_helmet = MeshBuilder.CreateCylinder(
      'footman_proto_helmet',
      { diameterTop: 0.42, diameterBottom: 0.62, height: 0.36, tessellation: 8 },
      o_scene
    );
    o_helmet.position.y = 2.02;
    o_helmet.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_helmet, 1, 1, 1);

    const o_gear = Mesh.MergeMeshes([o_shield, o_helmet], true, true, undefined, false, false);
    if (!o_gear) {
      throw new Error('Не удалось собрать прототип экипировки пехотинца');
    }
    o_gear.name = 'footman_batch_gear';
    o_gear.isPickable = false;
    o_gear.alwaysSelectAsActiveMesh = true;

    const o_gearMat = new StandardMaterial('footman_batch_gear_mat', o_scene);
    o_gearMat.diffuseColor = Color3.White();
    o_gearMat.emissiveColor = new Color3(0.18, 0.18, 0.18);
    o_gearMat.specularColor = new Color3(0.2, 0.2, 0.2);
    o_gearMat.freeze();
    o_gear.material = o_gearMat;
    o_gear.freezeWorldMatrix();
    o_gear.setEnabled(false);
    return o_gear;
  }

  private createVisionPrototype(o_scene: Scene): Mesh {
    const o_visionMat = new StandardMaterial('footman_batch_vision_mat', o_scene);
    o_visionMat.emissiveColor = Color3.White();
    o_visionMat.diffuseColor = Color3.White();
    o_visionMat.specularColor = Color3.Black();
    o_visionMat.disableLighting = true;
    o_visionMat.alpha = 0.45;
    o_visionMat.freeze();

    const o_vision = MeshBuilder.CreateTorus(
      'footman_batch_vision',
      { diameter: 2, thickness: 0.06, tessellation: 32 },
      o_scene
    );
    o_vision.material = o_visionMat;
    o_vision.isPickable = false;
    o_vision.alwaysSelectAsActiveMesh = true;
    o_vision.freezeWorldMatrix();
    o_vision.setEnabled(false);
    return o_vision;
  }

  private createHpPrototypes(o_scene: Scene): { o_bg: Mesh; o_fill: Mesh } {
    const o_bgMat = new StandardMaterial('footman_batch_hp_bg_mat', o_scene);
    o_bgMat.diffuseColor = Color3.Black();
    o_bgMat.emissiveColor = Color3.Black();
    o_bgMat.specularColor = Color3.Black();
    o_bgMat.disableLighting = true;
    o_bgMat.freeze();

    const o_fillMat = new StandardMaterial('footman_batch_hp_fill_mat', o_scene);
    o_fillMat.diffuseColor = new Color3(0.9, 0.15, 0.15);
    o_fillMat.emissiveColor = new Color3(0.9, 0.15, 0.15);
    o_fillMat.specularColor = Color3.Black();
    o_fillMat.disableLighting = true;
    o_fillMat.freeze();

    const o_bg = MeshBuilder.CreatePlane(
      'footman_batch_hp_bg',
      { width: 1.35, height: 0.16 },
      o_scene
    );
    o_bg.material = o_bgMat;
    o_bg.isPickable = false;
    o_bg.alwaysSelectAsActiveMesh = true;
    o_bg.freezeWorldMatrix();
    o_bg.setEnabled(false);

    const o_fill = MeshBuilder.CreatePlane(
      'footman_batch_hp_fill',
      { width: 1.25, height: 0.1 },
      o_scene
    );
    o_fill.material = o_fillMat;
    o_fill.isPickable = false;
    o_fill.alwaysSelectAsActiveMesh = true;
    o_fill.freezeWorldMatrix();
    o_fill.setEnabled(false);

    return { o_bg, o_fill };
  }

  public dispose(): void {
    if (this.o_beforeRenderObs) {
      this.o_scene.onBeforeRenderObservable.remove(this.o_beforeRenderObs);
    }
    this.a_slots.length = 0;
    this.o_bodyMesh.dispose(false, true);
    this.o_gearMesh.dispose(false, true);
    this.o_visionMesh.dispose(false, true);
    this.o_hpBgMesh.dispose(false, true);
    this.o_hpFillMesh.dispose(false, true);
  }
}
