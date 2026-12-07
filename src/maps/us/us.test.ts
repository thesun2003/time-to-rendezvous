import { describe, expect, test } from 'vitest';
import { BASIC_COLOURS, resolveSettings, validateMap } from '@app/engine';
import { playRandomGame } from '@app/engine/testing/randomGame';
import { usMap } from './index';
import { usVisuals } from './visuals';

const pairKey = (a: string, b: string) => [a, b].sort().join('|');

/** Distinct neighbour cities per city (a double route counts once). */
function neighbours(): Map<string, Set<string>> {
    const map = new Map(usMap.cities.map((c) => [c.id, new Set<string>()]));
    for (const r of usMap.routes) {
        map.get(r.cities[0])!.add(r.cities[1]);
        map.get(r.cities[1])!.add(r.cities[0]);
    }
    return map;
}

/** Shortest path between two cities, counted in cars. */
function shortestCars(from: string, to: string): number {
    const dist = new Map(usMap.cities.map((c) => [c.id, Infinity]));
    dist.set(from, 0);
    const open = new Set(usMap.cities.map((c) => c.id));
    while (open.size) {
        const city = [...open].reduce((a, b) => (dist.get(a)! <= dist.get(b)! ? a : b));
        open.delete(city);
        for (const r of usMap.routes) {
            if (!r.cities.includes(city)) continue;
            const other = r.cities[0] === city ? r.cities[1] : r.cities[0];
            dist.set(other, Math.min(dist.get(other)!, dist.get(city)! + r.length));
        }
    }
    return dist.get(to)!;
}

describe('US test map', () => {
    test('size', () => {
        expect(usMap.cities.length).toBeGreaterThanOrEqual(35);
        expect(usMap.cities.length).toBeLessThanOrEqual(38);
        expect(usMap.routes.length).toBeGreaterThanOrEqual(95);
        expect(usMap.routes.length).toBeLessThanOrEqual(105);
        expect(usMap.tickets).toHaveLength(30);
    });

    test('validates cleanly for 2–5 players', () => {
        for (let players = 2; players <= 5; players++) {
            expect(validateMap(usMap, resolveSettings(usMap), players)).toEqual({ errors: [], warnings: [] });
        }
    });

    test('every city has 2–7 neighbours and the network is connected', () => {
        const near = neighbours();
        for (const [city, set] of near) {
            expect(set.size, city).toBeGreaterThanOrEqual(2);
            expect(set.size, city).toBeLessThanOrEqual(7);
        }
        const seen = new Set([usMap.cities[0].id]);
        const queue = [usMap.cities[0].id];
        while (queue.length) for (const next of near.get(queue.pop()!)!) if (!seen.has(next)) { seen.add(next); queue.push(next); }
        expect(seen.size).toBe(usMap.cities.length);
    });

    test('18–24 double routes', () => {
        const doubles = usMap.routes.filter((r) => r.doubleOf !== undefined).length / 2;
        expect(doubles).toBeGreaterThanOrEqual(18);
        expect(doubles).toBeLessThanOrEqual(24);
    });

    test('lengths 1–6, 8–12 of length 6, 280–320 cars in total', () => {
        for (const r of usMap.routes) expect([1, 2, 3, 4, 5, 6]).toContain(r.length);
        const sixes = usMap.routes.filter((r) => r.length === 6).length;
        expect(sixes).toBeGreaterThanOrEqual(8);
        expect(sixes).toBeLessThanOrEqual(12);
        const total = usMap.routes.reduce((sum, r) => sum + r.length, 0);
        expect(total).toBeGreaterThanOrEqual(280);
        expect(total).toBeLessThanOrEqual(320);
    });

    test('colours balanced: each basic colour within ±10% of their mean; grey 20–30% of cars', () => {
        const cars = (colour: string) => usMap.routes.filter((r) => r.colour === colour).reduce((s, r) => s + r.length, 0);
        const totals = BASIC_COLOURS.map(cars);
        const mean = totals.reduce((a, b) => a + b, 0) / totals.length;
        for (const [i, t] of totals.entries()) {
            expect(Math.abs(t - mean) / mean, BASIC_COLOURS[i]).toBeLessThanOrEqual(0.1);
        }
        const all = usMap.routes.reduce((s, r) => s + r.length, 0);
        expect(cars('grey') / all).toBeGreaterThanOrEqual(0.2);
        expect(cars('grey') / all).toBeLessThanOrEqual(0.3);
    });

    test('cities at least 90 units apart', () => {
        const ids = usMap.cities.map((c) => c.id);
        for (const [i, a] of ids.entries()) {
            for (const b of ids.slice(i + 1)) {
                const [ax, ay] = usVisuals.cities[a].at;
                const [bx, by] = usVisuals.cities[b].at;
                expect(Math.hypot(ax - bx, ay - by), `${a}–${b}`).toBeGreaterThanOrEqual(90);
            }
        }
    });

    test('tickets: distinct pairs, points = shortest path in cars ±2, 4–22, ≥4 of 18+, ≥15 between 6 and 13', () => {
        expect(new Set(usMap.tickets.map((t) => pairKey(...t.cities))).size).toBe(30);
        for (const t of usMap.tickets) {
            expect(Math.abs(t.points - shortestCars(...t.cities)), t.id).toBeLessThanOrEqual(2);
            expect(t.points).toBeGreaterThanOrEqual(4);
            expect(t.points).toBeLessThanOrEqual(22);
        }
        expect(usMap.tickets.filter((t) => t.points >= 18).length).toBeGreaterThanOrEqual(4);
        expect(usMap.tickets.filter((t) => t.points >= 6 && t.points <= 13).length).toBeGreaterThanOrEqual(15);
    });

    test('random games finish for 2–5 players', () => {
        for (let seed = 1; seed <= 50; seed++) {
            const playerIds = ['p1', 'p2', 'p3', 'p4', 'p5'].slice(0, 2 + (seed % 4));
            const final = playRandomGame({ map: usMap, playerIds, seed }, seed * 7919, { maxCommands: 5000 });
            expect(final.phase).toBe('gameOver');
        }
    }, 120_000);
});
