import { expect, test } from 'vitest';
import { THEMES } from '@app/board/theme';
import { uiState } from './uiState';

test('auto mode follows the system setting', () => {
    uiState.setThemePreference('auto');
    uiState.setSystemDark(true);
    expect(uiState.mode).toBe('dark');
    expect(uiState.theme).toBe(THEMES.dark);
    uiState.setSystemDark(false);
    expect(uiState.mode).toBe('light');
});

test('an explicit preference ignores the system setting', () => {
    uiState.setThemePreference('dark');
    uiState.setSystemDark(false);
    expect(uiState.mode).toBe('dark');
});

test('opening then cancelling a claim leaves nothing pending, and a new claim can open', () => {
    const claim = { type: 'ClaimRoute', playerId: 'p1', routeId: 'r', colour: 'red', colourCount: 2, rainbowCount: 0 } as const;
    uiState.openClaim(claim, { x: 10, y: 20 });
    expect(uiState.pendingClaim).toEqual({ claim, at: { x: 10, y: 20 } });
    uiState.closeClaim();
    expect(uiState.pendingClaim).toBeNull();
    uiState.openClaim(claim, { x: 1, y: 2 });
    expect(uiState.pendingClaim?.at).toEqual({ x: 1, y: 2 });
    uiState.closeClaim();
});

test('the hovered route is remembered until cleared', () => {
    uiState.setHoveredRoute('r1');
    expect(uiState.hoveredRouteId).toBe('r1');
    uiState.setHoveredRoute(null);
    expect(uiState.hoveredRouteId).toBeNull();
});
