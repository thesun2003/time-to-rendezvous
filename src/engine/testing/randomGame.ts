import { decide } from '../decide';
import { evolve, foldEvents } from '../evolve';
import { legalCommands } from '../legal';
import { nextRandom } from '../rng';
import { setupGame } from '../setup';
import type { GameConfig, GameEvent, GameState } from '../types';

export interface RandomGameOptions {
    maxCommands?: number;
    /** Called after setup (batch = setup events) and after every command. */
    onStep?: (state: GameState, allEvents: GameEvent[], batch: GameEvent[]) => void;
}

/**
 * Plays a whole game with random legal commands, seeded by pickSeed.
 * Throws if a legal command is rejected, if a player has no legal command, or if the game does not finish.
 */
export function playRandomGame(config: GameConfig, pickSeed: number, options: RandomGameOptions = {}): GameState {
    const maxCommands = options.maxCommands ?? 2000;
    const events = setupGame(config);
    let state = foldEvents(events);
    options.onStep?.(state, events, events);

    let rng = pickSeed;
    let commands = 0;
    while (state.phase !== 'gameOver') {
        if (commands++ >= maxCommands) throw new Error(`seed ${config.seed} did not finish in ${maxCommands} commands`);
        const actor = state.players.find((p) => p.pendingTickets !== null) ?? state.players[state.active];
        const options_ = legalCommands(state, actor.id);
        if (options_.length === 0) throw new Error(`seed ${config.seed}: ${actor.id} has no legal command`);
        let pick: number;
        [pick, rng] = nextRandom(rng);
        const command = options_[Math.floor(pick * options_.length)];
        const result = decide(state, command);
        if (!result.ok) throw new Error(`seed ${config.seed}: legal command rejected: ${result.code}`);
        state = result.events.reduce(evolve, state);
        events.push(...result.events);
        options.onStep?.(state, events, result.events);
    }
    return state;
}
