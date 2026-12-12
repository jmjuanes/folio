import { Fragment, useMemo, useEffect } from "react";
import { useState, useCallback } from "react";
import { VERSION } from "../../constants.ts";
import { migrate } from "../../lib/migrate.ts";
import { Loading } from "../loading.jsx";
import { Editor } from "../editor.tsx";
import { Preferences, PreferencesContent } from "../preferences.tsx";
import { Title } from "../title.tsx";
import { Menu, MenuAction, MenuContent, MenuSeparator } from "../menu.tsx";
import { useDropdownPortal } from "../ui/dropdown.tsx";
import { NotFound } from "../not-found.tsx";
import { MobileGuardian } from "../mobile-guardian.tsx";
import { ConnectionGuardian } from "../connection.tsx";
// import { Library } from "../library.tsx";
import { useStorage } from "../../contexts/storage.tsx";
import { useLocation, useNavigate } from "../../contexts/router.tsx";
import { useApp } from "../../hooks/use-app.ts";
import { useModule } from "../../hooks/use-module.ts";
import { getModule, getModuleUrl } from "../../lib/modules.ts";
import { getConfig } from "../../lib/config.ts";
import type { JSX } from "react";

// options of the board module, configured in the profile
export type BoardOptions = {
    // always open the same document (for example, 'board' for a single-board installation)
    documentId?: string;
};

export type BoardProps = {
    id: string;
};

// @description content of the main menu of the board
// it adds a link to go back to the list of documents, if the files module is enabled
const BoardMenuContent = (): JSX.Element => {
    const dropdown = useDropdownPortal();
    const navigate = useNavigate();
    const filesUrl = getModuleUrl("files");
    // name of the files module in the sidebar of the dashboard (for example, "Home")
    const filesName = getConfig("sidebar.links")?.find(link => link.path === getModule("files")?.path)?.name;
    return (
        <Fragment>
            {filesUrl && (
                <Fragment>
                    <MenuAction
                        icon="arrow-left"
                        text={`Back to ${filesName || "files"}`}
                        onClick={() => {
                            dropdown.close();
                            navigate(filesUrl);
                        }}
                    />
                    <MenuSeparator />
                </Fragment>
            )}
            <MenuContent />
        </Fragment>
    );
};

// board component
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
            Menu: () => (
                <Menu>
                    <BoardMenuContent />
                </Menu>
            ),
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
    }, [storage, storage.ready, id, name]);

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

// @description open the document of the board
// the document to open is provided in the hash of the url (board#<id>)
const BoardDocument = (): JSX.Element => {
    const options = (useModule()?.options || {}) as BoardOptions;
    const location = useLocation();
    const storage = useStorage();
    const app = useApp();
    const id = options.documentId || location;
    const exists = storage.documents.some(entry => entry.id === id);

    useEffect(() => {
        // note: documents are not available until the storage is ready
        if (!storage.ready) {
            return;
        }
        // case 1: fixed document that does not exist yet, so we have to create it
        if (options.documentId && !exists) {
            storage.createDocument({}, { type: "board" }, options.documentId);
        }
        // case 2: no document provided, so we open the last edited document (or a new one)
        else if (!id) {
            app.openLastEditedDocument();
        }
    }, [storage.ready, id, exists]);

    // wait until the documents of the storage are loaded, and the document is created
    // or we are redirected to the last edited document
    if (!storage.ready || !id || (options.documentId && !exists)) {
        return (
            <Loading className="w-full h-full" />
        );
    }

    return (
        <Board key={id} id={id} />
    );
};

// @description board module
// note: the editor uses the full screen, and it is not optimized for small screens
export const BoardModule = (): JSX.Element => {
    return (
        <div className="fixed top-0 left-0 h-full w-full text-gray-800">
            <MobileGuardian>
                <ConnectionGuardian>
                    <BoardDocument />
                </ConnectionGuardian>
            </MobileGuardian>
        </div>
    );
};
