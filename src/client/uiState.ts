import { makeAutoObservable } from 'mobx';
import type { CardColour } from '@app/engine';

/** Screen-only state that is not part of the game rules. */
class UiState {
    draggedCardColour: CardColour | null = null;

    constructor() {
        makeAutoObservable(this);
    }

    setDraggedCardColour(colour: CardColour | null) {
        this.draggedCardColour = colour;
    }
}

export const uiState = new UiState();
