import { expect, test } from 'vitest';
import { checkLayout } from '@app/board/layout';
import { MAPS } from './index';

test.each(MAPS.map((entry) => [entry.pack.id, entry] as const))('%s is laid out cleanly', (_id, entry) => {
    expect(checkLayout(entry)).toEqual([]);
});
