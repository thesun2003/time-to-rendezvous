import { canDrawSecondCard } from './cards';
import { Emitter } from './emitter';
import { legalCommands } from './legal';
import { rejection } from './rejection';
import { finalBreakdown } from './scoring';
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
    const ender = state.players[state.active];
    if (em.state.finalTurnsLeft === null && ender.trains <= state.settings.endTriggerTrains) {
        em.emit({ type: 'FinalRoundStarted', triggeredBy: ender.id, turnsLeft: state.players.length });
    }
    settle(em);
    return { ok: true, events: em.events };
}

/**
 * Runs at every turn change: ends the game when the final round is over, and skips players
 * who have no legal move. If everyone is skipped in a row, the game ends in a stalemate.
 */
export function settle(em: Emitter): void {
    for (;;) {
        const s = em.state;
        if (s.phase === 'gameOver') return;
        if (s.finalTurnsLeft === 0) {
            em.emit({ type: 'GameEnded', reason: 'finalRound', breakdown: finalBreakdown(s) });
            return;
        }
        if (s.consecutiveSkips >= s.players.length) {
            em.emit({ type: 'GameEnded', reason: 'stalemate', breakdown: finalBreakdown(s) });
            return;
        }
        const active = s.players[s.active];
        if (legalCommands(s, active.id).length > 0) return;
        em.emit({ type: 'TurnSkipped', playerId: active.id, nextPlayerId: s.players[(s.active + 1) % s.players.length].id });
    }
}
