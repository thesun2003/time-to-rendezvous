// Regression tests for the final branch review findings.
import { expect, test } from 'vitest';
import { decide } from './decide';
import { barren, claim, drawDeck, play, playing, withHand } from './testing/helpers';
import type { CardColour, Command, GameState } from './types';

test('a claim paid in a non-card colour is rejected', () => {
    const s = withHand(playing(), 'p1', {});
    const bad = claim('p1', 'bc', { colour: 'grey' as CardColour, colourCount: 3, rainbowCount: 0 });
    const result = decide(s, bad);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.code).toBe('invalidPayment');
});

test('an unknown command type is rejected, not crashed on', () => {
    const result = decide(playing(), { type: 'Teleport', playerId: 'p1' } as unknown as Command);
    expect(result).toMatchObject({ ok: false, code: 'invalidCommand' });
});

test('KeepTickets with a non-array selection is rejected', () => {
    const s = play(playing(), { type: 'DrawTickets', playerId: 'p1' });
    const result = decide(s, { type: 'KeepTickets', playerId: 'p1', ticketIds: 't-ad' } as unknown as Command);
    expect(result).toMatchObject({ ok: false, code: 'invalidTicketSelection' });
});

test('empty face-up slots refill once a claim puts cards back in the discard', () => {
    const base = withHand(barren(), 'p1', { red: 2 });
    const s: GameState = { ...base, faceUp: ['green', null, null, null, null] };
    const after = play(s, claim('p1', 'ab1', { colour: 'red', colourCount: 2, rainbowCount: 0 }));
    expect(after.faceUp.filter((c) => c !== null)).toHaveLength(3);
    expect(after.discard).toEqual([]);
});

test('empty face-up slots refill after a deck draw reshuffles the discard', () => {
    const s: GameState = { ...barren(), faceUp: ['green', null, null, null, null], deck: [], discard: ['blue', 'white', 'red'] };
    const after = play(s, drawDeck('p1'));
    expect(after.faceUp.filter((c) => c !== null)).toHaveLength(3);
});
