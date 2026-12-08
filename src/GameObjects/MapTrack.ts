import Phaser from "phaser";
import type { MapRoute } from "@app/engine";
import { CAR, placeCars, trackHitPolygon, trackPath, type CarPlacement } from "@app/board/geometry";
import { CLAIM_STRIPE, COLOUR_STYLE, inkFor, type ThemeTokens } from "@app/board/theme";
import type { MapEntry } from "@app/board/types";
import { claimFor } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import { drawSymbol } from "@app/GameObjects/symbols";

/** One track of a route: its cars, and the area that reacts to the pointer. Part of the play layer. */
export default class MapTrack extends Phaser.GameObjects.Graphics {
    readonly route: MapRoute;
    private cars: CarPlacement[];
    private theme: ThemeTokens | null = null;
    private ownerColour: number | null = null;
    private highlighted = false;

    constructor(scene: Phaser.Scene, entry: MapEntry, route: MapRoute) {
        super(scene);
        this.route = route;
        const placed = placeCars(trackPath(entry, route), route.length);
        if (!placed.ok) throw new Error(`map ${entry.pack.id}: route ${route.id}: ${placed.error}`);
        this.cars = placed.cars;

        const hit = trackHitPolygon(entry, route).flat();
        this.setInteractive(new Phaser.Geom.Polygon(hit), Phaser.Geom.Polygon.Contains);
        this
            .on('pointerover', () => {
                const colour = uiState.draggedCardColour;
                if (colour === null || uiState.pendingClaim !== null) return;
                uiState.setHoveredRoute(this.route.id);
                // Same check the drop makes: only routes the active player can pay for right now light up.
                if (claimFor(this.route.id, colour) !== null) {
                    this.scene.input.setDefaultCursor('copy');
                    this.setHighlighted(true);
                } else {
                    this.scene.input.setDefaultCursor('no-drop');
                }
            })
            .on('pointerout', () => {
                if (uiState.hoveredRouteId === this.route.id) uiState.setHoveredRoute(null);
                this.scene.input.setDefaultCursor('default');
                this.setHighlighted(false);
            });
    }

    /** Drops the drag highlight (after a drop, when no pointerout comes). */
    clearHighlight(): void {
        this.setHighlighted(false);
    }

    private setHighlighted(highlighted: boolean) {
        if (this.highlighted === highlighted) return;
        this.highlighted = highlighted;
        this.redraw();
    }

    draw(theme: ThemeTokens, ownerColour: number | null): void {
        this.theme = theme;
        this.ownerColour = ownerColour;
        this.redraw();
    }

    private redraw() {
        const theme = this.theme;
        if (!theme) return;
        this.clear();
        const style = COLOUR_STYLE[this.route.colour];
        const outlined = theme.outlined.includes(this.route.colour);
        for (const car of this.cars) {
            const corners = carCorners(car, CAR.length, CAR.width);
            if (this.highlighted) this.lineStyle(8, theme.uiText, 1).strokePoints(corners, true, true);
            this.fillStyle(this.ownerColour ?? style.fill, 1).fillPoints(corners, true);
            this.lineStyle(outlined ? 2 : 1.5, outlined ? theme.cardOutline : theme.trackOutline, 1).strokePoints(corners, true, true);
            if (this.ownerColour !== null) {
                this.fillStyle(CLAIM_STRIPE.colour, CLAIM_STRIPE.alpha).fillPoints(carCorners(car, CAR.length - 12, 4), true);
            } else if (style.symbol) {
                drawSymbol(this, style.symbol, car.x, car.y, 6, inkFor(style.fill), car.angle);
            }
        }
    }
}

function carCorners({ x, y, angle }: CarPlacement, length: number, width: number): Phaser.Math.Vector2[] {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
        const lx = (sx * length) / 2;
        const ly = (sy * width) / 2;
        return new Phaser.Math.Vector2(x + lx * cos - ly * sin, y + lx * sin + ly * cos);
    });
}
