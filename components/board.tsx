import { useMemo, useEffect } from "react";
import { useState, useCallback } from "react";
import { VERSION } from "../constants.ts";
import { migrate } from "../lib/migrate.ts";
import { Loading } from "./loading.jsx";
import { Editor } from "./editor.tsx";
import { Preferences, PreferencesContent } from "./preferences.tsx";
import { Title } from "./title.tsx";
import { Welcome } from "./welcome.tsx";
import { NotFound } from "./not-found.tsx";
// import { Library } from "./library.tsx";
import { useStorage } from "../contexts/storage.tsx";
import { useLocation } from "../contexts/router.tsx";
import { useApp } from "../hooks/use-app.ts";
import { getConfig } from "../lib/config.ts";
import type { JSX } from "react";

export type BoardProps = {
    id: string;
    // display the welcome dialog over the board
    welcome?: boolean;
    onWelcomeClose?: () => void;
};

// @description board: editor of the document with the given id
export const Board = (props: BoardProps): JSX.Element => {
    const id = props.id;
    const storage = useStorage();
    const [error, setError] = useState(null);
    const name = storage.documents.find(entry => entry.id === id)?.metadata?.name || "Untitled";

    // generate components overrides
    const componentsOverrides = useMemo(() => {
        return {
            Title: () => (
                <Title
                    title={name}
                    onChange={(newName: string) => {
                        if (storage.ready && id) {
                            storage.updateMetadata(id, { name: newName });
                        }
                    }}
                />
            ),
            OverTheCanvas: props.welcome ? () => (
                <Welcome onClose={() => props.onWelcomeClose?.()} />
            ) : null,
            // Library: Library,
            Preferences: () => (
                <Preferences>
                    <PreferencesContent
                        onChange={(newPreferences: any) => {
                            if (storage.ready && id) {
                                storage.updatePreferences(newPreferences || {});
                            }
                        }}
                    />
                </Preferences>
            ),
        };
    }, [storage, storage.ready, id, name, props.welcome, props.onWelcomeClose]);

    // merge user preferences with pre-defined preferences of the application
    // const mergedPreferences = useMemo(() => {
    //     return {
    //         ...preferences,
    //     };
    // }, [preferences]);

    // this is a wrapper around store.getInitialData to get and update the document title
    const handleDataLoad = useCallback(async () => {
        // initialDocument.current = null; // reset initial document reference
        setError(null); // reset error message
        if (storage.ready && id) {
            try {
                const data = await storage.getDocument(id);
                // save a reference to the data object, so we can restore the
                // original metdata
                // initialDocument.current = data;
                // documents saved with an older version of folio have to be migrated
                if (data?.version && data.version !== VERSION) {
                    return migrate(data, data.version);
                }
                return Promise.resolve(data || {});
            }
            catch (error: any) {
                // it something went wrong, display a
                setError(error);
            }
        }
        // if no storage is configured or editor is in readonly mode,
        // return an empty object data
        return Promise.resolve({});
    }, [storage, storage.ready, id, setError]);

    // preferences changed from the editor (for example, with the snap to elements shortcut)
    const handlePreferencesChange = useCallback((changedPreferences: any) => {
        if (storage.ready) {
            storage.updatePreferences(changedPreferences);
        }
    }, [storage, storage.ready]);

    // when the data in the editor changes, run store.updateData
    const handleDataChange = useCallback((data: any) => {
        if (storage.ready && id) {
            // const metadata = initialDocument.current?.metadata || {};
            // note: the name of the document is saved in the metadata, and it is not updated
            // from the title of the editor
            storage.updateDocument(id, data);
            // update the document title if it has changed
            // if (data?.title && data.title !== currentTitle.current) {
            //     setDocumentTitle(data.title);
            //     currentTitle.current = data.title;
            // }
        }
    }, [storage, storage.ready, id]);

    // when preferences change, call useEffect to update the preferences storage
    // useEffect(() => {
    //     if (storage.enabled && !!id) {
    //         if (preferences && preferences !== initialPreferences.current) {
    //             storage.updatePreferences(preferences);
    //             initialPreferences.current = preferences;
    //         }
    //     }
    // }, [storage, storage.enabled, id, preferences]);

    if (error) {
        return <NotFound />
    }

    return (
        <Editor
            key={`board:${id}`}
            title={name}
            data={handleDataLoad}
            onChange={handleDataChange}
            components={componentsOverrides}
            preferences={storage.preferences || {}}
            onPreferencesChange={handlePreferencesChange}
        />
    );
};

// @description open the document of the current location, or the last edited document
// (or a new one) if no document is provided
export const BoardDocument = (): JSX.Element => {
    const id = useLocation();
    const storage = useStorage();
    const app = useApp();
    // note: the welcome is displayed every time that the app is opened
    const [welcome, setWelcome] = useState<boolean>(() => getConfig("ui.welcome.enabled"));
    const handleWelcomeClose = useCallback(() => setWelcome(false), [setWelcome]);

    useEffect(() => {
        // note: documents are not available until the storage is ready
        if (storage.ready && !id) {
            app.openLastEditedDocument();
        }
    }, [storage.ready, id]);

    // wait until the documents of the storage are loaded, and we are redirected
    // to the last edited document
    if (!storage.ready || !id) {
        return (
            <Loading className="w-full h-full" />
        );
    }

    return (
        <Board
            key={id}
            id={id}
            welcome={welcome}
            onWelcomeClose={handleWelcomeClose}
        />
    );
};
