export type TItemCategory = 'staff' | 'book' | 'armor';

export type TItemStatKey =
  | 'strength'
  | 'stamina'
  | 'damage'
  | 'intelligence'
  | 'armor'
  | 'mana'
  | 'speed'
  | 'crit_chance';

export interface IItemStatDefinition {
  sid_key: TItemStatKey;
  text_name: string;
  i_defaultValue: number;
  i_min: number;
  i_max: number;
}

export interface IItemStatEntry {
  sid_key: TItemStatKey;
  i_value: number;
}

export interface IItemDefinition {
  sid_id: string;
  text_name: string;
  sid_category: TItemCategory;
  a_stats: IItemStatEntry[];
}

export const A_ITEM_CATEGORIES: Array<{ sid_category: TItemCategory; text_name: string }> = [
  { sid_category: 'staff', text_name: 'Посох' },
  { sid_category: 'book', text_name: 'Книга' },
  { sid_category: 'armor', text_name: 'Броня' },
];

export const A_AVAILABLE_ITEM_STATS: IItemStatDefinition[] = [
  { sid_key: 'strength', text_name: 'Сила', i_defaultValue: 5, i_min: 0, i_max: 200 },
  { sid_key: 'stamina', text_name: 'Выносливость', i_defaultValue: 5, i_min: 0, i_max: 200 },
  { sid_key: 'damage', text_name: 'Урон', i_defaultValue: 10, i_min: 0, i_max: 500 },
  { sid_key: 'intelligence', text_name: 'Интеллект', i_defaultValue: 5, i_min: 0, i_max: 200 },
  { sid_key: 'armor', text_name: 'Броня', i_defaultValue: 8, i_min: 0, i_max: 300 },
  { sid_key: 'mana', text_name: 'Мана', i_defaultValue: 25, i_min: 0, i_max: 1000 },
  { sid_key: 'speed', text_name: 'Скорость', i_defaultValue: 2, i_min: 0, i_max: 100 },
  { sid_key: 'crit_chance', text_name: 'Крит. шанс (%)', i_defaultValue: 5, i_min: 0, i_max: 100 },
];

