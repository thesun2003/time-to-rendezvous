import type { Command } from '@app/engine';
import { prototypeMap } from '@app/maps/prototype';
import { GameSession } from './GameSession';
import { uiState } from './uiState';

/** The single game the screens show (hotseat, two players on the prototype map). */
export const session = new GameSession({ map: prototypeMap, playerIds: ['p1', 'p2'], seed: Date.now() });

/** Sends a player's move to the engine and shows the reason on screen if it is not allowed. */
export function act(command: Command): void {
    const rejection = session.dispatch(command);
    uiState.showMessage(rejection ? rejection.message : null);
}
