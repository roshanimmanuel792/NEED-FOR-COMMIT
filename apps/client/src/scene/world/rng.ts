/**
 * Deterministic randomness for world dressing.
 *
 * docs/NETWORKING.md — a visitor must see the host's city exactly as the host
 * sees it, so every "random" visual choice is derived from server-owned values
 * (world seed, plot id, building level) and never from Math.random or time.
 */

export function hash32(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable stream for one subject, e.g. rngFor(seed, plotId, "roof"). */
export function rngFor(...parts: Array<string | number>): () => number {
  return mulberry32(hash32(parts.join(":")));
}

export function range(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

export function rangeInt(rng: () => number, min: number, max: number): number {
  return Math.floor(range(rng, min, max + 1 - Number.EPSILON));
}

export function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))]!;
}

export function chance(rng: () => number, probability: number): boolean {
  return rng() < probability;
}
