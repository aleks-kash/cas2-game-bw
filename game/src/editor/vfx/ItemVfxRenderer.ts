import { TItemCategory } from '../types/ItemTypes';

export interface IItemVisualStyle {
  s_primary: string;
  s_secondary: string;
  s_accent: string;
  s_glow: string;
  sid_shape: string;
}

const O_ITEM_STYLES: Record<string, IItemVisualStyle> = {
  staff_oak: {
    s_primary: '#6b4226',
    s_secondary: '#b07d4f',
    s_accent: '#84cc16',
    s_glow: 'rgba(132, 204, 22, 0.45)',
    sid_shape: 'orb',
  },
  staff_fire: {
    s_primary: '#7c2d12',
    s_secondary: '#fb923c',
    s_accent: '#ef4444',
    s_glow: 'rgba(239, 68, 68, 0.55)',
    sid_shape: 'crystal',
  },
  staff_frost: {
    s_primary: '#1e3a8a',
    s_secondary: '#93c5fd',
    s_accent: '#38bdf8',
    s_glow: 'rgba(56, 189, 248, 0.55)',
    sid_shape: 'crystal',
  },
  staff_arcane: {
    s_primary: '#4c1d95',
    s_secondary: '#d8b4fe',
    s_accent: '#a855f7',
    s_glow: 'rgba(168, 85, 247, 0.55)',
    sid_shape: 'orb',
  },
  staff_shadow: {
    s_primary: '#1f2937',
    s_secondary: '#6b7280',
    s_accent: '#ec4899',
    s_glow: 'rgba(236, 72, 153, 0.5)',
    sid_shape: 'crescent',
  },
  book_apprentice: {
    s_primary: '#1e40af',
    s_secondary: '#93c5fd',
    s_accent: '#fbbf24',
    s_glow: 'rgba(147, 197, 253, 0.45)',
    sid_shape: 'tome',
  },
  book_pyromancy: {
    s_primary: '#991b1b',
    s_secondary: '#fca5a5',
    s_accent: '#f97316',
    s_glow: 'rgba(249, 115, 22, 0.5)',
    sid_shape: 'star',
  },
  book_cryomancy: {
    s_primary: '#0e7490',
    s_secondary: '#a5f3fc',
    s_accent: '#22d3ee',
    s_glow: 'rgba(34, 211, 238, 0.5)',
    sid_shape: 'tome',
  },
  book_necromancy: {
    s_primary: '#3f6212',
    s_secondary: '#bef264',
    s_accent: '#84cc16',
    s_glow: 'rgba(132, 204, 22, 0.5)',
    sid_shape: 'star',
  },
  book_astronomy: {
    s_primary: '#312e81',
    s_secondary: '#c7d2fe',
    s_accent: '#fde047',
    s_glow: 'rgba(253, 224, 71, 0.45)',
    sid_shape: 'star',
  },
  armor_leather: {
    s_primary: '#78350f',
    s_secondary: '#d97706',
    s_accent: '#fbbf24',
    s_glow: 'rgba(217, 119, 6, 0.35)',
    sid_shape: 'plate',
  },
  armor_chainmail: {
    s_primary: '#475569',
    s_secondary: '#cbd5e1',
    s_accent: '#94a3b8',
    s_glow: 'rgba(203, 213, 225, 0.35)',
    sid_shape: 'plate',
  },
  armor_plate: {
    s_primary: '#334155',
    s_secondary: '#f1f5f9',
    s_accent: '#38bdf8',
    s_glow: 'rgba(56, 189, 248, 0.45)',
    sid_shape: 'plate',
  },
  armor_mage_robe: {
    s_primary: '#5b21b6',
    s_secondary: '#c4b5fd',
    s_accent: '#fbbf24',
    s_glow: 'rgba(167, 139, 250, 0.5)',
    sid_shape: 'plate',
  },
  armor_dragon: {
    s_primary: '#7f1d1d',
    s_secondary: '#f87171',
    s_accent: '#f59e0b',
    s_glow: 'rgba(245, 158, 11, 0.55)',
    sid_shape: 'plate',
  },
};

export function registerItemVisualStyle(sid_id: string, o_style: IItemVisualStyle): void {
  O_ITEM_STYLES[sid_id] = o_style;
}

