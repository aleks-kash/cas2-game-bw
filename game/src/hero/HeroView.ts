import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IRgbColor } from '../map/MapLayout';
import { MeshColorHelper } from '../map/MeshColorHelper';

/**
 * Low-poly wizard hero stub mesh scaled larger than regular lane mobs.
 */
export class HeroView {
  private static o_sharedHpBgMat: StandardMaterial | null = null;
  private static o_sharedHpFillMat: StandardMaterial | null = null;

  private readonly o_mesh: Mesh;
  private readonly o_visionMesh: Mesh;
  private o_hpBgMesh: Mesh | null = null;
  private o_hpFillMesh: Mesh | null = null;
  private f_lastX: number;
  private f_lastZ: number;
  private f_lastFacing: number;

  public constructor(
    o_scene: Scene,
    f_startX: number,
    f_startZ: number,
    f_startFacing: number,
    o_teamColor?: IRgbColor
  ) {
    const o_robe = MeshBuilder.CreateCylinder(
      'hero_robe',
      { diameterTop: 0.72, diameterBottom: 1.38, height: 1.9, tessellation: 8 },
      o_scene
    );
    o_robe.position.y = 0.95;
    o_robe.bakeCurrentTransformIntoVertices();
    if (o_teamColor) {
      MeshColorHelper.paintUniformColor(o_robe, o_teamColor.f_r, o_teamColor.f_g, o_teamColor.f_b);
    } else {
      MeshColorHelper.paintUniformColor(o_robe, 0.20, 0.38, 0.80);
    }

    const o_head = MeshBuilder.CreateSphere(
      'hero_head',
      { diameter: 0.74, segments: 6 },
      o_scene
    );
    o_head.position.y = 2.15;
    o_head.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_head, 0.92, 0.76, 0.62);

    const o_hatBrim = MeshBuilder.CreateCylinder(
      'hero_hat_brim',
      { diameter: 1.45, height: 0.14, tessellation: 8 },
      o_scene
    );
    o_hatBrim.position.y = 2.46;
    o_hatBrim.bakeCurrentTransformIntoVertices();
    if (o_teamColor) {
      MeshColorHelper.paintUniformColor(
        o_hatBrim,
        o_teamColor.f_r * 0.65,
        o_teamColor.f_g * 0.65,
        o_teamColor.f_b * 0.65
      );
    } else {
      MeshColorHelper.paintUniformColor(o_hatBrim, 0.11, 0.20, 0.48);
    }

    const o_hatCone = MeshBuilder.CreateCylinder(
      'hero_hat_cone',
      { diameterTop: 0.08, diameterBottom: 0.95, height: 1.0, tessellation: 8 },
      o_scene
    );
    o_hatCone.position.y = 2.98;
    o_hatCone.bakeCurrentTransformIntoVertices();
    if (o_teamColor) {
      MeshColorHelper.paintUniformColor(
        o_hatCone,
        o_teamColor.f_r * 0.65,
        o_teamColor.f_g * 0.65,
        o_teamColor.f_b * 0.65
      );
    } else {
      MeshColorHelper.paintUniformColor(o_hatCone, 0.11, 0.20, 0.48);
    }

