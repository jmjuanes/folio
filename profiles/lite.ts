import * as idb from "idb-keyval";
import { v4 as uuid } from "uuid";
import { getMetadataKey } from "../lib/clients/local.ts";
import type { Profile } from "../lib/types/profile.ts";
import type { UseStore } from "idb-keyval";

// keys used by the previous version of folio lite
const LegacyKeys = {
    VERSION: "folio:version",
    DATA: "folio:data",
    PREFERENCES: "folio:preferences",
    LIBRARY: "folio:library",
};

// key where a copy of the board of the previous version is saved, so it can be recovered if something
// goes wrong when it is migrated to the latest version of the format
// note: it is not listed as a document, as only the keys with the metadata prefix are listed
export const BACKUP_KEY = "backup:folio:data";

// migrate the data saved by the previous version of folio lite
// note: all the changes are saved in one single transaction, so if something fails nothing is changed
// and the migration is performed again the next time (the legacy data is never removed before the
// board is saved)
const migrateLegacyData = async (store: UseStore): Promise<void> => {
    const keys = await idb.keys(store);
    if (!keys.includes(LegacyKeys.VERSION)) {
        return;
    }
    const [data, preferences, library] = await idb.getMany([
        LegacyKeys.DATA,
        LegacyKeys.PREFERENCES,
        LegacyKeys.LIBRARY,
    ], store);
    // the board is opened with its id like other boards (the last edited board is opened)
    const boardId = uuid();
    await store("readwrite", objectStore => {
        // 1. the board is saved now as a document, with its own metadata
        // note: before v11 the version was not saved, so we assume it is version 10
        // the board will be migrated to the latest version when it is opened
        if (data) {
            objectStore.put({ ...data, version: data.version || "10" }, boardId);
            objectStore.put({
                type: "board",
                name: data.title || "Untitled",
                created_at: data.createdAt || Date.now(),
                updated_at: data.updatedAt || Date.now(),
            }, getMetadataKey(boardId));
            // keep an untouched copy of the original board
            objectStore.put(data, BACKUP_KEY);
        }
        // 2. preferences and library are saved without prefix
        if (preferences) {
            objectStore.put(preferences, "preferences");
        }
        if (library) {
            objectStore.put(library, "library");
        }
        // 3. remove legacy keys
        Object.values(LegacyKeys).forEach(key => {
            objectStore.delete(key);
        });
        return idb.promisifyRequest(objectStore.transaction);
    });
};

export default {
    name: "Folio Lite",
    client: {
        type: "local",
        options: {
            dbName: "folio",
            storeName: "folio-store",
            initialize: migrateLegacyData,
        },
    },
    config: {
        // the opened board can not be changed from the url
        "routing.mode": "memory",
        // note: the sidebar is hidden until the settings of the app are available (next release)
        "ui.sidebar.enabled": false,
        // folio lite only allows one single board
        "quotas.maxDocuments": 1,
        "ui.welcome.enabled": true,
        "ui.welcome.features": [
            {
                icon: "shield-check",
                title: "Private.",
                description: "Your boards are saved in your browser: no sign-up, no servers.",
            },
            {
                icon: "drawing",
                title: "Infinite canvas.",
                description: "Sketch ideas, wireframe interfaces and map out flows without limits.",
            },
        ],
        "site.title": "Folio",
        "site.description": "Sketch ideas, wireframe interfaces and map out flows on an infinite canvas. Free, open source and private: no sign-up, no install.",
        "site.url": "https://folio.josemi.xyz",
        "site.image": "og.png",
    },
} as Profile;
