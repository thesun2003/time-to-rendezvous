import Phaser from "phaser";
import { autorun } from "mobx";
import type { CardColour } from "@app/engine";
import { uiState } from "@app/client/uiState";
import { cardTextureKey } from "@app/GameObjects/cardTextures";

/** A train card picture. It has no game logic; the engine decides what a card can do. */
export default class ResourceCard extends Phaser.GameObjects.Image {
    colour: CardColour;
    deltaX: number = 0;
    deltaY: number = 0;

    /** Card textures must exist first (ensureCardTextures in the scene's create). */
    constructor(scene: Phaser.Scene, x: number, y: number, colour: CardColour, scale = 1) {
        super(scene, x, y, cardTextureKey(colour, uiState.mode));
        this.colour = colour;
        this.setScale(scale)
            .setInteractive({ useHandCursor: true })
            .on('pointerover', () => this.setScale(scale * 1.08))
            .on('pointerout', () => this.setScale(scale));

        const dispose = autorun(() => this.setTexture(cardTextureKey(colour, uiState.mode)));
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }
}
