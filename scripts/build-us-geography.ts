/**
 * One-off: turns Natural Earth data (public domain, https://www.naturalearthdata.com) into the US
 * test map's land outline, written to src/maps/us/geography.ts. The raw data is not kept in the repo.
 *
 * Download from https://github.com/nvkelso/natural-earth-vector/tree/master/geojson into one folder:
 *   ne_50m_admin_0_countries.geojson, ne_50m_lakes.geojson, ne_50m_admin_1_states_provinces_lines.geojson
 * then run:  node scripts/build-us-geography.ts <that-folder>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { US_BOARD, projectUS } from '../src/maps/us/projection.ts';

type XY = [number, number];
type Position = [number, number];
interface Feature { properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } }

const TOLERANCE = 2;
const MIN_AREA = 50;
const GREAT_LAKES = ['Lake Superior', 'Lake Michigan', 'Lake Huron', 'Lake Erie', 'Lake Ontario'];

const dir = process.argv[2];
if (!dir) throw new Error('usage: node scripts/build-us-geography.ts <natural-earth-folder>');
const read = (name: string): Feature[] => JSON.parse(readFileSync(join(dir, name), 'utf8')).features;

/** Outer rings of a Polygon or MultiPolygon (holes are ignored; lakes are drawn separately). */
function outerRings(feature: Feature): Position[][] {
    const { type, coordinates } = feature.geometry;
    if (type === 'Polygon') return [(coordinates as Position[][])[0]];
    if (type === 'MultiPolygon') return (coordinates as Position[][][]).map((polygon) => polygon[0]);
    return [];
}

function lines(feature: Feature): Position[][] {
    const { type, coordinates } = feature.geometry;
    if (type === 'LineString') return [coordinates as Position[]];
    if (type === 'MultiLineString') return coordinates as Position[][];
    return [];
}

const project = (ring: Position[]): XY[] => ring.map(([lon, lat]) => projectUS(lon, lat));

/** Sutherland–Hodgman clip of a ring to the board rectangle. */
function clipToBoard(ring: XY[]): XY[] {
    const edges: Array<[(p: XY) => boolean, (a: XY, b: XY) => XY]> = [
        [(p) => p[0] >= 0, (a, b) => at(a, b, (0 - a[0]) / (b[0] - a[0]))],
        [(p) => p[0] <= US_BOARD.width, (a, b) => at(a, b, (US_BOARD.width - a[0]) / (b[0] - a[0]))],
        [(p) => p[1] >= 0, (a, b) => at(a, b, (0 - a[1]) / (b[1] - a[1]))],
        [(p) => p[1] <= US_BOARD.height, (a, b) => at(a, b, (US_BOARD.height - a[1]) / (b[1] - a[1]))],
    ];
    let out = ring;
    for (const [inside, cross] of edges) {
        const input = out;
        out = [];
        for (let i = 0; i < input.length; i++) {
            const cur = input[i];
            const prev = input[(i + input.length - 1) % input.length];
            if (inside(cur)) {
                if (!inside(prev)) out.push(cross(prev, cur));
                out.push(cur);
            } else if (inside(prev)) {
                out.push(cross(prev, cur));
            }
        }
        if (out.length === 0) break;
    }
    return out;
}

function at(a: XY, b: XY, t: number): XY {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function simplify(points: XY[]): XY[] {
    if (points.length < 3) return points;
    const keep = new Array(points.length).fill(false);
    keep[0] = keep[points.length - 1] = true;
    const stack: Array<[number, number]> = [[0, points.length - 1]];
    while (stack.length) {
        const [first, last] = stack.pop()!;
        let best = 0;
        let index = -1;
        for (let i = first + 1; i < last; i++) {
            const d = distanceToLine(points[i], points[first], points[last]);
            if (d > best) [best, index] = [d, i];
        }
        if (best > TOLERANCE && index > 0) {
            keep[index] = true;
            stack.push([first, index], [index, last]);
        }
    }
    return points.filter((_, i) => keep[i]);
}

function distanceToLine([px, py]: XY, [ax, ay]: XY, [bx, by]: XY): number {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len === 0) return Math.hypot(px - ax, py - ay);
    return Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
}

function area(ring: XY[]): number {
    let sum = 0;
    for (let i = 0; i < ring.length; i++) {
        const [x1, y1] = ring[i];
        const [x2, y2] = ring[(i + 1) % ring.length];
        sum += x1 * y2 - x2 * y1;
    }
    return Math.abs(sum) / 2;
}

const round = (ring: XY[]): XY[] => ring.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);

function shapes(rings: Position[][]): XY[][] {
    return rings
        .map((ring) => clipToBoard(project(ring)))
        .map((ring) => round(simplify(ring)))
        .filter((ring) => ring.length >= 3 && area(ring) >= MIN_AREA);
}

const countries = read('ne_50m_admin_0_countries.geojson');
const usa = countries.filter((f) => f.properties.ADM0_A3 === 'USA');
const others = countries.filter((f) => f.properties.ADM0_A3 !== 'USA');

// Alaska and Hawaii project far off the board; clipping leaves nothing (or slivers the area filter drops).
const land = shapes(usa.flatMap(outerRings));
const nearbyLand = shapes(others.flatMap(outerRings));
const water = shapes(read('ne_50m_lakes.geojson').filter((f) => GREAT_LAKES.includes(f.properties.name as string)).flatMap(outerRings));
const onBoard = ([x, y]: XY) => x >= 0 && y >= 0 && x <= US_BOARD.width && y <= US_BOARD.height;
const borders = read('ne_50m_admin_1_states_provinces_lines.geojson')
    .filter((f) => f.properties.ADM0_A3 === 'USA')
    .flatMap(lines)
    .map(project)
    .filter((line) => line.every(onBoard))
    .map((line) => round(simplify(line)))
    .filter((line) => line.length >= 2);

const json = (rings: XY[][]) => JSON.stringify(rings);
writeFileSync(
    'src/maps/us/geography.ts',
    `// Generated by scripts/build-us-geography.ts from Natural Earth 1:50m data (public domain). Do not edit by hand.
import type { XY } from '@app/board/types';

export const usGeography: { land: XY[][]; nearbyLand: XY[][]; water: XY[][]; borders: XY[][] } = {
    land: ${json(land)},
    nearbyLand: ${json(nearbyLand)},
    water: ${json(water)},
    borders: ${json(borders)},
};
`,
);
console.log(`land ${land.length} rings / ${land.flat().length} points; nearby ${nearbyLand.length}; water ${water.length}; borders ${borders.length}`);