export const A_DEFAULT_ITEMS: IItemDefinition[] = [
  {
    sid_id: 'staff_oak',
    text_name: 'Дубовый посох',
    sid_category: 'staff',
    a_stats: [
      { sid_key: 'damage', i_value: 12 },
      { sid_key: 'intelligence', i_value: 4 },
    ],
  },
  {
    sid_id: 'staff_fire',
    text_name: 'Огненный посох',
    sid_category: 'staff',
    a_stats: [
      { sid_key: 'damage', i_value: 22 },
      { sid_key: 'intelligence', i_value: 8 },
      { sid_key: 'crit_chance', i_value: 6 },
    ],
  },
  {
    sid_id: 'staff_frost',
    text_name: 'Ледяной посох',
    sid_category: 'staff',
    a_stats: [
      { sid_key: 'damage', i_value: 18 },
      { sid_key: 'mana', i_value: 45 },
      { sid_key: 'intelligence', i_value: 7 },
    ],
  },
  {
    sid_id: 'staff_arcane',
    text_name: 'Арканный посох',
    sid_category: 'staff',
    a_stats: [
      { sid_key: 'damage', i_value: 20 },
      { sid_key: 'intelligence', i_value: 12 },
      { sid_key: 'mana', i_value: 60 },
    ],
  },
  {
    sid_id: 'staff_shadow',
    text_name: 'Теневой посох',
    sid_category: 'staff',
    a_stats: [
      { sid_key: 'damage', i_value: 26 },
      { sid_key: 'crit_chance', i_value: 10 },
      { sid_key: 'speed', i_value: 3 },
    ],
  },
  {
    sid_id: 'book_apprentice',
    text_name: 'Книга ученика',
    sid_category: 'book',
    a_stats: [
      { sid_key: 'intelligence', i_value: 6 },
      { sid_key: 'mana', i_value: 30 },
    ],
  },
  {
    sid_id: 'book_pyromancy',
    text_name: 'Том пиромантии',
    sid_category: 'book',
    a_stats: [
      { sid_key: 'damage', i_value: 15 },
      { sid_key: 'intelligence', i_value: 9 },
      { sid_key: 'crit_chance', i_value: 5 },
    ],
  },
  {
    sid_id: 'book_cryomancy',
    text_name: 'Гримуар льда',
    sid_category: 'book',
    a_stats: [
      { sid_key: 'mana', i_value: 75 },
      { sid_key: 'intelligence', i_value: 10 },
    ],
  },
  {
    sid_id: 'book_necromancy',
    text_name: 'Некрономикон',
    sid_category: 'book',
    a_stats: [
      { sid_key: 'damage', i_value: 20 },
      { sid_key: 'stamina', i_value: 12 },
      { sid_key: 'crit_chance', i_value: 8 },
    ],
  },
  {
    sid_id: 'book_astronomy',
    text_name: 'Атлас звёзд',
    sid_category: 'book',
    a_stats: [
      { sid_key: 'intelligence', i_value: 14 },
      { sid_key: 'mana', i_value: 90 },
      { sid_key: 'speed', i_value: 4 },
    ],
  },
  {
    sid_id: 'armor_leather',
    text_name: 'Кожаная броня',
    sid_category: 'armor',
    a_stats: [
      { sid_key: 'armor', i_value: 10 },
      { sid_key: 'speed', i_value: 3 },
    ],
  },
  {
    sid_id: 'armor_chainmail',
    text_name: 'Кольчуга',
    sid_category: 'armor',
    a_stats: [
      { sid_key: 'armor', i_value: 18 },
      { sid_key: 'stamina', i_value: 8 },
    ],
  },
  {
    sid_id: 'armor_plate',
    text_name: 'Латный доспех',
    sid_category: 'armor',
    a_stats: [
      { sid_key: 'armor', i_value: 32 },
      { sid_key: 'strength', i_value: 10 },
      { sid_key: 'stamina', i_value: 14 },
    ],
  },
  {
    sid_id: 'armor_mage_robe',
    text_name: 'Мантия мага',
    sid_category: 'armor',
    a_stats: [
      { sid_key: 'armor', i_value: 12 },
      { sid_key: 'intelligence', i_value: 12 },
      { sid_key: 'mana', i_value: 80 },
    ],
  },
  {
    sid_id: 'armor_dragon',
    text_name: 'Драконья броня',
    sid_category: 'armor',
    a_stats: [
      { sid_key: 'armor', i_value: 45 },
      { sid_key: 'strength', i_value: 16 },
      { sid_key: 'stamina', i_value: 20 },
      { sid_key: 'crit_chance', i_value: 5 },
    ],
  },
];

export function cloneItem(o_item: IItemDefinition): IItemDefinition {
  return {
    sid_id: o_item.sid_id,
    text_name: o_item.text_name,
    sid_category: o_item.sid_category,
    a_stats: o_item.a_stats.map((o_stat) => ({ ...o_stat })),
  };
}

export function hydrateItems(a_raw?: IItemDefinition[]): IItemDefinition[] {
  if (!Array.isArray(a_raw) || a_raw.length === 0) {
    return A_DEFAULT_ITEMS.map((o_item) => cloneItem(o_item));
  }
  const a_byId = new Map<string, IItemDefinition>();
  for (const o_raw of a_raw) {
    if (o_raw && typeof o_raw.sid_id === 'string') {
      a_byId.set(o_raw.sid_id, cloneItem(o_raw));
    }
  }
  const a_result: IItemDefinition[] = [];
  for (const o_default of A_DEFAULT_ITEMS) {
    const o_saved = a_byId.get(o_default.sid_id);
    if (o_saved) {
      a_result.push(o_saved);
      a_byId.delete(o_default.sid_id);
    } else {
      a_result.push(cloneItem(o_default));
    }
  }
  for (const o_extra of a_byId.values()) {
    a_result.push(o_extra);
  }
  return a_result;
}
