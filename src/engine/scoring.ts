import type { GameState, MapRoute, MapTicket, PlayerId, PlayerScore } from './types';

const ownedRoutes = (state: GameState, playerId: PlayerId): MapRoute[] =>
    state.map.routes.filter((r) => state.claims[r.id] === playerId);

/** Whether the ticket's cities are joined by a chain of the player's own routes. */
export function ticketCompleted(state: GameState, playerId: PlayerId, ticket: MapTicket): boolean {
    const routes = ownedRoutes(state, playerId);
    const [from, to] = ticket.cities;
    const seen = new Set([from]);
    const queue = [from];
    while (queue.length > 0) {
        const city = queue.shift()!;
        if (city === to) return true;
        for (const [a, b] of routes.map((r) => r.cities)) {
            const next = a === city ? b : b === city ? a : null;
            if (next !== null && !seen.has(next)) {
                seen.add(next);
                queue.push(next);
            }
        }
    }
    return false;
}

/** Length of the longest trail: each route used at most once, cities may be revisited. */
export function longestTrail(routes: MapRoute[]): number {
    const used = new Array<boolean>(routes.length).fill(false);
    const walk = (city: string): number => {
        let best = 0;
        routes.forEach((r, i) => {
            if (used[i] || !r.cities.includes(city)) return;
            const next = r.cities[0] === city ? r.cities[1] : r.cities[0];
            used[i] = true;
            best = Math.max(best, r.length + walk(next));
            used[i] = false;
        });
        return best;
    };
    const cities = new Set(routes.flatMap((r) => r.cities));
    let best = 0;
    for (const city of cities) best = Math.max(best, walk(city));
    return best;
}

/** Final score breakdown, in turn order. */
export function finalBreakdown(state: GameState): PlayerScore[] {
    const lengths = state.players.map((p) => longestTrail(ownedRoutes(state, p.id)));
    const longest = Math.max(0, ...lengths);
    return state.players.map((p, i) => {
        const routePoints = ownedRoutes(state, p.id).reduce((sum, r) => sum + state.settings.routePoints[r.length], 0);
        const tickets = p.tickets.map((id) => {
            const ticket = state.map.tickets.find((t) => t.id === id)!;
            const completed = ticketCompleted(state, p.id, ticket);
            return { ticketId: id, points: completed ? ticket.points : -ticket.points, completed };
        });
        const longestRouteBonus = longest > 0 && lengths[i] === longest ? state.settings.longestRouteBonus : 0;
        const total = routePoints + tickets.reduce((sum, t) => sum + t.points, 0) + longestRouteBonus;
        return { playerId: p.id, routePoints, tickets, longestRoute: lengths[i], longestRouteBonus, total };
    });
}
