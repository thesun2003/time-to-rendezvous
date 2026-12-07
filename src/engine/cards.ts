import { Emitter } from './emitter';
import { rejection } from './rejection';
import { shuffle } from './rng';
import type { CardColour, Command, DecideResult, GameState } from './types';

type DrawDeckCard = Extract<Command, { type: 'DrawDeckCard' }>;
type DrawFaceUpCard = Extract<Command, { type: 'DrawFaceUpCard' }>;

const MAX_RESETS_PER_REFILL = 3;
const nonRainbows = (cards: (CardColour | null)[]) => cards.filter((c) => c !== null && c !== 'rainbow').length;

/**
 * Makes sure a card is available on top of the deck, reshuffling the discard pile into a new deck
 * if the deck is empty. Returns the top card's colour (the caller emits the event that takes it),
 * or null when deck and discard are both empty.
 */
export function drawFromDeck(em: Emitter): CardColour | null {
    if (em.state.deck.length === 0 && em.state.discard.length > 0) {
        const [deck, rng] = shuffle(em.state.discard, em.state.rng);
        em.emit({ type: 'DeckReshuffled', deck, rng });
    }
    return em.state.deck[0] ?? null;
}

function fillEmptySlots(em: Emitter): void {
    for (let slot = 0; slot < em.state.faceUp.length; slot++) {
        if (em.state.faceUp[slot] !== null) continue;
        const colour = drawFromDeck(em);
        if (colour === null) return;
        em.emit({ type: 'FaceUpSlotFilled', slot, colour });
    }
}

/**
 * Fills empty face-up slots, then applies the rainbow reset: while the row shows too many rainbows,
 * discard it and deal a fresh one. A short deck is reshuffled together with the discard pile first.
 * The guard and the reset cap make sure this always finishes.
 */
export function refillFaceUp(em: Emitter): void {
    fillEmptySlots(em);
    const { faceUpCount, faceUpRainbowLimit } = em.state.settings;
    for (let resets = 0; resets < MAX_RESETS_PER_REFILL; resets++) {
        const s = em.state;
        if (s.faceUp.filter((c) => c === 'rainbow').length < faceUpRainbowLimit) return;
        const available = nonRainbows(s.deck) + nonRainbows(s.discard) + nonRainbows(s.faceUp);
        if (available < faceUpCount - faceUpRainbowLimit + 1) return;
        em.emit({ type: 'FaceUpRowReset', discarded: s.faceUp.filter((c): c is CardColour => c !== null) });
        if (em.state.deck.length < faceUpCount) {
            const [deck, rng] = shuffle([...em.state.deck, ...em.state.discard], em.state.rng);
            em.emit({ type: 'DeckReshuffled', deck, rng });
        }
        fillEmptySlots(em);
    }
}

export const canDrawAnyCard = (state: GameState): boolean =>
    state.faceUp.some((c) => c !== null) || state.deck.length > 0 || state.discard.length > 0;

/** A second draw needs a face-up non-rainbow card or a card in the deck or discard pile. */
export const canDrawSecondCard = (state: GameState): boolean =>
    state.faceUp.some((c) => c !== null && c !== 'rainbow') || state.deck.length > 0 || state.discard.length > 0;

export function decideDrawDeckCard(state: GameState, cmd: DrawDeckCard): DecideResult {
    const em = new Emitter(state);
    const colour = drawFromDeck(em);
    if (colour === null) return rejection('nothingToDraw', 'the deck and discard pile are empty');
    em.emit({ type: 'DeckCardDrawn', playerId: cmd.playerId, colour });
    // A reshuffle may have brought back cards for empty face-up slots.
    refillFaceUp(em);
    return { ok: true, events: em.events };
}

export function decideDrawFaceUpCard(state: GameState, cmd: DrawFaceUpCard): DecideResult {
    const { slot } = cmd;
    if (!Number.isInteger(slot) || slot < 0 || slot >= state.faceUp.length) return rejection('invalidSlot', `no face-up slot ${slot}`);
    const colour = state.faceUp[slot];
    if (colour === null) return rejection('emptySlot', `face-up slot ${slot} is empty`);
    if (colour === 'rainbow' && state.turn.draws > 0) return rejection('rainbowNotAllowed', 'a face-up rainbow can only be your first draw');
    const em = new Emitter(state);
    em.emit({ type: 'FaceUpCardTaken', playerId: cmd.playerId, slot, colour });
    refillFaceUp(em);
    return { ok: true, events: em.events };
}
