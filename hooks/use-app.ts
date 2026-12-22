import { useCallback, useMemo } from "react";
import { loadFromJson, saveAsJson } from "../lib/json.ts";
import { useStorage } from "../contexts/storage.tsx";
import { useLocation, useNavigate } from "../contexts/router.tsx";
import { getConfig } from "../lib/config.ts";

export type App = {
    // false when the user has reached the maximum number of documents ("quotas.maxDocuments")
    canCreateDocument: boolean;
    createDocument: () => Promise<void>;
    // import a .folio file as a new document
    importDocument: () => Promise<void>;
    // open the last edited document, or create a new one if there are no documents
    openLastEditedDocument: () => Promise<void>;
    renameDocument: (id: string, name: string) => Promise<void>;
    duplicateDocument: (id: string) => Promise<void>;
    downloadDocument: (id: string) => Promise<void>;
    deleteDocument: (id: string) => Promise<void>;
};

// hook to manage app
export const useApp = (): App => {
    const storage = useStorage();
    const location = useLocation();
    const navigate = useNavigate();
    const maxDocuments = getConfig("quotas.maxDocuments");
    const canCreateDocument = maxDocuments === null || storage.documents.length < maxDocuments;

    // open the given document in the board
    const openDocument = useCallback((id: string) => {
        navigate(id);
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
        canCreateDocument: canCreateDocument,
        createDocument: async () => {
            if (canCreateDocument) {
                await createNewDocument({});
            }
        },
        importDocument: async () => {
            if (canCreateDocument) {
                const imported = await loadFromJson();
                if (imported?.document) {
                    await createNewDocument(imported.document, imported.title);
                }
            }
        },
        openLastEditedDocument: async () => {
            // 1. check if storage documents are not empty
            if (storage.documents.length > 0 && storage.documents[0]?.id) {
                return openDocument(storage.documents[0].id);
            }
            // 2. if not, create a new document and open it
            await createNewDocument({});
        },
        renameDocument: (id: string, name: string) => {
            return storage.updateMetadata(id, { name: name || "Untitled" });
        },
        duplicateDocument: async (id: string) => {
            if (canCreateDocument) {
                const value = await storage.getDocument(id);
                await storage.createDocument(value, {
                    name: `Copy of ${getDocumentName(id)}`,
                });
            }
        },
        downloadDocument: async (id: string) => {
            const value = await storage.getDocument(id);
            // note: the name of the document is used as the title of the exported file
            await saveAsJson(value, getDocumentName(id));
        },
        deleteDocument: async (id: string) => {
            await storage.deleteDocument(id);
            // the opened document has been deleted: open the last edited document (or a new one,
            // if there are no more documents), as the board always needs a document
            if (id === location) {
                navigate("");
            }
        },
    }), [storage, location, navigate, canCreateDocument, createNewDocument, openDocument, getDocumentName]);
};