function getFallbackStyle(sid_category: TItemCategory): IItemVisualStyle {
  if (sid_category === 'staff') {
    return {
      s_primary: '#8b5a2b',
      s_secondary: '#d4a373',
      s_accent: '#60a5fa',
      s_glow: 'rgba(96, 165, 250, 0.45)',
      sid_shape: 'orb',
    };
  }
  if (sid_category === 'book') {
    return {
      s_primary: '#6d28d9',
      s_secondary: '#c4b5fd',
      s_accent: '#fbbf24',
      s_glow: 'rgba(196, 181, 253, 0.4)',
      sid_shape: 'tome',
    };
  }
  return {
    s_primary: '#475569',
    s_secondary: '#94a3b8',
    s_accent: '#38bdf8',
    s_glow: 'rgba(148, 163, 184, 0.35)',
    sid_shape: 'plate',
  };
}

function drawStaff(
  o_ctx: CanvasRenderingContext2D,
  o_style: IItemVisualStyle,
  f_timeSec: number
): void {
  o_ctx.save();
  o_ctx.rotate(-Math.PI / 8);

  // Shaft
  const o_shaftGrad = o_ctx.createLinearGradient(-4, -52, 4, 52);
  o_shaftGrad.addColorStop(0, o_style.s_secondary);
  o_shaftGrad.addColorStop(0.5, o_style.s_primary);
  o_shaftGrad.addColorStop(1, '#1f140e');
  o_ctx.fillStyle = o_shaftGrad;
  o_ctx.beginPath();
  o_ctx.roundRect(-3.5, -34, 7, 84, 3.5);
  o_ctx.fill();

  // Metal/ornate collar
  o_ctx.fillStyle = o_style.s_secondary;
  o_ctx.beginPath();
  o_ctx.roundRect(-6, -34, 12, 7, 2);
  o_ctx.fill();

  // Head ornament
  const f_pulse = 1 + Math.sin(f_timeSec * 3.2) * 0.08;
  o_ctx.save();
  o_ctx.translate(0, -45);
  o_ctx.scale(f_pulse, f_pulse);

  const o_glowGrad = o_ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
  o_glowGrad.addColorStop(0, o_style.s_accent);
  o_glowGrad.addColorStop(0.5, o_style.s_glow);
  o_glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  o_ctx.fillStyle = o_glowGrad;
  o_ctx.beginPath();
  o_ctx.arc(0, 0, 22, 0, Math.PI * 2);
  o_ctx.fill();

  o_ctx.fillStyle = o_style.s_accent;
  o_ctx.beginPath();
  if (o_style.sid_shape === 'crystal') {
    o_ctx.moveTo(0, -14);
    o_ctx.lineTo(10, -2);
    o_ctx.lineTo(0, 12);
    o_ctx.lineTo(-10, -2);
    o_ctx.closePath();
  } else if (o_style.sid_shape === 'crescent') {
    o_ctx.arc(0, 0, 11, 0.35, Math.PI * 2 - 0.35);
    o_ctx.arc(4, 0, 8, Math.PI * 2 - 0.4, 0.4, true);
    o_ctx.closePath();
  } else {
    o_ctx.arc(0, 0, 10, 0, Math.PI * 2);
  }
  o_ctx.fill();

  // Highlight
  o_ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  o_ctx.beginPath();
  o_ctx.arc(-3, -3, 3, 0, Math.PI * 2);
  o_ctx.fill();

  o_ctx.restore();
  o_ctx.restore();
}

function drawBook(
  o_ctx: CanvasRenderingContext2D,
  o_style: IItemVisualStyle,
  f_timeSec: number
): void {
  o_ctx.save();
  const f_hover = Math.sin(f_timeSec * 2.4) * 2;
  o_ctx.translate(0, f_hover);

  // Soft aura
  const o_aura = o_ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
  o_aura.addColorStop(0, o_style.s_glow);
  o_aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  o_ctx.fillStyle = o_aura;
  o_ctx.beginPath();
  o_ctx.arc(0, 0, 44, 0, Math.PI * 2);
  o_ctx.fill();

  // Back cover & pages
  o_ctx.fillStyle = '#e2e8f0';
  o_ctx.beginPath();
  o_ctx.roundRect(-24, -30, 50, 60, 4);
  o_ctx.fill();

  // Front cover
  const o_coverGrad = o_ctx.createLinearGradient(-26, -32, 24, 32);
  o_coverGrad.addColorStop(0, o_style.s_secondary);
  o_coverGrad.addColorStop(0.5, o_style.s_primary);
  o_coverGrad.addColorStop(1, '#111827');
  o_ctx.fillStyle = o_coverGrad;
  o_ctx.beginPath();
  o_ctx.roundRect(-26, -32, 46, 62, 5);
  o_ctx.fill();

  // Spine
  o_ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  o_ctx.fillRect(-26, -32, 8, 62);

  // Trim / Emblem
  o_ctx.strokeStyle = o_style.s_accent;
  o_ctx.lineWidth = 2;
  o_ctx.strokeRect(-14, -22, 28, 42);

  o_ctx.fillStyle = o_style.s_accent;
  o_ctx.beginPath();
  if (o_style.sid_shape === 'star') {
    for (let i_idx = 0; i_idx < 5; i_idx += 1) {
      const f_angle = (i_idx * Math.PI * 2) / 5 - Math.PI / 2;
      const f_inner = f_angle + Math.PI / 5;
      if (i_idx === 0) {
        o_ctx.moveTo(Math.cos(f_angle) * 9, Math.sin(f_angle) * 9);
      } else {
        o_ctx.lineTo(Math.cos(f_angle) * 9, Math.sin(f_angle) * 9);
      }
      o_ctx.lineTo(Math.cos(f_inner) * 4, Math.sin(f_inner) * 4);
    }
    o_ctx.closePath();
  } else {
    o_ctx.moveTo(0, -10);
    o_ctx.lineTo(8, 0);
    o_ctx.lineTo(0, 10);
    o_ctx.lineTo(-8, 0);
    o_ctx.closePath();
  }
  o_ctx.fill();

  o_ctx.restore();
}

