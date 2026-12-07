import Phaser from "phaser";
import { autorun } from "mobx";
import { nextPreference, type ThemePreference } from "@app/board/theme";
import { uiState } from "@app/client/uiState";
import Button from "@app/UI/Button";

const NAMES: Record<ThemePreference, string> = { auto: 'Auto', light: 'Light', dark: 'Dark' };

/** Cycles the mode: Auto (follow the device) → Light → Dark. */
export default class ThemeToggle extends Button {
    constructor(scene: Phaser.Scene, x: number, y: number) {
        super(scene, x, y, '', () => uiState.setThemePreference(nextPreference(uiState.themePreference)));
        const dispose = autorun(() => this.setText(`Theme: ${NAMES[uiState.themePreference]}`));
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }
}
