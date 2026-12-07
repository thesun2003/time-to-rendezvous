import type { MapEntry } from '@app/board/types';
import { usMap } from './us';
import { usVisuals } from './us/visuals';

/** Every map the game can be played on. */
export const MAPS: MapEntry[] = [{ pack: usMap, visuals: usVisuals }];
