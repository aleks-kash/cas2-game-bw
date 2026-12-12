import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IRgbColor } from '../map/MapLayout';
import { MeshColorHelper } from '../map/MeshColorHelper';

/**
 * Low-poly footman mob stub mesh with armor, helmet, shield, and sword.
 */
export class FootmanView {
  private static readonly o_teamMatCache = new Map<string, StandardMaterial>();
  private static readonly o_teamVisionMatCache = new Map<string, StandardMaterial>();
  private static o_sharedHpBgMat: StandardMaterial | null = null;
  private static o_sharedHpFillMat: StandardMaterial | null = null;
  private static o_templateMesh: Mesh | null = null;

  private readonly o_mesh: Mesh;
  private readonly o_visionMesh: Mesh;
  private o_hpBgMesh: Mesh | null = null;
  private o_hpFillMesh: Mesh | null = null;

  public constructor(
    o_scene: Scene,
    f_startX: number,
    f_startZ: number,
    f_startFacing: number,
    o_teamColor?: IRgbColor
  ) {
    if (
      !FootmanView.o_templateMesh ||
      FootmanView.o_templateMesh.getScene() !== o_scene ||
      FootmanView.o_templateMesh.isDisposed()
    ) {
      const o_torso = MeshBuilder.CreateBox(
      'footman_torso',
      { width: 0.72, height: 1.05, depth: 0.45 },
      o_scene
    );
    o_torso.position.y = 1.05;
    o_torso.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_torso, 0.42, 0.48, 0.54);

    const o_legs = MeshBuilder.CreateBox(
      'footman_legs',
      { width: 0.56, height: 0.55, depth: 0.36 },
      o_scene
    );
    o_legs.position.y = 0.275;
    o_legs.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_legs, 0.23, 0.26, 0.32);

