import { expect, test } from 'vitest';
import { nextRandom, shuffle } from './rng';

test('same seed, same sequence', () => {
    expect(nextRandom(42)).toEqual(nextRandom(42));
});

test('values are in [0, 1) and the state advances', () => {
    let rng = 1;
    for (let i = 0; i < 1000; i++) {
        const [value, next] = nextRandom(rng);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
        expect(next).not.toBe(rng);
        rng = next;
    }
});

test('shuffle is a deterministic permutation and does not mutate input', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const [a, r1] = shuffle(input, 7);
    const [b] = shuffle(input, 7);
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(r1).not.toBe(7);
});
