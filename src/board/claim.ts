import { CARD_COLOURS, type CardColour, type ClaimRouteCommand, type Hand, type MapPack, type PublicPlayer } from '@app/engine';

/**
 * The claim to send when a hand stack is dropped on a route, picked from that route's legal claims.
 * A colour stack pays with that colour, using locomotives only for the cards short. The locomotive
 * stack uses as many locomotives as it can, then the colour held most. Null when nothing fits.
 */
export function choosePayment(options: ClaimRouteCommand[], dropped: CardColour, hand: Hand): ClaimRouteCommand | null {
    if (dropped !== 'rainbow') {
        const fitting = options.filter((o) => o.colour === dropped);
        return fitting.reduce<ClaimRouteCommand | null>((best, o) => (best === null || o.rainbowCount < best.rainbowCount ? o : best), null);
    }
    const better = (a: ClaimRouteCommand, b: ClaimRouteCommand) =>
        a.rainbowCount - b.rainbowCount || hand[a.colour] - hand[b.colour] || CARD_COLOURS.indexOf(b.colour) - CARD_COLOURS.indexOf(a.colour);
    return options.reduce<ClaimRouteCommand | null>((best, o) => (best === null || better(o, best) > 0 ? o : best), null);
}

function routeName(routeId: string, pack: MapPack): string {
    const route = pack.routes.find((r) => r.id === routeId);
    if (!route) return routeId;
    return route.cities.map((id) => pack.cities.find((c) => c.id === id)?.name ?? id).join('–');
}

const locomotives = (n: number) => `${n} ${n === 1 ? 'locomotive' : 'locomotives'}`;

/** "Claim Denver–Omaha: 3 red + 1 locomotive?" */
export function describeClaim(claim: ClaimRouteCommand, pack: MapPack): string {
    const parts: string[] = [];
    if (claim.colourCount > 0) parts.push(`${claim.colourCount} ${claim.colour}`);
    if (claim.rainbowCount > 0) parts.push(locomotives(claim.rainbowCount));
    return `Claim ${routeName(claim.routeId, pack)}: ${parts.join(' + ')}?`;
}

/**
 * Why a dropped stack did nothing: "You can't claim Denver–Omaha with red", or with the engine's
 * reason when it is not about the cards: "You can't claim Denver–Omaha: it is p2's turn".
 */
export function refusalText(routeId: string, dropped: CardColour, pack: MapPack, reason: string | null = null): string {
    const name = routeName(routeId, pack);
    if (reason !== null) return `You can't claim ${name}: ${reason}`;
    return `You can't claim ${name} with ${dropped === 'rainbow' ? 'locomotives' : dropped}`;
}

/** "37 trains" for yourself, "20+ trains" for others. */
export function trainsLabel(player: PublicPlayer): string {
    if (player.trains === null) return `${player.trainsRough} trains`;
    return `${player.trains} ${player.trains === 1 ? 'train' : 'trains'}`;
}
