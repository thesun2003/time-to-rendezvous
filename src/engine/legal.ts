import { decide } from './decide';
import { BASIC_COLOURS, type CardColour, type Command, type GameState, type PlayerId } from './types';

function subsets<T>(items: T[]): T[][] {
    return items.reduce<T[][]>((all, item) => [...all, ...all.map((s) => [...s, item])], [[]]);
}

function candidates(state: GameState, playerId: PlayerId): Command[] {
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return [];
    if (player.pendingTickets !== null) {
        return subsets(player.pendingTickets).map((ticketIds) => ({ type: 'KeepTickets', playerId, ticketIds }));
    }
    const result: Command[] = [
        { type: 'DrawDeckCard', playerId },
        ...state.faceUp.map((_, slot): Command => ({ type: 'DrawFaceUpCard', playerId, slot })),
        { type: 'DrawTickets', playerId },
        { type: 'EndTurn', playerId },
    ];
    for (const route of state.map.routes) {
        for (let rainbowCount = 0; rainbowCount <= route.length; rainbowCount++) {
            const colourCount = route.length - rainbowCount;
            const colours: CardColour[] = colourCount === 0 ? ['rainbow'] : route.colour === 'grey' ? BASIC_COLOURS : [route.colour];
            for (const colour of colours) result.push({ type: 'ClaimRoute', playerId, routeId: route.id, colour, colourCount, rainbowCount });
        }
    }
    return result;
}

/** Every command `decide` would accept from this player right now. */
export function legalCommands(state: GameState, playerId: PlayerId): Command[] {
    if (state.phase === 'gameOver') return [];
    return candidates(state, playerId).filter((c) => decide(state, c).ok);
}
