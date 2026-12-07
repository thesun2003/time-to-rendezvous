import Phaser from "phaser";
import { autorun, type IReactionDisposer } from "mobx";
import { CARD_COLOURS } from "@app/engine";
import { act, session } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import ResourceDeck from "@app/GameObjects/ResourceDeck";
import OpenResourceDeck from "@app/GameObjects/OpenResourceDeck";
import PlayerResourceDeck from "@app/GameObjects/PlayerResourceDeck";
import DiscardResourceDeck from "@app/GameObjects/DiscardResourceDeck";
import Button from '@app/UI/Button';

export default class ResourceDeckScene extends Phaser.Scene {
    private disposers: IReactionDisposer[] = [];

    constructor() {
        super({
            key: "ResourceDeckScene"
        });
    }

    preload(): void {
        this.load.setBaseURL("assets/");
        CARD_COLOURS.forEach((colour) => {
            this.load.image(`resource-card-${colour}`, `${colour}.jpeg`);
        });
        this.load.image('resource-card-back', 'resource-card-back.png');
    }

    create(): void {
        // TODO: use custom cursors
        this.add.existing(new ResourceDeck(this));
        this.add.existing(new OpenResourceDeck(this));
        this.add.existing(new DiscardResourceDeck(this));
        this.add.existing(new PlayerResourceDeck(this));

        const finishTurn = new Button(this, 200, 100, 'Finish turn',
            () => act({ type: 'EndTurn', playerId: session.activePlayerId }));
        this.add.existing(finishTurn);

        const gameOverText = this.add.text(960, 540, '', { fontFamily: '"Press Start 2P"', fontSize: '48px', align: 'center' })
            .setOrigin(0.5)
            .setVisible(false);

        const messageText = this.add.text(960, 40, '', { fontFamily: '"Press Start 2P"', fontSize: '28px', color: '#ffb3b3' })
            .setOrigin(0.5, 0);
        let clearMessage: Phaser.Time.TimerEvent | null = null;

        this.disposers.push(
            autorun(() => {
                messageText.setText(uiState.message ?? '');
                clearMessage?.remove();
                clearMessage = uiState.message === null ? null : this.time.delayedCall(2500, () => uiState.showMessage(null));
            }),
            autorun(() => finishTurn.setEnabled(session.can({ type: 'EndTurn', playerId: session.activePlayerId }))),
            autorun(() => {
                const { result } = session.state;
                gameOverText.setVisible(result !== null);
                if (result === null) return;
                const scores = result.breakdown.map((b) => `${b.playerId}: ${b.total}`).join('\n');
                gameOverText.setText(`Game over (${result.reason})\n${scores}`);
            }),
        );
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.disposers.splice(0).forEach((dispose) => dispose()));
    }
}
