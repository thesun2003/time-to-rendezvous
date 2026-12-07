// Test-only helpers for building games and issuing commands tersely.
import { decide } from '../decide';
import { evolve, foldEvents } from '../evolve';
import { setupGame } from '../setup';
import { CARD_COLOURS, type CardColour, type Command, type GameConfig, type GameState, type Hand, type PlayerId, type RejectionCode } from '../types';
import { tinyMap } from './maps';

export function newGame(opts: Partial<GameConfig> = {}): GameState {
    return foldEvents(setupGame({ map: tinyMap, playerIds: ['p1', 'p2'], seed: 1, ...opts }));
}

/** A game where play has already started (no initial ticket choice). */
export function playing(opts: Partial<GameConfig> = {}): GameState {
    return newGame({ ...opts, settings: { initialTicketsDealt: 0, initialTicketsKeepMin: 0, ...opts.settings } });
}

export function play(state: GameState, command: Command): GameState {
    const result = decide(state, command);
    if (!result.ok) throw new Error(`${command.type} rejected: ${result.code} (${result.message})`);
    return result.events.reduce(evolve, state);
}

/** Applies a command and returns the events it produced along with the new state. */
export function playWithEvents(state: GameState, command: Command) {
    const result = decide(state, command);
    if (!result.ok) throw new Error(`${command.type} rejected: ${result.code} (${result.message})`);
    return { state: result.events.reduce(evolve, state), events: result.events };
}

export function reject(state: GameState, command: Command): RejectionCode {
    const result = decide(state, command);
    if (result.ok) throw new Error(`${command.type} was accepted but should have been rejected`);
    return result.code;
}

export const handOf = (state: GameState, playerId: PlayerId): Hand => state.players.find((p) => p.id === playerId)!.hand;
export const sumHand = (hand: Hand): number => Object.values(hand).reduce((a, b) => a + b, 0);
export const deckOf = (...colours: CardColour[]): CardColour[] => colours;

export const drawDeck = (playerId: PlayerId): Command => ({ type: 'DrawDeckCard', playerId });
export const faceUp = (playerId: PlayerId, slot: number): Command => ({ type: 'DrawFaceUpCard', playerId, slot });
export const endTurn = (playerId: PlayerId): Command => ({ type: 'EndTurn', playerId });
export const drawTickets = (playerId: PlayerId): Command => ({ type: 'DrawTickets', playerId });
export const keep = (playerId: PlayerId, ticketIds: string[]): Command => ({ type: 'KeepTickets', playerId, ticketIds });
export const claim = (
    playerId: PlayerId, routeId: string,
    payment: { colour: CardColour; colourCount: number; rainbowCount: number },
): Command => ({ type: 'ClaimRoute', playerId, routeId, ...payment });

/** Replaces a player's hand with exactly the given cards. */
export function withHand(state: GameState, playerId: PlayerId, cards: Partial<Hand>): GameState {
    const hand = { ...(Object.fromEntries(CARD_COLOURS.map((c) => [c, 0])) as Hand), ...cards };
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, hand } : p)) };
}

/** A started game where nothing can be drawn and every hand is empty; adjust from there. */
export function barren(opts: Partial<GameConfig> = {}): GameState {
    const s = playing(opts);
    const empty = Object.fromEntries(CARD_COLOURS.map((c) => [c, 0])) as Hand;
    return {
        ...s, deck: [], discard: [], faceUp: s.faceUp.map(() => null), ticketDeck: [],
        players: s.players.map((p) => ({ ...p, hand: { ...empty } })),
    };
}
