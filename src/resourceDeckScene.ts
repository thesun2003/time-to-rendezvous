import Phaser from "phaser";
import { autorun, type IReactionDisposer } from "mobx";
import { COLOUR_STYLE } from "@app/board/theme";
import { act, session } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import { ensureCardTextures } from "@app/GameObjects/cardTextures";
import ResourceDeck from "@app/GameObjects/ResourceDeck";
import OpenResourceDeck from "@app/GameObjects/OpenResourceDeck";
import PlayerResourceDeck from "@app/GameObjects/PlayerResourceDeck";
import DiscardResourceDeck from "@app/GameObjects/DiscardResourceDeck";
import Button from '@app/UI/Button';
import ThemeToggle from "@app/UI/ThemeToggle";
import ClaimConfirm from "@app/UI/ClaimConfirm";
import { hudText } from "@app/UI/hudText";
import { LAYOUT } from "@app/UI/layout";

/**
 * The HUD around the map: theme icon (top right), right column (deck, face-up row, discard, Finish turn)
 * and the bottom strip (the active player's hand).
 */
export default class ResourceDeckScene extends Phaser.Scene {
    private disposers: IReactionDisposer[] = [];

    constructor() {
        super({
            key: "ResourceDeckScene"
        });
    }

    create(): void {
        // Both modes up front, so switching mode only swaps textures.
        ensureCardTextures(this, 'light');
        ensureCardTextures(this, 'dark');

        // TODO: use custom cursors
        this.add.existing(new ResourceDeck(this));
        this.add.existing(new OpenResourceDeck(this));
        this.add.existing(new DiscardResourceDeck(this));
        this.add.existing(new PlayerResourceDeck(this));

        const finishTurn = new Button(this, LAYOUT.columnX, 860, 'Finish turn',
            () => act({ type: 'EndTurn', playerId: session.activePlayerId }));
        this.add.existing(finishTurn);
        this.add.existing(new ThemeToggle(this, 1888, 32));
        // Last, so it sits above everything else in the HUD.
        this.add.existing(new ClaimConfirm(this));

        const gameOverText = this.add.existing(hudText(this, LAYOUT.map.width / 2, LAYOUT.map.height / 2, 48))
            .setOrigin(0.5)
            .setAlign('center')
            .setVisible(false);

        const messageText = this.add.existing(hudText(this, LAYOUT.map.width / 2, 20, 28, () => COLOUR_STYLE.red.fill))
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
