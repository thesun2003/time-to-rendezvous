import Phaser from "phaser";
import { autorun } from "mobx";
import type { Hand } from "@app/engine";
import { handStacks } from "@app/board/hand";
import { UI_FONT, cssColour } from "@app/board/theme";
import { session } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import ResourceCard from "@app/GameObjects/ResourceCard";
import { CARD_HEIGHT, CARD_WIDTH } from "@app/GameObjects/cardTextures";
import { hudText } from "@app/UI/hudText";

const SCALE = 0.75;
const SPACING = 140;

/** The active player's hand (hotseat), one stack per colour with a count. A stack can be dragged over routes. */
export default class PlayerResourceDeck extends Phaser.GameObjects.Container {
    private title: Phaser.GameObjects.Text;

    constructor(scene: Phaser.Scene) {
        super(scene, 0, 840);

        this.title = hudText(scene, 40, 16, 26);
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
            const bounds = card.getBounds();
            card.deltaX = pointer.downX - bounds.x;
            card.deltaY = pointer.downY - bounds.y;
            uiState.setDraggedCardColour(card.colour);
        };
        const onDrag = (_pointer: Phaser.Input.Pointer, card: ResourceCard, dragX: number, dragY: number) => {
            card.x = dragX + card.deltaX + 20;
            card.y = dragY + card.deltaY + 20;
        };
        const onDragEnd = (_pointer: Phaser.Input.Pointer, card: ResourceCard) => {
            card.x = card.input!.dragStartX;
            card.y = card.input!.dragStartY;
            uiState.setDraggedCardColour(null);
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
            const y = 140;
            const card = new ResourceCard(this.scene, x, y, colour, SCALE);
            this.scene.input.setDraggable(card);
            const bx = x + (CARD_WIDTH * SCALE) / 2 - 6;
            const by = y - (CARD_HEIGHT * SCALE) / 2 + 6;
            const badge = new Phaser.GameObjects.Arc(this.scene, bx, by, 18, 0, 360, false, theme.uiText);
            const label = new Phaser.GameObjects.Text(this.scene, bx, by, String(count), {
                fontFamily: UI_FONT, fontSize: '22px', fontStyle: '700', color: cssColour(theme.background),
                resolution: Math.max(2, window.devicePixelRatio),
            }).setOrigin(0.5);
            // Cards first so badges stay on top of every stack.
            this.addAt(card, 1);
            this.add([badge, label]);
        });
    }
}
