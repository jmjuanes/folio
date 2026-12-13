import { createContext, useCallback, useContext, useMemo } from "react";
import { getPreferences } from "../lib/preferences.ts";
import type { JSX } from "react";
import type { Preferences, UserPreferences } from "../lib/preferences.ts";

export type PreferencesProviderProps = {
    preferences: UserPreferences | null;
    // called with the preferences that have changed
    onChange?: (changedPreferences: UserPreferences) => void;
    children: React.ReactNode;
};

// @private Shared preferences context
export const UserPreferencesContext = createContext<UserPreferences | null>(null);

// @private context with the function to update the preferences
export const UpdatePreferencesContext = createContext<((changedPreferences: UserPreferences) => void) | null>(null);

// @description get a function to update the preferences of the user
export const useUpdatePreferences = (): ((changedPreferences: UserPreferences) => void) => {
    const onChange = useContext(UpdatePreferencesContext);
    return useCallback((changedPreferences: UserPreferences) => {
        onChange?.(changedPreferences);
    }, [onChange]);
};

// @description access only to user preferences
export const useUserPreferences = (): UserPreferences => {
    return useContext(UserPreferencesContext) || {};
};

// @description use preferences hook
// returns all the preferences: the preferences of the user merged with the default preferences
export const usePreferences = (): Preferences => {
    const userPreferences = useContext(UserPreferencesContext);
    return useMemo(() => {
        return getPreferences(userPreferences);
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
