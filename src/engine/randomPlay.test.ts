import { expect, test } from 'vitest';
import { decide } from './decide';
import { evolve, foldEvents } from './evolve';
import { legalCommands } from './legal';
import { nextRandom } from './rng';
import { setupGame } from './setup';
import { tinyMap } from './testing/maps';
import { redactEvent, viewFor } from './view';
import type { GameEvent, GameSettings, GameState } from './types';

const settings: Partial<GameSettings> = {
    trainsPerPlayer: 6,
    endTriggerTrains: 2,
    deck: { pink: 4, white: 4, blue: 4, yellow: 4, orange: 4, black: 4, red: 4, green: 4, rainbow: 6 },
    // tinyMap has 10 tickets, so deal fewer to fit 4 players.
    initialTicketsDealt: 2,
    initialTicketsKeepMin: 1,
};
const DECK_TOTAL = 38;
const MAX_COMMANDS = 2000;

function checkInvariants(state: GameState, allEvents: GameEvent[], batch: GameEvent[], checkReplay: boolean) {
    const cards = state.deck.length + state.discard.length + state.faceUp.filter((c) => c !== null).length
        + state.players.reduce((sum, p) => sum + Object.values(p.hand).reduce((a, b) => a + b, 0), 0);
    expect(cards).toBe(DECK_TOTAL);

    for (const p of state.players) {
        expect(p.trains).toBeGreaterThanOrEqual(0);
        expect(Object.values(p.hand).every((n) => n >= 0)).toBe(true);
    }
    for (const route of state.map.routes) {
        if (route.doubleOf !== undefined && state.claims[route.id] !== undefined) {
            expect(state.claims[route.doubleOf]).not.toBe(state.claims[route.id]);
        }
    }

    if (state.phase !== 'gameOver') {
        for (const owner of state.players) {
            const secrets = [...owner.tickets, ...(owner.pendingTickets ?? [])];
            for (const other of state.players.filter((p) => p.id !== owner.id)) {
                const seen = JSON.stringify(viewFor(state, other.id))
                    // GameStarted carries the public map, which lists every ticket on it.
                    + JSON.stringify(batch.filter((e) => e.type !== 'GameStarted').map((e) => redactEvent(e, other.id)));
                for (const id of secrets) expect(seen).not.toContain(`"${id}"`);
            }
        }
    }

    // Hands: an opponent never receives the colours of cards dealt to or drawn by another player.
    for (const viewer of state.players) {
        const view = viewFor(state, viewer.id);
        expect(view.me?.hand).toEqual(viewer.hand);
        for (const p of view.players) expect(p).not.toHaveProperty('hand');
        for (const e of batch) {
            const seen = redactEvent(e, viewer.id);
            if (e.type === 'DeckCardDrawn' && e.playerId !== viewer.id) expect(seen).toMatchObject({ colour: null });
            if (e.type === 'HandDealt' && e.playerId !== viewer.id) expect(seen).toMatchObject({ cards: null });
        }
    }

    if (state.phase === 'playing' && state.players.every((p) => p.pendingTickets === null)) {
        expect(legalCommands(state, state.players[state.active].id).length).toBeGreaterThan(0);
    }

    if (checkReplay) expect(foldEvents(allEvents)).toEqual(state);
}

test('random games always finish without breaking the rules', () => {
    for (let seed = 1; seed <= 200; seed++) {
        const playerIds = ['p1', 'p2', 'p3', 'p4'].slice(0, 2 + (seed % 3));
        const events = setupGame({ map: tinyMap, playerIds, seed, settings });
        let state = foldEvents(events);
        checkInvariants(state, events, events, true);

        let rng = seed * 7919;
        let commands = 0;
        while (state.phase !== 'gameOver') {
            expect(commands++, `seed ${seed} did not finish`).toBeLessThan(MAX_COMMANDS);
            const actor = state.players.find((p) => p.pendingTickets !== null) ?? state.players[state.active];
            const options = legalCommands(state, actor.id);
            expect(options.length, `seed ${seed}: ${actor.id} has no legal command`).toBeGreaterThan(0);
            let pick: number;
            [pick, rng] = nextRandom(rng);
            const command = options[Math.floor(pick * options.length)];
            const result = decide(state, command);
            if (!result.ok) throw new Error(`seed ${seed}: legal command rejected: ${result.code}`);
            state = result.events.reduce(evolve, state);
            events.push(...result.events);
            checkInvariants(state, events, result.events, commands % 25 === 0);
        }
        checkInvariants(state, events, [], true);
        expect(state.result?.breakdown).toHaveLength(playerIds.length);
    }
});
