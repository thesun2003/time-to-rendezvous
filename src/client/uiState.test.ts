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
