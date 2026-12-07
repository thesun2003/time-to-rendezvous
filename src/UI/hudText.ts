import Phaser from "phaser";
import { autorun } from "mobx";
import { UI_FONT, cssColour, type ThemeTokens } from "@app/board/theme";
import { uiState } from "@app/client/uiState";

/** HUD text in the UI font that recolours itself when the mode changes. */
export function hudText(scene: Phaser.Scene, x: number, y: number, size: number, colour: (theme: ThemeTokens) => number = (t) => t.uiText): Phaser.GameObjects.Text {
    const text = new Phaser.GameObjects.Text(scene, x, y, '', {
        fontFamily: UI_FONT,
        fontSize: `${size}px`,
        resolution: Math.max(2, window.devicePixelRatio),
    });
    const dispose = autorun(() => text.setColor(cssColour(colour(uiState.theme))));
    text.once(Phaser.GameObjects.Events.DESTROY, dispose);
    return text;
}
