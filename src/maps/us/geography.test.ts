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
    expect(x).toBeGreaterThan(800);
    expect(x).toBeLessThan(1300);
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
