import Phaser from "phaser";
import { autorun } from "mobx";
import { act, session } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import { CARD_HEIGHT, CARD_WIDTH, cardTextureKey } from "@app/GameObjects/cardTextures";
import { countBadge } from "@app/UI/countBadge";
import { LAYOUT } from "@app/UI/layout";

const SCALE = LAYOUT.cardScale;

/** The face-down draw pile, with its size on a badge. Clicking it draws the top card. */
export default class ResourceDeck extends Phaser.GameObjects.Container {
    constructor(scene: Phaser.Scene) {
        super(scene, LAYOUT.columnX, 140);

        const back = new Phaser.GameObjects.Image(scene, 0, 0, cardTextureKey('back', uiState.mode))
            .setAngle(90)
            .setScale(SCALE)
            .setInteractive({ useHandCursor: true })
            .on('pointerover', () => back.setScale(SCALE * 1.08))
            .on('pointerout', () => back.setScale(SCALE))
            .on('pointerup', () => act({ type: 'DrawDeckCard', playerId: session.activePlayerId }));
        this.add(back);

        // Sideways card: its on-screen width is the card's height.
        const bx = (CARD_HEIGHT * SCALE) / 2 - 6;
        const by = -(CARD_WIDTH * SCALE) / 2 + 6;
        let badge: Phaser.GameObjects.GameObject[] = [];
        const dispose = autorun(() => {
            const theme = uiState.theme;
            back.setTexture(cardTextureKey('back', uiState.mode));
            badge.forEach((o) => o.destroy());
            badge = countBadge(scene, bx, by, session.view(session.activePlayerId).deckSize, theme);
            this.add(badge);
        });
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }
}
