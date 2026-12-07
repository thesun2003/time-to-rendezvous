import { CARD_COLOURS, type CardColour, type Hand } from '@app/engine';

/** A hand shown as one stack per colour held, in card colour order. */
export function handStacks(hand: Hand): { colour: CardColour; count: number }[] {
    return CARD_COLOURS.filter((colour) => hand[colour] > 0).map((colour) => ({ colour, count: hand[colour] }));
}

/** A single card needs no number on it; a stack of two or more shows its count. */
export function showsCount(count: number): boolean {
    return count > 1;
}
