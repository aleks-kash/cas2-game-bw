import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial } from '@babylonjs/core';
import { MapLayout } from './MapLayout';

export interface ITowerCombatState {
  f_hp: number;
  f_maxHp: number;
  f_attackCooldown: number;
  o_bg: Mesh | null;
  o_fill: Mesh | null;
}

export interface ITowerMobTarget {
  sid_team: string;
  f_x: number;
  f_z: number;
  f_hp: number;
  f_maxHp: number;
}

interface ITowerProjectile {
  o_mesh: Mesh;
  o_target: ITowerMobTarget;
  f_x: number;
  f_y: number;
  f_z: number;
  f_speed: number;
  i_damage: number;
}

interface ITowerDebrisPiece {
  o_mesh: Mesh;
  f_vx: number;
  f_vy: number;
  f_vz: number;
  f_elapsed: number;
}

export interface ITowerLike {
  o_position: { f_x: number; f_z: number };
  o_customScale?: { i_maxHp?: number; f_height?: number };
}

/**
 * Управляет боевым состоянием башен (HP), отображением их полосок здоровья
 * и эффектом разлёта обломков при разрушении. Используется как в игре, так и в редакторе.
 */
export class TowerCombatManager {
  private readonly o_scene: Scene;
  private readonly o_layout: MapLayout;
  private readonly o_towerCombatMap = new Map<object, ITowerCombatState>();
  private o_towerHpBgMat: StandardMaterial | null = null;
  private o_towerHpFillMat: StandardMaterial | null = null;
  private readonly a_towerDebris: ITowerDebrisPiece[] = [];
  private readonly a_projectiles: ITowerProjectile[] = [];

  public constructor(o_scene: Scene, o_layout: MapLayout) {
    this.o_scene = o_scene;
    this.o_layout = o_layout;
  }

  public getOrCreateState(o_tower: ITowerLike): ITowerCombatState {
    let o_state = this.o_towerCombatMap.get(o_tower);
    if (!o_state) {
      const f_maxHp =
        o_tower.o_customScale?.i_maxHp ??
        this.o_layout.o_data.o_objectScales?.o_tower?.i_maxHp ??
        1500;
      o_state = { f_hp: f_maxHp, f_maxHp, f_attackCooldown: 0, o_bg: null, o_fill: null };
      this.o_towerCombatMap.set(o_tower, o_state);
    }
    return o_state;
  }

  public deleteState(o_tower: object): void {
    this.o_towerCombatMap.delete(o_tower);
  }

  public updateHealthBarVisual(
    o_tower: ITowerLike,
    o_state: ITowerCombatState,
    is_visible: boolean
  ): void {
    if (!is_visible) {
      if (o_state.o_bg) {
        o_state.o_bg.setEnabled(false);
      }
      return;
    }
    if (!o_state.o_bg || o_state.o_bg.isDisposed()) {
      if (!this.o_towerHpBgMat) {
        const o_bgMat = new StandardMaterial('tower_hp_bg_mat', this.o_scene);
        o_bgMat.diffuseColor = new Color3(0, 0, 0);
        o_bgMat.emissiveColor = new Color3(0, 0, 0);
        o_bgMat.specularColor = new Color3(0, 0, 0);
        o_bgMat.disableLighting = true;
        this.o_towerHpBgMat = o_bgMat;
      }
      if (!this.o_towerHpFillMat) {
        const o_fillMat = new StandardMaterial('tower_hp_fill_mat', this.o_scene);
        o_fillMat.diffuseColor = new Color3(0.9, 0.15, 0.15);
        o_fillMat.emissiveColor = new Color3(0.9, 0.15, 0.15);
        o_fillMat.specularColor = new Color3(0, 0, 0);
        o_fillMat.disableLighting = true;
        this.o_towerHpFillMat = o_fillMat;
      }
      const f_h =
        o_tower.o_customScale?.f_height ??
        this.o_layout.o_data.o_objectScales?.o_tower?.f_height ??
        1;
      const o_bg = MeshBuilder.CreatePlane('tower_hp_bg', { width: 2.6, height: 0.24 }, this.o_scene);
      o_bg.material = this.o_towerHpBgMat;
      o_bg.position.set(o_tower.o_position.f_x, 11.5 * f_h + 2.0, o_tower.o_position.f_z);
      o_bg.billboardMode = Mesh.BILLBOARDMODE_ALL;
      o_bg.isPickable = false;

      const o_fill = MeshBuilder.CreatePlane('tower_hp_fill', { width: 2.45, height: 0.16 }, this.o_scene);
      o_fill.material = this.o_towerHpFillMat;
      o_fill.parent = o_bg;
      o_fill.position.set(0, 0, -0.01);
      o_fill.isPickable = false;

      o_state.o_bg = o_bg;
      o_state.o_fill = o_fill;
    }
    o_state.o_bg.setEnabled(true);
    if (o_state.o_fill) {
      const f_ratio = Math.max(0, Math.min(1, o_state.f_hp / o_state.f_maxHp));
      o_state.o_fill.scaling.x = f_ratio;
      o_state.o_fill.position.x = -1.225 * (1 - f_ratio);
    }
  }

