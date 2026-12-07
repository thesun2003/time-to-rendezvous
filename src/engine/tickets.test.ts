import { expect, test } from 'vitest';
import { isActionComplete } from './turn';
import { drawDeck, drawTickets, endTurn, keep, play, playing, reject } from './testing/helpers';
import { tinyMap } from './testing/maps';
import type { GameState } from './types';

const order = tinyMap.tickets.map((t) => t.id);
const game = () => playing({ presetTickets: order });

test('draw 3, keep 1: kept are added, the rest go to the bottom', () => {
    let s = play(game(), drawTickets('p1'));
    expect(s.players[0].pendingTickets).toEqual(order.slice(0, 3));
    expect(isActionComplete(s)).toBe(false);
    s = play(s, keep('p1', [order[1]]));
    expect(s.players[0].tickets).toEqual([order[1]]);
    expect(s.players[0].pendingTickets).toBeNull();
    expect(s.ticketDeck.slice(-2)).toEqual([order[0], order[2]]);
    expect(isActionComplete(s)).toBe(true);
    s = play(s, endTurn('p1'));
    expect(s.players[s.active].id).toBe('p2');
});

test('draws fewer when fewer remain', () => {
    const s: GameState = { ...game(), ticketDeck: order.slice(0, 2) };
    expect(play(s, drawTickets('p1')).players[0].pendingTickets).toEqual(order.slice(0, 2));
});

test('empty ticket deck', () => {
    expect(reject({ ...game(), ticketDeck: [] }, drawTickets('p1'))).toBe('ticketDeckEmpty');
});

test('keep validation mid-game', () => {
    const s = play(game(), drawTickets('p1'));
    expect(reject(s, keep('p1', []))).toBe('tooFewTicketsKept');
    expect(reject(s, keep('p1', [order[0], order[0]]))).toBe('invalidTicketSelection');
    expect(reject(s, keep('p1', [order[5]]))).toBe('invalidTicketSelection');
});

test('nothing else is accepted while tickets are pending', () => {
    const s = play(game(), drawTickets('p1'));
    expect(reject(s, drawDeck('p2'))).toBe('invalidPhase');
    expect(reject(s, keep('p2', [order[0]]))).toBe('invalidPhase');
    expect(reject(s, drawDeck('p1'))).toBe('actionAlreadyTaken');
    expect(reject(s, drawTickets('p1'))).toBe('actionAlreadyTaken');
    expect(reject(s, endTurn('p1'))).toBe('actionIncomplete');
});

test('cannot draw tickets after drawing a card', () => {
    expect(reject(play(game(), drawDeck('p1')), drawTickets('p1'))).toBe('actionAlreadyTaken');
});

test('keeping with nothing pending', () => {
    expect(reject(game(), keep('p1', [order[0]]))).toBe('noPendingTickets');
});
