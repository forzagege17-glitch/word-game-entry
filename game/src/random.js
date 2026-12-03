// Seeded randomness: the same seed always deals the same boards, so screenshot scenes
// replay a real game deterministically and every player gets a fair, reproducible deal.

/** A small fast seeded generator (mulberry32). Returns floats in [0, 1). */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, bound). */
export function randInt(rng, bound) {
  return Math.floor(rng() * bound);
}

/** One item from a list, chosen by the generator. */
export function pick(rng, list) {
  return list[randInt(rng, list.length)];
}

/** A shuffled copy of a list (Fisher-Yates). */
export function shuffled(rng, list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
