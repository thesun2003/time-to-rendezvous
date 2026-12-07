import type { MapVisuals, XY } from './types';

/** City name style shared by the drawing code and the layout checks. */
export const LABEL = { size: 30, dx: 18, dy: -16, align: 'left' as const };
/** Rough width of one character of the label font, as a share of its size (for layout checks only). */
const CHAR_WIDTH = 0.6;

export type Box = [x0: number, y0: number, x1: number, y1: number];

export function labelPlacement(visuals: MapVisuals, cityId: string): { x: number; y: number; align: 'left' | 'right' | 'center' } {
    const { at, label } = visuals.cities[cityId];
    const { dx, dy, align } = { ...LABEL, ...label };
    return { x: at[0] + dx, y: at[1] + dy, align };
}

/** The area a city's name roughly covers, vertically centred on its anchor. */
export function labelBox(visuals: MapVisuals, cityId: string, name: string): Box {
    const { x, y, align } = labelPlacement(visuals, cityId);
    const width = name.length * LABEL.size * CHAR_WIDTH;
    const x0 = align === 'left' ? x : align === 'right' ? x - width : x - width / 2;
    return [x0, y - LABEL.size / 2, x0 + width, y + LABEL.size / 2];
}

export function boxContains([x0, y0, x1, y1]: Box, [x, y]: XY, margin = 0): boolean {
    return x >= x0 - margin && x <= x1 + margin && y >= y0 - margin && y <= y1 + margin;
}

export const boxesOverlap = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
