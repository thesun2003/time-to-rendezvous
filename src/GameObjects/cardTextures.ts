import Phaser from "phaser";
import { CARD_COLOURS, type CardColour } from "@app/engine";
import { COLOUR_STYLE, INK_LIGHT, LOCOMOTIVE_GRADIENT, THEMES, inkFor, type Mode } from "@app/board/theme";
import { drawSymbol } from "@app/GameObjects/symbols";

export const CARD_WIDTH = 132;
export const CARD_HEIGHT = 200;
const RADIUS = 14;

export type CardFace = CardColour | 'back';

export function cardTextureKey(face: CardFace, mode: Mode): string {
    return `card-${face}-${mode}`;
}

/** Draws the ten card textures (nine faces and the back) for one mode, once. */
export function ensureCardTextures(scene: Phaser.Scene, mode: Mode): void {
    const theme = THEMES[mode];
    for (const face of [...CARD_COLOURS, 'back'] as CardFace[]) {
        const key = cardTextureKey(face, mode);
        if (scene.textures.exists(key)) continue;
        const g = scene.make.graphics({}, false);
        const pad = 2;
        const w = CARD_WIDTH - pad * 2;
        const h = CARD_HEIGHT - pad * 2;

        if (face === 'back') {
            g.fillStyle(theme.landOutline, 1).fillRoundedRect(pad, pad, w, h, RADIUS);
            g.fillStyle(theme.uiMuted, 0.35);
            for (let y = pad + 16; y < pad + h - 8; y += 16) for (let x = pad + 16; x < pad + w - 8; x += 16) g.fillCircle(x, y, 2);
            g.fillStyle(theme.landOutline, 1).fillCircle(CARD_WIDTH / 2, CARD_HEIGHT / 2, 34);
            drawSymbol(g, 'locomotive', CARD_WIDTH / 2, CARD_HEIGHT / 2, 26, theme.uiMuted);
            g.lineStyle(2, theme.cardOutline, 0.6).strokeRoundedRect(pad, pad, w, h, RADIUS);
        } else if (face === 'rainbow') {
            const band = h / LOCOMOTIVE_GRADIENT.length;
            LOCOMOTIVE_GRADIENT.forEach((colour, i) => {
                const first = i === 0;
                const last = i === LOCOMOTIVE_GRADIENT.length - 1;
                g.fillStyle(colour, 1).fillRoundedRect(pad, pad + i * band, w, band + (last ? 0 : 1), {
                    tl: first ? RADIUS : 0, tr: first ? RADIUS : 0, bl: last ? RADIUS : 0, br: last ? RADIUS : 0,
                });
            });
            drawSymbol(g, 'locomotive', CARD_WIDTH / 2, CARD_HEIGHT / 2, 30, INK_LIGHT);
            drawSymbol(g, 'locomotive', 22, 24, 10, INK_LIGHT);
        } else {
            const style = COLOUR_STYLE[face];
            const ink = inkFor(style.fill);
            g.fillStyle(style.fill, 1).fillRoundedRect(pad, pad, w, h, RADIUS);
            if (theme.outlined.includes(face)) g.lineStyle(2, theme.cardOutline, 1).strokeRoundedRect(pad, pad, w, h, RADIUS);
            if (style.symbol) {
                drawSymbol(g, style.symbol, CARD_WIDTH / 2, CARD_HEIGHT / 2, 30, ink);
                drawSymbol(g, style.symbol, 22, 24, 10, ink);
            }
        }
        g.generateTexture(key, CARD_WIDTH, CARD_HEIGHT);
        g.destroy();
    }
}
