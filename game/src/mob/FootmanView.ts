import { Scene } from '@babylonjs/core/scene';
import { IRgbColor } from '../map/MapLayout';
import { FootmanBatchRenderer, IFootmanSlot } from './FootmanBatchRenderer';

/**
 * Lightweight handle for a single footman mob backed by FootmanBatchRenderer (Thin Instances).
 */
export class FootmanView {
  private readonly o_batch: FootmanBatchRenderer;
  private readonly o_slot: IFootmanSlot;

  public constructor(
    o_scene: Scene,
    f_startX: number,
    f_startZ: number,
    f_startFacing: number,
    o_teamColor?: IRgbColor
  ) {
    this.o_batch = FootmanBatchRenderer.getForScene(o_scene);
    this.o_slot = {
      i_slotIndex: -1,
      f_x: f_startX,
      f_y: 0,
      f_z: f_startZ,
      f_facing: f_startFacing,
      f_deathRotX: 0,
      f_scaleW: 1,
      f_scaleH: 1,
      f_r: o_teamColor ? o_teamColor.f_r : 0.78,
      f_g: o_teamColor ? o_teamColor.f_g : 0.78,
      f_b: o_teamColor ? o_teamColor.f_b : 0.78,
      is_visionVisible: false,
      f_visionRadius: 12,
      is_hpVisible: false,
      f_hpRatio: 1,
    };
    this.o_batch.registerSlot(this.o_slot);
  }

  public setPositionAndFacing(f_x: number, f_z: number, f_facing: number): void {
    this.o_slot.f_x = f_x;
    this.o_slot.f_z = f_z;
    this.o_slot.f_facing = f_facing;
    this.o_batch.markDirty();
  }

  public setTeamColor(o_teamColor: IRgbColor): void {
    this.o_slot.f_r = o_teamColor.f_r;
    this.o_slot.f_g = o_teamColor.f_g;
    this.o_slot.f_b = o_teamColor.f_b;
    this.o_batch.markDirty();
  }

  public setVisionArea(is_visible: boolean, f_radius: number): void {
    if (
      this.o_slot.is_visionVisible === is_visible &&
      (!is_visible || this.o_slot.f_visionRadius === f_radius)
    ) {
      return;
    }
    this.o_slot.is_visionVisible = is_visible;
    this.o_slot.f_visionRadius = f_radius;
    this.o_batch.markDirty();
  }

  public setHealthBarVisible(is_visible: boolean, f_hpRatio = 1): void {
    const f_clamped = Math.max(0, Math.min(1, f_hpRatio));
    this.o_batch.setSlotHpVisible(this.o_slot, is_visible, f_clamped);
  }

  public setDeathProgress(f_t: number): void {
    const f_clamped = Math.max(0, Math.min(1, f_t));
    this.o_slot.f_deathRotX = f_clamped * (Math.PI * 0.5);
    this.o_slot.f_y = -0.35 * f_clamped;
    this.o_slot.is_visionVisible = false;
    this.o_batch.setSlotHpVisible(this.o_slot, false, this.o_slot.f_hpRatio);
    this.o_batch.markDirty();
  }

  public setScale(f_width: number, f_height: number): void {
    this.o_slot.f_scaleW = f_width;
    this.o_slot.f_scaleH = f_height;
    this.o_batch.markDirty();
  }

  public dispose(): void {
    this.o_batch.unregisterSlot(this.o_slot);
  }
}
