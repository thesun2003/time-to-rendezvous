import Phaser from "phaser";
import { autorun } from "mobx";
import { CARD_COLOURS, type Hand } from "@app/engine";
import { session } from "@app/client/session";
import { uiState } from "@app/client/uiState";
import ResourceCard from "@app/GameObjects/ResourceCard";

/** The active player's hand (hotseat). Cards can be dragged over routes. */
export default class PlayerResourceDeck extends Phaser.GameObjects.Container {
    textObject: Phaser.GameObjects.Text;

    constructor(scene: Phaser.Scene) {
        super(scene, 550, 900);
        this.setSize(800, 220);

        this.textObject = new Phaser.GameObjects.Text(scene, 0, -120, '', { fontFamily: '"Press Start 2P"', fontSize: '36px' });
        this.add(this.textObject);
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
        this.remove(this.textObject);
        this.removeAll(true);
        this.textObject.setText(`${playerId}'s hand`);
        const colours = hand ? CARD_COLOURS.flatMap((c) => Array(hand[c]).fill(c)) : [];
        colours.forEach((colour, index) => {
            const card = new ResourceCard(this.scene, index * 150, 50, colour);
            this.scene.input.setDraggable(card);
            this.add(card);
        });
        this.add(this.textObject);
    }
}
