// Seeded random number generator for deterministic daily grids
export class SeededRandom {
  private seed: number;

  private readonly fullRange: boolean;

  constructor(seed: string) {
    // Give future starting boards a much larger state space. Keep the
    // morph stream unchanged so existing 15-move saves resume exactly.
    const date = seed.slice(0,10);
    this.fullRange = date >= "2026-12-24" && /^\d{4}-\d{2}-\d{2}(?:-gen-\d+)?$/.test(seed);
    if (this.fullRange) {
      const day = Date.parse(date) / 86400000;
      const attempt = Number(seed.split("-gen-")[1] ?? -1);
      this.seed = (Math.imul(day, 2654435761) + Math.imul(attempt, 2246822519)) >>> 0;
    } else {
      this.seed = this.hashString(seed);
    }
  }

  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  // Generate next random number (0 to 1)
  next(): number {
    if (this.fullRange) {
      this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
      return this.seed / 4294967296;
    }
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }

  // Generate random integer between min (inclusive) and max (exclusive)
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min)) + min;
  }

  // Generate random element from array
  choice<T>(array: T[]): T {
    return array[this.nextInt(0, array.length)];
  }

  getState(): number {
    return this.seed;
  }

  restoreState(state: number): void {
    if (Number.isInteger(state) && state >= 0 && state < (this.fullRange ? 4294967296 : 233280)) {
      this.seed = state;
    }
  }
}
