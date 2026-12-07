// Seeded PRNG (mulberry32). The state is a 32-bit integer stored in game state, so results are reproducible.

export function nextRandom(rng: number): [value: number, rng: number] {
    const next = (rng + 0x6d2b79f5) | 0;
    let t = next;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

/** Fisher–Yates shuffle; returns a new array and the advanced PRNG state. */
export function shuffle<T>(items: readonly T[], rng: number): [T[], number] {
    const result = [...items];
    let state = rng;
    for (let i = result.length - 1; i > 0; i--) {
        const [value, next] = nextRandom(state);
        state = next;
        const j = Math.floor(value * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return [result, state];
}
