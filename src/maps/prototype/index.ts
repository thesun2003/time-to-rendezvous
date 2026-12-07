import type { MapPack } from '@app/engine';

/** The two routes the prototype screen shows. No tickets yet, so the initial ticket choice is skipped. */
export const prototypeMap: MapPack = {
    id: 'prototype',
    name: 'Prototype',
    cities: [
        { id: 'portland', name: 'Portland' },
        { id: 'helena', name: 'Helena' },
        { id: 'salt-lake-city', name: 'Salt Lake City' },
    ],
    routes: [
        { id: 'portland-slc', cities: ['portland', 'salt-lake-city'], length: 6, colour: 'blue' },
        { id: 'helena-slc', cities: ['helena', 'salt-lake-city'], length: 3, colour: 'pink' },
    ],
    tickets: [],
    settings: { initialTicketsDealt: 0, initialTicketsKeepMin: 0 },
};
