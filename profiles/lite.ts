import * as idb from "idb-keyval";
import { getMetadataKey } from "../lib/clients/local.ts";
import type { Profile } from "../lib/types/profile.ts";
import type { UseStore } from "idb-keyval";

// id of the board migrated from the previous version of folio lite
const BOARD_ID = "board";

// keys used by the previous version of folio lite
const LegacyKeys = {
    VERSION: "folio:version",
    DATA: "folio:data",
    PREFERENCES: "folio:preferences",
    LIBRARY: "folio:library",
};

// migrate the data saved by the previous version of folio lite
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
    // 1. the board is saved now as a document, with its own metadata
    // note: before v11 the version was not saved, so we assume it is version 10
    // the board module will migrate it to the latest version when it is opened
    if (data) {
        await idb.setMany([
            [BOARD_ID, { ...data, version: data.version || "10" }],
            [getMetadataKey(BOARD_ID), {
                type: "board",
                name: data.title || "Untitled",
                created_at: data.createdAt || Date.now(),
                updated_at: data.updatedAt || Date.now(),
            }],
        ], store);
    }
    // 2. preferences and library are saved without prefix
    if (preferences) {
        await idb.set("preferences", preferences, store);
    }
    if (library) {
        await idb.set("library", library, store);
    }
    // 3. remove legacy keys. Version is removed the last, so the migration is
    // performed again if something fails
    await idb.delMany([LegacyKeys.DATA, LegacyKeys.PREFERENCES, LegacyKeys.LIBRARY], store);
    await idb.del(LegacyKeys.VERSION, store);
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
        "ui.sidebar.enabled": true,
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
