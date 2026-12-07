import { CARD_COLOURS, type CardColour, type GameEvent, type GameState, type Hand, type PlayerState } from './types';

const emptyHand = (): Hand => Object.fromEntries(CARD_COLOURS.map((c) => [c, 0])) as Hand;

/** Removes `cards` from the top of `deck`, checking they are really there (a mismatch is an engine bug). */
function takeFromTop(deck: CardColour[], cards: CardColour[]): CardColour[] {
    cards.forEach((c, i) => {
        if (deck[i] !== c) throw new Error(`deck top mismatch at ${i}: expected ${c}, found ${deck[i]}`);
    });
    return deck.slice(cards.length);
}

function takeTickets(deck: string[], ids: string[]): string[] {
    ids.forEach((id, i) => {
        if (deck[i] !== id) throw new Error(`ticket deck top mismatch at ${i}: expected ${id}, found ${deck[i]}`);
    });
    return deck.slice(ids.length);
}

function updatePlayer(state: GameState, playerId: string, update: (p: PlayerState) => PlayerState): PlayerState[] {
    if (!state.players.some((p) => p.id === playerId)) throw new Error(`unknown player ${playerId}`);
    return state.players.map((p) => (p.id === playerId ? update(p) : p));
}

function addToHand(state: GameState, playerId: string, colour: CardColour): PlayerState[] {
    return updatePlayer(state, playerId, (p) => ({ ...p, hand: { ...p.hand, [colour]: p.hand[colour] + 1 } }));
}

/** Applies one event. Pure: never mutates `state`. Only `GameStarted` may be applied to `null`. */
export function evolve(state: GameState | null, event: GameEvent): GameState {
    if (event.type === 'GameStarted') {
        return {
            map: event.map,
            settings: event.settings,
            players: event.playerIds.map((id) => ({
                id, hand: emptyHand(), tickets: [], pendingTickets: null, trains: event.settings.trainsPerPlayer, score: 0,
            })),
            deck: [...event.deck],
            faceUp: Array(event.settings.faceUpCount).fill(null),
            discard: [],
            ticketDeck: [...event.ticketDeck],
            claims: {},
            rng: event.rng,
            phase: 'initialTickets',
            active: 0,
            turn: { kind: 'none', draws: 0, rainbowTaken: false },
            finalTurnsLeft: null,
            finalTriggeredBy: null,
            consecutiveSkips: 0,
            result: null,
        };
    }
    if (state === null) throw new Error(`${event.type} applied before GameStarted`);

    switch (event.type) {
        case 'HandDealt':
            return {
                ...state,
                deck: takeFromTop(state.deck, event.cards),
                players: updatePlayer(state, event.playerId, (p) => {
                    const hand = { ...p.hand };
                    for (const c of event.cards) hand[c] += 1;
                    return { ...p, hand };
                }),
            };
        case 'FaceUpSlotFilled': {
            if (state.faceUp[event.slot] !== null) throw new Error(`face-up slot ${event.slot} is not empty`);
            const faceUp = [...state.faceUp];
            faceUp[event.slot] = event.colour;
            return { ...state, deck: takeFromTop(state.deck, [event.colour]), faceUp };
        }
        case 'DeckReshuffled':
            return { ...state, deck: [...event.deck], discard: [], rng: event.rng };
        case 'TicketsDrawn':
            return {
                ...state,
                ticketDeck: takeTickets(state.ticketDeck, event.ticketIds),
                players: updatePlayer(state, event.playerId, (p) => ({ ...p, pendingTickets: [...event.ticketIds] })),
                turn: state.phase === 'playing' ? { ...state.turn, kind: 'tickets' } : state.turn,
            };
        case 'TicketsKept':
            return {
                ...state,
                ticketDeck: [...state.ticketDeck, ...event.returned],
                players: updatePlayer(state, event.playerId, (p) => ({ ...p, tickets: [...p.tickets, ...event.kept], pendingTickets: null })),
            };
        case 'DeckCardDrawn':
            return {
                ...state,
                deck: takeFromTop(state.deck, [event.colour]),
                players: addToHand(state, event.playerId, event.colour),
                turn: { ...state.turn, kind: 'drawing', draws: state.turn.draws + 1 },
            };
        case 'FaceUpCardTaken': {
            if (state.faceUp[event.slot] !== event.colour) throw new Error(`face-up slot ${event.slot} does not hold ${event.colour}`);
            const faceUp = [...state.faceUp];
            faceUp[event.slot] = null;
            return {
                ...state,
                faceUp,
                players: addToHand(state, event.playerId, event.colour),
                turn: {
                    kind: 'drawing',
                    draws: state.turn.draws + 1,
                    rainbowTaken: state.turn.rainbowTaken || event.colour === 'rainbow',
                },
            };
        }
        case 'FaceUpRowReset': {
            const current = state.faceUp.filter((c) => c !== null);
            if (current.join() !== event.discarded.join()) throw new Error('FaceUpRowReset does not match the face-up row');
            return { ...state, faceUp: state.faceUp.map(() => null), discard: [...state.discard, ...event.discarded] };
        }
        case 'RouteClaimed': {
            const route = state.map.routes.find((r) => r.id === event.routeId);
            if (!route) throw new Error(`unknown route ${event.routeId}`);
            const paid: CardColour[] = [
                ...Array<CardColour>(event.colourCount).fill(event.colour),
                ...Array<CardColour>(event.rainbowCount).fill('rainbow'),
            ];
            return {
                ...state,
                discard: [...state.discard, ...paid],
                claims: { ...state.claims, [route.id]: event.playerId },
                players: updatePlayer(state, event.playerId, (p) => {
                    const hand = { ...p.hand };
                    for (const c of paid) hand[c] -= 1;
                    if (Object.values(hand).some((n) => n < 0)) throw new Error(`${p.id} paid cards they do not hold`);
                    return { ...p, hand, trains: p.trains - route.length, score: p.score + event.points };
                }),
                turn: { ...state.turn, kind: 'claimed' },
            };
        }
        case 'TurnEnded':
        case 'TurnSkipped':
            return {
                ...state,
                active: state.players.findIndex((p) => p.id === event.nextPlayerId),
                turn: { kind: 'none', draws: 0, rainbowTaken: false },
                consecutiveSkips: event.type === 'TurnSkipped' ? state.consecutiveSkips + 1 : 0,
                finalTurnsLeft: state.finalTurnsLeft === null ? null : state.finalTurnsLeft - 1,
            };
        case 'FinalRoundStarted':
            return { ...state, finalTurnsLeft: event.turnsLeft, finalTriggeredBy: event.triggeredBy };
        case 'GameEnded':
            return { ...state, phase: 'gameOver', result: event };
        case 'PlayStarted':
            return { ...state, phase: 'playing', active: state.players.findIndex((p) => p.id === event.firstPlayerId) };
        default: {
            // Every event type is handled above; this guards against corrupt input at runtime.
            const unknown: never = event;
            throw new Error(`evolve: unhandled event ${(unknown as GameEvent).type}`);
        }
    }
}

export function foldEvents(events: GameEvent[]): GameState {
    if (events.length === 0) throw new Error('foldEvents needs at least GameStarted');
    return events.reduce<GameState | null>(evolve, null) as GameState;
}
