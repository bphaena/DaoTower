// THE PORTRAIT BUILDER'S DICE. Every number that decides how a person looks comes from here, and from nowhere else:
// a hash of his seed and of what is being decided ("eyes", "scar 2"). The same seed always gives the same face, and
// adding a new trait later never shifts the ones that were already rolled, because each has dice of its own.
// `Math.random` is never used in this folder (tests/portraits.test.ts holds it to that).

/** A 32-bit hash of any numbers and words, in order. */
export function hash32(...parts: (number | string)[]): number {
  let h = 0x811c9dc5;
  const eat = (n: number) => { h ^= n & 0xff; h = Math.imul(h, 0x01000193); };
  for (const p of parts) {
    if (typeof p === 'number') { const n = Math.floor(p); eat(n); eat(n >>> 8); eat(n >>> 16); eat(n >>> 24); eat(Math.floor(p / 0x100000000)); }
    else for (let i = 0; i < p.length; i++) { eat(p.charCodeAt(i)); eat(p.charCodeAt(i) >>> 8); }
    eat(0x9e);
  }
  // (a last stir, so seeds that differ by one give numbers that share nothing)
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

/** Two seeds made one (a world's seed and a person's id, say): people of two worlds who share an id do not share a face. */
export const mixSeed = (a: number, b: number): number => hash32(a, b, 'mix');

/** Dice that give the same throws, in the same order, for the same seed. */
export class Dice {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0 || 0x6d2b79f5; }
  /** From 0 up to, not including, 1. */
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  /** A whole number from `a` to `b`, both included. */
  int(a: number, b: number): number { return a + Math.floor(this.next() * (b - a + 1)); }
  /** From -1 to 1, most often near the middle. */
  lean(): number { return (this.next() + this.next() + this.next()) * (2 / 3) - 1; }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]; }
  /** One of the rows, each as likely as its weight. */
  weighted<T>(rows: readonly (readonly [T, number])[]): T {
    let total = 0;
    for (const r of rows) total += r[1];
    let x = this.next() * total;
    for (const r of rows) { x -= r[1]; if (x < 0) return r[0]; }
    return rows[rows.length - 1][0];
  }
}

/** The dice of one decision about one person. */
export const diceOf = (seed: number, what: string): Dice => new Dice(hash32(seed, what));
