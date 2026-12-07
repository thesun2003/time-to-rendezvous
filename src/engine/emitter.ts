import { evolve } from './evolve';
import type { GameEvent, GameState } from './types';

/**
 * Collects the events a decision produces while keeping a working copy of the state up to date,
 * so later steps of the same decision see the effects of earlier events.
 */
export class Emitter {
    private current: GameState | null;
    readonly events: GameEvent[] = [];

    constructor(state: GameState | null) {
        this.current = state;
    }

    get state(): GameState {
        if (this.current === null) throw new Error('Emitter has no state yet; emit GameStarted first');
        return this.current;
    }

    emit(event: GameEvent): void {
        this.current = evolve(this.current, event);
        this.events.push(event);
    }
}
