import { legalCommands } from '@app/engine';
import { session } from './session';

/**
 * Development only: plays random legal moves so the board fills up (route claiming has no screen yet).
 * After `moves`, keeps going until nobody is in the middle of choosing tickets, so the screen is never stuck.
 */
export function autoplay(moves: number): void {
    for (let i = 0; i < moves || session.state.players.some((p) => p.pendingTickets !== null); i++) {
        const { state } = session;
        if (state.phase === 'gameOver') return;
        const actor = state.players.find((p) => p.pendingTickets !== null) ?? state.players[state.active];
        const options = legalCommands(state, actor.id);
        if (options.length === 0) return;
        session.dispatch(options[Math.floor(Math.random() * options.length)]);
    }
}

/** Puts the dev helpers (and the Phaser game, for poking at in the console) on window.__ttr in development builds only. */
export function installDevTools(game: unknown): void {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __ttr: unknown }).__ttr = { autoplay, game };
}
