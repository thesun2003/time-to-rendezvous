import { expect, test } from 'vitest';
import { finalBreakdown, longestTrail, ticketCompleted } from './scoring';
import { playing } from './testing/helpers';
import { branchMap, tinyMap } from './testing/maps';
import type { GameState, MapRoute, PlayerId } from './types';

const routes = (map: typeof branchMap, ...ids: string[]): MapRoute[] => ids.map((id) => map.routes.find((r) => r.id === id)!);
const ticket = (id: string) => tinyMap.tickets.find((t) => t.id === id)!;

function withClaims(claims: Record<string, PlayerId>, tickets: Record<PlayerId, string[]> = {}): GameState {
    const s = playing();
    return { ...s, claims, players: s.players.map((p) => ({ ...p, tickets: tickets[p.id] ?? [] })) };
}

test('the whole branch network: longest trail is 10, not the sum 12', () => {
    expect(longestTrail(branchMap.routes)).toBe(10);
});

test('trail may revisit a city but not a route', () => {
    expect(longestTrail(routes(branchMap, 'hz', 'zl1', 'l1l2', 'l2z'))).toBe(7);
});

test('a branching network is not summed', () => {
    expect(longestTrail(routes(branchMap, 'hx', 'hy', 'hz'))).toBe(7);
});

test('no routes, zero length', () => {
    expect(longestTrail([])).toBe(0);
});

test('ticket completed through own routes only', () => {
    expect(ticketCompleted(withClaims({ ab1: 'p1', bd: 'p1' }), 'p1', ticket('t-ad'))).toBe(true);
    expect(ticketCompleted(withClaims({ ab1: 'p1', bc: 'p2', cd: 'p1' }), 'p1', ticket('t-ad'))).toBe(false);
});

test('failed tickets subtract; tied longest routes both get the bonus', () => {
    const s = withClaims({ ab1: 'p1', bd: 'p1', de: 'p1', cd: 'p2', ce: 'p2' }, { p1: ['t-ad', 't-af'] });
    expect(finalBreakdown(s)).toEqual([
        {
            playerId: 'p1', routePoints: 7,
            tickets: [{ ticketId: 't-ad', points: 5, completed: true }, { ticketId: 't-af', points: -9, completed: false }],
            longestRoute: 6, longestRouteBonus: 10, total: 13,
        },
        { playerId: 'p2', routePoints: 9, tickets: [], longestRoute: 6, longestRouteBonus: 10, total: 19 },
    ]);
});

test('only the longest gets the bonus; no routes, no bonus', () => {
    const [p1, p2] = finalBreakdown(withClaims({ ab1: 'p1' }));
    expect(p1.longestRouteBonus).toBe(10);
    expect(p2).toMatchObject({ longestRoute: 0, longestRouteBonus: 0, total: 0 });
});
