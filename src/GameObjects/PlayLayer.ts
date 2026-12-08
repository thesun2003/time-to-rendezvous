import Phaser from "phaser";
import { autorun, reaction } from "mobx";
import { playerColour } from "@app/board/theme";
import type { MapEntry } from "@app/board/types";
import { session } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import MapTrack from "@app/GameObjects/MapTrack";

/** Every track on the board, drawn from the map data and the game state. Never reads the board layer. */
export default class PlayLayer extends Phaser.GameObjects.Container {
    constructor(scene: Phaser.Scene, entry: MapEntry) {
        super(scene);
        const tracks = entry.pack.routes.map((route) => new MapTrack(scene, entry, route));
        this.add(tracks);

        const dispose = autorun(() => {
            const theme = uiState.theme;
            const view = session.view(session.activePlayerId);
            const seat = new Map(view.players.map((p, i) => [p.id, i]));
            for (const track of tracks) {
                const owner = view.claims[track.route.id];
                track.draw(theme, owner === undefined ? null : playerColour(seat.get(owner) ?? 0));
            }
        });
        // When a drag ends, no track stays lit and the cursor goes back to normal.
        const disposeDrag = reaction(() => uiState.draggedCardColour, (colour) => {
            if (colour !== null) return;
            for (const track of tracks) track.clearHighlight();
            scene.input.setDefaultCursor('default');
        });
        this.once(Phaser.GameObjects.Events.DESTROY, () => { dispose(); disposeDrag(); });
    }
}
