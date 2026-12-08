import Phaser from "phaser";
import { autorun } from "mobx";
import type { Hand } from "@app/engine";
import { refusalText } from "@app/board/claim";
import { handStacks, showsCount } from "@app/board/hand";
import { claimFor, currentMap, session } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import ResourceCard from "@app/GameObjects/ResourceCard";
import { CARD_HEIGHT, CARD_WIDTH } from "@app/GameObjects/cardTextures";
import { countBadge } from "@app/UI/countBadge";
import { hudText } from "@app/UI/hudText";
import { LAYOUT } from "@app/UI/layout";

const SCALE = LAYOUT.cardScale;
const SPACING = 140;

/** The active player's hand (hotseat), one stack per colour with a count. A stack can be dragged over routes. */
export default class PlayerResourceDeck extends Phaser.GameObjects.Container {
    private title: Phaser.GameObjects.Text;

    constructor(scene: Phaser.Scene) {
        super(scene, 0, LAYOUT.handY);

        this.title = hudText(scene, 40, 8, 22);
        this.initDragging();

        const dispose = autorun(() => {
            const view = session.view(session.activePlayerId);
            this.render(view.activePlayerId, view.me?.hand ?? null);
        });
        this.once(Phaser.GameObjects.Events.DESTROY, dispose);
    }

    private initDragging() {
        const input = this.scene.input;
        const onDragStart = (pointer: Phaser.Input.Pointer, card: ResourceCard) => {
            if (uiState.pendingClaim !== null) return;
            const bounds = card.getBounds();
            card.deltaX = pointer.downX - bounds.x;
            card.deltaY = pointer.downY - bounds.y;
            uiState.setDraggedCardColour(card.colour);
        };
        const onDrag = (_pointer: Phaser.Input.Pointer, card: ResourceCard, dragX: number, dragY: number) => {
            card.x = dragX + card.deltaX + 20;
            card.y = dragY + card.deltaY + 20;
        };
        const onDragEnd = (pointer: Phaser.Input.Pointer, card: ResourceCard) => {
            card.x = card.input!.dragStartX;
            card.y = card.input!.dragStartY;
            const colour = uiState.draggedCardColour;
            const routeId = uiState.hoveredRouteId;
            uiState.setDraggedCardColour(null);
            uiState.setHoveredRoute(null);
            if (colour === null || routeId === null) return;
            const claim = claimFor(routeId, colour);
            if (claim) uiState.openClaim(claim, { x: pointer.x, y: pointer.y });
            else uiState.showMessage(refusalText(routeId, colour, currentMap.pack, session.claimRejection(routeId, colour)));
        };
        input.on('dragstart', onDragStart).on('drag', onDrag).on('dragend', onDragEnd);
        // These listeners are scene-wide, so remove them when this hand goes away.
        this.once(Phaser.GameObjects.Events.DESTROY, () => {
            input.off('dragstart', onDragStart).off('drag', onDrag).off('dragend', onDragEnd);
        });
    }

    private render(playerId: string, hand: Hand | null) {
        this.remove(this.title);
        this.removeAll(true);
        this.title.setText(`${playerId}'s hand`);
        this.add(this.title);
        const theme = uiState.theme;
        handStacks(hand ?? ({} as Hand)).forEach(({ colour, count }, index) => {
            const x = 110 + index * SPACING;
            const y = 122;
            const card = new ResourceCard(this.scene, x, y, colour, SCALE);
            this.scene.input.setDraggable(card);
            const bx = x + (CARD_WIDTH * SCALE) / 2 - 6;
            const by = y - (CARD_HEIGHT * SCALE) / 2 + 6;
            // Cards first so badges stay on top of every stack.
            this.addAt(card, 1);
            if (showsCount(count)) this.add(countBadge(this.scene, bx, by, count, theme));
        });
    }
}
