import { makeAutoObservable } from 'mobx';
import type { CardColour } from '@app/engine';

/** Screen-only state that is not part of the game rules. */
class UiState {
    draggedCardColour: CardColour | null = null;
    /** Short message for the player, e.g. why a move was not allowed. */
    message: string | null = null;

    constructor() {
        makeAutoObservable(this);
    }

    setDraggedCardColour(colour: CardColour | null) {
        this.draggedCardColour = colour;
    }

    showMessage(message: string | null) {
        this.message = message;
    }
}

export const uiState = new UiState();
