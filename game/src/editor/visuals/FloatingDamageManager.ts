import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';

interface IFloatingDamageItem {
  o_mesh: Mesh;
  o_mat: StandardMaterial;
  f_elapsed: number;
  f_duration: number;
}

/**
 * Spawns and animates floating 3D damage numbers above hit entities.
 */
export class FloatingDamageManager {
  private readonly o_scene: Scene;
  private readonly a_items: IFloatingDamageItem[] = [];
  private readonly o_texCache = new Map<string, DynamicTexture>();

  public constructor(o_scene: Scene) {
    this.o_scene = o_scene;
  }

  public spawnDamageNumber(f_x: number, f_y: number, f_z: number, i_damage: number): void {
    const text_dmg = `-${Math.round(i_damage)}`;
    let o_tex = this.o_texCache.get(text_dmg);
    if (!o_tex) {
      o_tex = new DynamicTexture(`dmg_num_tex_${text_dmg}`, { width: 128, height: 64 }, this.o_scene, false);
      o_tex.hasAlpha = true;
      const o_ctx = o_tex.getContext();
      o_ctx.clearRect(0, 0, 128, 64);
      o_ctx.font = 'bold 40px sans-serif';
      o_ctx.fillStyle = '#ff3b30';
      o_ctx.strokeStyle = '#000000';
      o_ctx.lineWidth = 6;
      o_ctx.strokeText(text_dmg, 16, 46);
      o_ctx.fillText(text_dmg, 16, 46);
      o_tex.update();
      this.o_texCache.set(text_dmg, o_tex);
    }

    const o_mat = new StandardMaterial('dmg_num_mat', this.o_scene);
    o_mat.diffuseTexture = o_tex;
    o_mat.useAlphaFromDiffuseTexture = true;
    o_mat.emissiveColor = new Color3(1, 1, 1);
    o_mat.disableLighting = true;
    o_mat.backFaceCulling = false;

    const o_mesh = MeshBuilder.CreatePlane('dmg_num_plane', { width: 1.6, height: 0.8 }, this.o_scene);
    o_mesh.material = o_mat;
    o_mesh.position.set(f_x, f_y, f_z);
    o_mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    o_mesh.isPickable = false;

    this.a_items.push({
      o_mesh,
      o_mat,
      f_elapsed: 0,
      f_duration: 1.15,
    });
  }

  public update(f_dt: number): void {
    for (let i_i = this.a_items.length - 1; i_i >= 0; i_i--) {
      const o_item = this.a_items[i_i];
      o_item.f_elapsed += f_dt;
      o_item.o_mesh.position.y += f_dt * 1.4;
      const f_t = o_item.f_elapsed / o_item.f_duration;
      o_item.o_mat.alpha = Math.max(0, 1 - f_t);
      if (o_item.f_elapsed >= o_item.f_duration) {
        o_item.o_mat.diffuseTexture = null;
        o_item.o_mat.dispose(false, false);
        o_item.o_mesh.dispose(false, false);
        this.a_items.splice(i_i, 1);
      }
    }
  }

  public dispose(): void {
    for (const o_item of this.a_items) {
      o_item.o_mat.diffuseTexture = null;
      o_item.o_mat.dispose(false, false);
      o_item.o_mesh.dispose(false, false);
    }
    this.a_items.length = 0;
    for (const o_tex of this.o_texCache.values()) {
      o_tex.dispose();
    }
    this.o_texCache.clear();
  }
}

