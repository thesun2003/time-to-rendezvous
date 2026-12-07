import Phaser from "phaser";
import type { ThemeTokens } from "@app/board/theme";
import type { MapEntry } from "@app/board/types";
import BoardLayer from "@app/GameObjects/BoardLayer";
import PlayLayer from "@app/GameObjects/PlayLayer";

/** The whole map in board units: the board layer underneath, the play layer on top, city names above both. */
export default class MapContainer extends Phaser.GameObjects.Container {
    readonly board: BoardLayer;
    readonly play: PlayLayer;

    constructor(scene: Phaser.Scene, readonly entry: MapEntry) {
        super(scene);
        this.board = new BoardLayer(scene, entry);
        this.play = new PlayLayer(scene, entry);
        this.add([this.board, this.play, this.board.labelLayer]);
    }

    drawBoard(theme: ThemeTokens): void {
        this.board.draw(theme);
    }
}
