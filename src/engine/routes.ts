import { Emitter } from './emitter';
import { rejection } from './rejection';
import { refillFaceUp } from './cards';
import { CARD_COLOURS, type CardColour, type Command, type DecideResult, type GameState, type MapPack, type MapRoute, type PlayerId, type RejectionCode } from './types';

type ClaimRoute = Extract<Command, { type: 'ClaimRoute' }>;

export const routeById = (map: MapPack, id: string): MapRoute | undefined => map.routes.find((r) => r.id === id);

/** Whether a card of this colour can help pay for the route (rainbows always can; grey routes take any colour). */
export const canPayRouteColour = (route: MapRoute, colour: CardColour): boolean =>
    colour === 'rainbow' || route.colour === 'grey' || route.colour === colour;

/** Null if the route can be claimed by this player, otherwise the reason it cannot. */
export function isRouteOpenFor(state: GameState, routeId: string, playerId: PlayerId): RejectionCode | null {
    const route = routeById(state.map, routeId);
    if (!route) return 'unknownRoute';
    if (state.claims[routeId] !== undefined) return 'routeClaimed';
    if (route.doubleOf !== undefined) {
        const twinOwner = state.claims[route.doubleOf];
        if (twinOwner === playerId) return 'doubleRouteSameOwner';
        if (twinOwner !== undefined && state.players.length < state.settings.doubleRoutesMinPlayers) return 'routeClosed';
    }
    return null;
}

const messages: Partial<Record<RejectionCode, string>> = {
    unknownRoute: 'no such route',
    routeClaimed: 'that route is already claimed',
    doubleRouteSameOwner: 'you already own the other track of this route',
    routeClosed: 'with this few players only one track of a double route can be used',
};

export function decideClaimRoute(state: GameState, cmd: ClaimRoute): DecideResult {
    const closed = isRouteOpenFor(state, cmd.routeId, cmd.playerId);
    if (closed !== null) return rejection(closed, messages[closed]!);
    const route = routeById(state.map, cmd.routeId)!;

    const { colour, colourCount, rainbowCount } = cmd;
    const validCount = (n: number) => Number.isInteger(n) && n >= 0;
    if (!CARD_COLOURS.includes(colour) || !validCount(colourCount) || !validCount(rainbowCount) || colourCount + rainbowCount !== route.length
        || (colour === 'rainbow') !== (colourCount === 0)) {
        return rejection('invalidPayment', `pay ${route.length} cards: one colour plus rainbows, or rainbows only`);
    }
    if (colourCount > 0 && !canPayRouteColour(route, colour)) return rejection('wrongColour', `this route needs ${route.colour} cards`);

    const player = state.players[state.active];
    const needRainbows = rainbowCount + (colour === 'rainbow' ? colourCount : 0);
    if ((colourCount > 0 && player.hand[colour] < colourCount) || player.hand.rainbow < needRainbows) {
        return rejection('notEnoughCards', 'you do not hold those cards');
    }
    if (player.trains < route.length) return rejection('notEnoughTrains', `this route needs ${route.length} trains`);

    const em = new Emitter(state);
    em.emit({
        type: 'RouteClaimed', playerId: cmd.playerId, routeId: route.id, colour, colourCount, rainbowCount,
        points: state.settings.routePoints[route.length],
    });
    // The paid cards may let empty face-up slots refill.
    refillFaceUp(em);
    return { ok: true, events: em.events };
}
