import type { GameSettings, MapPack } from './types';

/** Checks a map pack against the settings a game will use. Errors make the map unusable; warnings do not. */
export function validateMap(map: MapPack, settings: GameSettings, playerCount: number): { errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];
    const cityIds = new Set(map.cities.map((c) => c.id));
    if (settings.roughTrainsStep < 1) errors.push('settings: roughTrainsStep must be at least 1');

    const checkDuplicates = (kind: string, ids: string[]) => {
        const seen = new Set<string>();
        for (const id of ids) {
            if (seen.has(id)) errors.push(`duplicate ${kind} id ${id}`);
            seen.add(id);
        }
    };
    checkDuplicates('city', map.cities.map((c) => c.id));
    checkDuplicates('route', map.routes.map((r) => r.id));
    checkDuplicates('ticket', map.tickets.map((t) => t.id));

    for (const route of map.routes) {
        for (const c of route.cities) if (!cityIds.has(c)) errors.push(`route ${route.id} names missing city ${c}`);
        if (route.cities[0] === route.cities[1]) errors.push(`route ${route.id} joins the same city to itself`);
        if (settings.routePoints[route.length] === undefined) errors.push(`route ${route.id}: no points for length ${route.length}`);
        if (route.colour !== 'grey' && !(settings.deck[route.colour] > 0)) errors.push(`route ${route.id}: colour ${route.colour} is not in the deck`);
        if (route.doubleOf !== undefined) {
            const twin = map.routes.find((r) => r.id === route.doubleOf);
            const sameCities = twin !== undefined && [...twin.cities].sort().join() === [...route.cities].sort().join();
            if (!twin || twin === route || twin.doubleOf !== route.id || !sameCities) {
                errors.push(`route ${route.id}: doubleOf ${route.doubleOf} must be mutual and join the same cities`);
            }
        }
    }

    for (const ticket of map.tickets) {
        for (const c of ticket.cities) if (!cityIds.has(c)) errors.push(`ticket ${ticket.id} names missing city ${c}`);
    }

    const needed = playerCount * settings.initialTicketsDealt;
    if (map.tickets.length < needed) errors.push(`map has ${map.tickets.length} tickets; ${needed} are needed for the initial deal`);

    for (const ticket of map.tickets) {
        if (!connected(map, ticket.cities[0], ticket.cities[1])) warnings.push(`ticket ${ticket.id} cannot be completed on this map`);
    }

    return { errors, warnings };
}

function connected(map: MapPack, from: string, to: string): boolean {
    const seen = new Set([from]);
    const queue = [from];
    while (queue.length > 0) {
        const current = queue.shift()!;
        if (current === to) return true;
        for (const r of map.routes) {
            const [a, b] = r.cities;
            const next = a === current ? b : b === current ? a : null;
            if (next !== null && !seen.has(next)) {
                seen.add(next);
                queue.push(next);
            }
        }
    }
    return false;
}
