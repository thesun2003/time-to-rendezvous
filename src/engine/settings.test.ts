import { expect, test } from 'vitest';
import { DEFAULT_SETTINGS, resolveSettings } from './settings';
import type { MapPack } from './types';

const emptyMap: MapPack = { id: 'empty', name: 'Empty', cities: [], routes: [], tickets: [] };

test('defaults total 110 cards', () => {
    expect(Object.values(DEFAULT_SETTINGS.deck).reduce((a, b) => a + b)).toBe(110);
});

test('defaults match the standard game', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
        minPlayers: 2, maxPlayers: 5, trainsPerPlayer: 45, initialHandSize: 4, faceUpCount: 5,
        faceUpRainbowLimit: 3, routePoints: { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10, 6: 15 }, doubleRoutesMinPlayers: 4,
        initialTicketsDealt: 3, initialTicketsKeepMin: 2, ticketsDrawn: 3, ticketsKeepMin: 1,
        endTriggerTrains: 2, longestRouteBonus: 10,
    });
    expect(DEFAULT_SETTINGS.deck.rainbow).toBe(14);
    expect(DEFAULT_SETTINGS.deck.red).toBe(12);
});

test('config overrides beat map overrides beat defaults', () => {
    const map = { ...emptyMap, settings: { trainsPerPlayer: 30, initialHandSize: 2 } };
    const s = resolveSettings(map, { trainsPerPlayer: 6 });
    expect([s.trainsPerPlayer, s.initialHandSize, s.faceUpCount]).toEqual([6, 2, 5]);
});

test('resolveSettings does not share nested objects with the defaults', () => {
    const s = resolveSettings(emptyMap);
    s.deck.red = 0;
    expect(DEFAULT_SETTINGS.deck.red).toBe(12);
});
