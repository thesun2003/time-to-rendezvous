import Phaser from "phaser";
import { UI_FONT, cssColour, type ThemeTokens } from "@app/board/theme";

/** A small round count badge, like the ones on hand stacks and the deck. */
export function countBadge(scene: Phaser.Scene, x: number, y: number, count: number, theme: ThemeTokens): Phaser.GameObjects.GameObject[] {
    const circle = new Phaser.GameObjects.Arc(scene, x, y, count >= 100 ? 24 : 18, 0, 360, false, theme.uiText);
    const label = new Phaser.GameObjects.Text(scene, x, y, String(count), {
        fontFamily: UI_FONT, fontSize: '22px', fontStyle: '700', color: cssColour(theme.background),
        resolution: Math.max(2, window.devicePixelRatio),
    }).setOrigin(0.5);
    return [circle, label];
}
