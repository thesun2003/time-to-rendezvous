import Phaser from "phaser";
import { autorun } from "mobx";
import { act, session } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import { cardTextureKey } from "@app/GameObjects/cardTextures";
import { hudText } from "@app/UI/hudText";

const SCALE = 0.7;

/** The face-down draw pile. Clicking it draws the top card. */
export default class ResourceDeck extends Phaser.GameObjects.Container {
    constructor(scene: Phaser.Scene) {
        super(scene, 1610, 110);

        const back = new Phaser.GameObjects.Image(scene, 0, 0, cardTextureKey('back', uiState.mode))
            .setAngle(90)
            .setScale(SCALE)
            .setInteractive({ useHandCursor: true })
            .on('pointerover', () => back.setScale(SCALE * 1.08))
            .on('pointerout', () => back.setScale(SCALE))
            .on('pointerup', () => act({ type: 'DrawDeckCard', playerId: session.activePlayerId }));
        const label = hudText(scene, 90, 0, 26).setOrigin(0, 0.5);
        this.add([back, label]);

        const dispose = autorun(() => {
            back.setTexture(cardTextureKey('back', uiState.mode));
            label.setText(`Deck\n${session.view(session.activePlayerId).deckSize} cards`);
        });
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }
}
