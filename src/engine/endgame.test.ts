import { expect, test } from 'vitest';
import { barren, claim, drawDeck, faceUp, drawTickets, endTurn, keep, play, playWithEvents, playing, reject, withHand } from './testing/helpers';
import { tinyMap } from './testing/maps';
import type { GameState } from './types';

const ids = tinyMap.tickets.map((t) => t.id);

test('final round: everyone including the trigger gets one more turn', () => {
    let s = withHand(playing({ settings: { trainsPerPlayer: 4 } }), 'p1', { red: 2 });
    s = play(s, claim('p1', 'ab1', { colour: 'red', colourCount: 2, rainbowCount: 0 }));
    const ended = playWithEvents(s, endTurn('p1'));
    expect(ended.events).toContainEqual({ type: 'FinalRoundStarted', triggeredBy: 'p1', turnsLeft: 2 });
    s = ended.state;
    s = play(play(play(s, drawDeck('p2')), drawDeck('p2')), endTurn('p2'));
    expect(s.phase).toBe('playing');
    s = play(play(s, drawDeck('p1')), drawDeck('p1'));
    const last = playWithEvents(s, endTurn('p1'));
    expect(last.state.phase).toBe('gameOver');
    expect(last.state.result?.reason).toBe('finalRound');
    expect(last.events.at(-1)?.type).toBe('GameEnded');
});

test('a skipped turn counts as a final-round turn', () => {
    const base = barren();
    let s: GameState = {
        ...base, ticketDeck: ids.slice(0, 3),
        players: base.players.map((p) => (p.id === 'p1' ? { ...p, trains: 2 } : p)),
    };
    s = play(play(s, drawTickets('p1')), keep('p1', ids.slice(0, 3)));
    const { state, events } = playWithEvents(s, endTurn('p1'));
    expect(events.map((e) => e.type)).toEqual(['TurnEnded', 'FinalRoundStarted', 'TurnSkipped', 'TurnSkipped', 'GameEnded']);
    expect(state.result?.reason).toBe('finalRound');
});

test('stuck player is skipped automatically', () => {
    let s: GameState = { ...barren(), deck: ['red', 'red'] };
    s = play(s, drawDeck('p1'));
    // The second card refilled the empty face-up row, so take it from there.
    expect(s.faceUp[0]).toBe('red');
    s = play(s, faceUp('p1', 0));
    const { state, events } = playWithEvents(s, endTurn('p1'));
    expect(events).toEqual([
        { type: 'TurnEnded', playerId: 'p1', nextPlayerId: 'p2' },
        { type: 'TurnSkipped', playerId: 'p2', nextPlayerId: 'p1' },
    ]);
    expect(state.players[state.active].id).toBe('p1');
    expect(state.consecutiveSkips).toBe(1);
});

test('everyone stuck: stalemate ends and scores the game', () => {
    let s: GameState = { ...barren(), deck: ['red'] };
    s = play(s, drawDeck('p1'));
    const { state, events } = playWithEvents(s, endTurn('p1'));
    expect(events.map((e) => e.type)).toEqual(['TurnEnded', 'TurnSkipped', 'TurnSkipped', 'GameEnded']);
    expect(state.phase).toBe('gameOver');
    expect(state.result?.reason).toBe('stalemate');
    expect(state.result?.breakdown.map((b) => b.playerId)).toEqual(['p1', 'p2']);
});

test('commands after the game ends are rejected', () => {
    let s: GameState = { ...barren(), deck: ['red'] };
    s = play(play(s, drawDeck('p1')), endTurn('p1'));
    for (const c of [drawDeck('p1'), endTurn('p2'), claim('p1', 'ab1', { colour: 'red', colourCount: 2, rainbowCount: 0 }), keep('p1', []), faceUp('p1', 0), drawTickets('p1')]) {
        expect(reject(s, c)).toBe('gameOver');
    }
});
