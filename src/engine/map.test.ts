import { expect, test } from 'vitest';
import { validateMap } from './map';
import { DEFAULT_SETTINGS } from './settings';
import { branchMap, tinyMap } from './testing/maps';
import type { MapPack } from './types';

const errorsAfter = (mutate: (m: MapPack) => void) => {
    const m = structuredClone(tinyMap);
    mutate(m);
    return validateMap(m, DEFAULT_SETTINGS, 2).errors.join('\n');
};

test('tiny and branch maps are valid', () => {
    expect(validateMap(tinyMap, DEFAULT_SETTINGS, 2)).toEqual({ errors: [], warnings: [] });
    expect(validateMap(branchMap, DEFAULT_SETTINGS, 2)).toEqual({ errors: [], warnings: [] });
});

test('a rough train step below 1 is an error', () => {
    expect(validateMap(tinyMap, { ...DEFAULT_SETTINGS, roughTrainsStep: 0 }, 2).errors).toContain('settings: roughTrainsStep must be at least 1');
});

test.each<[string, (m: MapPack) => void, RegExp]>([
    ['route names a missing city', (m) => { m.routes[0].cities[1] = 'zz'; }, /missing city zz/],
    ['ticket names a missing city', (m) => { m.tickets[0].cities[0] = 'zz'; }, /missing city zz/],
    ['duplicate route id', (m) => { m.routes[1].id = m.routes[0].id; }, /duplicate/],
    ['duplicate city id', (m) => { m.cities[1].id = m.cities[0].id; }, /duplicate/],
    ['duplicate ticket id', (m) => { m.tickets[1].id = m.tickets[0].id; }, /duplicate/],
    ['doubleOf not mutual', (m) => { delete m.routes.find((r) => r.id === 'ab2')!.doubleOf; }, /doubleOf/],
    ['doubleOf joins different cities', (m) => { m.routes.find((r) => r.id === 'ab2')!.cities = ['a', 'c']; }, /doubleOf/],
    ['doubleOf names itself', (m) => { const r = m.routes.find((x) => x.id === 'bc')!; r.doubleOf = 'bc'; }, /doubleOf/],
    ['route joins a city to itself', (m) => { m.routes.find((x) => x.id === 'bc')!.cities = ['b', 'b']; }, /same city/],
    ['length without points', (m) => { m.routes[0].length = 9; }, /no points for length 9/],
    ['not enough tickets', (m) => { m.tickets = m.tickets.slice(0, 2); }, /tickets/],
])('%s', (_, mutate, message) => {
    expect(errorsAfter(mutate)).toMatch(message);
});

test('route colour missing from the deck', () => {
    const settings = { ...DEFAULT_SETTINGS, deck: { ...DEFAULT_SETTINGS.deck, red: 0 } };
    expect(validateMap(tinyMap, settings, 2).errors.join('\n')).toMatch(/colour red/);
});

test('unreachable ticket is a warning, not an error', () => {
    const m = structuredClone(tinyMap);
    m.cities.push({ id: 'g', name: 'G' });
    m.tickets.push({ id: 't-ag', cities: ['a', 'g'], points: 5 });
    const result = validateMap(m, DEFAULT_SETTINGS, 2);
    expect(result.errors).toEqual([]);
    expect(result.warnings.join('\n')).toMatch(/t-ag/);
});
