import { describe, expect, test } from 'vitest';
import { isActionComplete } from './turn';
import { drawDeck, faceUp, handOf, play, playWithEvents, playing, reject } from './testing/helpers';
import type { CardColour, GameState } from './types';

const R: CardColour = 'rainbow';
const W: CardColour = 'white';
const fill = (n: number, c: CardColour = 'black'): CardColour[] => Array(n).fill(c);

/** A started 2-player game: hands get 8 black cards, then `row` is dealt face up, then `rest` is the deck. */
function game(row: CardColour[], rest: CardColour[]): GameState {
    return playing({ presetDeck: [...fill(8), ...row, ...rest] });
}

const countRainbows = (s: GameState) => s.faceUp.filter((c) => c === R).length;

describe('drawing', () => {
    test('a deck draw takes the top card', () => {
        const s = play(game(['red', 'red', 'blue', 'blue', 'green'], ['orange', 'pink']), drawDeck('p1'));
        expect(handOf(s, 'p1').orange).toBe(1);
        expect(s.deck).toEqual(['pink']);
        expect(isActionComplete(s)).toBe(false);
    });

    test('face-up rainbow as first draw ends the draw', () => {
        const s = play(game([R, 'red', 'red', 'blue', 'blue'], ['green', ...fill(5)]), faceUp('p1', 0));
        expect(handOf(s, 'p1').rainbow).toBe(1);
        expect(s.faceUp[0]).toBe('green');
        expect(isActionComplete(s)).toBe(true);
        expect(reject(s, drawDeck('p1'))).toBe('actionAlreadyTaken');
    });

    test('face-up rainbow as second draw is rejected; blind rainbow as second draw is fine', () => {
        let s = play(game(['red', R, 'blue', 'blue', 'green'], [W, R, ...fill(5)]), faceUp('p1', 0));
        expect(s.faceUp[0]).toBe(W);
        expect(reject(s, faceUp('p1', 1))).toBe('rainbowNotAllowed');
        s = play(s, drawDeck('p1'));
        expect(handOf(s, 'p1').rainbow).toBe(1);
        expect(isActionComplete(s)).toBe(true);
    });

    test('taken slot is refilled from the deck top', () => {
        const s = play(game(['red', 'red', 'blue', 'blue', 'green'], ['yellow', ...fill(5)]), faceUp('p1', 2));
        expect(handOf(s, 'p1').blue).toBe(1);
        expect(s.faceUp).toEqual(['red', 'red', 'yellow', 'blue', 'green']);
    });

    test('empty deck draws reshuffle the discard', () => {
        const base = game(['red', 'red', 'blue', 'blue', 'green'], []);
        const s: GameState = { ...base, deck: [], discard: ['red', 'blue'] };
        const { state, events } = playWithEvents(s, drawDeck('p1'));
        expect(events.map((e) => e.type)).toEqual(['DeckReshuffled', 'DeckCardDrawn']);
        expect(state.discard).toEqual([]);
        expect(state.deck).toHaveLength(1);
    });

    test('one-card turn when no second draw exists', () => {
        const base = game(['red', 'red', 'blue', 'blue', 'green'], []);
        const s: GameState = { ...base, deck: [], discard: [], faceUp: ['red', R, R, null, null] };
        const after = play(s, faceUp('p1', 0));
        expect(after.faceUp[0]).toBeNull();
        expect(isActionComplete(after)).toBe(true);
    });

    test('nothingToDraw when deck and discard are empty', () => {
        const base = game(['red', 'red', 'blue', 'blue', 'green'], []);
        const s: GameState = { ...base, deck: [], discard: [], faceUp: [null, null, null, null, null] };
        expect(reject(s, drawDeck('p1'))).toBe('nothingToDraw');
        expect(reject(s, faceUp('p1', 0))).toBe('emptySlot');
    });

    test('bad slots are rejected', () => {
        const s = game(['red', 'red', 'blue', 'blue', 'green'], fill(5));
        expect(reject(s, faceUp('p1', 7))).toBe('invalidSlot');
        expect(reject(s, faceUp('p1', -1))).toBe('invalidSlot');
        expect(reject(s, faceUp('p1', 1.5))).toBe('invalidSlot');
    });

    test('not your turn', () => {
        expect(reject(game(['red', 'red', 'blue', 'blue', 'green'], fill(5)), drawDeck('p2'))).toBe('notYourTurn');
    });
});

describe('face-up rainbow reset', () => {
    test('three face-up rainbows reset the row', () => {
        const { state, events } = playWithEvents(game([R, R, 'red', 'blue', 'green'], [R, ...fill(5, W), ...fill(5)]), faceUp('p1', 2));
        const reset = events.find((e) => e.type === 'FaceUpRowReset');
        expect(reset).toEqual({ type: 'FaceUpRowReset', discarded: [R, R, R, 'blue', 'green'] });
        expect(state.discard).toEqual([R, R, R, 'blue', 'green']);
        expect(state.faceUp).toEqual(fill(5, W));
    });

    test('short deck at reset: deck and discard reshuffled together', () => {
        const { state, events } = playWithEvents(game([R, R, 'red', 'blue', 'green'], [R, W, W]), faceUp('p1', 2));
        const types = events.map((e) => e.type);
        expect(types.indexOf('DeckReshuffled')).toBeGreaterThan(types.indexOf('FaceUpRowReset'));
        const reshuffle = events.find((e) => e.type === 'DeckReshuffled')!;
        expect(reshuffle.type === 'DeckReshuffled' && reshuffle.deck).toHaveLength(7);
        const total = state.deck.length + state.discard.length + state.faceUp.filter(Boolean).length;
        expect(total).toBe(7);
    });

    test('guard: no reset when remaining cards cannot form a valid row', () => {
        const { state, events } = playWithEvents(game([R, R, 'red', W, W], [R, R, R]), faceUp('p1', 2));
        expect(events.some((e) => e.type === 'FaceUpRowReset')).toBe(false);
        expect(countRainbows(state)).toBe(3);
    });

    test('at most 3 resets per refill', () => {
        const badRow = [R, R, R, W, W];
        const { state, events } = playWithEvents(
            game([R, R, 'red', W, W], [R, ...badRow, ...badRow, ...badRow, ...fill(10, W)]),
            faceUp('p1', 2),
        );
        expect(events.filter((e) => e.type === 'FaceUpRowReset')).toHaveLength(3);
        expect(countRainbows(state)).toBe(3);
    });

    test('setup applies the reset rule too', () => {
        const s = playing({ presetDeck: [...fill(8), R, R, R, W, W, ...fill(5, 'blue'), ...fill(5)] });
        expect(s.faceUp).toEqual(fill(5, 'blue'));
        expect(s.discard).toEqual([R, R, R, W, W]);
    });
});
