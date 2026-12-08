import Phaser from "phaser";
import { autorun } from "mobx";
import { trainsLabel } from "@app/board/claim";
import { UI_FONT, cssColour, playerColour } from "@app/board/theme";
import { session } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import { LAYOUT } from "@app/UI/layout";

const { x: LEFT, y: TOP, width: WIDTH, rowHeight: ROW } = LAYOUT.players;

/** One row per player: colour dot, name and trains left (exact for the active player, rough for others). */
export default class PlayerList extends Phaser.GameObjects.Container {
    constructor(scene: Phaser.Scene) {
        super(scene);
        const dispose = autorun(() => this.render());
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }

    private render() {
        const view = session.view(session.activePlayerId);
        const theme = uiState.theme;
        this.removeAll(true);
        view.players.forEach((player, seat) => {
            const y = TOP + seat * ROW;
            const middle = y + ROW / 2;
            if (player.id === view.activePlayerId) {
                const band = new Phaser.GameObjects.Graphics(this.scene);
                band.fillStyle(theme.uiMuted, 0.25).fillRoundedRect(LEFT - 8, y + 2, WIDTH + 16, ROW - 4, 8);
                this.add(band);
            }
            const style = { fontFamily: UI_FONT, fontSize: '22px', color: cssColour(theme.uiText), resolution: Math.max(2, window.devicePixelRatio) };
            this.add([
                new Phaser.GameObjects.Arc(this.scene, LEFT + 6, middle, 6, 0, 360, false, playerColour(seat)),
                new Phaser.GameObjects.Text(this.scene, LEFT + 22, middle, player.id, style).setOrigin(0, 0.5),
                new Phaser.GameObjects.Text(this.scene, LEFT + WIDTH, middle, trainsLabel(player), style).setOrigin(1, 0.5),
            ]);
        });
    }
}
