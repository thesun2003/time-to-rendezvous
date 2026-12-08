/** Where things sit on the 1920×1080 game screen. */
export const LAYOUT = {
    /** The map; the board is scaled to fit and centred in it. */
    map: { x: 0, y: 0, width: 1700, height: 870 },
    /** Centre line of the right column (deck, face-up row, discard, Finish turn). */
    columnX: 1810,
    /** Top of the bottom strip (the hand). */
    handY: 870,
    /** Player list in the bottom strip, right of the hand: top-left corner and row height. */
    players: { x: 1340, y: 890, width: 340, rowHeight: 36 },
    /** Hand, deck and face-up cards all use this scale. */
    cardScale: 0.75,
} as const;
