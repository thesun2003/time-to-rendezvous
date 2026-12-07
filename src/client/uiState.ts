import { makeAutoObservable } from 'mobx';
import type { CardColour } from '@app/engine';
import { THEMES, parsePreference, resolveMode, type Mode, type ThemePreference, type ThemeTokens } from '@app/board/theme';

const THEME_KEY = 'ttr.theme';

function loadPreference(): ThemePreference {
    try {
        return parsePreference(typeof localStorage === 'undefined' ? null : localStorage.getItem(THEME_KEY));
    } catch {
        return 'auto';
    }
}

/** Screen-only state that is not part of the game rules. */
class UiState {
    draggedCardColour: CardColour | null = null;
    /** Short message for the player, e.g. why a move was not allowed. */
    message: string | null = null;
    themePreference: ThemePreference = loadPreference();
    /** The device's own light/dark setting, used when the preference is auto. */
    systemDark = false;

    constructor() {
        makeAutoObservable(this);
    }

    get mode(): Mode {
        return resolveMode(this.themePreference, this.systemDark);
    }

    get theme(): ThemeTokens {
        return THEMES[this.mode];
    }

    setDraggedCardColour(colour: CardColour | null) {
        this.draggedCardColour = colour;
    }

    showMessage(message: string | null) {
        this.message = message;
    }

    setThemePreference(preference: ThemePreference) {
        this.themePreference = preference;
        try {
            if (typeof localStorage !== 'undefined') localStorage.setItem(THEME_KEY, preference);
        } catch {
            // Storage can be blocked (private mode); the choice then lasts for this visit only.
        }
    }

    setSystemDark(dark: boolean) {
        this.systemDark = dark;
    }
}

export const uiState = new UiState();
