import { action, computed, makeObservable, observableRef } from 'mobx';
import {
    decide, evolve, foldEvents, legalClaims, setupGame, viewFor,
    type CardColour, type ClaimRouteCommand, type Command, type GameConfig, type GameEvent, type GameState, type PlayerId, type PlayerView, type Rejection, type RejectionCode, type Viewer,
} from '@app/engine';

type Listener = (events: GameEvent[]) => void;

/** Rejections about the cards themselves; the screen explains those by naming the dropped colour. */
const CARD_REASONS: RejectionCode[] = ['wrongColour', 'notEnoughCards', 'invalidPayment'];

/**
 * Holds one game's engine state for the screen. The screen sends commands through `dispatch`
 * and re-renders from `state` (observable) or from the events passed to subscribers.
 */
export class GameSession {
    state: GameState;
    private listeners = new Set<Listener>();

    constructor(config: GameConfig) {
        this.state = foldEvents(setupGame(config));
        makeObservable<GameSession, 'apply'>(this, {
            state: observableRef,
            activePlayerId: computed,
            apply: action,
        });
    }

    /** Hotseat: the screen always shows the active player's view. */
    get activePlayerId(): PlayerId {
        return this.state.players[this.state.active].id;
    }

    view(viewer: Viewer): PlayerView {
        return viewFor(this.state, viewer);
    }

    /** Every legal way for the active player to claim this route right now. */
    claimOptions(routeId: string): ClaimRouteCommand[] {
        return legalClaims(this.state, this.activePlayerId, routeId);
    }

    /**
     * The engine's reason the active player cannot claim this route with the dropped stack, when the
     * reason is not about the cards (already drew, not your turn, route taken, too few trains). Null otherwise.
     */
    claimRejection(routeId: string, dropped: CardColour): string | null {
        const route = this.state.map.routes.find((r) => r.id === routeId);
        if (!route) return null;
        const allRainbow = dropped === 'rainbow';
        const result = decide(this.state, {
            type: 'ClaimRoute', playerId: this.activePlayerId, routeId, colour: dropped,
            colourCount: allRainbow ? 0 : route.length, rainbowCount: allRainbow ? route.length : 0,
        });
        if (result.ok || CARD_REASONS.includes(result.code)) return null;
        return result.message;
    }

    can(command: Command): boolean {
        return decide(this.state, command).ok;
    }

    /** Applies the command if the rules allow it; returns the rejection otherwise. */
    dispatch(command: Command): Rejection | null {
        const result = decide(this.state, command);
        if (!result.ok) return result;
        this.apply(result.events);
        for (const listener of this.listeners) listener(result.events);
        return null;
    }

    subscribe(listener: Listener): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    private apply(events: GameEvent[]): void {
        this.state = events.reduce(evolve, this.state);
    }
}
