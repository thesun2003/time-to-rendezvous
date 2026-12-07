import type { MapRoute } from '@app/engine';
import { CAR, placeCars, routePath, trackPath } from './geometry';
import { boxContains, boxesOverlap, labelBox } from './labels';
import type { MapEntry, XY } from './types';

type Box = [number, number, number, number];

function boxOf(path: XY[]): Box {
    const xs = path.map((p) => p[0]);
    const ys = path.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const boxesTouch = (a: Box, b: Box) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/** Where segments p1–p2 and p3–p4 cross (excluding touching end to end), or null. */
function segmentCrossing(p1: XY, p2: XY, p3: XY, p4: XY): XY | null {
    const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
    if (d === 0) return null;
    const u = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
    const v = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
    if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return null;
    return [p1[0] + u * (p2[0] - p1[0]), p1[1] + u * (p2[1] - p1[1])];
}

function firstCrossing(a: XY[], b: XY[]): XY | null {
    for (let i = 1; i < a.length; i++) {
        for (let j = 1; j < b.length; j++) {
            const hit = segmentCrossing(a[i - 1], a[i], b[j - 1], b[j]);
            if (hit) return hit;
        }
    }
    return null;
}

function distanceToSegment([px, py]: XY, [ax, ay]: XY, [bx, by]: XY): number {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const u = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    return Math.hypot(px - (ax + u * dx), py - (ay + u * dy));
}

function distanceToPath(point: XY, path: XY[]): number {
    let best = Infinity;
    for (let i = 1; i < path.length; i++) best = Math.min(best, distanceToSegment(point, path[i - 1], path[i]));
    return best;
}

const isTwin = (a: MapRoute, b: MapRoute) => a.doubleOf === b.id || b.doubleOf === a.id;

/** Everything wrong with how a map is laid out; empty when it is fine. */
export function checkLayout({ pack, visuals }: MapEntry): string[] {
    const problems: string[] = [];
    const cityIds = new Set(pack.cities.map((c) => c.id));
    const routeIds = new Set(pack.routes.map((r) => r.id));

    for (const id of cityIds) if (!visuals.cities[id]) problems.push(`city ${id}: no position`);
    for (const id of Object.keys(visuals.cities)) if (!cityIds.has(id)) problems.push(`city ${id}: not on the map`);
    for (const id of Object.keys(visuals.routes ?? {})) if (!routeIds.has(id)) problems.push(`route ${id}: not on the map`);
    for (const [id, { at: [x, y] }] of Object.entries(visuals.cities)) {
        if (x < 0 || y < 0 || x > visuals.board.width || y > visuals.board.height) problems.push(`city ${id}: outside the board`);
    }

    const drawable = pack.routes.filter((r) => r.cities.every((c) => visuals.cities[c]));
    const entry = { pack, visuals };

    for (const route of drawable) {
        const placed = placeCars(trackPath(entry, route), route.length);
        if (!placed.ok) {
            problems.push(`route ${route.id}: ${placed.error}`);
            continue;
        }
        const track = trackPath(entry, route);
        for (const city of pack.cities) {
            if (route.cities.includes(city.id) || !visuals.cities[city.id]) continue;
            if (distanceToPath(visuals.cities[city.id].at, track) < CAR.cityRadius + CAR.width / 2) {
                problems.push(`route ${route.id}: passes over city ${city.id}`);
            }
        }
    }

    const paths = drawable.map((route) => ({ route, path: routePath(visuals, route) }));
    const boxes = paths.map((p) => boxOf(p.path));
    for (let i = 0; i < paths.length; i++) {
        for (let j = i + 1; j < paths.length; j++) {
            const a = paths[i].route;
            const b = paths[j].route;
            if (isTwin(a, b) || !boxesTouch(boxes[i], boxes[j])) continue;
            const hit = firstCrossing(paths[i].path, paths[j].path);
            if (!hit) continue;
            const shared = a.cities.filter((c) => b.cities.includes(c));
            const nearShared = shared.some((c) => {
                const [cx, cy] = visuals.cities[c].at;
                return Math.hypot(hit[0] - cx, hit[1] - cy) <= CAR.clearance;
            });
            if (!nearShared) problems.push(`route ${a.id}: crosses route ${b.id}`);
        }
    }
    // City names (drawn above the routes, with a halo): on the board, clear of every other city and every other name.
    const placed = pack.cities.filter((c) => visuals.cities[c.id]).map((c) => ({ id: c.id, box: labelBox(visuals, c.id, c.name) }));
    for (const { id, box } of placed) {
        if (box[0] < 0 || box[1] < 0 || box[2] > visuals.board.width || box[3] > visuals.board.height) problems.push(`city ${id}: label outside the board`);
        for (const other of placed) {
            if (other.id === id) continue;
            if (boxContains(box, visuals.cities[other.id].at, CAR.cityRadius)) problems.push(`city ${id}: label overlaps city ${other.id}`);
            if (other.id > id && boxesOverlap(box, other.box)) problems.push(`city ${id}: label overlaps label of ${other.id}`);
        }
    }
    return problems;
}
