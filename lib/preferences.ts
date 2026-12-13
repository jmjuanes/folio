// @description default preferences of the user
// note: the keys are flat (like the settings of VS Code) and they are the keys saved in the storage
export const DEFAULT_PREFERENCES = {
    // keyboard shortcuts
    "editor.keyboardShortcuts.enabled": true,
    // gestures
    "editor.gestures.pinch": true,
    "editor.gestures.wheel": true,
    // editor settings (not saved in the documents)
    "editor.grid": false,
    "editor.snapToElements": false,
    "editor.objectDimensions": false,
    // minimap
    "editor.minimap.enabled": true,
    "editor.minimap.side": "left" as "left" | "right",
    // layers
    "editor.layers.enabled": true,
    // toolbar
    "editor.toolbar.enabled": true,
    "editor.toolbar.lockToolVisible": true,
    "editor.toolbar.lockToolSide": "right" as "left" | "right",
    // library
    "library.enabled": false,
    "library.export.enabled": true,
    "library.export.collections": true,
    "library.export.components": true,
    // command palette
    "workbench.commandPalette.enabled": true,
    "workbench.commandPalette.search": true,
    // context menu
    "workbench.contextMenu.exportSelection.enabled": true,
    "workbench.contextMenu.exportSelection.downloadImage": true,
    "workbench.contextMenu.exportSelection.copyToClipboard": true,
    "workbench.contextMenu.exportSelection.includeBackground": false,
    // ai
    // "ai.enabled": false,
};

// all the preferences, with their values
export type Preferences = typeof DEFAULT_PREFERENCES;

// key of a preference
export type PreferenceKey = keyof Preferences;

// preferences saved by the user: only the preferences that have been changed
export type UserPreferences = Partial<Preferences>;

// @description merge the preferences of the user with the default preferences
export const getPreferences = (userPreferences?: UserPreferences | null): Preferences => {
    return Object.assign({}, DEFAULT_PREFERENCES, userPreferences || {});
};
