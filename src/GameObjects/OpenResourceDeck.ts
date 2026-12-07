import Phaser from "phaser";
import { autorun } from "mobx";
import type { CardColour } from "@app/engine";
import { session } from "@app/client/session";
import ResourceCard from "@app/GameObjects/ResourceCard";

/** The face-up row. Clicking a card takes it. */
export default class OpenResourceDeck extends Phaser.GameObjects.Container {
    constructor(scene: Phaser.Scene) {
        super(scene, 1600, 350);
        this.setSize(220, 300);

        const dispose = autorun(() => this.render(session.view(session.activePlayerId).faceUp));
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }

    private render(faceUp: (CardColour | null)[]) {
        this.removeAll(true);
        faceUp.forEach((colour, slot) => {
            if (colour === null) return;
            const card = new ResourceCard(this.scene, 0, slot * 150, colour)
                .setAngle(90)
                .on('pointerup', () => session.dispatch({ type: 'DrawFaceUpCard', playerId: session.activePlayerId, slot }));
            this.add(card);
        });
    }
}
