import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { FORM_OPTIONS } from "../constants.ts";
import { Centered } from "./ui/centered.tsx";
import { Dialog } from "./ui/dialog.tsx";
import { Overlay } from "./ui/overlay.tsx";
import { Form } from "./form/index.jsx";
import { useSurface } from "../contexts/surface.tsx";
import { useUserPreferences } from "../contexts/preferences.tsx";
import { getPreferences } from "../lib/preferences.ts";
import type { JSX, ReactNode } from "react";
import type { PreferenceKey, UserPreferences } from "../lib/preferences.ts";

// group of fields displayed in the preferences dialog
type PreferencesGroup = {
    title: string;
    fields: Partial<Record<PreferenceKey, any>>;
};

export type PreferencesContentProps = {
    hiddenFields?: PreferenceKey[];
    disabledFields?: PreferenceKey[];
    onChange?: (newPreferences: UserPreferences) => void;
};

export const PreferencesContent = (props: PreferencesContentProps): JSX.Element => {
    const userPreferences = useUserPreferences();
    const [preferences, setPreferences] = useState<UserPreferences>({});
    const computedPreferences = useMemo(() => {
        return getPreferences({ ...userPreferences, ...preferences });
    }, [userPreferences, preferences]);
    const preferencesGroups = useMemo(() => {
        const disabledFields = new Set(props.disabledFields || []);
        const allPreferencesGroups: PreferencesGroup[] = [
            {
                title: "Editor",
                fields: {
                    "editor.grid": {
                        type: FORM_OPTIONS.CHECKBOX,
                        disabled: disabledFields.has("editor.grid"),
                        title: "Show Grid",
                        helper: "Display a grid and snap elements to it.",
                    },
                    "editor.snapToElements": {
                        type: FORM_OPTIONS.CHECKBOX,
                        disabled: disabledFields.has("editor.snapToElements"),
                        title: "Snap to Elements",
                        helper: "Show guides to easily align elements.",
                    },
                    "editor.objectDimensions": {
                        type: FORM_OPTIONS.CHECKBOX,
                        disabled: disabledFields.has("editor.objectDimensions"),
                        title: "Show Object Dimensions",
                        helper: "Show dimensions of selection.",
                    },
                },
            },
            {
                title: "Minimap",
                fields: {
                    "editor.minimap.enabled": {
                        type: FORM_OPTIONS.CHECKBOX,
                        disabled: disabledFields.has("editor.minimap.enabled"),
                        title: "Enable Minimap",
                        helper: "Display a Minimap with the current page distribution.",
                    },
                    "editor.minimap.side": {
                        type: FORM_OPTIONS.DROPDOWN_SELECT,
                        disabled: true, // !computedPreferences["editor.minimap.enabled"],
                        title: "Minimap position",
                        values: [
                            { text: "Left Side", value: "left" },
                            { text: "Right Side", value: "right" },
                        ],
                        allowToRemove: false,
                        helper: "Change the position of the minimap in the editor.",
                    },
                },
            },
            {
                title: "Layers",
                fields: {
                    "editor.layers.enabled": {
                        type: FORM_OPTIONS.CHECKBOX,
                        disabled: disabledFields.has("editor.layers.enabled"),
                        title: "Enable Layers",
                        helper: "Display the layers structure of the board.",
                    },
                },
            },
            {
                title: "Gestures",
                fields: {
                    "editor.gestures.wheel": {
                        type: FORM_OPTIONS.CHECKBOX,
                        disabled: disabledFields.has("editor.gestures.wheel"),
                        title: "Wheel gestures",
                        helper: "Enable zoom and pan using the mouse wheel.",
                    },
                    "editor.gestures.pinch": {
                        type: FORM_OPTIONS.CHECKBOX,
                        disabled: disabledFields.has("editor.gestures.pinch"),
                        title: "Pinch gestures",
                        helper: "Enable zoom and pan using two-finger gestures on touch devices.",
                    },
                },
            },
            {
                title: "Context Menu",
                fields: {
                    "workbench.contextMenu.exportSelection.enabled": {
                        type: FORM_OPTIONS.CHECKBOX,
                        disabled: disabledFields.has("workbench.contextMenu.exportSelection.enabled"),
                        title: "Export Selection",
                        helper: "Allow to export selected elements from the context menu.",
                    },
                    "workbench.contextMenu.exportSelection.includeBackground": {
                        type: FORM_OPTIONS.CHECKBOX,
                        disabled: (
                            disabledFields.has("workbench.contextMenu.exportSelection.includeBackground") ||
                            !computedPreferences["workbench.contextMenu.exportSelection.enabled"]
                        ),
                        title: "Include background exporting selection",
                        helper: "Include background when exporting selected elements from the context menu.",
                    },
                },
            },
        ];
        // remove hidden fields
        (props.hiddenFields || []).forEach((field: PreferenceKey) => {
            allPreferencesGroups.forEach(group => {
                if (group.fields[field]) {
                    delete group.fields[field];
                }
            });
        });
        // return parsed preferences field
        return allPreferencesGroups.filter(group => Object.keys(group.fields).length > 0);
    }, [props.hiddenFields, props.disabledFields, computedPreferences]);

    // update preferences
    const updatePreferences = useCallback((key: string, value: any) => {
        setPreferences((prevPreferences) => {
            return Object.assign({}, prevPreferences, { [key]: value });
        });
    }, [setPreferences]);

    // when preferences change, dispatch the onChange listener
    // NOTE: this will emit an object containing ONLY the preferences that has been changed
    useEffect(() => {
        if (typeof props.onChange === "function" && Object.keys(preferences).length > 0) {
            props.onChange(preferences);
        }
    }, [preferences]);

    return (
        <div className="flex flex-col gap-6">
            {preferencesGroups.map(group => (
                <div className="flex flex-col gap-2" key={group.title}>
                    <div className="text-base font-bold">{group.title}</div>
                    <Form
                        data={computedPreferences}
                        items={group.fields}
                        onChange={updatePreferences}
                    />
                </div>
            ))}
        </div>
    );
};

export type PreferencesProps = {
    title?: string;
    children?: ReactNode;
};

export const Preferences = (props: PreferencesProps): JSX.Element => {
    const { close } = useSurface();
    const content = props.children ?? <PreferencesContent />;
    return (
        <Fragment>
            <Overlay className="z-50" onClick={() => close()} />
            <Centered className="fixed z-50 h-full pointer-events-none">
                <Dialog.Content className="relative w-full max-w-md pointer-events-auto">
                    <Dialog.Close onClick={() => close()} />
                    <Dialog.Header>
                        <Dialog.Title>{props.title || "Preferences"}</Dialog.Title>
                    </Dialog.Header>
                    <Dialog.Body className="h-full overflow-y-scroll max-h-96">
                        {content}
                    </Dialog.Body>
                </Dialog.Content>
            </Centered>
        </Fragment>
    );
};
