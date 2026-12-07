import Phaser from "phaser";
import { autorun } from "mobx";
import type { CardColour } from "@app/engine";
import { act, session } from "@app/client/session";
import ResourceCard from "@app/GameObjects/ResourceCard";
import { LAYOUT } from "@app/UI/layout";

const SPACING = 112;

/** The face-up row, as sideways cards the size of the hand's. Clicking a card takes it. */
export default class OpenResourceDeck extends Phaser.GameObjects.Container {
    constructor(scene: Phaser.Scene) {
        super(scene, LAYOUT.columnX, 262);

        const dispose = autorun(() => this.render(session.view(session.activePlayerId).faceUp));
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }

    private render(faceUp: (CardColour | null)[]) {
        this.removeAll(true);
        faceUp.forEach((colour, slot) => {
            if (colour === null) return;
            const card = new ResourceCard(this.scene, 0, slot * SPACING, colour, LAYOUT.cardScale)
                .setAngle(90)
                // Act after Phaser finishes handling this click: the move re-renders the row, destroying this card.
                .on('pointerup', () => queueMicrotask(() => act({ type: 'DrawFaceUpCard', playerId: session.activePlayerId, slot })));
            this.add(card);
        });
    }
}
