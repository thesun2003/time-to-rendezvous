import { canDrawSecondCard } from './cards';
import { Emitter } from './emitter';
import { rejection } from './rejection';
import type { Command, DecideResult, GameState } from './types';

type EndTurn = Extract<Command, { type: 'EndTurn' }>;

/** Whether the active player has finished their one action for this turn. */
export function isActionComplete(state: GameState): boolean {
    const { turn } = state;
    switch (turn.kind) {
        case 'none':
            return false;
        case 'drawing':
            return turn.draws >= 2 || turn.rainbowTaken || !canDrawSecondCard(state);
        case 'claimed':
            return true;
        case 'tickets':
            return state.players[state.active].pendingTickets === null;
    }
}

export function decideEndTurn(state: GameState, cmd: EndTurn): DecideResult {
    if (!isActionComplete(state)) return rejection('actionIncomplete', 'finish your action before ending the turn');
    const em = new Emitter(state);
    const next = state.players[(state.active + 1) % state.players.length];
    em.emit({ type: 'TurnEnded', playerId: cmd.playerId, nextPlayerId: next.id });
    return { ok: true, events: em.events };
}
