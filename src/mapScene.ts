import Phaser from "phaser";
import { autorun, type IReactionDisposer } from "mobx";
import { cssColour } from "@app/board/theme";
import { currentMap } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import MapContainer from "@app/GameObjects/MapContainer";

/** Where the map sits on the 1920×1080 screen; the board is scaled to fit and centred in it. */
export const MAP_VIEWPORT = { x: 0, y: 0, width: 1520, height: 840 };

export default class MapScene extends Phaser.Scene {
    map!: MapContainer;
    private disposers: IReactionDisposer[] = [];

    constructor() {
        super({
            key: "MapScene"
        });
    }

    create(): void {
        this.input.setGlobalTopOnly(false);

        this.scene.launch('ResourceDeckScene');

        this.map = new MapContainer(this, currentMap);
        this.add.existing(this.map);

        // The main camera only paints the screen background; the map camera shows the board.
        // Zoom and pan (phones) would only change the map camera.
        this.cameras.main.ignore(this.map);
        const { width, height } = currentMap.visuals.board;
        const mapCamera = this.cameras.add(MAP_VIEWPORT.x, MAP_VIEWPORT.y, MAP_VIEWPORT.width, MAP_VIEWPORT.height);
        mapCamera.setZoom(Math.min(MAP_VIEWPORT.width / width, MAP_VIEWPORT.height / height));
        mapCamera.centerOn(width / 2, height / 2);

        this.disposers.push(autorun(() => {
            const theme = uiState.theme;
            this.cameras.main.setBackgroundColor(cssColour(theme.background));
            this.map.drawBoard(theme);
        }));
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.disposers.splice(0).forEach((dispose) => dispose()));
    }
}
