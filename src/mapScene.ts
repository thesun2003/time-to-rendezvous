import Phaser from "phaser";
import { autorun, type IReactionDisposer } from "mobx";
import { cssColour } from "@app/board/theme";
import { currentMap } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import MapContainer from "@app/GameObjects/MapContainer";
import { LAYOUT } from "@app/UI/layout";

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
        const view = LAYOUT.map;
        const mapCamera = this.cameras.add(view.x, view.y, view.width, view.height);
        mapCamera.setZoom(Math.min(view.width / width, view.height / height));
        mapCamera.centerOn(width / 2, height / 2);

        this.disposers.push(autorun(() => {
            const theme = uiState.theme;
            this.cameras.main.setBackgroundColor(cssColour(theme.background));
            this.map.drawBoard(theme);
        }));
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.disposers.splice(0).forEach((dispose) => dispose()));
    }
}
