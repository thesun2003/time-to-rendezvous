import type { GameSettings, MapPack } from './types';

export const DEFAULT_SETTINGS: GameSettings = {
    minPlayers: 2,
    maxPlayers: 5,
    trainsPerPlayer: 45,
    deck: { pink: 12, white: 12, blue: 12, yellow: 12, orange: 12, black: 12, red: 12, green: 12, rainbow: 14 },
    initialHandSize: 4,
    faceUpCount: 5,
    faceUpRainbowLimit: 3,
    routePoints: { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10, 6: 15 },
    doubleRoutesMinPlayers: 4,
    initialTicketsDealt: 3,
    initialTicketsKeepMin: 2,
    ticketsDrawn: 3,
    ticketsKeepMin: 1,
    endTriggerTrains: 2,
    longestRouteBonus: 10,
    roughTrainsStep: 10,
};

/** Defaults ← map pack overrides ← game config overrides. `deck` and `routePoints` are replaced whole. */
export function resolveSettings(map: MapPack, overrides?: Partial<GameSettings>): GameSettings {
    return structuredClone({ ...DEFAULT_SETTINGS, ...map.settings, ...overrides });
}
