import Phaser from "phaser";
import type { SymbolKind } from "@app/board/theme";

type Point = [number, number];

/**
 * Draws a colour's symbol as an outline, centred on (x, y), turned by `angle` radians.
 * `size` is roughly the symbol's radius. Used on both route cars and cards.
 */
export function drawSymbol(g: Phaser.GameObjects.Graphics, kind: SymbolKind, x: number, y: number, size: number, colour: number, angle = 0): void {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const place = ([px, py]: Point): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + (px * cos - py * sin) * size, y + (px * sin + py * cos) * size);
    const shape = (points: Point[], closed = true) => g.strokePoints(points.map(place), closed, closed);

    g.lineStyle(Math.max(1.5, size * 0.28), colour, 1);
    switch (kind) {
        case 'circle':
            g.strokeCircle(x, y, size * 0.8);
            break;
        case 'triangle':
            shape([[0, -0.9], [0.85, 0.65], [-0.85, 0.65]]);
            break;
        case 'square':
            shape([[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]]);
            break;
        case 'diamond':
            shape([[0, -0.95], [0.75, 0], [0, 0.95], [-0.75, 0]]);
            break;
        case 'hex':
            shape(Array.from({ length: 6 }, (_, i): Point => [Math.cos((Math.PI / 3) * i) * 0.85, Math.sin((Math.PI / 3) * i) * 0.85]));
            break;
        case 'star':
            shape(Array.from({ length: 10 }, (_, i): Point => {
                const a = -Math.PI / 2 + (Math.PI / 5) * i;
                const r = i % 2 ? 0.42 : 1;
                return [Math.cos(a) * r, Math.sin(a) * r];
            }));
            break;
        case 'wave':
            shape(Array.from({ length: 17 }, (_, i): Point => {
                const t = i / 16;
                return [-0.95 + 1.9 * t, -Math.sin(t * Math.PI * 2) * 0.45];
            }), false);
            break;
        case 'heart':
            shape(Array.from({ length: 32 }, (_, i): Point => {
                const t = (i / 32) * Math.PI * 2;
                const hx = 16 * Math.sin(t) ** 3;
                const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
                return [hx / 17, -hy / 17 + 0.1];
            }));
            break;
        case 'locomotive':
            g.strokeCircle(x, y, size);
            shape([[-0.55, 0.35], [0.55, 0.35], [0.55, -0.05], [0.2, -0.05], [0.2, -0.4], [-0.25, -0.4], [-0.25, -0.05], [-0.55, -0.05]]);
            break;
    }
}
