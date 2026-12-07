import { refillFaceUp } from './cards';
import { Emitter } from './emitter';
import { validateMap } from './map';
import { shuffle } from './rng';
import { settle } from './turn';
import { resolveSettings } from './settings';
import { CARD_COLOURS, type CardColour, type GameConfig, type GameEvent } from './types';

/** Creates a game: shuffles, deals hands, the face-up row and the initial tickets. Throws on an invalid config. */
export function setupGame(config: GameConfig): GameEvent[] {
    const settings = resolveSettings(config.map, config.settings);
    const { playerIds } = config;
    const errors: string[] = [];
    if (playerIds.length < settings.minPlayers || playerIds.length > settings.maxPlayers) {
        errors.push(`need ${settings.minPlayers}–${settings.maxPlayers} players, got ${playerIds.length}`);
    }
    if (new Set(playerIds).size !== playerIds.length) errors.push('duplicate player ids');
    errors.push(...validateMap(config.map, settings, playerIds.length).errors.map((e) => `map ${config.map.id}: ${e}`));
    if (errors.length > 0) throw new Error(`invalid game config:\n${errors.join('\n')}`);

    let rng = config.seed | 0;
    let deck: CardColour[];
    if (config.presetDeck) {
        deck = [...config.presetDeck];
    } else {
        const fresh = CARD_COLOURS.flatMap((c) => Array<CardColour>(settings.deck[c]).fill(c));
        [deck, rng] = shuffle(fresh, rng);
    }
    let ticketDeck: string[];
    if (config.presetTickets) {
        ticketDeck = [...config.presetTickets];
    } else {
        [ticketDeck, rng] = shuffle(config.map.tickets.map((t) => t.id), rng);
    }

    const em = new Emitter(null);
    em.emit({ type: 'GameStarted', map: config.map, settings, playerIds: [...playerIds], deck, ticketDeck, rng });
    for (const playerId of playerIds) {
        em.emit({ type: 'HandDealt', playerId, cards: em.state.deck.slice(0, settings.initialHandSize) });
    }
    refillFaceUp(em);
    if (settings.initialTicketsDealt > 0) {
        for (const playerId of playerIds) {
            em.emit({ type: 'TicketsDrawn', playerId, ticketIds: em.state.ticketDeck.slice(0, settings.initialTicketsDealt) });
        }
    } else {
        em.emit({ type: 'PlayStarted', firstPlayerId: playerIds[0] });
        settle(em);
    }
    return em.events;
}