    const o_staff = MeshBuilder.CreateCylinder(
      'hero_staff',
      { diameter: 0.12, height: 2.5, tessellation: 6 },
      o_scene
    );
    o_staff.position.set(0.72, 1.25, 0.28);
    o_staff.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_staff, 0.48, 0.29, 0.15);

    const o_orb = MeshBuilder.CreateIcoSphere(
      'hero_staff_orb',
      { radius: 0.22, subdivisions: 1, flat: true },
      o_scene
    );
    o_orb.position.set(0.72, 2.58, 0.28);
    o_orb.bakeCurrentTransformIntoVertices();
    MeshColorHelper.paintUniformColor(o_orb, 0.22, 0.86, 0.92);

    const o_merged = Mesh.MergeMeshes(
      [o_robe, o_head, o_hatBrim, o_hatCone, o_staff, o_orb],
      true,
      true,
      undefined,
      false,
      false
    );

    if (!o_merged) {
      throw new Error('Не удалось собрать меш героя');
    }

    const o_mat = new StandardMaterial('hero_mat', o_scene);
    o_mat.diffuseColor = Color3.White();
    o_mat.specularColor = new Color3(0.15, 0.15, 0.15);
    o_mat.freeze();

    o_merged.name = 'player_hero';
    o_merged.material = o_mat;
    o_merged.isPickable = false;
    o_merged.position.set(f_startX, 0, f_startZ);
    o_merged.rotation.y = f_startFacing;

    this.o_mesh = o_merged;
    this.f_lastX = f_startX;
    this.f_lastZ = f_startZ;
    this.f_lastFacing = f_startFacing;

    const o_visionMat = new StandardMaterial('hero_vision_mat', o_scene);
    o_visionMat.emissiveColor = new Color3(0.25, 0.85, 1.0);
    o_visionMat.diffuseColor = new Color3(0.25, 0.85, 1.0);
    o_visionMat.specularColor = Color3.Black();
    o_visionMat.disableLighting = true;
    o_visionMat.alpha = 0.45;
    o_visionMat.freeze();

    this.o_visionMesh = MeshBuilder.CreateTorus(
      'hero_vision_ring',
      { diameter: 2, thickness: 0.06, tessellation: 48 },
      o_scene
    );
    this.o_visionMesh.material = o_visionMat;
    this.o_visionMesh.isPickable = false;
    this.o_visionMesh.position.set(f_startX, 0.06, f_startZ);
    this.o_visionMesh.setEnabled(false);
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

  public setScale(f_width: number, f_height: number): void {
    this.o_mesh.scaling.set(f_width, f_height, f_width);
  }

  public syncTransform(f_x: number, f_z: number, f_facing: number): void {
    if (f_x !== this.f_lastX) {
      this.o_mesh.position.x = f_x;
      this.f_lastX = f_x;
    }
    if (f_z !== this.f_lastZ) {
      this.o_mesh.position.z = f_z;
      this.f_lastZ = f_z;
    }
    if (f_facing !== this.f_lastFacing) {
      this.o_mesh.rotation.y = f_facing;
      this.f_lastFacing = f_facing;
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
      if (!HeroView.o_sharedHpBgMat || HeroView.o_sharedHpBgMat.getScene() !== o_scene) {
        const o_bgMat = new StandardMaterial('hero_hp_bg_mat', o_scene);
        o_bgMat.diffuseColor = new Color3(0, 0, 0);
        o_bgMat.emissiveColor = new Color3(0, 0, 0);
        o_bgMat.specularColor = new Color3(0, 0, 0);
        o_bgMat.disableLighting = true;
        HeroView.o_sharedHpBgMat = o_bgMat;
      }
      if (!HeroView.o_sharedHpFillMat || HeroView.o_sharedHpFillMat.getScene() !== o_scene) {
        const o_fillMat = new StandardMaterial('hero_hp_fill_mat', o_scene);
        o_fillMat.diffuseColor = new Color3(0.9, 0.15, 0.15);
        o_fillMat.emissiveColor = new Color3(0.9, 0.15, 0.15);
        o_fillMat.specularColor = new Color3(0, 0, 0);
        o_fillMat.disableLighting = true;
        HeroView.o_sharedHpFillMat = o_fillMat;
      }

      const o_bg = MeshBuilder.CreatePlane('hero_hp_bg', { width: 1.5, height: 0.18 }, o_scene);
      o_bg.material = HeroView.o_sharedHpBgMat;
      o_bg.parent = this.o_mesh;
      o_bg.position.set(0, 4.2, 0);
      o_bg.billboardMode = Mesh.BILLBOARDMODE_ALL;
      o_bg.isPickable = false;

      const o_fill = MeshBuilder.CreatePlane('hero_hp_fill', { width: 1.4, height: 0.12 }, o_scene);
      o_fill.material = HeroView.o_sharedHpFillMat;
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
      this.o_hpFillMesh.position.x = -0.7 * (1 - f_clamped);
    }
  }

  public dispose(): void {
    this.o_hpFillMesh?.dispose(false, false);
    this.o_hpBgMesh?.dispose(false, false);
    this.o_mesh.dispose(false, true);
    this.o_visionMesh.dispose(false, true);
  }
}

