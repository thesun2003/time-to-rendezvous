import { describe, expect, test } from 'vitest';
import { setupGame } from './setup';
import { drawDeck, drawTickets, keep, newGame, play, playWithEvents, playing } from './testing/helpers';
import { tinyMap } from './testing/maps';
import { redactEvent, roughTrains, viewFor } from './view';
import type { GameEvent } from './types';

describe('viewFor', () => {
    test('a player sees their own hand and tickets, not others', () => {
        const s = newGame();
        const v = viewFor(s, 'p1');
        expect(v.me?.hand).toEqual(s.players[0].hand);
        expect(v.me?.pendingTickets).toEqual(s.players[0].pendingTickets);
        expect(JSON.stringify(v)).not.toContain(s.players[1].pendingTickets![0]);
        expect(v.players[1]).toEqual({ id: 'p2', handSize: 4, ticketCount: 0, pendingTicketCount: 3, trains: null, trainsRough: '40+', score: 0 });
    });

    test('rough train counts round down to the step', () => {
        expect([45, 40, 39, 30, 20, 10, 9, 1, 0].map((n) => roughTrains(n, 10)))
            .toEqual(['40+', '40+', '30+', '30+', '20+', '10+', '1+', '1+', '0']);
        expect(roughTrains(7, 5)).toBe('5+');
    });

    test('a player sees their own trains exactly and everyone else roughly', () => {
        const s = playing();
        const withTrains = { ...s, players: s.players.map((p, i) => ({ ...p, trains: i === 0 ? 37 : 23 })) };
        const v = viewFor(withTrains, 'p1');
        expect(v.players[0]).toMatchObject({ trains: 37, trainsRough: '30+' });
        expect(v.players[1]).toMatchObject({ trains: null, trainsRough: '20+' });
        expect(JSON.stringify(viewFor(withTrains, 'p2').players[0])).not.toContain('37');
        expect(viewFor(withTrains, 'spectator').players.every((p) => p.trains === null)).toBe(true);
    });

    test('a spectator sees no private data', () => {
        const v = viewFor(newGame(), 'spectator');
        expect(v.me).toBeNull();
    });

    test('deck order, discard contents, ticket deck and rng are never in a view', () => {
        const s = { ...playing(), discard: ['red', 'blue'] as const } as unknown as ReturnType<typeof playing>;
        const v = viewFor(s, 'p1');
        expect(Object.keys(v)).not.toEqual(expect.arrayContaining(['deck']));
        for (const key of ['deck', 'discard', 'ticketDeck', 'rng']) expect(v).not.toHaveProperty(key);
        expect(v.discardSize).toBe(2);
        expect(v.deckSize).toBe(s.deck.length);
        expect(v.ticketDeckSize).toBe(s.ticketDeck.length);
    });

    test('public table state is shown', () => {
        const s = playing();
        const v = viewFor(s, 'p2');
        expect(v.faceUp).toEqual(s.faceUp);
        expect(v.activePlayerId).toBe('p1');
        expect(v.phase).toBe('playing');
        expect(v.mapId).toBe('tiny');
    });
});

describe('redactEvent', () => {
    const events = setupGame({ map: tinyMap, playerIds: ['p1', 'p2'], seed: 3 });
    const started = events[0] as Extract<GameEvent, { type: 'GameStarted' }>;

    test('GameStarted hides deck order, ticket order and rng from everyone', () => {
        const r = redactEvent(started, 'p1');
        expect(r).toMatchObject({ type: 'GameStarted', deck: null, deckSize: started.deck.length, ticketDeck: null, ticketDeckSize: started.ticketDeck.length });
        expect(r).not.toHaveProperty('rng');
    });

    test('hands dealt to others show only a count', () => {
        const dealt = events.find((e) => e.type === 'HandDealt' && e.playerId === 'p2')!;
        expect(redactEvent(dealt, 'p1')).toEqual({ type: 'HandDealt', playerId: 'p2', cards: null, count: 4 });
        expect(redactEvent(dealt, 'p2')).toEqual(dealt);
    });

    test('opponent deck draws hide the colour; the drawer sees it', () => {
        const { events: drawn } = playWithEvents(playing(), drawDeck('p1'));
        const e = drawn.find((x) => x.type === 'DeckCardDrawn')!;
        expect(redactEvent(e, 'p2')).toEqual({ type: 'DeckCardDrawn', playerId: 'p1', colour: null });
        expect(redactEvent(e, 'p1')).toEqual(e);
    });

    test('opponent tickets show only counts', () => {
        const s = playing({ presetTickets: tinyMap.tickets.map((t) => t.id) });
        const { state, events: drawn } = playWithEvents(s, drawTickets('p1'));
        expect(redactEvent(drawn[0], 'p2')).toEqual({ type: 'TicketsDrawn', playerId: 'p1', ticketIds: null, count: 3 });
        const { events: kept } = playWithEvents(state, keep('p1', [state.players[0].pendingTickets![0]]));
        expect(redactEvent(kept[0], 'p2')).toEqual({ type: 'TicketsKept', playerId: 'p1', kept: null, keptCount: 1, returned: null, returnedCount: 2 });
        expect(redactEvent(kept[0], 'p1')).toEqual(kept[0]);
    });

    test('reshuffles hide the new order', () => {
        const e: GameEvent = { type: 'DeckReshuffled', deck: ['red', 'blue'], rng: 5 };
        expect(redactEvent(e, 'p1')).toEqual({ type: 'DeckReshuffled', deck: null, deckSize: 2 });
    });

    test('public events pass through unchanged', () => {
        const s = play(playing(), drawDeck('p1'));
        const e: GameEvent = { type: 'FaceUpSlotFilled', slot: 0, colour: 'red' };
        expect(redactEvent(e, 'p2')).toEqual(e);
        expect(s.phase).toBe('playing');
    });
});
