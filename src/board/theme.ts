import type { BasicColour } from '@app/engine';

/** Every colour the screen uses lives in this file. Phaser objects read colours from here only. */

export type Mode = 'light' | 'dark';
export type ThemePreference = 'auto' | 'light' | 'dark';
export type TrackColour = BasicColour | 'grey';
export type SymbolKind = 'circle' | 'triangle' | 'star' | 'diamond' | 'wave' | 'heart' | 'square' | 'hex' | 'locomotive';

/** Card and route colours. They are the same in both modes, so players learn them once. */
export const COLOUR_STYLE: Record<TrackColour, { fill: number; symbol: SymbolKind | null }> = {
    red: { fill: 0xE5484D, symbol: 'circle' },
    orange: { fill: 0xF2883A, symbol: 'triangle' },
    yellow: { fill: 0xF5C842, symbol: 'star' },
    green: { fill: 0x3FA66B, symbol: 'diamond' },
    blue: { fill: 0x3E7BDB, symbol: 'wave' },
    pink: { fill: 0xE46BB0, symbol: 'heart' },
    white: { fill: 0xF4F4F0, symbol: 'square' },
    black: { fill: 0x2B2B30, symbol: 'hex' },
    grey: { fill: 0xA3A7AE, symbol: null },
};

/** The locomotive (rainbow) card's gradient stops. */
export const LOCOMOTIVE_GRADIENT: readonly number[] = [
    COLOUR_STYLE.red.fill, COLOUR_STYLE.yellow.fill, COLOUR_STYLE.green.fill, COLOUR_STYLE.blue.fill, COLOUR_STYLE.pink.fill,
];

export const INK_DARK = 0x1E1E24;
export const INK_LIGHT = 0xFFFFFF;
/** The light stripe along a claimed car (same in both modes, over any player colour). */
export const CLAIM_STRIPE = { colour: 0xFFFFFF, alpha: 0.55 } as const;

/** Player train colours by seat. Kept apart from the card colours so a claimed route never looks open. */
export const PLAYER_COLOURS: readonly number[] = [0x7C5CFF, 0x14B8A6, 0xFF7A59, 0x475569, 0xA3E635];

export function playerColour(seat: number): number {
    return PLAYER_COLOURS[seat % PLAYER_COLOURS.length];
}

export interface ThemeTokens {
    background: number;
    sea: number;
    nearbyLand: number;
    land: number;
    landOutline: number;
    water: number;
    border: number;
    cityFill: number;
    cityRing: number;
    label: number;
    labelHalo: number;
    uiText: number;
    uiMuted: number;
    cardOutline: number;
    trackOutline: number;
    /** Track and card colours that need an outline to stand out in this mode. */
    outlined: TrackColour[];
}

export const THEMES: Record<Mode, ThemeTokens> = {
    light: {
        background: 0xF1EEE7,
        sea: 0xB3D1EA,
        nearbyLand: 0xD6CDBA,
        land: 0xFAF6EE,
        landOutline: 0xC9BCA0,
        water: 0xB3D1EA,
        border: 0xD2C5AA,
        cityFill: 0xFAF6EE,
        cityRing: 0x2A2A33,
        label: 0x2A2A33,
        labelHalo: 0xFAF6EE,
        uiText: 0x2A2A33,
        uiMuted: 0x6B6B76,
        cardOutline: 0x2A2A33,
        trackOutline: 0xB9B2A2,
        outlined: ['white'],
    },
    dark: {
        background: 0x0A1430,
        sea: 0x09122C,
        nearbyLand: 0x0E1B3A,
        land: 0x1B2D56,
        landOutline: 0x374D82,
        water: 0x09122C,
        border: 0x2E4472,
        cityFill: 0x1B2D56,
        cityRing: 0xE8ECF6,
        label: 0xE8ECF6,
        labelHalo: 0x1B2D56,
        uiText: 0xE8ECF6,
        uiMuted: 0x8C97B5,
        cardOutline: 0xE8ECF6,
        trackOutline: 0x050C20,
        outlined: ['black'],
    },
};

/** System sans-serif stack: no web font to download. */
export const UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function resolveMode(pref: ThemePreference, systemDark: boolean): Mode {
    if (pref === 'auto') return systemDark ? 'dark' : 'light';
    return pref;
}

const PREFERENCE_ORDER: ThemePreference[] = ['auto', 'light', 'dark'];

export function nextPreference(pref: ThemePreference): ThemePreference {
    return PREFERENCE_ORDER[(PREFERENCE_ORDER.indexOf(pref) + 1) % PREFERENCE_ORDER.length];
}

/** Reads a stored preference; anything unknown means auto. */
export function parsePreference(raw: string | null): ThemePreference {
    return PREFERENCE_ORDER.find((p) => p === raw) ?? 'auto';
}

function luminance(colour: number): number {
    const channel = (shift: number) => {
        const c = ((colour >> shift) & 0xff) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}

/** WCAG contrast ratio between two colours, 1 to 21. */
export function contrastRatio(a: number, b: number): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

/** The symbol ink (dark or light) that reads best on a fill. */
export function inkFor(fill: number): number {
    return contrastRatio(INK_DARK, fill) >= contrastRatio(INK_LIGHT, fill) ? INK_DARK : INK_LIGHT;
}

/** Phaser text styles want CSS colour strings. */
export function cssColour(colour: number): string {
    return `#${colour.toString(16).padStart(6, '0')}`;
}
