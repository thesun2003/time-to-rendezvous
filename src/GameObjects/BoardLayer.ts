import Phaser from "phaser";
import { CAR } from "@app/board/geometry";
import { UI_FONT, cssColour, type ThemeTokens } from "@app/board/theme";
import { LABEL, labelPlacement } from "@app/board/labels";
import type { MapEntry, XY } from "@app/board/types";

/**
 * The parts of the board that never change during a game: sea, land, lakes, borders, city dots and names.
 * Depends only on the map's visuals and the theme. Kept apart from the play layer so a picture could replace it.
 */
export default class BoardLayer extends Phaser.GameObjects.Container {
    private shapes: Phaser.GameObjects.Graphics;
    private cities: Phaser.GameObjects.Graphics;
    private labels: Phaser.GameObjects.Text[];
    /** City names: part of the board layer, but MapContainer draws them above the play layer so tracks never hide them. */
    readonly labelLayer: Phaser.GameObjects.Container;

    constructor(scene: Phaser.Scene, private entry: MapEntry) {
        super(scene);
        this.shapes = new Phaser.GameObjects.Graphics(scene);
        this.cities = new Phaser.GameObjects.Graphics(scene);
        this.labels = entry.pack.cities.map((c) => {
            const { x, y, align } = labelPlacement(entry.visuals, c.id);
            const originX = align === 'left' ? 0 : align === 'right' ? 1 : 0.5;
            return new Phaser.GameObjects.Text(scene, x, y, c.name, {
                fontFamily: UI_FONT,
                fontSize: `${LABEL.size}px`,
                fontStyle: '600',
                resolution: Math.max(2, window.devicePixelRatio),
            }).setOrigin(originX, 0.5);
        });
        this.add([this.shapes, this.cities]);
        this.labelLayer = new Phaser.GameObjects.Container(scene, 0, 0, this.labels);
    }

    draw(theme: ThemeTokens): void {
        const { visuals, pack } = this.entry;
        const g = this.shapes.clear();
        const fillRings = (rings: XY[][] | undefined, fill: number, outline?: number) => {
            for (const ring of rings ?? []) {
                const points = ring.map(([x, y]) => new Phaser.Math.Vector2(x, y));
                g.fillStyle(fill, 1).fillPoints(points, true);
                if (outline !== undefined) g.lineStyle(2, outline, 1).strokePoints(points, true, true);
            }
        };
        g.fillStyle(theme.sea, 1).fillRect(0, 0, visuals.board.width, visuals.board.height);
        fillRings(visuals.nearbyLand, theme.nearbyLand);
        fillRings(visuals.land, theme.land, theme.landOutline);
        g.lineStyle(1.5, theme.border, 1);
        for (const line of visuals.borders ?? []) g.strokePoints(line.map(([x, y]) => new Phaser.Math.Vector2(x, y)), false, false);
        fillRings(visuals.water, theme.water, theme.landOutline);

        const c = this.cities.clear();
        for (const city of pack.cities) {
            const [x, y] = visuals.cities[city.id].at;
            c.fillStyle(theme.cityFill, 1).fillCircle(x, y, CAR.cityRadius);
            c.lineStyle(4, theme.cityRing, 1).strokeCircle(x, y, CAR.cityRadius);
        }
        for (const label of this.labels) {
            label.setColor(cssColour(theme.label)).setStroke(cssColour(theme.labelHalo), 6);
        }
    }
}
