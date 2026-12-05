/**
 * Seeded randomness.
 *
 * Streams are *keyed*, not just sequential: `rng.fork('y34/career')` always
 * yields the same stream for the same root seed, no matter how many numbers
 * were drawn elsewhere. That keeps simulations reproducible and means a new
 * system or event can be added without shifting any existing stream.
 */

/** 32-bit string hash (cyrb53, folded). */
export function hashString(input: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}

export interface Weighted<T> {
  value: T;
  weight: number;
}

export class Rng {
  readonly key: string;
  private state: number;

  constructor(key: string) {
    this.key = key;
    this.state = hashString(key) || 1;
  }

  /** Independent child stream identified by `subKey`. */
  fork(subKey: string | number): Rng {
    return new Rng(`${this.key}/${subKey}`);
  }

  /** Uniform float in [0, 1) — mulberry32. */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Approximately normal (Irwin–Hall, n = 4), mean 0, sd ~1. */
  normal(): number {
    return (this.next() + this.next() + this.next() + this.next() - 2) * 1.732;
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  weighted<T>(items: readonly Weighted<T>[]): T {
    const total = items.reduce((s, i) => s + Math.max(0, i.weight), 0);
    let r = this.next() * total;
    for (const item of items) {
      r -= Math.max(0, item.weight);
      if (r < 0) return item.value;
    }
    return items[items.length - 1].value;
  }
}

/** Human-friendly seed, e.g. "K7Q2-M94X". Uses Math.random — only for *new* seeds. */
export function createSeed(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 8; i++) {
    if (i === 4) s += '-';
    s += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return s;
}

export function normalizeSeed(seed: string): string {
  return seed.trim().toUpperCase().slice(0, 24) || 'DEFAULT';
}