function drawArmor(
  o_ctx: CanvasRenderingContext2D,
  o_style: IItemVisualStyle,
  f_timeSec: number
): void {
  o_ctx.save();
  const f_pulse = 1 + Math.sin(f_timeSec * 2.0) * 0.02;
  o_ctx.scale(f_pulse, f_pulse);

  // Aura
  const o_aura = o_ctx.createRadialGradient(0, 0, 8, 0, 0, 46);
  o_aura.addColorStop(0, o_style.s_glow);
  o_aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  o_ctx.fillStyle = o_aura;
  o_ctx.beginPath();
  o_ctx.arc(0, 0, 46, 0, Math.PI * 2);
  o_ctx.fill();

  // Chestplate silhouette
  const o_plateGrad = o_ctx.createLinearGradient(-28, -32, 28, 34);
  o_plateGrad.addColorStop(0, o_style.s_secondary);
  o_plateGrad.addColorStop(0.55, o_style.s_primary);
  o_plateGrad.addColorStop(1, '#0f172a');
  o_ctx.fillStyle = o_plateGrad;
  o_ctx.beginPath();
  o_ctx.moveTo(-14, -30);
  o_ctx.lineTo(-32, -18);
  o_ctx.lineTo(-24, 6);
  o_ctx.lineTo(-18, 32);
  o_ctx.lineTo(0, 38);
  o_ctx.lineTo(18, 32);
  o_ctx.lineTo(24, 6);
  o_ctx.lineTo(32, -18);
  o_ctx.lineTo(14, -30);
  o_ctx.quadraticCurveTo(0, -20, -14, -30);
  o_ctx.closePath();
  o_ctx.fill();

  // Trim
  o_ctx.strokeStyle = o_style.s_accent;
  o_ctx.lineWidth = 2;
  o_ctx.stroke();

  // Center crest
  o_ctx.fillStyle = o_style.s_accent;
  o_ctx.beginPath();
  o_ctx.moveTo(0, -12);
  o_ctx.lineTo(9, 0);
  o_ctx.lineTo(0, 14);
  o_ctx.lineTo(-9, 0);
  o_ctx.closePath();
  o_ctx.fill();

  o_ctx.restore();
}

export function renderItemPreview(
  o_ctx: CanvasRenderingContext2D,
  sid_id: string,
  sid_category: TItemCategory,
  f_centerX: number,
  f_centerY: number,
  f_scale: number,
  f_timeSec: number
): void {
  const o_style = O_ITEM_STYLES[sid_id] ?? getFallbackStyle(sid_category);
  o_ctx.save();
  o_ctx.translate(f_centerX, f_centerY);
  o_ctx.scale(f_scale, f_scale);

  // Item slot frame (for shop & backpack)
  const f_frameHalf = 58;
  o_ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  o_ctx.strokeStyle = o_style.s_secondary;
  o_ctx.lineWidth = 2.5;
  o_ctx.beginPath();
  o_ctx.rect(-f_frameHalf, -f_frameHalf, f_frameHalf * 2, f_frameHalf * 2);
  o_ctx.fill();
  o_ctx.stroke();

  if (sid_category === 'staff') {
    drawStaff(o_ctx, o_style, f_timeSec);
  } else if (sid_category === 'book') {
    drawBook(o_ctx, o_style, f_timeSec);
  } else {
    drawArmor(o_ctx, o_style, f_timeSec);
  }

  o_ctx.restore();
}
