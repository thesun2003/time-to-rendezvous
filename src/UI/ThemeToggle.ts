import Phaser from "phaser";
import { autorun } from "mobx";
import { nextPreference, type ThemePreference } from "@app/board/theme";
import { uiState } from "@app/client/uiState";

const RADIUS = 22;

/** A small round icon that cycles the mode: Auto (half circle) → Light (sun) → Dark (moon). */
export default class ThemeToggle extends Phaser.GameObjects.Graphics {
    constructor(scene: Phaser.Scene, x: number, y: number) {
        super(scene, { x, y });
        this.setInteractive(new Phaser.Geom.Circle(0, 0, RADIUS + 4), Phaser.Geom.Circle.Contains)
            .on('pointerover', () => this.setAlpha(0.8))
            .on('pointerout', () => this.setAlpha(1))
            .on('pointerup', () => uiState.setThemePreference(nextPreference(uiState.themePreference)));
        if (this.input) this.input.cursor = 'pointer';

        const dispose = autorun(() => this.drawIcon(uiState.themePreference));
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }

    private drawIcon(preference: ThemePreference) {
        const theme = uiState.theme;
        const ink = theme.background;
        this.clear().fillStyle(theme.uiText, 1).fillCircle(0, 0, RADIUS);
        if (preference === 'auto') {
            this.lineStyle(2.5, ink, 1).strokeCircle(0, 0, 10);
            this.fillStyle(ink, 1).slice(0, 0, 10, -Math.PI / 2, Math.PI / 2, false).fillPath();
        } else if (preference === 'light') {
            this.fillStyle(ink, 1).fillCircle(0, 0, 6);
            this.lineStyle(2.5, ink, 1);
            for (let i = 0; i < 8; i++) {
                const a = (Math.PI / 4) * i;
                this.lineBetween(Math.cos(a) * 9, Math.sin(a) * 9, Math.cos(a) * 13, Math.sin(a) * 13);
            }
        } else {
            this.fillStyle(ink, 1).fillCircle(0, 0, 11);
            this.fillStyle(theme.uiText, 1).fillCircle(5, -4, 9);
        }
    }
}
