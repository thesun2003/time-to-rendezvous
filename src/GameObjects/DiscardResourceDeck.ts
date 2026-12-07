import Phaser from "phaser";
import { autorun } from "mobx";
import { session } from "@app/client/session";
import { hudText } from "@app/UI/hudText";
import { LAYOUT } from "@app/UI/layout";

/** The discard pile is face down: only its size is shown. */
export default class DiscardResourceDeck extends Phaser.GameObjects.Container {
    constructor(scene: Phaser.Scene) {
        super(scene, LAYOUT.columnX, 790);

        const label = hudText(scene, 0, 0, 22, (t) => t.uiMuted).setOrigin(0.5);
        this.add(label);

        const dispose = autorun(() => label.setText(`Discard pile: ${session.view(session.activePlayerId).discardSize}`));
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }
}
