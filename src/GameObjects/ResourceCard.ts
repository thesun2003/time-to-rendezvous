import Phaser from "phaser";
import type { CardColour } from "@app/engine";

const width = 132;
const height = 200;

/** A train card picture. It has no game logic; the engine decides what a card can do. */
export default class ResourceCard extends Phaser.GameObjects.Image {
    colour: CardColour;
    deltaX: number = 0;
    deltaY: number = 0;

    constructor(scene: Phaser.Scene, x: number, y: number, colour: CardColour) {
        super(scene, x, y, `resource-card-${colour}`);
        this.colour = colour;

        // TODO: resize images and replace with setScale(1.1)
        this.setDisplaySize(width, height)
            .setInteractive()
            .on('pointerover', () => this.setDisplaySize(145, 220))
            .on('pointerout', () => this.setDisplaySize(width, height));
    }
}
