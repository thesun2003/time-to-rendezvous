import type { MapPack } from '@app/engine';

export type XY = [number, number];

/** How a map looks on screen. Lives beside a map pack in visuals.ts; the engine never reads it. */
export interface MapVisuals {
    /** Fixed board size in board units; everything below is in these units. */
    board: { width: number; height: number };
    /** The playable land (outer rings), drawn filled. */
    land: XY[][];
    /** Neighbouring land shown for context only (e.g. Canada, Mexico), drawn dimmed under `land`. */
    nearbyLand?: XY[][];
    /** Lakes and inland seas (e.g. the Great Lakes), drawn in sea colour on top of all land. */
    water?: XY[][];
    /** Optional thin lines on land (e.g. state borders). */
    borders?: XY[][];
    cities: Record<string, { at: XY; label?: { dx: number; dy: number; align?: 'left' | 'right' | 'center' } }>;
    /** Only routes that must curve are listed; others are straight lines between cities. */
    routes?: Record<string, { bend: XY[] }>;
}

/** A map pack with its visuals: everything needed to play and draw one map. */
export interface MapEntry {
    pack: MapPack;
    visuals: MapVisuals;
}
