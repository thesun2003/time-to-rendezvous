import { rejection } from './rejection';
import { decideKeepTickets } from './tickets';
import type { Command, DecideResult, GameState } from './types';

/** Checks a command against the rules: returns the events it causes, or why it was rejected. */
export function decide(state: GameState, command: Command): DecideResult {
    if (state.phase === 'gameOver') return rejection('gameOver', 'the game is over');
    if (state.phase === 'initialTickets') {
        if (command.type !== 'KeepTickets') return rejection('invalidPhase', 'players are still choosing their first tickets');
        return decideKeepTickets(state, command);
    }
    return rejection('invalidPhase', `${command.type} is not supported yet`);
}
