import { expect, test } from 'vitest';
import { usGeography } from './geography';
import { US_BOARD, projectUS } from './projection';

test('every point lies on the board', () => {
    const rings = [...usGeography.land, ...usGeography.nearbyLand, ...usGeography.water, ...usGeography.borders];
    for (const ring of rings) {
        for (const [x, y] of ring) {
            expect(x).toBeGreaterThanOrEqual(0);
            expect(x).toBeLessThanOrEqual(US_BOARD.width);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y).toBeLessThanOrEqual(US_BOARD.height);
        }
    }
});

test('the lower 48 is there and simplified', () => {
    const points = usGeography.land.flat().length;
    expect(points).toBeGreaterThan(200);
    expect(points).toBeLessThan(3000);
    expect(usGeography.water.length).toBeGreaterThanOrEqual(5); // the Great Lakes
    expect(usGeography.nearbyLand.length).toBeGreaterThanOrEqual(2); // Canada and Mexico
});

test('Denver projects near the middle of the board', () => {
    const [x, y] = projectUS(-104.99, 39.74);
    expect(x).toBeGreaterThan(1066);
    expect(x).toBeLessThan(1566);
    expect(y).toBeGreaterThan(500);
    expect(y).toBeLessThan(900);
});

test('the corners of the lower 48 stay inside the board margin', () => {
    for (const [lon, lat] of [[-124.7, 48.4], [-67.0, 44.8], [-80.1, 25.2], [-117.1, 32.5]]) {
        const [x, y] = projectUS(lon, lat);
        expect(x).toBeGreaterThanOrEqual(60 - 1);
        expect(x).toBeLessThanOrEqual(US_BOARD.width - 60 + 1);
        expect(y).toBeGreaterThanOrEqual(60 - 1);
        expect(y).toBeLessThanOrEqual(US_BOARD.height - 60 + 1);
    }
});

test('the board is wider than the lower 48 needs, with wide sea margins left and right', () => {
    const [west] = projectUS(-124.73, 48.38); // Cape Flattery
    const [east] = projectUS(-66.95, 44.81); // West Quoddy Head
    expect(US_BOARD.width / US_BOARD.height).toBeGreaterThan(1.95);
    expect(west).toBeGreaterThan(300);
    expect(US_BOARD.width - east).toBeGreaterThan(300);
});
