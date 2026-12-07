import Phaser from "phaser";
import { autorun } from "mobx";
import { session } from "@app/client/session";

/** The discard pile is face down: only its size is shown. */
export default class DiscardResourceDeck extends Phaser.GameObjects.Container {
    textObject: Phaser.GameObjects.Text;

    constructor(scene: Phaser.Scene) {
        super(scene, 50, 920);
        this.setSize(200, 120);

        this.textObject = new Phaser.GameObjects.Text(scene, 0, 0, '', { fontFamily: '"Press Start 2P"', fontSize: '36px' });
        this.add(this.textObject);

        const dispose = autorun(() => {
            this.textObject.text = `Discarded\nResource\nCards: ${session.view(session.activePlayerId).discardSize}`;
        });
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }
}
