export interface ISelectableEntity {
  readonly sid_id: string;
  readonly text_name: string;
  readonly text_role: string;
  readonly text_hp: string;
  readonly text_mana?: string;
  readonly f_pickRadius: number;
  getPosX(): number;
  getPosZ(): number;
}

/**
 * Registry of selectable world entities (heroes, buildings, units) for LMB click and box selection.
 */
export class SelectableRegistry {
  private readonly a_entities: ISelectableEntity[];

  public constructor() {
    this.a_entities = [];
  }

  public register(o_entity: ISelectableEntity): void {
    this.a_entities.push(o_entity);
  }

  public findClosest(f_worldX: number, f_worldZ: number): ISelectableEntity | null {
    let o_best: ISelectableEntity | null = null;
    let f_bestDistSq = Number.POSITIVE_INFINITY;

    for (const o_entity of this.a_entities) {
      const f_dx = f_worldX - o_entity.getPosX();
      const f_dz = f_worldZ - o_entity.getPosZ();
      const f_distSq = f_dx * f_dx + f_dz * f_dz;
      const f_maxSq = o_entity.f_pickRadius * o_entity.f_pickRadius;
      if (f_distSq <= f_maxSq && f_distSq < f_bestDistSq) {
        f_bestDistSq = f_distSq;
        o_best = o_entity;
      }
    }

    return o_best;
  }

  public getAll(): readonly ISelectableEntity[] {
    return this.a_entities;
  }
}

