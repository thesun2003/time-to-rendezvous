import { expect, test } from 'vitest';
import { CARD_COLOURS, type Hand } from '@app/engine';
import { handStacks } from './hand';

const emptyHand = Object.fromEntries(CARD_COLOURS.map((c) => [c, 0])) as Hand;

test('empty hand has no stacks', () => {
    expect(handStacks(emptyHand)).toEqual([]);
});

test('stacks follow card colour order and skip empty colours', () => {
    expect(handStacks({ ...emptyHand, red: 2, pink: 1, rainbow: 3 })).toEqual([
        { colour: 'pink', count: 1 },
        { colour: 'red', count: 2 },
        { colour: 'rainbow', count: 3 },
    ]);
});

test('a hand with all nine colours gives nine stacks', () => {
    const all = Object.fromEntries(CARD_COLOURS.map((c) => [c, 12])) as Hand;
    expect(handStacks(all)).toHaveLength(9);
});
