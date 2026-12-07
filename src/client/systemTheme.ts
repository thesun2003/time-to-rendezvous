import { uiState } from './uiState';

/** Keeps uiState.systemDark in step with the device's light/dark setting. Returns an unsubscribe. */
export function watchSystemTheme(): () => void {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => uiState.setSystemDark(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
}