    const o_head = MeshBuilder.CreateSphere(
      'footman_head',
      { diameter: 0.52, segments: 6 },
      o_scene
    );
    o_head.position.y = 1.85;
    o_head.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_head, 0.92, 0.75, 0.63);

    const o_swordBlade = MeshBuilder.CreateBox(
      'footman_sword_blade',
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
        throw new Error('Не удалось собрать меш пехотинца');
      }
      o_merged.setEnabled(false);
      FootmanView.o_templateMesh = o_merged;
    }

    const o_merged = FootmanView.o_templateMesh.clone('mob_footman', null, true);
    if (!o_merged) {
      throw new Error('Не удалось клонировать меш пехотинца');
    }
    o_merged.setEnabled(true);

    const s_colorKey = o_teamColor
      ? `${o_teamColor.f_r.toFixed(2)}_${o_teamColor.f_g.toFixed(2)}_${o_teamColor.f_b.toFixed(2)}`
      : 'default';
    let o_bodyMat = FootmanView.o_teamMatCache.get('default');
    if (!o_bodyMat || o_bodyMat.getScene() !== o_scene) {
      o_bodyMat = new StandardMaterial('footman_body_mat', o_scene);
      o_bodyMat.diffuseColor = Color3.White();
      o_bodyMat.specularColor = new Color3(0.2, 0.2, 0.2);
      o_bodyMat.freeze();
      FootmanView.o_teamMatCache.set('default', o_bodyMat);
    }
    o_merged.material = o_bodyMat;

    let o_shieldMat = FootmanView.o_teamMatCache.get(s_colorKey);
    if (!o_shieldMat || o_shieldMat.getScene() !== o_scene) {
      o_shieldMat = new StandardMaterial(`footman_shield_mat_${s_colorKey}`, o_scene);
      if (o_teamColor) {
        o_shieldMat.diffuseColor = new Color3(
          o_teamColor.f_r,
          o_teamColor.f_g,
          o_teamColor.f_b
        );
        o_shieldMat.emissiveColor = new Color3(
          o_teamColor.f_r * 0.35,
          o_teamColor.f_g * 0.35,
          o_teamColor.f_b * 0.35
        );
      } else {
        o_shieldMat.diffuseColor = new Color3(0.78, 0.78, 0.78);
      }
      o_shieldMat.specularColor = new Color3(0.2, 0.2, 0.2);
      o_shieldMat.freeze();
      FootmanView.o_teamMatCache.set(s_colorKey, o_shieldMat);
    }
    const o_shield = MeshBuilder.CreateBox(
      'footman_shield',
      { width: 0.14, height: 0.85, depth: 0.58 },
      o_scene
    );
    o_shield.parent = o_merged;
    o_shield.position.set(-0.48, 1.08, 0.14);
    o_shield.material = o_shieldMat;
    o_shield.isPickable = false;

    const o_helmet = MeshBuilder.CreateCylinder(
      'footman_helmet',
      { diameterTop: 0.42, diameterBottom: 0.62, height: 0.36, tessellation: 8 },
      o_scene
    );
    o_helmet.parent = o_merged;
    o_helmet.position.y = 2.02;
    o_helmet.material = o_shieldMat;
    o_helmet.isPickable = false;

    o_merged.name = 'mob_footman';
    o_merged.isPickable = false;
    o_merged.position.set(f_startX, 0, f_startZ);
    o_merged.rotation.y = f_startFacing;

    this.o_mesh = o_merged;

    const f_vr = o_teamColor ? o_teamColor.f_r : 0.85;
    const f_vg = o_teamColor ? o_teamColor.f_g : 0.25;
    const f_vb = o_teamColor ? o_teamColor.f_b : 0.25;
    const sid_visionKey = `${f_vr.toFixed(2)}_${f_vg.toFixed(2)}_${f_vb.toFixed(2)}`;
    let o_visionMat = FootmanView.o_teamVisionMatCache.get(sid_visionKey);
    if (!o_visionMat || o_visionMat.getScene() !== o_scene) {
      o_visionMat = new StandardMaterial(`footman_vision_mat_${sid_visionKey}`, o_scene);
      o_visionMat.emissiveColor = new Color3(f_vr, f_vg, f_vb);
      o_visionMat.diffuseColor = new Color3(f_vr, f_vg, f_vb);
      o_visionMat.specularColor = Color3.Black();
      o_visionMat.disableLighting = true;
      o_visionMat.alpha = 0.45;
      o_visionMat.freeze();
      FootmanView.o_teamVisionMatCache.set(sid_visionKey, o_visionMat);
    }

    this.o_visionMesh = MeshBuilder.CreateTorus(
      'footman_vision_ring',
      { diameter: 2, thickness: 0.06, tessellation: 48 },
      o_scene
    );
    this.o_visionMesh.material = o_visionMat;
    this.o_visionMesh.isPickable = false;
    this.o_visionMesh.position.set(f_startX, 0.06, f_startZ);
    this.o_visionMesh.setEnabled(false);
  }

  public setPositionAndFacing(f_x: number, f_z: number, f_facing: number): void {
    this.o_mesh.position.x = f_x;
    this.o_mesh.position.z = f_z;
    this.o_mesh.rotation.y = f_facing;
    if (this.o_visionMesh.isEnabled()) {
      this.o_visionMesh.position.x = f_x;
      this.o_visionMesh.position.z = f_z;
    }
  }

  public setTeamColor(o_teamColor: IRgbColor): void {
    const o_mat = this.o_mesh.material as StandardMaterial | null;
    if (o_mat) {
      o_mat.diffuseColor = new Color3(
        0.3 + o_teamColor.f_r * 0.7,
        0.3 + o_teamColor.f_g * 0.7,
        0.3 + o_teamColor.f_b * 0.7
      );
      o_mat.emissiveColor = new Color3(
        o_teamColor.f_r * 0.6,
        o_teamColor.f_g * 0.6,
        o_teamColor.f_b * 0.6
      );
    }
  }

  public setVisionArea(is_visible: boolean, f_radius: number): void {
    this.o_visionMesh.setEnabled(is_visible);
    if (is_visible) {
      this.o_visionMesh.position.set(this.o_mesh.position.x, 0.06, this.o_mesh.position.z);
      this.o_visionMesh.scaling.set(f_radius, 1, f_radius);
    }
  }

  public setHealthBarVisible(is_visible: boolean, f_hpRatio = 1): void {
    if (!is_visible) {
      if (this.o_hpBgMesh) {
        this.o_hpBgMesh.setEnabled(false);
      }
      return;
    }

    if (!this.o_hpBgMesh || this.o_hpBgMesh.isDisposed()) {
      const o_scene = this.o_mesh.getScene();
      if (
        !FootmanView.o_sharedHpBgMat ||
        FootmanView.o_sharedHpBgMat.getScene() !== o_scene
      ) {
        const o_bgMat = new StandardMaterial('footman_hp_bg_mat', o_scene);
        o_bgMat.diffuseColor = new Color3(0, 0, 0);
        o_bgMat.emissiveColor = new Color3(0, 0, 0);
        o_bgMat.specularColor = new Color3(0, 0, 0);
        o_bgMat.disableLighting = true;
        FootmanView.o_sharedHpBgMat = o_bgMat;
      }
      if (
        !FootmanView.o_sharedHpFillMat ||
        FootmanView.o_sharedHpFillMat.getScene() !== o_scene
      ) {
        const o_fillMat = new StandardMaterial('footman_hp_fill_mat', o_scene);
        o_fillMat.diffuseColor = new Color3(0.9, 0.15, 0.15);
        o_fillMat.emissiveColor = new Color3(0.9, 0.15, 0.15);
        o_fillMat.specularColor = new Color3(0, 0, 0);
        o_fillMat.disableLighting = true;
        FootmanView.o_sharedHpFillMat = o_fillMat;
      }

      const o_bg = MeshBuilder.CreatePlane(
        'footman_hp_bg',
        { width: 1.35, height: 0.16 },
        o_scene
      );
      o_bg.material = FootmanView.o_sharedHpBgMat;
      o_bg.parent = this.o_mesh;
      o_bg.position.set(0, 2.55, 0);
      o_bg.billboardMode = Mesh.BILLBOARDMODE_ALL;
      o_bg.isPickable = false;

      const o_fill = MeshBuilder.CreatePlane(
        'footman_hp_fill',
        { width: 1.25, height: 0.1 },
        o_scene
      );
      o_fill.material = FootmanView.o_sharedHpFillMat;
      o_fill.parent = o_bg;
      o_fill.position.set(0, 0, -0.01);
      o_fill.isPickable = false;

      this.o_hpBgMesh = o_bg;
      this.o_hpFillMesh = o_fill;
    }

    this.o_hpBgMesh.setEnabled(true);
    if (this.o_hpFillMesh) {
      const f_clamped = Math.max(0, Math.min(1, f_hpRatio));
      this.o_hpFillMesh.scaling.x = f_clamped;
      this.o_hpFillMesh.position.x = -0.625 * (1 - f_clamped);
    }
  }

  public setDeathProgress(f_t: number): void {
    const f_clamped = Math.max(0, Math.min(1, f_t));
    this.o_mesh.rotation.x = f_clamped * (Math.PI * 0.5);
    this.o_mesh.position.y = -0.35 * f_clamped;
    this.o_visionMesh.setEnabled(false);
    if (this.o_hpBgMesh) {
      this.o_hpBgMesh.setEnabled(false);
    }
  }

  public setScale(f_width: number, f_height: number): void {
    this.o_mesh.scaling.set(f_width, f_height, f_width);
  }

  public dispose(): void {
    this.o_hpFillMesh?.dispose(false, false);
    this.o_hpBgMesh?.dispose(false, false);
    this.o_mesh.dispose(false, false);
    this.o_visionMesh.dispose(false, false);
  }
}

