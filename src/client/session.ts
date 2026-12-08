import type { CardColour, ClaimRouteCommand, Command } from '@app/engine';
import { choosePayment } from '@app/board/claim';
import type { MapEntry } from '@app/board/types';
import { MAPS } from '@app/maps';
import { GameSession } from './GameSession';
import { uiState } from './uiState';

/** The map the screens show: the US test map. */
export const currentMap: MapEntry = MAPS[0];

/** The single game the screens show (hotseat, four players). */
export const session = new GameSession({
    map: currentMap.pack,
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    seed: Date.now(),
    // TEMPORARY until the ticket screen exists: skip the opening ticket choice, which has no screen yet.
    settings: { initialTicketsDealt: 0, initialTicketsKeepMin: 0 },
});

/** Sends a player's move to the engine and shows the reason on screen if it is not allowed. */
export function act(command: Command): void {
    const rejection = session.dispatch(command);
    uiState.showMessage(rejection ? rejection.message : null);
}

/** The claim the active player would make by dropping this colour stack on the route, or null if it cannot pay. */
export function claimFor(routeId: string, dropped: CardColour): ClaimRouteCommand | null {
    const hand = session.view(session.activePlayerId).me?.hand;
    return hand ? choosePayment(session.claimOptions(routeId), dropped, hand) : null;
}
