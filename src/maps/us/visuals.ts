import type { MapVisuals, XY } from '@app/board/types';
import { usGeography } from './geography';
import { US_BOARD, projectUS } from './projection';

/** City position from real longitude/latitude, plus a hand nudge where routes would crowd. */
const city = (lon: number, lat: number, nudge: XY = [0, 0]): XY => {
    const [x, y] = projectUS(lon, lat);
    return [Math.round(x + nudge[0]), Math.round(y + nudge[1])];
};

export const usVisuals: MapVisuals = {
    board: US_BOARD,
    ...usGeography,
    cities: {
        'seattle': { at: city(-122.33, 47.61), label: { dx: 18, dy: -24 } },
        'portland': { at: city(-122.68, 45.52), label: { dx: 24, dy: -16 } },
        'spokane': { at: city(-117.43, 47.66), label: { dx: 18, dy: -16 } },
        'boise': { at: city(-116.20, 43.62), label: { dx: 18, dy: -48 } },
        'reno': { at: city(-119.81, 39.53), label: { dx: -18, dy: -16, align: 'right' } },
        'san-francisco': { at: city(-122.42, 37.77, [-6, 6]), label: { dx: 20, dy: 0 } },
        'los-angeles': { at: city(-118.24, 34.05), label: { dx: 18, dy: 24 } },
        'san-diego': { at: city(-117.16, 32.72, [8, 12]), label: { dx: 0, dy: 26, align: 'center' } },
        'las-vegas': { at: city(-115.14, 36.17), label: { dx: 32, dy: 16 } },
        'phoenix': { at: city(-112.07, 33.45), label: { dx: -18, dy: 32, align: 'right' } },
        'salt-lake-city': { at: city(-111.89, 40.76), label: { dx: -18, dy: 24, align: 'right' } },
        'billings': { at: city(-108.50, 45.78), label: { dx: 24, dy: 24 } },
        'denver': { at: city(-104.99, 39.74), label: { dx: -24, dy: -32, align: 'right' } },
        'albuquerque': { at: city(-106.65, 35.08), label: { dx: -32, dy: -16, align: 'right' } },
        'el-paso': { at: city(-106.49, 31.76), label: { dx: -18, dy: 16, align: 'right' } },
        'bismarck': { at: city(-100.78, 46.81), label: { dx: 0, dy: -26, align: 'center' } },
        'minneapolis': { at: city(-93.27, 44.98), label: { dx: 18, dy: -32 } },
        'omaha': { at: city(-95.93, 41.26), label: { dx: 0, dy: 32, align: 'center' } },
        'kansas-city': { at: city(-94.58, 39.10), label: { dx: 0, dy: -32, align: 'center' } },
        'oklahoma-city': { at: city(-97.52, 35.47, [6, 6]), label: { dx: 32, dy: 24 } },
        'amarillo': { at: city(-101.83, 35.22), label: { dx: -32, dy: -32, align: 'right' } },
        'dallas': { at: city(-96.80, 32.78), label: { dx: -32, dy: 32, align: 'right' } },
        'houston': { at: city(-95.37, 29.76), label: { dx: 0, dy: 32, align: 'center' } },
        'san-antonio': { at: city(-98.49, 29.42), label: { dx: -18, dy: -24, align: 'right' } },
        'memphis': { at: city(-90.05, 35.15), label: { dx: 18, dy: 48 } },
        'new-orleans': { at: city(-90.07, 29.95), label: { dx: -18, dy: 40, align: 'right' } },
        'st-louis': { at: city(-90.20, 38.63), label: { dx: 24, dy: 0 } },
        'chicago': { at: city(-87.63, 41.88), label: { dx: 24, dy: 32 } },
        'detroit': { at: city(-83.05, 42.33), label: { dx: -18, dy: -56, align: 'right' } },
        'buffalo': { at: city(-78.88, 42.89), label: { dx: 0, dy: -38, align: 'center' } },
        'nashville': { at: city(-86.78, 36.16), label: { dx: 18, dy: -32 } },
        'atlanta': { at: city(-84.39, 33.75), label: { dx: -18, dy: 32, align: 'right' } },
        'jacksonville': { at: city(-81.66, 30.33), label: { dx: 24, dy: -16 } },
        'miami': { at: city(-80.19, 25.76), label: { dx: 0, dy: 32, align: 'center' } },
        'charlotte': { at: city(-80.84, 35.23), label: { dx: 18, dy: 32 } },
        'washington': { at: city(-77.04, 38.91), label: { dx: 18, dy: 32 } },
        'new-york': { at: city(-74.01, 40.71), label: { dx: 18, dy: 32 } },
        'boston': { at: city(-71.06, 42.36), label: { dx: 0, dy: -32, align: 'center' } },
    },
    routes: {
        'seattle-portland-1': { bend: [[188, 146]] },
        'san-francisco-los-angeles-1': { bend: [[263, 715]] },
        'los-angeles-san-diego': { bend: [[231, 935]] },
        'las-vegas-salt-lake-city': { bend: [[551, 721]] },
        'salt-lake-city-denver-1': { bend: [[702, 676]] },
        'kansas-city-st-louis-1': { bend: [[1364, 805]] },
        'el-paso-san-antonio': { bend: [[890, 1247]] },
        'st-louis-chicago-1': { bend: [[1443, 607]] },
        'new-orleans-jacksonville': { bend: [[1674, 1069]] },
        'houston-memphis': { bend: [[1453, 1132]] },
    },
};
