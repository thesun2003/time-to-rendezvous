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
        'seattle': { at: city(-122.33, 47.61) },
        'portland': { at: city(-122.68, 45.52) },
        'spokane': { at: city(-117.43, 47.66) },
        'boise': { at: city(-116.20, 43.62) },
        'reno': { at: city(-119.81, 39.53) },
        'san-francisco': { at: city(-122.42, 37.77) },
        'los-angeles': { at: city(-118.24, 34.05) },
        'san-diego': { at: city(-117.16, 32.72, [8, 12]) },
        'las-vegas': { at: city(-115.14, 36.17) },
        'phoenix': { at: city(-112.07, 33.45) },
        'salt-lake-city': { at: city(-111.89, 40.76) },
        'billings': { at: city(-108.50, 45.78) },
        'denver': { at: city(-104.99, 39.74) },
        'albuquerque': { at: city(-106.65, 35.08) },
        'el-paso': { at: city(-106.49, 31.76) },
        'bismarck': { at: city(-100.78, 46.81) },
        'minneapolis': { at: city(-93.27, 44.98) },
        'omaha': { at: city(-95.93, 41.26) },
        'kansas-city': { at: city(-94.58, 39.10) },
        'oklahoma-city': { at: city(-97.52, 35.47) },
        'amarillo': { at: city(-101.83, 35.22) },
        'dallas': { at: city(-96.80, 32.78) },
        'houston': { at: city(-95.37, 29.76) },
        'san-antonio': { at: city(-98.49, 29.42) },
        'memphis': { at: city(-90.05, 35.15) },
        'new-orleans': { at: city(-90.07, 29.95) },
        'st-louis': { at: city(-90.20, 38.63) },
        'chicago': { at: city(-87.63, 41.88) },
        'detroit': { at: city(-83.05, 42.33) },
        'buffalo': { at: city(-78.88, 42.89) },
        'nashville': { at: city(-86.78, 36.16) },
        'atlanta': { at: city(-84.39, 33.75) },
        'jacksonville': { at: city(-81.66, 30.33) },
        'miami': { at: city(-80.19, 25.76) },
        'charlotte': { at: city(-80.84, 35.23) },
        'washington': { at: city(-77.04, 38.91) },
        'new-york': { at: city(-74.01, 40.71) },
        'boston': { at: city(-71.06, 42.36) },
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
