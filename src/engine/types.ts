// Shared types for the rules engine. Everything here is plain, JSON-serializable data.

export type CardColour = 'pink' | 'white' | 'blue' | 'yellow' | 'orange' | 'black' | 'red' | 'green' | 'rainbow';
export type BasicColour = Exclude<CardColour, 'rainbow'>;

export const BASIC_COLOURS: BasicColour[] = ['pink', 'white', 'blue', 'yellow', 'orange', 'black', 'red', 'green'];
export const CARD_COLOURS: CardColour[] = [...BASIC_COLOURS, 'rainbow'];

export type PlayerId = string;
export type Hand = Record<CardColour, number>;

export interface GameSettings {
    minPlayers: number;
    maxPlayers: number;
    trainsPerPlayer: number;
    deck: Record<CardColour, number>;
    initialHandSize: number;
    faceUpCount: number;
    /** This many face-up rainbows reset the row. */
    faceUpRainbowLimit: number;
    /** Route length → points. */
    routePoints: Record<number, number>;
    /** Below this many players, only one track of a double route can be used. */
    doubleRoutesMinPlayers: number;
    initialTicketsDealt: number;
    initialTicketsKeepMin: number;
    ticketsDrawn: number;
    ticketsKeepMin: number;
    /** A player with this many trains or fewer at the end of their turn starts the final round. */
    endTriggerTrains: number;
    longestRouteBonus: number;
    /** Other players see trains left rounded down to a multiple of this (owner decision). */
    roughTrainsStep: number;
}

export interface MapCity { id: string; name: string }

export interface MapRoute {
    id: string;
    cities: [string, string];
    length: number;
    colour: BasicColour | 'grey';
    /** Id of the parallel track; set on both routes of a double route. */
    doubleOf?: string;
}

export interface MapTicket { id: string; cities: [string, string]; points: number }

export interface MapPack {
    id: string;
    name: string;
    cities: MapCity[];
    routes: MapRoute[];
    tickets: MapTicket[];
    settings?: Partial<GameSettings>;
}

export interface GameConfig {
    map: MapPack;
    playerIds: PlayerId[];
    seed: number;
    settings?: Partial<GameSettings>;
    /** Test-only: full train deck order (index 0 = top), used instead of shuffling. */
    presetDeck?: CardColour[];
    /** Test-only: full ticket deck order (index 0 = top), used instead of shuffling. */
    presetTickets?: string[];
}

export interface PlayerState {
    id: PlayerId;
    hand: Hand;
    tickets: string[];
    pendingTickets: string[] | null;
    trains: number;
    score: number;
}

export type Phase = 'initialTickets' | 'playing' | 'gameOver';

export interface TurnState {
    kind: 'none' | 'drawing' | 'claimed' | 'tickets';
    draws: number;
    rainbowTaken: boolean;
}

export interface GameState {
    map: MapPack;
    settings: GameSettings;
    /** Players in turn order. */
    players: PlayerState[];
    /** Piles: index 0 is the top. */
    deck: CardColour[];
    faceUp: (CardColour | null)[];
    discard: CardColour[];
    ticketDeck: string[];
    /** routeId → owner */
    claims: Record<string, PlayerId>;
    rng: number;
    phase: Phase;
    active: number;
    turn: TurnState;
    finalTurnsLeft: number | null;
    finalTriggeredBy: PlayerId | null;
    consecutiveSkips: number;
    result: GameEndedEvent | null;
}

export type Command =
    | { type: 'DrawFaceUpCard'; playerId: PlayerId; slot: number }
    | { type: 'DrawDeckCard'; playerId: PlayerId }
    | { type: 'ClaimRoute'; playerId: PlayerId; routeId: string; colour: CardColour; colourCount: number; rainbowCount: number }
    | { type: 'DrawTickets'; playerId: PlayerId }
    | { type: 'KeepTickets'; playerId: PlayerId; ticketIds: string[] }
    | { type: 'EndTurn'; playerId: PlayerId };

export type ClaimRouteCommand = Extract<Command, { type: 'ClaimRoute' }>;

export interface PlayerScore {
    playerId: PlayerId;
    routePoints: number;
    tickets: { ticketId: string; points: number; completed: boolean }[];
    longestRoute: number;
    longestRouteBonus: number;
    total: number;
}

export interface GameEndedEvent { type: 'GameEnded'; reason: 'finalRound' | 'stalemate'; breakdown: PlayerScore[] }

export type GameEvent =
    | { type: 'GameStarted'; map: MapPack; settings: GameSettings; playerIds: PlayerId[]; deck: CardColour[]; ticketDeck: string[]; rng: number }
    | { type: 'HandDealt'; playerId: PlayerId; cards: CardColour[] }
    | { type: 'FaceUpSlotFilled'; slot: number; colour: CardColour }
    | { type: 'FaceUpRowReset'; discarded: CardColour[] }
    /** The new deck replaces the deck; the discard pile becomes empty. */
    | { type: 'DeckReshuffled'; deck: CardColour[]; rng: number }
    | { type: 'DeckCardDrawn'; playerId: PlayerId; colour: CardColour }
    | { type: 'FaceUpCardTaken'; playerId: PlayerId; slot: number; colour: CardColour }
    | { type: 'RouteClaimed'; playerId: PlayerId; routeId: string; colour: CardColour; colourCount: number; rainbowCount: number; points: number }
    | { type: 'TicketsDrawn'; playerId: PlayerId; ticketIds: string[] }
    | { type: 'TicketsKept'; playerId: PlayerId; kept: string[]; returned: string[] }
    | { type: 'PlayStarted'; firstPlayerId: PlayerId }
    | { type: 'TurnEnded'; playerId: PlayerId; nextPlayerId: PlayerId }
    | { type: 'TurnSkipped'; playerId: PlayerId; nextPlayerId: PlayerId }
    | { type: 'FinalRoundStarted'; triggeredBy: PlayerId; turnsLeft: number }
    | GameEndedEvent;

export type RejectionCode =
    | 'invalidCommand' | 'gameOver' | 'notYourTurn' | 'invalidPhase' | 'actionIncomplete' | 'actionAlreadyTaken'
    | 'invalidSlot' | 'emptySlot' | 'rainbowNotAllowed' | 'nothingToDraw'
    | 'unknownRoute' | 'routeClaimed' | 'routeClosed' | 'doubleRouteSameOwner' | 'wrongColour'
    | 'invalidPayment' | 'notEnoughCards' | 'notEnoughTrains'
    | 'ticketDeckEmpty' | 'noPendingTickets' | 'invalidTicketSelection' | 'tooFewTicketsKept';

export interface Rejection { ok: false; code: RejectionCode; message: string }

export type DecideResult = { ok: true; events: GameEvent[] } | Rejection;
