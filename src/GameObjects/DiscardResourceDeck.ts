import Phaser from "phaser";
import { autorun } from "mobx";
import { session } from "@app/client/session";
import { hudText } from "@app/UI/hudText";

/** The discard pile is face down: only its size is shown. */
export default class DiscardResourceDeck extends Phaser.GameObjects.Container {
    constructor(scene: Phaser.Scene) {
        super(scene, 1550, 700);

        const label = hudText(scene, 0, 0, 24, (t) => t.uiMuted);
        this.add(label);

        const dispose = autorun(() => label.setText(`Discard pile: ${session.view(session.activePlayerId).discardSize}`));
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }
}
