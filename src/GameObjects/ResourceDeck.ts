import Phaser from "phaser";
import { autorun } from "mobx";
import { session } from "@app/client/session";

/** The face-down draw pile. Clicking it draws the top card. */
export default class ResourceDeck extends Phaser.GameObjects.Container {
    backCard: Phaser.GameObjects.Image;
    textObject: Phaser.GameObjects.Text;

    constructor(scene: Phaser.Scene) {
        super(scene, 1600, 130);
        this.setSize(420, 220);

        this.backCard = new Phaser.GameObjects.Image(scene, 0, 0, 'resource-card-back')
            .setDisplaySize(132, 200)
            .setAngle(90)
            .setInteractive()
            .on('pointerover', () => this.backCard.setDisplaySize(145, 220))
            .on('pointerout', () => this.backCard.setDisplaySize(132, 200))
            .on('pointerup', () => session.dispatch({ type: 'DrawDeckCard', playerId: session.activePlayerId }));
        this.textObject = new Phaser.GameObjects.Text(scene, 140, -25, '', { fontFamily: '"Press Start 2P"', fontSize: '36px' });
        this.add([this.backCard, this.textObject]);

        const dispose = autorun(() => {
            this.textObject.text = `Cards: ${session.view(session.activePlayerId).deckSize}`;
        });
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }
}
