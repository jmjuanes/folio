import { createContext, useCallback, useContext, useMemo } from "react";
import { PREFERENCES } from "../constants.ts";
import type { JSX } from "react";

export type Preferences = {
    [key: string]: string | boolean | number | null;
};

export type PreferencesProviderProps = {
    preferences: Preferences | null;
    // called with the preferences that have changed
    onChange?: (changedPreferences: Preferences) => void;
    children: React.ReactNode;
};

// @description default preferences
export const DEFAULT_PREFERENCES = {
    // keyboard shortcuts
    [PREFERENCES.KEYBOARD_SHORTCUTS_ENABLED]: true,
    // gestures
    [PREFERENCES.GESTURES_PINCH]: true,
    [PREFERENCES.GESTURES_WHEEL]: true,
    // minimap preferences
    [PREFERENCES.MINIMAP_ENABLED]: true,
    [PREFERENCES.MINIMAP_SIDE]: "left",
    // layers preferences
    [PREFERENCES.LAYERS_ENABLED]: true,
    // toolbar preferences
    [PREFERENCES.TOOLBAR_ENABLED]: true,
    [PREFERENCES.TOOLBAR_LOCK_TOOL_VISIBLE]: true,
    [PREFERENCES.TOOLBAR_LOCK_TOOL_SIDE]: "right",
    // editor settings (not saved in the documents)
    [PREFERENCES.SNAP_TO_ELEMENTS]: false,
    [PREFERENCES.OBJECT_DIMENSIONS]: false,
    // library preferences
    [PREFERENCES.LIBRARY_ENABLED]: false,
    [PREFERENCES.LIBRARY_EXPORT_ENABLED]: true,
    [PREFERENCES.LIBRARY_EXPORT_COLLECTIONS]: true,
    [PREFERENCES.LIBRARY_EXPORT_COMPONENTS]: true,
    // command palette
    [PREFERENCES.COMMAND_PALETTE_ENABLED]: true,
    [PREFERENCES.COMMAND_PALETTE_SEARCH]: true,
    // context menu
    [PREFERENCES.CONTEXT_MENU_EXPORT_SELECTION_ENABLED]: true,
    [PREFERENCES.CONTEXT_MENU_EXPORT_SELECTION_IMAGE]: true,
    [PREFERENCES.CONTEXT_MENU_EXPORT_SELECTION_CLIPBOARD]: true,
    [PREFERENCES.CONTEXT_MENU_EXPORT_SELECTION_INCLUDE_BACKGROUND]: false,
    // ai preferences
    // [PREFERENCES.AI_ENABLED]: false,
};

// @private Shared preferences context
export const UserPreferencesContext = createContext<Preferences | null>(null);

// @private context with the function to update the preferences
export const UpdatePreferencesContext = createContext<((changedPreferences: Preferences) => void) | null>(null);

// @description get a function to update the preferences of the user
export const useUpdatePreferences = (): ((changedPreferences: Preferences) => void) => {
    const onChange = useContext(UpdatePreferencesContext);
    return useCallback((changedPreferences: Preferences) => {
        onChange?.(changedPreferences);
    }, [onChange]);
};

// @description access only to user preferences
export const useUserPreferences = (): Preferences => {
    return useContext(UserPreferencesContext) || {};
};

// @description use preferences hook
// this hook will return 
export const usePreferences = (): Preferences => {
    const userPreferences = useContext(UserPreferencesContext);
    return useMemo(() => {
        return Object.assign({}, DEFAULT_PREFERENCES, userPreferences || {});
    }, [userPreferences]);
};

// @description Preferences provider component
export const PreferencesProvider = (props: PreferencesProviderProps): JSX.Element => {
    const userPreferences = props.preferences;
    return (
        <UserPreferencesContext value={userPreferences}>
            <UpdatePreferencesContext value={props.onChange || null}>
                {props.children}
            </UpdatePreferencesContext>
        </UserPreferencesContext>
    );
};
