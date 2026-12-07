import type { CardColour, GameEndedEvent, GameEvent, GameSettings, GameState, Hand, MapPack, Phase, PlayerId, TurnState } from './types';

export type Viewer = PlayerId | 'spectator';

export interface PublicPlayer {
    id: PlayerId;
    handSize: number;
    ticketCount: number;
    pendingTicketCount: number;
    trains: number;
    score: number;
}

/** What one player (or a spectator) is allowed to see. */
export interface PlayerView {
    viewer: Viewer;
    phase: Phase;
    mapId: string;
    players: PublicPlayer[];
    activePlayerId: PlayerId;
    /** Null for spectators. */
    me: { hand: Hand; tickets: string[]; pendingTickets: string[] | null } | null;
    faceUp: (CardColour | null)[];
    deckSize: number;
    discardSize: number;
    ticketDeckSize: number;
    claims: Record<string, PlayerId>;
    turn: TurnState;
    finalTurnsLeft: number | null;
    result: GameEndedEvent | null;
}

type HiddenEvent =
    | { type: 'GameStarted'; map: MapPack; settings: GameSettings; playerIds: PlayerId[]; deck: null; deckSize: number; ticketDeck: null; ticketDeckSize: number }
    | { type: 'HandDealt'; playerId: PlayerId; cards: null; count: number }
    | { type: 'DeckCardDrawn'; playerId: PlayerId; colour: null }
    | { type: 'TicketsDrawn'; playerId: PlayerId; ticketIds: null; count: number }
    | { type: 'TicketsKept'; playerId: PlayerId; kept: null; keptCount: number; returned: null; returnedCount: number }
    | { type: 'DeckReshuffled'; deck: null; deckSize: number };

/** An event as one viewer receives it: secrets replaced by counts or null. */
export type VisibleEvent = GameEvent | HiddenEvent;

const handSize = (hand: Hand) => Object.values(hand).reduce((a, b) => a + b, 0);

export function viewFor(state: GameState, viewer: Viewer): PlayerView {
    const mine = state.players.find((p) => p.id === viewer);
    return {
        viewer,
        phase: state.phase,
        mapId: state.map.id,
        players: state.players.map((p) => ({
            id: p.id,
            handSize: handSize(p.hand),
            ticketCount: p.tickets.length,
            pendingTicketCount: p.pendingTickets?.length ?? 0,
            trains: p.trains,
            score: p.score,
        })),
        activePlayerId: state.players[state.active].id,
        me: mine ? { hand: { ...mine.hand }, tickets: [...mine.tickets], pendingTickets: mine.pendingTickets && [...mine.pendingTickets] } : null,
        faceUp: [...state.faceUp],
        deckSize: state.deck.length,
        discardSize: state.discard.length,
        ticketDeckSize: state.ticketDeck.length,
        claims: { ...state.claims },
        turn: { ...state.turn },
        finalTurnsLeft: state.finalTurnsLeft,
        result: state.result,
    };
}

export function redactEvent(event: GameEvent, viewer: Viewer): VisibleEvent {
    switch (event.type) {
        case 'GameStarted':
            return {
                type: 'GameStarted', map: event.map, settings: event.settings, playerIds: event.playerIds,
                deck: null, deckSize: event.deck.length, ticketDeck: null, ticketDeckSize: event.ticketDeck.length,
            };
        case 'DeckReshuffled':
            return { type: 'DeckReshuffled', deck: null, deckSize: event.deck.length };
        case 'HandDealt':
            return event.playerId === viewer ? event : { type: 'HandDealt', playerId: event.playerId, cards: null, count: event.cards.length };
        case 'DeckCardDrawn':
            return event.playerId === viewer ? event : { type: 'DeckCardDrawn', playerId: event.playerId, colour: null };
        case 'TicketsDrawn':
            return event.playerId === viewer ? event : { type: 'TicketsDrawn', playerId: event.playerId, ticketIds: null, count: event.ticketIds.length };
        case 'TicketsKept':
            return event.playerId === viewer ? event : {
                type: 'TicketsKept', playerId: event.playerId,
                kept: null, keptCount: event.kept.length, returned: null, returnedCount: event.returned.length,
            };
        default:
            return event;
    }
}
