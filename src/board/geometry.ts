import type { MapPack, MapRoute } from '@app/engine';
import type { MapEntry, XY } from './types';

/** Car size and spacing in board units, the same on every map at this board scale. */
export const CAR = {
    length: 56,
    width: 18,
    minGap: 6,
    maxGap: 30,
    /** Distance from a city's centre to where its routes' cars may start. */
    clearance: 22,
    /** Slack beyond the largest gaps goes to the two ends, at most this much each. */
    maxExtraClearance: 40,
    cityRadius: 14,
    /** Each track of a double route sits this far to one side of the shared path. */
    doubleOffset: 12,
} as const;

/** Half-width of a single track's tap area: 1.6 car widths in all. */
const SINGLE_HIT_HALF_WIDTH = CAR.width * 0.8;
/** A double track's tap area reaches this far out from the shared centre line. */
const DOUBLE_HIT_REACH = CAR.doubleOffset + CAR.width / 2 + 10;
const MAX_SEGMENT = 4;
const MAX_CARS = 12;

export interface CarPlacement { x: number; y: number; angle: number }

function dropDuplicates(points: XY[]): XY[] {
    return points.filter((p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
}

const dist = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Centripetal Catmull-Rom between p1 and p2, sampled so no piece is longer than MAX_SEGMENT. */
function catmullRomSegment(p0: XY, p1: XY, p2: XY, p3: XY): XY[] {
    const knot = (a: XY, b: XY) => Math.max(Math.sqrt(dist(a, b)), 1e-6);
    const t0 = 0;
    const t1 = t0 + knot(p0, p1);
    const t2 = t1 + knot(p1, p2);
    const t3 = t2 + knot(p2, p3);
    const lerp = (a: XY, b: XY, ta: number, tb: number, t: number): XY => {
        const u = (t - ta) / (tb - ta);
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    };
    const steps = Math.max(1, Math.ceil(dist(p1, p2) * 1.2 / MAX_SEGMENT));
    const out: XY[] = [];
    for (let i = 1; i <= steps; i++) {
        const t = t1 + (t2 - t1) * (i / steps);
        const a1 = lerp(p0, p1, t0, t1, t);
        const a2 = lerp(p1, p2, t1, t2, t);
        const a3 = lerp(p2, p3, t2, t3, t);
        const b1 = lerp(a1, a2, t0, t2, t);
        const b2 = lerp(a2, a3, t1, t3, t);
        out.push(lerp(b1, b2, t1, t2, t));
    }
    return out;
}

/** The twin of a double route that both tracks take their shared centre line from: the id that sorts first. */
function pathOwner(pack: MapPack, route: MapRoute): MapRoute {
    const twin = route.doubleOf === undefined ? undefined : pack.routes.find((r) => r.id === route.doubleOf);
    return twin !== undefined && twin.id < route.id ? twin : route;
}

/**
 * The centre line of a route: straight between its cities, or a smooth curve through its bend points.
 * Both tracks of a double route get the same line, walked the same way (the cities of the twin whose id
 * sorts first), so offsets put them on opposite sides even if the pack lists their cities in opposite order.
 * A bend may be listed under either track, in the order of that track's cities.
 */
export function routePath(entry: MapEntry, route: MapRoute): XY[] {
    const { visuals, pack } = entry;
    const owner = pathOwner(pack, route);
    const from = visuals.cities[owner.cities[0]].at;
    const to = visuals.cities[owner.cities[1]].at;
    let bend = visuals.routes?.[owner.id]?.bend;
    if (bend === undefined && owner.doubleOf !== undefined) {
        const twin = pack.routes.find((r) => r.id === owner.doubleOf);
        const twinBend = visuals.routes?.[owner.doubleOf]?.bend;
        if (twin !== undefined && twinBend !== undefined) bend = twin.cities[0] === owner.cities[0] ? twinBend : [...twinBend].reverse();
    }
    const points = dropDuplicates([from, ...(bend ?? []), to]);
    if (points.length <= 2) return points;
    const n = points.length;
    const first: XY = [2 * points[0][0] - points[1][0], 2 * points[0][1] - points[1][1]];
    const last: XY = [2 * points[n - 1][0] - points[n - 2][0], 2 * points[n - 1][1] - points[n - 2][1]];
    const ext = [first, ...points, last];
    const out: XY[] = [points[0]];
    for (let i = 1; i < ext.length - 2; i++) out.push(...catmullRomSegment(ext[i - 1], ext[i], ext[i + 1], ext[i + 2]));
    return dropDuplicates(out);
}

export function pathLength(path: XY[]): number {
    let total = 0;
    for (let i = 1; i < path.length; i++) total += dist(path[i - 1], path[i]);
    return total;
}

/** The point at a distance along the path, with the path's direction there (radians). */
export function pointAt(path: XY[], distance: number): CarPlacement {
    let left = Math.max(0, distance);
    for (let i = 1; i < path.length; i++) {
        const length = dist(path[i - 1], path[i]);
        if (length === 0) continue;
        if (left <= length || i === path.length - 1) {
            const u = Math.min(1, left / length);
            const [ax, ay] = path[i - 1];
            const [bx, by] = path[i];
            return { x: ax + (bx - ax) * u, y: ay + (by - ay) * u, angle: Math.atan2(by - ay, bx - ax) };
        }
        left -= length;
    }
    return { x: path[0][0], y: path[0][1], angle: 0 };
}

/** The same path moved sideways; positive is to the left of travel in screen coordinates (y down: +x travel → +y). */
export function offsetPath(path: XY[], offset: number): XY[] {
    if (offset === 0) return path;
    const normals: XY[] = [];
    for (let i = 1; i < path.length; i++) {
        const d = dist(path[i - 1], path[i]) || 1;
        normals.push([-(path[i][1] - path[i - 1][1]) / d, (path[i][0] - path[i - 1][0]) / d]);
    }
    return path.map(([x, y], i) => {
        const a = normals[Math.max(0, i - 1)];
        const b = normals[Math.min(normals.length - 1, i)];
        let nx = a[0] + b[0];
        let ny = a[1] + b[1];
        const len = Math.hypot(nx, ny) || 1;
        nx /= len;
        ny /= len;
        return [x + nx * offset, y + ny * offset];
    });
}

/** 0 for a single route; for a double, the id that sorts first sits on the negative side. */
export function trackOffset(pack: MapPack, route: MapRoute): number {
    if (route.doubleOf === undefined || !pack.routes.some((r) => r.id === route.doubleOf)) return 0;
    return route.id < route.doubleOf ? -CAR.doubleOffset : CAR.doubleOffset;
}

export function trackPath(entry: MapEntry, route: MapRoute): XY[] {
    return offsetPath(routePath(entry, route), trackOffset(entry.pack, route));
}

type Spacing = { ok: true; start: number; gap: number } | { ok: false };

function spacing(length: number, cars: number): Spacing {
    const slack = length - 2 * CAR.clearance - cars * CAR.length;
    if (slack < 0) return { ok: false };
    let gap = 0;
    if (cars > 1) {
        gap = slack / (cars - 1);
        if (gap < CAR.minGap) return { ok: false };
        gap = Math.min(gap, CAR.maxGap);
    }
    const extraPerEnd = (slack - gap * (cars - 1)) / 2;
    if (extraPerEnd > CAR.maxExtraClearance) return { ok: false };
    return { ok: true, start: CAR.clearance + extraPerEnd, gap };
}

/** The smallest and largest car counts a path of this length can hold (min > max when none fit). */
export function carsThatFit(length: number): [number, number] {
    const fits = Array.from({ length: MAX_CARS }, (_, i) => i + 1).filter((n) => spacing(length, n).ok);
    return fits.length === 0 ? [1, 0] : [fits[0], fits[fits.length - 1]];
}

/** Where each car of a route sits along its path. */
export function placeCars(path: XY[], cars: number): { ok: true; cars: CarPlacement[] } | { ok: false; error: string } {
    const length = pathLength(path);
    const s = spacing(length, cars);
    if (!s.ok) {
        const [min, max] = carsThatFit(length);
        const fits = min > max ? 'no car count' : `${min}–${max} cars`;
        return { ok: false, error: `path ${Math.round(length)} fits ${fits}, has ${cars}` };
    }
    const placed = Array.from({ length: cars }, (_, i) => pointAt(path, s.start + i * (CAR.length + s.gap) + CAR.length / 2));
    return { ok: true, cars: placed };
}

function band(path: XY[], from: number, to: number): XY[] {
    return [...offsetPath(path, from), ...offsetPath(path, to).reverse()];
}

/** The tap area of one track. The two tracks of a double route meet down the middle and never overlap. */
export function trackHitPolygon(entry: MapEntry, route: MapRoute): XY[] {
    const centre = routePath(entry, route);
    const offset = trackOffset(entry.pack, route);
    if (offset === 0) return band(centre, -SINGLE_HIT_HALF_WIDTH, SINGLE_HIT_HALF_WIDTH);
    return band(centre, 0, Math.sign(offset) * DOUBLE_HIT_REACH);
}

/** Even-odd test: is the point inside the polygon? */
export function pointInPolygon([x, y]: XY, polygon: XY[]): boolean {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, yi] = polygon[i];
        const [xj, yj] = polygon[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}
