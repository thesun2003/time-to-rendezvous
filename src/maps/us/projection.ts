import type { XY } from '@app/board/types';

/**
 * The lower 48 is fitted into FIT; the board is wider so it fills a wide map view with sea and
 * neighbouring land instead of empty padding. Changing FIT changes every route length.
 */
const FIT = { width: 2400, height: 1500 } as const;
export const US_BOARD = { width: 2932, height: 1500 } as const;
const MARGIN = 60;

const rad = Math.PI / 180;
// Albers equal-area conic for the lower 48: standard parallels 29.5° and 45.5°, origin 37.5°N 96°W.
const phi1 = 29.5 * rad;
const phi2 = 45.5 * rad;
const phi0 = 37.5 * rad;
const lambda0 = -96 * rad;
const n = (Math.sin(phi1) + Math.sin(phi2)) / 2;
const C = Math.cos(phi1) ** 2 + 2 * n * Math.sin(phi1);
const rho0 = Math.sqrt(C - 2 * n * Math.sin(phi0)) / n;

/** Albers x/y on a unit sphere, y pointing up. */
function albers(lon: number, lat: number): XY {
    const rho = Math.sqrt(C - 2 * n * Math.sin(lat * rad)) / n;
    const theta = n * (lon * rad - lambda0);
    return [rho * Math.sin(theta), rho0 - rho * Math.cos(theta)];
}

// Fit the lower 48's extreme points (a lon/lat box would include empty corners) to the board.
const EXTREMES: XY[] = [
    [-124.73, 48.38], // Cape Flattery
    [-124.41, 40.44], // Cape Mendocino
    [-117.12, 32.53], // San Diego
    [-97.15, 25.95], // Brownsville
    [-81.80, 24.54], // Key West
    [-80.03, 26.70], // Palm Beach
    [-75.46, 35.22], // Cape Hatteras
    [-66.95, 44.81], // West Quoddy Head
    [-69.23, 47.46], // northern Maine
    [-95.15, 49.38], // Northwest Angle
];
const samples = EXTREMES.map(([lon, lat]) => albers(lon, lat));
const minX = Math.min(...samples.map((p) => p[0]));
const maxX = Math.max(...samples.map((p) => p[0]));
const minY = Math.min(...samples.map((p) => p[1]));
const maxY = Math.max(...samples.map((p) => p[1]));
const scale = Math.min((FIT.width - 2 * MARGIN) / (maxX - minX), (FIT.height - 2 * MARGIN) / (maxY - minY));
const offsetX = (US_BOARD.width - (maxX - minX) * scale) / 2;
const offsetY = (US_BOARD.height - (maxY - minY) * scale) / 2;

/** Longitude/latitude (degrees) to US board units, y down. */
export function projectUS(lon: number, lat: number): XY {
    const [x, y] = albers(lon, lat);
    return [offsetX + (x - minX) * scale, offsetY + (maxY - y) * scale];
}
