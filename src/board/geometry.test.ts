import { expect, test } from 'vitest';
import { carsThatFit, placeCars, pointInPolygon, routePath, trackHitPolygon, trackOffset, trackPath } from './geometry';
import { fixture } from './testFixture';

test('a straight 1-car route fits from 100 to 180 units', () => {
    expect(carsThatFit(100)[0]).toBe(1);
    expect(placeCars([[0, 0], [99, 0]], 1).ok).toBe(false);
    expect(placeCars([[0, 0], [140, 0]], 1)).toMatchObject({ ok: true, cars: [{ x: 70, y: 0, angle: 0 }] });
    expect(placeCars([[0, 0], [181, 0]], 1).ok).toBe(false);
});

test('fit ranges match the spacing rule', () => {
    expect(carsThatFit(200)).toEqual([2, 2]); // too long for 1 (max 180), too short for 3 (min 224)
    expect(carsThatFit(500)).toEqual([5, 7]);
});

test('cars are evenly spaced with gaps between 6 and 30', () => {
    const result = placeCars([[0, 0], [300, 0]], 3);
    if (!result.ok) throw new Error(result.error);
    expect(result.cars.map((c) => c.x)).toEqual([64, 150, 236]);
});

test('error names the path length and what fits', () => {
    expect(placeCars([[0, 0], [300, 0]], 6)).toEqual({ ok: false, error: 'path 300 fits 3–4 cars, has 6' });
});

test('double tracks keep their side whatever the order in the pack', () => {
    const entry = fixture();
    const ab1 = entry.pack.routes[0];
    expect(trackOffset(entry.pack, ab1)).toBe(-12);
    const reversed = { ...entry.pack, routes: [...entry.pack.routes].reverse() };
    expect(trackOffset(reversed, ab1)).toBe(-12);
    expect(trackOffset(reversed, entry.pack.routes[1])).toBe(12);
    expect(trackOffset(entry.pack, entry.pack.routes[2])).toBe(0);
});

test('duplicate points and a bend on a city give finite positions and angles', () => {
    const entry = fixture();
    entry.visuals.routes = { ad: { bend: [[100, 100], [100, 100], [130, 250]] } };
    const path = routePath(entry, entry.pack.routes[3]);
    for (const [x, y] of path) expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
    const result = placeCars(path, 4);
    if (!result.ok) throw new Error(result.error);
    for (const car of result.cars) expect([car.x, car.y, car.angle].every(Number.isFinite)).toBe(true);
});

test('double hit areas meet but do not overlap', () => {
    const entry = fixture();
    const [ab1, ab2] = entry.pack.routes;
    const hit1 = trackHitPolygon(entry, ab1);
    const hit2 = trackHitPolygon(entry, ab2);
    expect(pointInPolygon([250, 95], hit1)).toBe(true);
    expect(pointInPolygon([250, 95], hit2)).toBe(false);
    expect(pointInPolygon([250, 105], hit2)).toBe(true);
    expect(pointInPolygon([250, 105], hit1)).toBe(false);
});

test('a single track is tappable 1.6 car widths wide', () => {
    const entry = fixture();
    const hit = trackHitPolygon(entry, entry.pack.routes[2]); // b–c, vertical at x 400
    expect(pointInPolygon([414, 250], hit)).toBe(true);
    expect(pointInPolygon([386, 250], hit)).toBe(true);
    expect(pointInPolygon([416, 250], hit)).toBe(false);
});

test('a double route uses the bend listed under either of its tracks', () => {
    const entry = fixture();
    entry.visuals.routes = { ab1: { bend: [[250, 40]] } };
    const [ab1, ab2] = entry.pack.routes;
    expect(routePath(entry, ab2)).toEqual(routePath(entry, ab1));
    expect(routePath(entry, ab2).length).toBeGreaterThan(2);
});

/** The fixture with ab2 listing its cities the other way round (b, a), as the engine allows. */
function reversedTwin() {
    const entry = fixture();
    entry.pack = { ...entry.pack, routes: entry.pack.routes.map((r) => (r.id === 'ab2' ? { ...r, cities: ['b', 'a'] as [string, string] } : r)) };
    return entry;
}

test('double tracks whose cities are listed in opposite order still sit on opposite sides', () => {
    const entry = reversedTwin();
    const [ab1, ab2] = entry.pack.routes;
    const y1 = trackPath(entry, ab1)[0][1];
    const y2 = trackPath(entry, ab2)[0][1];
    expect(Math.abs(y1 - y2)).toBeCloseTo(24);
    const hit1 = trackHitPolygon(entry, ab1);
    const hit2 = trackHitPolygon(entry, ab2);
    expect(pointInPolygon([250, 95], hit1)).not.toBe(pointInPolygon([250, 95], hit2));
    expect(pointInPolygon([250, 105], hit1)).not.toBe(pointInPolygon([250, 105], hit2));
});

test('a bend listed under one track is walked the same way by a twin listed in opposite order', () => {
    const entry = reversedTwin();
    entry.visuals.routes = { ab1: { bend: [[200, 40], [300, 160]] } };
    const [ab1, ab2] = entry.pack.routes;
    const forward = routePath(entry, ab1);
    expect(routePath(entry, ab2)).toEqual(forward);
    // The same bend listed under the reversed twin, in its own (b → a) order.
    entry.visuals.routes = { ab2: { bend: [[300, 160], [200, 40]] } };
    expect(routePath(entry, ab1)).toEqual(forward);
    expect(routePath(entry, ab2)).toEqual(forward);
});
