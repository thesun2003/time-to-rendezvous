import { expect, test } from 'vitest';
import { foldEvents } from './evolve';
import { setupGame } from './setup';
import { handOf, keep, newGame, play, reject, sumHand, drawDeck } from './testing/helpers';
import { tinyMap } from './testing/maps';
import type { CardColour } from './types';

test('setup deals hands, face-up row and tickets', () => {
    const s = newGame();
    expect(s.phase).toBe('initialTickets');
    expect(s.players.map((p) => sumHand(p.hand))).toEqual([4, 4]);
    expect(s.faceUp.filter(Boolean)).toHaveLength(5);
    expect(s.deck.length).toBe(110 - 8 - 5);
    expect(s.players.map((p) => p.pendingTickets!.length)).toEqual([3, 3]);
    expect(s.ticketDeck.length).toBe(tinyMap.tickets.length - 6);
    expect(s.players.map((p) => p.trains)).toEqual([45, 45]);
    expect(s.players.map((p) => p.score)).toEqual([0, 0]);
});

test('presetDeck deals from the top', () => {
    const rest: CardColour[] = Array(20).fill('black');
    const s = newGame({ presetDeck: ['red', 'red', 'red', 'red', 'blue', 'blue', 'blue', 'blue', 'green', ...rest] });
    expect(handOf(s, 'p1').red).toBe(4);
    expect(handOf(s, 'p2').blue).toBe(4);
    expect(s.faceUp[0]).toBe('green');
});

test('presetTickets deal from the top', () => {
    const order = tinyMap.tickets.map((t) => t.id);
    const s = newGame({ presetTickets: order });
    expect(s.players[0].pendingTickets).toEqual(order.slice(0, 3));
    expect(s.players[1].pendingTickets).toEqual(order.slice(3, 6));
});

test('same config gives identical events; replay reproduces state', () => {
    const cfg = { map: tinyMap, playerIds: ['p1', 'p2'], seed: 9 };
    expect(setupGame(cfg)).toEqual(setupGame(cfg));
    expect(foldEvents(setupGame(cfg))).toEqual(newGame({ seed: 9 }));
});

test('different seeds shuffle differently', () => {
    expect(newGame({ seed: 1 }).deck).not.toEqual(newGame({ seed: 2 }).deck);
});

test('play starts once everyone keeps; returned tickets go to the bottom', () => {
    let s = newGame();
    const [t1, t2, t3] = s.players[0].pendingTickets!;
    s = play(s, keep('p1', [t1, t2]));
    expect(s.players[0].tickets).toEqual([t1, t2]);
    expect(s.players[0].pendingTickets).toBeNull();
    expect(s.ticketDeck.at(-1)).toBe(t3);
    expect(s.phase).toBe('initialTickets');
    s = play(s, keep('p2', s.players[1].pendingTickets!));
    expect(s.phase).toBe('playing');
    expect(s.active).toBe(0);
});

test('initialTicketsDealt 0 skips the choice', () => {
    expect(newGame({ settings: { initialTicketsDealt: 0, initialTicketsKeepMin: 0 } }).phase).toBe('playing');
});

test('keep-tickets validation', () => {
    const s = newGame();
    const [t1] = s.players[0].pendingTickets!;
    expect(reject(s, keep('p1', [t1]))).toBe('tooFewTicketsKept');
    expect(reject(s, keep('p1', [t1, t1]))).toBe('invalidTicketSelection');
    expect(reject(s, keep('p1', [t1, 'nope']))).toBe('invalidTicketSelection');
    expect(reject(s, keep('p1', []))).toBe('tooFewTicketsKept');
    expect(reject(s, drawDeck('p1'))).toBe('invalidPhase');
});

test('keeping twice is rejected', () => {
    let s = newGame();
    s = play(s, keep('p1', s.players[0].pendingTickets!));
    expect(reject(s, keep('p1', s.players[0].tickets))).toBe('noPendingTickets');
});

test('invalid map throws before any events', () => {
    const bad = structuredClone(tinyMap);
    bad.routes[0].length = 9;
    expect(() => setupGame({ map: bad, playerIds: ['p1', 'p2'], seed: 1 })).toThrow(/no points for length 9/);
});

test('player count outside settings throws', () => {
    expect(() => setupGame({ map: tinyMap, playerIds: ['p1'], seed: 1 })).toThrow();
    expect(() => setupGame({ map: tinyMap, playerIds: ['p1', 'p1'], seed: 1 })).toThrow(/duplicate/);
});

test('every config error is listed at once', () => {
    const bad = structuredClone(tinyMap);
    bad.routes[0].length = 9;
    bad.routes[2].cities = ['b', 'zz'];
    let message = '';
    try {
        setupGame({ map: bad, playerIds: ['p1', 'p1', 'p2', 'p3', 'p4', 'p5'], seed: 1 });
    } catch (e) {
        message = (e as Error).message;
    }
    expect(message).toMatch(/need 2–5 players, got 6/);
    expect(message).toMatch(/duplicate player ids/);
    expect(message).toMatch(/no points for length 9/);
    expect(message).toMatch(/missing city zz/);
});
