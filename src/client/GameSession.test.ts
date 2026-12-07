import { expect, test } from 'vitest';
import { DEFAULT_SETTINGS, resolveSettings, validateMap, type Command, type GameEvent } from '@app/engine';
import { prototypeMap } from '@app/maps/prototype';
import { GameSession } from './GameSession';

const newSession = () => new GameSession({ map: prototypeMap, playerIds: ['p1', 'p2'], seed: 1 });
const draw = (playerId: string): Command => ({ type: 'DrawDeckCard', playerId });
const endTurn = (playerId: string): Command => ({ type: 'EndTurn', playerId });

test('the prototype map is valid', () => {
    expect(validateMap(prototypeMap, resolveSettings(prototypeMap), 2).errors).toEqual([]);
    expect(DEFAULT_SETTINGS.faceUpCount).toBe(5);
});

test('a session on the prototype map starts in play', () => {
    const session = newSession();
    expect(session.state.phase).toBe('playing');
    expect(session.activePlayerId).toBe('p1');
});

test('a rejected command leaves the state unchanged', () => {
    const session = newSession();
    const before = session.state;
    expect(session.dispatch(draw('p2'))?.code).toBe('notYourTurn');
    expect(session.state).toBe(before);
});

test('two draws and EndTurn pass play to the next player', () => {
    const session = newSession();
    expect(session.can(endTurn('p1'))).toBe(false);
    expect(session.dispatch(draw('p1'))).toBeNull();
    expect(session.dispatch(draw('p1'))).toBeNull();
    expect(session.can(endTurn('p1'))).toBe(true);
    expect(session.dispatch(endTurn('p1'))).toBeNull();
    expect(session.activePlayerId).toBe('p2');
});

test('subscribers receive the events of each successful dispatch', () => {
    const session = newSession();
    const received: GameEvent[][] = [];
    const unsubscribe = session.subscribe((events) => received.push(events));
    session.dispatch(draw('p1'));
    session.dispatch(draw('p2'));
    expect(received).toHaveLength(1);
    expect(received[0].some((e) => e.type === 'DeckCardDrawn')).toBe(true);
    unsubscribe();
    session.dispatch(draw('p1'));
    expect(received).toHaveLength(1);
});

test('the view shows the active player their own hand', () => {
    const session = newSession();
    const view = session.view(session.activePlayerId);
    expect(view.me?.hand).toEqual(session.state.players[0].hand);
});
