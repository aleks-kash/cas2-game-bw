/**
 * Deterministic PRNG (Mulberry32) for reproducible procedural map layout.
 */
export class SeededRandom {
  private i_state: number;

  public constructor(i_seed: number) {
    this.i_state = i_seed >>> 0;
  }

  /**
   * Returns a pseudo-random float in [0, 1).
   */
  public nextFloat(): number {
    this.i_state = (this.i_state + 0x6d2b79f5) | 0;
    let i_mixed = Math.imul(this.i_state ^ (this.i_state >>> 15), 1 | this.i_state);
    i_mixed = (i_mixed + Math.imul(i_mixed ^ (i_mixed >>> 7), 61 | i_mixed)) ^ i_mixed;
    return ((i_mixed ^ (i_mixed >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Returns a pseudo-random float in [f_min, f_max).
   */
  public nextRange(f_min: number, f_max: number): number {
    return f_min + (f_max - f_min) * this.nextFloat();
  }
}

