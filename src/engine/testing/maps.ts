import type { MapPack } from '../types';

const city = (id: string) => ({ id, name: id.toUpperCase() });

/**
 * Six cities: a double route a–b, a grey route b–c, and city f reachable only by a long pink route.
 *
 *   a ═(ab1 red 2 / ab2 blue 2)═ b ─(bc grey 3)─ c ─(cd green 2)─ d
 *                                │                 │               │
 *                                └──(bd yellow 1)──┼───────────────┘
 *                                           (ce orange 4)    (de black 3)
 *                                                  e ─(ef pink 6)─ f
 */
export const tinyMap: MapPack = {
    id: 'tiny',
    name: 'Tiny test map',
    cities: ['a', 'b', 'c', 'd', 'e', 'f'].map(city),
    routes: [
        { id: 'ab1', cities: ['a', 'b'], length: 2, colour: 'red', doubleOf: 'ab2' },
        { id: 'ab2', cities: ['a', 'b'], length: 2, colour: 'blue', doubleOf: 'ab1' },
        { id: 'bc', cities: ['b', 'c'], length: 3, colour: 'grey' },
        { id: 'bd', cities: ['b', 'd'], length: 1, colour: 'yellow' },
        { id: 'cd', cities: ['c', 'd'], length: 2, colour: 'green' },
        { id: 'ce', cities: ['c', 'e'], length: 4, colour: 'orange' },
        { id: 'de', cities: ['d', 'e'], length: 3, colour: 'black' },
        { id: 'ef', cities: ['e', 'f'], length: 6, colour: 'pink' },
    ],
    tickets: [
        { id: 't-ad', cities: ['a', 'd'], points: 5 },
        { id: 't-af', cities: ['a', 'f'], points: 9 },
        { id: 't-bc', cities: ['b', 'c'], points: 3 },
        { id: 't-ce', cities: ['c', 'e'], points: 4 },
        { id: 't-ae', cities: ['a', 'e'], points: 7 },
        { id: 't-bd', cities: ['b', 'd'], points: 4 },
        { id: 't-bf', cities: ['b', 'f'], points: 8 },
        { id: 't-cf', cities: ['c', 'f'], points: 6 },
        { id: 't-df', cities: ['d', 'f'], points: 7 },
        { id: 't-be', cities: ['b', 'e'], points: 5 },
    ],
};

/**
 * A "Y" with a loop on one arm, for longest-route cases.
 * Arms from hub h: x (3), y (2), z (4); loop z–l1–l2–z (1 each).
 * Longest trail = x→h→z→loop = 3 + 4 + 3 = 10 (all routes sum to 12).
 */
export const branchMap: MapPack = {
    id: 'branch',
    name: 'Branch test map',
    cities: ['h', 'x', 'y', 'z', 'l1', 'l2'].map(city),
    routes: [
        { id: 'hx', cities: ['h', 'x'], length: 3, colour: 'red' },
        { id: 'hy', cities: ['h', 'y'], length: 2, colour: 'blue' },
        { id: 'hz', cities: ['h', 'z'], length: 4, colour: 'green' },
        { id: 'zl1', cities: ['z', 'l1'], length: 1, colour: 'grey' },
        { id: 'l1l2', cities: ['l1', 'l2'], length: 1, colour: 'grey' },
        { id: 'l2z', cities: ['l2', 'z'], length: 1, colour: 'grey' },
    ],
    tickets: [
        { id: 'b-xy', cities: ['x', 'y'], points: 5 },
        { id: 'b-xz', cities: ['x', 'z'], points: 7 },
        { id: 'b-yz', cities: ['y', 'z'], points: 6 },
        { id: 'b-xl1', cities: ['x', 'l1'], points: 8 },
        { id: 'b-yl2', cities: ['y', 'l2'], points: 7 },
        { id: 'b-hl1', cities: ['h', 'l1'], points: 5 },
    ],
};
