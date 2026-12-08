import { expect, test } from 'vitest';
import type { Command, GameEvent } from '@app/engine';
import { usMap } from '@app/maps/us';
import { GameSession } from './GameSession';

// No opening ticket choice, as on the screen today, so play starts at once.
const newSession = () => new GameSession({
    map: usMap, playerIds: ['p1', 'p2'], seed: 1, settings: { initialTicketsDealt: 0, initialTicketsKeepMin: 0 },
});
const draw = (playerId: string): Command => ({ type: 'DrawDeckCard', playerId });
const endTurn = (playerId: string): Command => ({ type: 'EndTurn', playerId });

test('a session without an opening ticket choice starts in play', () => {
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

test('claim options come only for the active player, and none after a card is drawn', () => {
    const session = newSession();
    const route = session.state.map.routes.find((r) => session.claimOptions(r.id).length > 0);
    expect(route).toBeDefined(); // the opening hand of 4 can pay for some short route
    expect(session.claimOptions(route!.id).every((c) => c.playerId === 'p1')).toBe(true);
    session.dispatch({ type: 'DrawDeckCard', playerId: 'p1' });
    expect(session.claimOptions(route!.id)).toEqual([]);
});

test('a refused claim reports the turn reason, but not a reason about the cards dropped', () => {
    const session = newSession();
    const route = session.state.map.routes.find((r) => session.claimOptions(r.id).length === 0 && r.colour !== 'grey')!;
    const wrong = (['red', 'blue', 'green', 'pink'] as const).find((c) => c !== route.colour)!;
    expect(session.claimRejection(route.id, wrong)).toBeNull();
    session.dispatch({ type: 'DrawDeckCard', playerId: 'p1' });
    expect(session.claimRejection(route.id, wrong)).toBe('you have already taken your action this turn');
});

test('a player short of trains but not of cards is told about the trains', () => {
    const session = newSession();
    const route = session.state.map.routes.find((r) => r.colour !== 'grey' && r.length >= 3)!;
    const colour = route.colour as Exclude<typeof route.colour, 'grey'>;
    const hand = { ...session.state.players[0].hand, [colour]: route.length - 2, rainbow: 2 };
    session.state = { ...session.state, players: session.state.players.map((p, i) => (i === 0 ? { ...p, hand, trains: route.length - 1 } : p)) };
    expect(session.claimOptions(route.id)).toEqual([]);
    expect(session.claimRejection(route.id, colour)).toBe(`this route needs ${route.length} trains`);
    expect(session.claimRejection(route.id, 'rainbow')).toBe(`this route needs ${route.length} trains`);
});
