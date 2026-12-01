// A small seeded random generator (xorshift with four 32-bit words): the same seed
// gives the same clearing, the same wolves and the same rain, which is what makes
// the screenshot scenes repeatable. No Math.random anywhere in the game itself.

export function createRng(seed) {
  let x = (seed >>> 0) || 0x9e3779b9;
  let y = 0x85ebca6b;
  let z = 0xc2b2ae35;
  let w = 0x27d4eb2f;
  // Stir the words a few rounds so nearby seeds still land far apart.
  for (let i = 0; i < 8; i += 1) {
    const t = x ^ (x << 11);
    x = y;
    y = z;
    z = w;
    w = (w ^ (w >>> 19) ^ t ^ (t >>> 8)) >>> 0;
  }
  return function next() {
    const t = x ^ (x << 11);
    x = y;
    y = z;
    z = w;
    w = (w ^ (w >>> 19) ^ t ^ (t >>> 8)) >>> 0;
    return w / 4294967296;
  };
}

/** A whole number from 0 to `n` - 1. */
export function rollInt(rng, n) {
  return Math.floor(rng() * n);
}

/** A number in [low, high). */
export function rollRange(rng, low, high) {
  return low + rng() * (high - low);
}

/** One item of `list`, picked uniformly. */
export function rollPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
