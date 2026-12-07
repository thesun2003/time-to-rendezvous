import type { XYArray } from '@app/classes/CurvePolygon';

/** Route id → curve points on the map image (screen data only; the engine never reads this). */
export const prototypeVisuals: Record<string, XYArray[]> = {
    'portland-slc': [
        [120, 220],
        [140, 220],
        [240, 265],
        [310, 350],
    ],
    'helena-slc': [
        [380, 225],
        [310, 350],
    ],
};
