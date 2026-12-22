import { createContext, useContext, useEffect, useCallback, useMemo, useState } from "react";
import { v4 as uuid } from "uuid";
import { useSession } from "./session.tsx";
import type { JSX, PropsWithChildren } from "react";
import type { Entry } from "../lib/types/client.ts";

enum Collections {
    PREFERENCES = "preferences",
    LIBRARY = "library",
};

export type Storage = {
    // true when documents and preferences of the active client have been loaded
    ready: boolean;
    documents: Entry[];
    preferences: any;
    // create or import documents
    // id is optional: a new one is generated if it is not provided
    createDocument: (value?: any, metadata?: any, id?: string) => Promise<string>;
    getDocument: (id: string) => Promise<any>;
    updateDocument: (id: string, value: any, metadata?: any) => Promise<void>;
    // update only the metadata of the document (for example, to rename it)
    updateMetadata: (id: string, metadata: any) => Promise<void>;
    deleteDocument: (id: string) => Promise<void>;
    // preferences
    updatePreferences: (value: any) => Promise<void>;
};

const StorageContext = createContext<Storage>({} as Storage);

// @description hook to use the storage
export const useStorage = (): Storage => {
    return useContext(StorageContext);
};

// @description storage provider
export const StorageProvider = (props: PropsWithChildren): JSX.Element => {
    const session = useSession();
    const [userDocuments, setUserDocuments] = useState<Entry[]>([]);
    const [userPreferences, setUserPreferences] = useState({});
    const [ready, setReady] = useState<boolean>(false);

    // active client, it is only available when the session is connected
    const client = session.client;

    // fetch user documents, sorted by the last edited first
    const fetchUserDocuments = useCallback(async () => {
        if (client) {
            const documentsList: Entry[] = await client?.list();
            const documents = (documentsList || []).filter((item: any) => {
                return item.id !== Collections.PREFERENCES && item.id !== Collections.LIBRARY;
            });
            // sort documents by the last edited first
            return documents.sort((a: Entry, b: Entry) => (b.metadata?.updated_at || 0) - (a.metadata?.updated_at || 0));
        }
        // if no storage client is configured, return an empty array
        return Promise.resolve([]);
    }, [client]);

    // fetch user preferences
    const fetchUserPreferences = useCallback(async () => {
        if (client) {
            return client.get(Collections.PREFERENCES).then(r => r?.value || {}).catch(() => ({}));
        }
        // if no storage client is configured, return an empty preferences object
        return Promise.resolve({});
    }, [client]);

    // initialize user data
    const fetchInitialUserData = useCallback(() => {
        return Promise.all([fetchUserDocuments(), fetchUserPreferences()]);
    }, [fetchUserDocuments, fetchUserPreferences]);

    // load documents and preferences every time the client changes
    useEffect(() => {
        // note: storage is not ready until the client is connected. Other case, the board
        // would think that there are no documents and could overwrite existing ones
        if (!client) {
            return;
        }
        let cancelled = false;
        fetchInitialUserData().then(([newUserDocuments, newUserPreferences]) => {
            if (!cancelled) {
                setUserDocuments(newUserDocuments);
                setUserPreferences(newUserPreferences);
                setReady(true);
            }
        });
        // when the client changes (for example, it is disconnected), invalidate the calls that are
        // still in progress and reset the storage
        return () => {
            cancelled = true;
            setReady(false);
            setUserDocuments([]);
            setUserPreferences({});
        };
    }, [client, fetchInitialUserData]);

    const storage = useMemo<Storage>(() => {
        const refreshDocuments = async () => {
            return fetchUserDocuments().then(newUserDocuments => {
                setUserDocuments(newUserDocuments);
            });
        };
        const createDocument = async (value: any, metadata?: any, id?: string) => {
            const documentId = id || uuid();
            await client?.create(documentId, {
                value: value || {},
                metadata: {
                    type: "board",
                    name: "Untitled",
                    ...(metadata || {}),
                    created_at: Date.now(),
                    updated_at: Date.now(),
                },
            });
            await refreshDocuments();
            return Promise.resolve(documentId);
        };
        return {
            ready: ready,
            documents: userDocuments,
            preferences: userPreferences,
            createDocument: createDocument,
            getDocument: (id: string) => {
                return client?.get(id).then(response => {
                    return response.value || {};
                });
            },
            updateDocument: async (id: string, value: any, metadata: any) => {
                const changedMetadata = Object.assign({}, metadata || {}, {
                    updated_at: Date.now(),
                });
                const userDocument = userDocuments.find(entry => entry.id === id);
                if (userDocument?.metadata) {
                    Object.assign(userDocument.metadata, changedMetadata);
                }
                // note: only the changed fields of the metadata are sent (the clients merge them),
                // so a stale copy of the metadata can not overwrite other changes (like a rename)
                await client?.update(id, {
                    value: value || {},
                    metadata: changedMetadata,
                });
            },
            updateMetadata: async (id: string, metadata: any) => {
                await client?.update(id, {
                    metadata: metadata || {},
                });
                await refreshDocuments();
            },
            deleteDocument: async (id: string) => {
                await client?.delete(id);
                await refreshDocuments();
            },
            updatePreferences: async (preferences: any) => {
                const newPreferences = Object.assign({}, userPreferences, preferences);
                setUserPreferences(newPreferences);
                await client?.update(Collections.PREFERENCES, {
                    value: newPreferences,
                    metadata: {
                        updated_at: Date.now(),
                    },
                });
            },
        } as Storage;
    }, [client, ready, userDocuments, userPreferences, fetchUserDocuments]);

    return (
        <StorageContext value={storage}>
            {props.children}
        </StorageContext>
    );
};
