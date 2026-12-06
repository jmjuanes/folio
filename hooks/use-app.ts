import { useCallback, useMemo } from "react";
import { loadFromJson, saveAsJson } from "../lib/json.js";
import { useStorage } from "../contexts/storage.tsx";
import { useNavigate } from "../contexts/router.tsx";
import { getModuleUrl } from "../lib/modules.ts";

export type App = {
    createDocument: () => void;
    importDocument: () => void;
    openLastEditedDocument: () => void;
    renameDocument: (id: string, name: string) => Promise<void>;
    duplicateDocument: (id: string) => Promise<void>;
    downloadDocument: (id: string) => Promise<void>;
    deleteDocument: (id: string) => Promise<void>;
};

// hook to manage app
export const useApp = (): App => {
    const storage = useStorage();
    const navigate = useNavigate();

    // open the given document in the board module
    const openDocument = useCallback((id: string) => {
        navigate(getModuleUrl("board", id) || "#" + id);
    }, [navigate]);

    // create a new document with the provided data
    const createNewDocument = useCallback((data: any, name?: string) => {
        return storage.createDocument(data, { name: name || "Untitled" }).then(newDocumentId => {
            openDocument(newDocumentId);
        });
    }, [storage, openDocument]);

    // get the name of the given document
    const getDocumentName = useCallback((id: string): string => {
        return storage.documents.find(entry => entry.id === id)?.metadata?.name || "Untitled";
    }, [storage]);

    return useMemo(() => ({
        createDocument: () => {
            return createNewDocument({});
        },
        importDocument: async () => {
            try {
                const documentFromJson = await loadFromJson()
                if (documentFromJson) {
                    createNewDocument(documentFromJson, documentFromJson.title);
                }
            }
            catch (error) {
                console.error(error);
            }
        },
        openLastEditedDocument: () => {
            // 1. check if storage documents are not empty
            if (storage.documents.length > 0 && storage.documents[0]?.id) {
                return openDocument(storage.documents[0].id);
            }
            // 2. if not, create a new document and open it
            createNewDocument({});
        },
        renameDocument: (id: string, name: string) => {
            return storage.updateMetadata(id, { name: name || "Untitled" });
        },
        duplicateDocument: async (id: string) => {
            const value = await storage.getDocument(id);
            await storage.createDocument(value, {
                name: `Copy of ${getDocumentName(id)}`,
            });
        },
        downloadDocument: async (id: string) => {
            const value = await storage.getDocument(id);
            // note: the name of the document is used as the title of the exported file
            await saveAsJson({ ...value, title: getDocumentName(id) });
        },
        deleteDocument: (id: string) => {
            return storage.deleteDocument(id);
        },
    }), [storage, createNewDocument, openDocument, getDocumentName]);
    // list of available actions
    // const actions = useMemo(() => {
    //     return {
    //         [AppActions.CONFIRMATION]: (value: any) => {
    //             return dispatchConfirmation(value as Confirmation);
    //         },
    //         [AppActions.CREATE_DOCUMENT]: () => {
    //             return createNewDocument({});
    //         },
    //         [AppActions.IMPORT_DOCUMENT]: async () => {
    //             try {
    //                 const documentFromJson = await loadFromJson();
    //                 return createNewDocument(documentFromJson);
    //             }
    //             catch (error) {
    //                 console.error(error);
    //             }
    //         },
    //         [AppActions.DOWNLOAD_DOCUMENT]: async (id: string) => {
    //             // storage.getDocument returns the value of the document
    //             // (it can be a serialized JSON, depending on the client)
    //             const value = await storage?.getDocument(id);
    //             if (value) {
    //                 return saveAsJson(typeof value === "string" ? JSON.parse(value) : value);
    //             }
    //         },
    //         [AppActions.DUPLICATE_DOCUMENT]: async (id: string) => {
    //             const originalDocument = await storage?.getDocument(id);
    //             if (originalDocument) {
    //                 return storage.createDocument({
    //                     ...originalDocument,
    //                     title: `Copy of ${originalDocument.title || "Untitled"}`,
    //                 });
    //             }
    //         },
    //         [AppActions.DELETE_DOCUMENT]: async (id: string) => {
    //             try {
    //                 // the name is in the metadata of the list, getDocument only returns the value
    //                 const documentName = storage.documents.find(entry => entry.id === id)?.metadata?.name || "Untitled";
    //                 await dispatchConfirmation({
    //                     title: "Delete document",
    //                     message: `Do you want to delete the document '${documentName}'?`,
    //                 });
    //                 await storage?.deleteDocument(id);
    //             }
    //             catch (error) {
    //                 console.error(error);
    //             }
    //         },
    //         [AppActions.OPEN_LAST_EDITED_DOCUMENT]: async () => {
    //             return openLastEditedDocument();
    //         },
    //     };
    // }, [storage, dispatchConfirmation, createNewDocument, openLastEditedDocument]);
};