  public syncAllHealthBars(is_visible: boolean): void {
    for (const o_tower of this.o_layout.o_data.a_towers) {
      const o_state = this.getOrCreateState(o_tower);
      this.updateHealthBarVisual(o_tower, o_state, is_visible);
    }
  }

  public spawnDestructionDebris(
    f_x: number,
    f_z: number,
    o_color: { f_r: number; f_g: number; f_b: number }
  ): void {
    const o_mat = new StandardMaterial('tower_debris_mat', this.o_scene);
    o_mat.diffuseColor = new Color3(o_color.f_r, o_color.f_g, o_color.f_b);
    o_mat.emissiveColor = new Color3(o_color.f_r * 0.35, o_color.f_g * 0.35, o_color.f_b * 0.35);

    const i_count = 10;
    for (let i_idx = 0; i_idx < i_count; i_idx++) {
      const f_ang = (i_idx / i_count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const f_speed = 2.5 + Math.random() * 3.5;
      const f_size = 0.55 + Math.random() * 0.55;
      const o_box = MeshBuilder.CreateBox(`tower_debris_${i_idx}`, { size: f_size }, this.o_scene);
      o_box.material = o_mat;
      o_box.position.set(
        f_x + Math.cos(f_ang) * 0.6,
        1.5 + Math.random() * 3.5,
        f_z + Math.sin(f_ang) * 0.6
      );
      o_box.isPickable = false;
      this.a_towerDebris.push({
        o_mesh: o_box,
        f_vx: Math.cos(f_ang) * f_speed,
        f_vy: 4.0 + Math.random() * 4.0,
        f_vz: Math.sin(f_ang) * f_speed,
        f_elapsed: 0,
      });
    }
  }

  public updateDebris(f_dt: number): void {
    const f_duration = 0.75;
    for (let i_idx = this.a_towerDebris.length - 1; i_idx >= 0; i_idx--) {
      const o_deb = this.a_towerDebris[i_idx];
      o_deb.f_elapsed += f_dt;
      o_deb.f_vy -= 14.0 * f_dt;
      o_deb.o_mesh.position.x += o_deb.f_vx * f_dt;
      o_deb.o_mesh.position.y = Math.max(0.15, o_deb.o_mesh.position.y + o_deb.f_vy * f_dt);
      o_deb.o_mesh.position.z += o_deb.f_vz * f_dt;
      o_deb.o_mesh.rotation.x += 4.5 * f_dt;
      o_deb.o_mesh.rotation.z += 3.5 * f_dt;
      const f_scale = Math.max(0, 1 - o_deb.f_elapsed / f_duration);
      o_deb.o_mesh.scaling.setAll(f_scale);
      if (o_deb.f_elapsed >= f_duration) {
        o_deb.o_mesh.dispose(false, true);
        this.a_towerDebris.splice(i_idx, 1);
      }
    }
  }

  public clearDebris(): void {
    for (const o_deb of this.a_towerDebris) {
      if (!o_deb.o_mesh.isDisposed()) {
        o_deb.o_mesh.dispose(false, true);
      }
    }
    this.a_towerDebris.length = 0;
  }

  public stepTowerCombat(
    f_dt: number,
    a_mobs: readonly ITowerMobTarget[],
    fn_onHitMob: (o_mob: ITowerMobTarget, i_damage: number) => void
  ): void {
    const o_defaultTowerCfg = this.o_layout.o_data.o_objectScales?.o_tower;
    const f_defaultRange = o_defaultTowerCfg?.f_visionRadius ?? 14;
    const a_spells = this.o_layout.o_data.a_spells;

    for (const o_tower of this.o_layout.o_data.a_towers) {
      const o_state = this.getOrCreateState(o_tower);
      if (o_state.f_hp <= 0) {
        continue;
      }
      o_state.f_attackCooldown = Math.max(0, o_state.f_attackCooldown - f_dt);
      if (o_state.f_attackCooldown > 0) {
        continue;
      }

      const sid_towerTeam = o_tower.sid_team.startsWith('sid_')
        ? o_tower.sid_team
        : `sid_${o_tower.sid_team}`;
      const f_range = o_tower.o_customScale?.f_visionRadius ?? f_defaultRange;

      let o_bestMob: ITowerMobTarget | null = null;
      let f_bestDist = f_range;
      for (const o_mob of a_mobs) {
        if (o_mob.f_hp <= 0) {
          continue;
        }
        const sid_mobTeam = o_mob.sid_team.startsWith('sid_')
          ? o_mob.sid_team
          : `sid_${o_mob.sid_team}`;
        if (sid_mobTeam === sid_towerTeam) {
          continue;
        }
        const f_dist = Math.hypot(o_mob.f_x - o_tower.o_position.f_x, o_mob.f_z - o_tower.o_position.f_z);
        if (f_dist <= f_bestDist) {
          f_bestDist = f_dist;
          o_bestMob = o_mob;
        }
      }

      if (!o_bestMob) {
        continue;
      }

      const sid_spellId =
        o_tower.o_customScale?.sid_spellId ?? o_defaultTowerCfg?.sid_spellId ?? 'cannon_shot';
      const o_spell = a_spells.find((o_s) => o_s.sid_id === sid_spellId) ?? a_spells[0];
      const i_damage =
        o_tower.o_customScale?.i_attackDamage ??
        o_defaultTowerCfg?.i_attackDamage ??
        o_spell?.i_damage ??
        65;
      const f_speed = o_spell?.f_projectileSpeed ?? 24;
      const f_scale = o_spell?.f_scale ?? 1.0;
      const f_h = o_tower.o_customScale?.f_height ?? o_defaultTowerCfg?.f_height ?? 1;

      const o_mesh = MeshBuilder.CreateSphere(
        'tower_spell_proj',
        { diameter: 0.7 * f_scale, segments: 8 },
        this.o_scene
      );
      const o_mat = new StandardMaterial('tower_spell_proj_mat', this.o_scene);
      o_mat.emissiveColor = this.getSpellColor(o_spell?.sid_visual ?? 'cannon_shot');
      o_mat.disableLighting = true;
      o_mesh.material = o_mat;
      o_mesh.isPickable = false;

      const f_startY = 10.2 * f_h;
      o_mesh.position.set(o_tower.o_position.f_x, f_startY, o_tower.o_position.f_z);

      this.a_projectiles.push({
        o_mesh,
        o_target: o_bestMob,
        f_x: o_tower.o_position.f_x,
        f_y: f_startY,
        f_z: o_tower.o_position.f_z,
        f_speed,
        i_damage,
      });
      o_state.f_attackCooldown = 1.4;
    }

    for (let i_idx = this.a_projectiles.length - 1; i_idx >= 0; i_idx -= 1) {
      const o_proj = this.a_projectiles[i_idx];
      if (o_proj.o_target.f_hp <= 0) {
        o_proj.o_mesh.dispose(false, true);
        this.a_projectiles.splice(i_idx, 1);
        continue;
      }

      const f_dx = o_proj.o_target.f_x - o_proj.f_x;
      const f_dy = 1.2 - o_proj.f_y;
      const f_dz = o_proj.o_target.f_z - o_proj.f_z;
      const f_dist = Math.hypot(f_dx, f_dy, f_dz);
      const f_step = o_proj.f_speed * f_dt;

      if (f_dist <= f_step + 0.5) {
        fn_onHitMob(o_proj.o_target, o_proj.i_damage);
        o_proj.o_mesh.dispose(false, true);
        this.a_projectiles.splice(i_idx, 1);
        continue;
      }

      const f_inv = 1 / Math.max(0.001, f_dist);
      o_proj.f_x += f_dx * f_inv * f_step;
      o_proj.f_y += f_dy * f_inv * f_step;
      o_proj.f_z += f_dz * f_inv * f_step;
      o_proj.o_mesh.position.set(o_proj.f_x, o_proj.f_y, o_proj.f_z);
    }
  }

  private getSpellColor(sid_visual: string): Color3 {
    switch (sid_visual) {
      case 'fire_ball':
      case 'fire_comet':
        return new Color3(1.0, 0.45, 0.1);
      case 'ice_shard':
      case 'ice_arrow':
        return new Color3(0.45, 0.85, 1.0);
      case 'electro_field':
        return new Color3(0.55, 0.7, 1.0);
      case 'poison_orb':
        return new Color3(0.35, 0.9, 0.35);
      case 'acid_orb':
        return new Color3(0.7, 1.0, 0.2);
      default:
        return new Color3(0.95, 0.9, 0.75);
    }
  }

  public dispose(): void {
    this.clearDebris();
    for (const o_proj of this.a_projectiles) {
      o_proj.o_mesh.dispose(false, true);
    }
    this.a_projectiles.length = 0;
    this.o_towerCombatMap.clear();
    if (this.o_towerHpBgMat) {
      this.o_towerHpBgMat.dispose();
      this.o_towerHpBgMat = null;
    }
    if (this.o_towerHpFillMat) {
      this.o_towerHpFillMat.dispose();
      this.o_towerHpFillMat = null;
    }
  }
}

