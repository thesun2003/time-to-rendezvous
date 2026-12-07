import { expect, test } from 'vitest';
import { BASIC_COLOURS } from '@app/engine';
import {
    COLOUR_STYLE, PLAYER_COLOURS, THEMES, contrastRatio, inkFor, nextPreference, parsePreference, resolveMode,
} from './theme';

test('each basic colour has its own symbol; grey has none', () => {
    const symbols = BASIC_COLOURS.map((c) => COLOUR_STYLE[c].symbol);
    expect(new Set(symbols).size).toBe(8);
    expect(symbols).not.toContain(null);
    expect(COLOUR_STYLE.grey.symbol).toBeNull();
});

test('symbol ink is readable on every fill', () => {
    for (const c of [...BASIC_COLOURS, 'grey'] as const) {
        expect(contrastRatio(inkFor(COLOUR_STYLE[c].fill), COLOUR_STYLE[c].fill), c).toBeGreaterThanOrEqual(3);
    }
});

test('labels meet WCAG AA on land in both modes', () => {
    for (const m of ['light', 'dark'] as const) {
        expect(contrastRatio(THEMES[m].label, THEMES[m].land)).toBeGreaterThanOrEqual(4.5);
    }
});

// Contrast of each map layer against the land. Raised on request: light mode ~27% and dark mode ~12.5%
// above the first palette (light 1.13 / 1.12 / 1.28 / 1.20, dark 1.20 / 1.10 / 1.39 / 1.20 / 1.27).
const MAP_CONTRAST: Record<'light' | 'dark', Partial<Record<keyof typeof THEMES.light, number>>> = {
    light: { sea: 1.44, nearbyLand: 1.43, landOutline: 1.63, border: 1.52 },
    dark: { sea: 1.35, nearbyLand: 1.24, landOutline: 1.56, border: 1.35, trackOutline: 1.43 },
};

test('map layers stand out from the land enough to read at a glance', () => {
    for (const m of ['light', 'dark'] as const) {
        for (const [token, floor] of Object.entries(MAP_CONTRAST[m])) {
            const colour = THEMES[m][token as keyof typeof THEMES.light] as number;
            expect(contrastRatio(THEMES[m].land, colour), `${m} ${token}`).toBeGreaterThanOrEqual(floor);
        }
    }
});

test('lakes are drawn in the sea colour', () => {
    for (const m of ['light', 'dark'] as const) expect(THEMES[m].water).toBe(THEMES[m].sea);
});

test('player colours are five, distinct, and none equals a card fill', () => {
    expect(PLAYER_COLOURS).toHaveLength(5);
    expect(new Set(PLAYER_COLOURS).size).toBe(5);
    const fills = Object.values(COLOUR_STYLE).map((s) => s.fill);
    for (const p of PLAYER_COLOURS) expect(fills).not.toContain(p);
});

test('white is outlined in light mode, black in dark mode', () => {
    expect(THEMES.light.outlined).toContain('white');
    expect(THEMES.dark.outlined).toContain('black');
});

test('mode resolution and cycling', () => {
    expect(resolveMode('auto', true)).toBe('dark');
    expect(resolveMode('auto', false)).toBe('light');
    expect(resolveMode('light', true)).toBe('light');
    expect(resolveMode('dark', false)).toBe('dark');
    expect(nextPreference('auto')).toBe('light');
    expect(nextPreference('light')).toBe('dark');
    expect(nextPreference('dark')).toBe('auto');
});

test('unknown stored preference falls back to auto', () => {
    expect(parsePreference(null)).toBe('auto');
    expect(parsePreference('purple')).toBe('auto');
    expect(parsePreference('dark')).toBe('dark');
});
