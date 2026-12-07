import Phaser from "phaser";
import { canPayRouteColour, type MapRoute as RouteData } from "@app/engine";
import CurvePolygon, { XYArray } from "@app/classes/CurvePolygon";
import { uiState } from "@app/client/uiState";

const width = 20;
const divisions = 32;

/** A route drawn on the map. Lights up when a dragged card could help pay for it. */
export default class MapRoute extends Phaser.GameObjects.Graphics {
    route: RouteData;
    curvePolygon: CurvePolygon;

    constructor(scene: Phaser.Scene, route: RouteData, points: Array<XYArray>) {
        super(scene, { lineStyle: { width: 1, color: 0xd4af37 }, fillStyle: { color: 0x04af37, alpha: 1 } });

        this.route = route;
        this.curvePolygon = new CurvePolygon(points, width, divisions);

        this.strokePoints(this.curvePolygon.points);
        this.setInteractive(this.curvePolygon, Phaser.Geom.Polygon.Contains);
        this.setAlpha(0.1);
        this.fillPath();

        this
            .on('pointerover', () => {
                const colour = uiState.draggedCardColour;
                if (colour === null) return;
                if (canPayRouteColour(this.route, colour)) {
                    this.scene.input.setDefaultCursor('copy');
                    this.setAlpha(1);
                } else {
                    this.scene.input.setDefaultCursor('no-drop');
                }
            })
            .on('pointerout', () => {
                this.scene.input.setDefaultCursor('default');
                this.setAlpha(0.1);
            });
    }
}
