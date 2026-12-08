import Phaser from "phaser";
import { autorun } from "mobx";
import { describeClaim } from "@app/board/claim";
import { act, currentMap } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import Button from "@app/UI/Button";
import { hudText } from "@app/UI/hudText";

const SCREEN = { width: 1920, height: 1080 };
const MARGIN = 16;
const PADDING = 24;
const RADIUS = 16;
const MIN_WIDTH = 380;

/**
 * "Claim Denver–Omaha: 3 red + 1 locomotive?" with Claim and Cancel, shown while `uiState.pendingClaim` is set.
 * While it is open the rest of the screen ignores the pointer: a full-screen cover takes HUD clicks
 * and the map scene's input is switched off.
 */
export default class ClaimConfirm extends Phaser.GameObjects.Container {
    private readonly cover: Phaser.GameObjects.Rectangle;
    private readonly panel: Phaser.GameObjects.Graphics;
    private readonly text: Phaser.GameObjects.Text;
    private readonly claimButton: Button;
    private readonly cancelButton: Button;

    constructor(scene: Phaser.Scene) {
        super(scene);
        this.cover = new Phaser.GameObjects.Rectangle(scene, 0, 0, SCREEN.width, SCREEN.height).setOrigin(0).setInteractive();
        this.panel = new Phaser.GameObjects.Graphics(scene);
        this.text = hudText(scene, 0, 0, 26);
        this.claimButton = new Button(scene, 0, 0, 'Claim', () => this.confirm());
        this.cancelButton = new Button(scene, 0, 0, 'Cancel', () => uiState.closeClaim());
        this.add([this.cover, this.panel, this.text, this.claimButton, this.cancelButton]);
        this.setVisible(false);

        const onEscape = () => { if (uiState.pendingClaim) uiState.closeClaim(); };
        scene.input.keyboard?.on('keydown-ESC', onEscape);

        const dispose = autorun(() => this.render());
        this.once(Phaser.GameObjects.Events.DESTROY, () => {
            dispose();
            scene.input.keyboard?.off('keydown-ESC', onEscape);
        });
    }

    private confirm() {
        const pending = uiState.pendingClaim;
        uiState.closeClaim();
        if (pending) act(pending.claim);
    }

    private render() {
        const pending = uiState.pendingClaim;
        const theme = uiState.theme;
        const mapInput = this.scene.scene.get('MapScene')?.input;
        if (mapInput) mapInput.enabled = pending === null;
        this.setVisible(pending !== null);
        if (pending === null) {
            this.cover.disableInteractive();
            return;
        }
        this.cover.setInteractive();
        this.cover.setFillStyle(theme.background, 0.25);

        this.text.setText(describeClaim(pending.claim, currentMap.pack));
        const width = Math.max(MIN_WIDTH, this.text.width + PADDING * 2);
        const height = PADDING * 3 + this.text.height + this.claimButton.height;
        // Above and to the right of the drop point, kept on screen.
        const x = Phaser.Math.Clamp(pending.at.x + 24, MARGIN, SCREEN.width - width - MARGIN);
        const y = Phaser.Math.Clamp(pending.at.y - height - 24, MARGIN, SCREEN.height - height - MARGIN);

        this.panel.clear()
            .fillStyle(theme.background, 1).fillRoundedRect(x, y, width, height, RADIUS)
            .lineStyle(2, theme.uiText, 1).strokeRoundedRect(x, y, width, height, RADIUS);
        this.text.setPosition(x + PADDING, y + PADDING);
        const buttonY = y + PADDING * 2 + this.text.height + this.claimButton.height / 2;
        this.claimButton.setPosition(x + width - PADDING - this.claimButton.width / 2, buttonY);
        this.cancelButton.setPosition(this.claimButton.x - this.claimButton.width / 2 - 16 - this.cancelButton.width / 2, buttonY);
    }
}
