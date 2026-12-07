import { expect, test } from 'vitest';
import { checkLayout } from './layout';
import { fixture } from './testFixture';

test('a clean fixture has no layout problems', () => {
    expect(checkLayout(fixture())).toEqual([]);
});

test('missing city position is reported', () => {
    const entry = fixture();
    delete entry.visuals.cities.b;
    expect(checkLayout(entry)).toContain('city b: no position');
});

test('positions off the board and unknown ids are reported', () => {
    const entry = fixture();
    entry.visuals.cities.d = { at: [100, 700] };
    entry.visuals.cities.zz = { at: [10, 10] };
    entry.visuals.routes = { nope: { bend: [[1, 1]] } };
    const problems = checkLayout(entry);
    expect(problems).toContain('city d: outside the board');
    expect(problems).toContain('city zz: not on the map');
    expect(problems).toContain('route nope: not on the map');
});

test('a route whose drawn length does not fit its cars is reported', () => {
    const entry = fixture();
    entry.pack.routes[2] = { ...entry.pack.routes[2], length: 6 };
    expect(checkLayout(entry)).toContain('route bc: path 300 fits 3–4 cars, has 6');
});

test('crossing routes are reported', () => {
    const entry = fixture();
    entry.pack.routes.push({ id: 'ac', cities: ['a', 'c'], length: 4, colour: 'pink' });
    entry.pack.routes.push({ id: 'bd', cities: ['b', 'd'], length: 4, colour: 'white' });
    expect(checkLayout(entry)).toContain('route ac: crosses route bd');
});

test('a route passing over another city is reported', () => {
    const entry = fixture();
    entry.pack.cities.push({ id: 'e', name: 'E' });
    entry.visuals.cities.e = { at: [250, 250] };
    entry.pack.routes.push({ id: 'ac', cities: ['a', 'c'], length: 4, colour: 'pink' });
    expect(checkLayout(entry)).toContain('route ac: passes over city e');
});

test('a label over another city is reported', () => {
    const entry = fixture();
    entry.visuals.cities.a = { at: [100, 100], label: { dx: 290, dy: 0 } };
    expect(checkLayout(entry)).toContain('city a: label overlaps city b');
});

test('labels off the board are reported', () => {
    const entry = fixture();
    entry.visuals.cities.d = { at: [100, 400], label: { dx: -100, dy: 0, align: 'right' } };
    expect(checkLayout(entry)).toContain('city d: label outside the board');
});
