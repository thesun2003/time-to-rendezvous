import type { MapPack } from '@app/engine';
import type { MapEntry, MapVisuals } from './types';

/** A small square map for board tests: a double route a–b, singles b–c and a–d. */
export function fixture(): MapEntry {
    const pack: MapPack = {
        id: 'square',
        name: 'Square',
        cities: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }, { id: 'd', name: 'D' }],
        routes: [
            { id: 'ab1', cities: ['a', 'b'], length: 3, colour: 'red', doubleOf: 'ab2' },
            { id: 'ab2', cities: ['a', 'b'], length: 3, colour: 'blue', doubleOf: 'ab1' },
            { id: 'bc', cities: ['b', 'c'], length: 3, colour: 'grey' },
            { id: 'ad', cities: ['a', 'd'], length: 4, colour: 'green' },
        ],
        tickets: [],
    };
    const visuals: MapVisuals = {
        board: { width: 1000, height: 600 },
        land: [[[0, 0], [1000, 0], [1000, 600], [0, 600]]],
        cities: { a: { at: [100, 100], label: { dx: -18, dy: -30, align: 'right' } }, b: { at: [400, 100] }, c: { at: [400, 400] }, d: { at: [100, 400] } },
    };
    return { pack, visuals };
}
