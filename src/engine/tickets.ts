import { Emitter } from './emitter';
import { rejection } from './rejection';
import { settle } from './turn';
import type { Command, DecideResult, GameState } from './types';

type KeepTickets = Extract<Command, { type: 'KeepTickets' }>;
type DrawTickets = Extract<Command, { type: 'DrawTickets' }>;

export function decideDrawTickets(state: GameState, cmd: DrawTickets): DecideResult {
    if (state.ticketDeck.length === 0) return rejection('ticketDeckEmpty', 'there are no destination tickets left');
    const em = new Emitter(state);
    em.emit({ type: 'TicketsDrawn', playerId: cmd.playerId, ticketIds: state.ticketDeck.slice(0, state.settings.ticketsDrawn) });
    return { ok: true, events: em.events };
}

export function decideKeepTickets(state: GameState, cmd: KeepTickets): DecideResult {
    const player = state.players.find((p) => p.id === cmd.playerId);
    if (!player) return rejection('notYourTurn', `unknown player ${cmd.playerId}`);
    const pending = player.pendingTickets;
    if (pending === null) return rejection('noPendingTickets', 'no tickets to choose from');
    if (!Array.isArray(cmd.ticketIds) || new Set(cmd.ticketIds).size !== cmd.ticketIds.length || cmd.ticketIds.some((id) => !pending.includes(id))) {
        return rejection('invalidTicketSelection', 'kept tickets must be distinct and from the tickets drawn');
    }
    const keepMin = state.phase === 'initialTickets' ? state.settings.initialTicketsKeepMin : state.settings.ticketsKeepMin;
    const min = Math.min(keepMin, pending.length);
    if (cmd.ticketIds.length < min) return rejection('tooFewTicketsKept', `keep at least ${min} tickets`);

    const em = new Emitter(state);
    em.emit({
        type: 'TicketsKept',
        playerId: cmd.playerId,
        kept: pending.filter((id) => cmd.ticketIds.includes(id)),
        returned: pending.filter((id) => !cmd.ticketIds.includes(id)),
    });
    if (state.phase === 'initialTickets' && em.state.players.every((p) => p.pendingTickets === null)) {
        em.emit({ type: 'PlayStarted', firstPlayerId: em.state.players[0].id });
        settle(em);
    }
    return { ok: true, events: em.events };
}
