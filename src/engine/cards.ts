import type { Emitter } from './emitter';
import { shuffle } from './rng';
import type { CardColour } from './types';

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

/** Fills empty face-up slots in slot order. */
export function refillFaceUp(em: Emitter): void {
    for (let slot = 0; slot < em.state.faceUp.length; slot++) {
        if (em.state.faceUp[slot] !== null) continue;
        const colour = drawFromDeck(em);
        if (colour === null) return;
        em.emit({ type: 'FaceUpSlotFilled', slot, colour });
    }
}
