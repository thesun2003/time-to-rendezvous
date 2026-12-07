import { decideDrawDeckCard, decideDrawFaceUpCard } from './cards';
import { rejection } from './rejection';
import { decideClaimRoute } from './routes';
import { decideKeepTickets } from './tickets';
import { decideEndTurn, isActionComplete } from './turn';
import type { Command, DecideResult, GameState } from './types';

/** Checks a command against the rules: returns the events it causes, or why it was rejected. */
export function decide(state: GameState, command: Command): DecideResult {
    if (state.phase === 'gameOver') return rejection('gameOver', 'the game is over');
    if (state.phase === 'initialTickets') {
        if (command.type !== 'KeepTickets') return rejection('invalidPhase', 'players are still choosing their first tickets');
        return decideKeepTickets(state, command);
    }

    const active = state.players[state.active];
    if (command.playerId !== active.id) return rejection('notYourTurn', `it is ${active.id}'s turn`);

    const { turn } = state;
    const isDraw = command.type === 'DrawDeckCard' || command.type === 'DrawFaceUpCard';
    if (isDraw && ((turn.kind !== 'none' && turn.kind !== 'drawing') || isActionComplete(state))) {
        return rejection('actionAlreadyTaken', 'you have already taken your action this turn');
    }

    if (command.type === 'ClaimRoute' && turn.kind !== 'none') {
        return rejection('actionAlreadyTaken', 'you have already taken your action this turn');
    }

    switch (command.type) {
        case 'DrawDeckCard':
            return decideDrawDeckCard(state, command);
        case 'DrawFaceUpCard':
            return decideDrawFaceUpCard(state, command);
        case 'ClaimRoute':
            return decideClaimRoute(state, command);
        case 'EndTurn':
            return decideEndTurn(state, command);
        default:
            return rejection('invalidPhase', `${command.type} is not supported yet`);
    }
}
