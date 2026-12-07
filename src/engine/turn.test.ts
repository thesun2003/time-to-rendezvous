import { expect, test } from 'vitest';
import { isActionComplete } from './turn';
import { drawDeck, endTurn, play, playing, reject } from './testing/helpers';

test('two deck draws complete the action; EndTurn passes play', () => {
    let s = playing();
    s = play(s, drawDeck('p1'));
    expect(isActionComplete(s)).toBe(false);
    expect(reject(s, endTurn('p1'))).toBe('actionIncomplete');
    s = play(s, drawDeck('p1'));
    expect(isActionComplete(s)).toBe(true);
    expect(reject(s, drawDeck('p1'))).toBe('actionAlreadyTaken');
    s = play(s, endTurn('p1'));
    expect(s.players[s.active].id).toBe('p2');
    expect(s.turn).toEqual({ kind: 'none', draws: 0, rainbowTaken: false });
});

test('EndTurn before any action is rejected', () => {
    expect(reject(playing(), endTurn('p1'))).toBe('actionIncomplete');
});

test('the last player passes back to the first', () => {
    let s = playing();
    for (const p of ['p1', 'p2']) s = play(play(play(s, drawDeck(p)), drawDeck(p)), endTurn(p));
    expect(s.players[s.active].id).toBe('p1');
});
