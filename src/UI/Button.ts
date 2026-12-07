import Phaser from "phaser";
import { autorun } from "mobx";
import { UI_FONT, cssColour } from "@app/board/theme";
import { uiState } from "@app/client/uiState";

/** A flat text button in the theme's colours. */
export default class Button extends Phaser.GameObjects.Text {
    private hovered = false;

    constructor(scene: Phaser.Scene, x: number, y: number, label: string, callback: () => void, context?: object) {
        super(scene, x, y, label, { fontFamily: UI_FONT, fontSize: '28px', resolution: Math.max(2, window.devicePixelRatio) });

        this
            .setOrigin(0.5)
            .setPadding(24, 12, 24, 12)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', callback, context)
            .on('pointerover', () => { this.hovered = true; this.restyle(); })
            .on('pointerout', () => { this.hovered = false; this.restyle(); });

        const dispose = autorun(() => this.restyle());
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }

    private restyle() {
        const theme = uiState.theme;
        this.setBackgroundColor(cssColour(this.hovered ? theme.uiMuted : theme.uiText)).setColor(cssColour(theme.background));
    }

    /** Dims and disables the button when its action is not allowed right now. */
    setEnabled(enabled: boolean): this {
        if (enabled) {
            this.setInteractive({ useHandCursor: true });
        } else {
            this.disableInteractive();
            this.hovered = false;
            this.restyle();
        }
        return this.setAlpha(enabled ? 1 : 0.4);
    }
}
